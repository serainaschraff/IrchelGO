import { useCallback, useEffect, useRef, useState } from "react";
import {
  findGeoJSONFeatureAtLocation,
  getGeolocation,
  isGeoJSONAreaCollection,
  type GeoJSONAreaCollection,
} from "../utils/geolocation";
import {
  assignMapAnimalsToTerritories,
  getTerritoryLocationStatus,
  isMapTerritoryProperties,
  type AnimalAreaProperties,
} from "../utils/territories";
import { distanceBetweenLocations } from "../utils/animals";
import { getSurveyAreaForSource, type SurveyArea } from "../utils/survey";
import type { AnimalId } from "../animals/types";

type TerritoryTrackingOptions = {
  enabled: boolean;
  simpleAnimalsEnabled: boolean;
  moveOnDistanceMeters: number;
  isArActiveRef: { current: boolean };
  selectedAnimalIdRef: { current: AnimalId | null };
  onEncounterNeeded: () => void;
  onTerritoryChanged: () => void;
  onTerritoryExited: () => void;
  onDebugEvent: (message: string) => void;
};

/** Loads animal areas and maintains the active GPS encounter context. */
export function useTerritoryTracking({
  enabled,
  simpleAnimalsEnabled,
  moveOnDistanceMeters,
  isArActiveRef,
  selectedAnimalIdRef,
  onEncounterNeeded,
  onTerritoryChanged,
  onTerritoryExited,
  onDebugEvent,
}: TerritoryTrackingOptions) {
  const [locationStatus, setLocationStatus] = useState("Loading animal areas...");
  const [locationRetryCount, setLocationRetryCount] = useState(0);
  const animalPoolRef = useRef<readonly AnimalId[]>([]);
  const currentSurveyAreaRef = useRef<SurveyArea | null>(null);
  const latestPlayerPosition = useRef<GeolocationCoordinates | null>(null);
  const lastEncounterPosition = useRef<GeolocationCoordinates | null>(null);
  const currentAreaIdRef = useRef<string | null>(null);
  const lastGpsDebugAreaRef = useRef<string | null>(null);
  const callbacksRef = useRef({
    onEncounterNeeded,
    onTerritoryChanged,
    onTerritoryExited,
    onDebugEvent,
  });
  callbacksRef.current = {
    onEncounterNeeded,
    onTerritoryChanged,
    onTerritoryExited,
    onDebugEvent,
  };

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    let watchId: number | undefined;
    let cancelled = false;
    let loadTimedOut = false;
    const loadTimeoutId = window.setTimeout(() => {
      loadTimedOut = true;
      controller.abort();
      setLocationStatus("Timed out while loading animal areas.");
    }, 15000);

    async function loadAreasAndWatchLocation() {
      try {
        const response = await fetch(
          `${import.meta.env.BASE_URL}data/map.geojson`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error(`Could not load animal areas (${response.status}).`);
        }

        const rawData: unknown = await response.json();
        if (!isGeoJSONAreaCollection(rawData, isMapTerritoryProperties)) {
          throw new Error("The animal map is not a valid GeoJSON FeatureCollection.");
        }
        const data: GeoJSONAreaCollection<AnimalAreaProperties> =
          assignMapAnimalsToTerritories(rawData, simpleAnimalsEnabled);

        if (cancelled || controller.signal.aborted) return;

        setLocationStatus("Animal areas loaded. Waiting for a GPS position...");
        watchId = getGeolocation().watchPosition(
          ({ coords }) => {
            if (cancelled) return;
            const feature = findGeoJSONFeatureAtLocation(data, coords);
            latestPlayerPosition.current = coords;

            if (!feature?.properties) {
              if (lastGpsDebugAreaRef.current !== "outside") {
                lastGpsDebugAreaRef.current = "outside";
                callbacksRef.current.onDebugEvent(
                  `GPS: outside all animal areas; accuracy=${Math.round(coords.accuracy)}m`,
                );
              }
              if (currentAreaIdRef.current !== null) {
                currentAreaIdRef.current = null;
                animalPoolRef.current = [];
                currentSurveyAreaRef.current = null;
                lastEncounterPosition.current = null;
                callbacksRef.current.onTerritoryExited();
              }
              setLocationStatus(
                `Location acquired (±${Math.round(coords.accuracy)} m). You are not in an animal area.`,
              );
              return;
            }

            const { areaId, areaName, animals } = feature.properties;
            currentSurveyAreaRef.current = feature.properties.source
              ? getSurveyAreaForSource(feature.properties.source)
              : null;
            if (lastGpsDebugAreaRef.current !== areaId) {
              lastGpsDebugAreaRef.current = areaId;
              callbacksRef.current.onDebugEvent(
                `GPS: area=${areaName} (${areaId}), canton=${feature.properties.cantonISO ?? "unknown"}, ` +
                  `accuracy=${Math.round(coords.accuracy)}m, animalPool=${animals.join(",")}`,
              );
            }

            if (currentAreaIdRef.current !== areaId) {
              currentAreaIdRef.current = areaId;
              animalPoolRef.current = animals;
              if (isArActiveRef.current) {
                callbacksRef.current.onTerritoryChanged();
              }
            } else if (
              isArActiveRef.current &&
              (selectedAnimalIdRef.current === null ||
                (lastEncounterPosition.current !== null &&
                  distanceBetweenLocations(
                    lastEncounterPosition.current,
                    coords,
                  ) >= moveOnDistanceMeters))
            ) {
              callbacksRef.current.onEncounterNeeded();
            }

            setLocationStatus(
              getTerritoryLocationStatus(
                areaName,
                feature.properties.source,
                coords.accuracy,
              ),
            );
          },
          (error) => {
            if (cancelled) return;
            console.error("Could not get player location:", error);
            if (error.code === 1) {
              callbacksRef.current.onDebugEvent("GPS: location permission was denied.");
              currentAreaIdRef.current = null;
              animalPoolRef.current = [];
              currentSurveyAreaRef.current = null;
              lastEncounterPosition.current = null;
              callbacksRef.current.onTerritoryExited();
              setLocationStatus(
                "Location permission was denied. Allow access in browser settings, then request access again here.",
              );
            } else if (error.code === 2) {
              setLocationStatus(
                "The device cannot determine a location right now. Check device location services.",
              );
            } else if (error.code === 3) {
              setLocationStatus(
                "Still waiting for a GPS fix. Keep the app open; Android may need more time or a clearer view of the sky.",
              );
            } else {
              setLocationStatus(`Could not get player location: ${error.message}`);
            }
          },
          { enableHighAccuracy: true, maximumAge: 0, timeout: 120000 },
        );
      } catch (error) {
        if (controller.signal.aborted && !loadTimedOut) return;
        if (cancelled) return;
        console.error("Could not initialize location-based animal matching:", error);
        setLocationStatus(
          loadTimedOut
            ? "Timed out while loading animal areas."
            : `Could not initialize location-based animal matching: ${String(error)}`,
        );
      } finally {
        window.clearTimeout(loadTimeoutId);
      }
    }

    const permissionDelayId = window.setTimeout(() => {
      void loadAreasAndWatchLocation();
    }, 2000);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(permissionDelayId);
      window.clearTimeout(loadTimeoutId);
      if (watchId !== undefined) {
        getGeolocation().clearWatch(watchId);
      }
    };
  }, [
    enabled,
    isArActiveRef,
    locationRetryCount,
    moveOnDistanceMeters,
    selectedAnimalIdRef,
    simpleAnimalsEnabled,
  ]);

  const retryLocationAccess = useCallback(() => {
    setLocationStatus("Requesting location access...");
    setLocationRetryCount((count) => count + 1);
  }, []);

  const markEncounterStarted = useCallback(() => {
    lastEncounterPosition.current = latestPlayerPosition.current;
  }, []);

  const clearEncounterPosition = useCallback(() => {
    lastEncounterPosition.current = null;
  }, []);

  return {
    animalPoolRef,
    clearEncounterPosition,
    currentSurveyAreaRef,
    latestPlayerPosition,
    locationStatus,
    lastEncounterPosition,
    markEncounterStarted,
    retryLocationAccess,
  };
}
