import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  findGeoJSONFeatureAtLocation,
  getGeolocation,
  isGeoJSONAreaCollection,
  type GeoJSONAreaCollection,
} from "./utils/geolocation";
import { RedWalls } from "./components/RedWalls";
import AnimalEncounter from "./components/AnimalEncounter";
import AnimalGallery from "./components/AnimalGallery";
import { Canvas } from "@react-three/fiber";
import { createXRStore, XR, XRDomOverlay } from "@react-three/xr";
import {
  setEightWallEncounterAnimal,
  startEightWall,
  stopEightWall,
} from "./utils/eightWall";
import { checkMotionSensorAccess } from "./utils/motionSensors";
import {
  chooseRandomAnimal,
  distanceBetweenLocations,
  encounterRules,
  getAnimalDefinition,
  type AnimalId,
} from "./utils/animals";
import { summarizeDebugEvents } from "./utils/debugLog";
import { requestCameraAccess } from "./utils/camera";
import {
  getARStartMode,
  getAppFlags,
} from "./utils/runtimeOptions";
import {
  assignMapAnimalsToTerritories,
  getTerritoryLocationStatus,
  isMapTerritoryProperties,
  type AnimalAreaProperties,
} from "./utils/territories";
import {
  buildSurveyUrl,
  getSurveyAreaForSource,
  type SurveyARMode,
  type SurveyArea,
  type SurveySession,
} from "./utils/survey";

const xrStore = createXRStore({
  offerSession: false,
  anchors: false,
  handTracking: false,
  layers: false,
  meshDetection: false,
  domOverlay: true,
  planeDetection: true,
  hitTest: true,
});

const {
  debug: debugEnabled,
  forceEightWall: forceEightWallEnabled,
  outside: outsideModeEnabled,
  animalGallery: animalGalleryEnabled,
  simpleAnimals: simpleAnimalsEnabled,
} = getAppFlags(window.location.search);
const moveOnDistanceMeters = outsideModeEnabled
  ? 25
  : encounterRules.moveOnDistanceMeters;

function WebXRDomOverlay({
  troubleshootingOpen,
  onToggleTroubleshooting,
  troubleshootingPanel,
  onStopAR,
}: {
  troubleshootingOpen: boolean;
  onToggleTroubleshooting: () => void;
  troubleshootingPanel: ReactNode;
  onStopAR: () => void;
}) {
  return (
    <XRDomOverlay>
      <div className="xr-dom-overlay">
        <header className="ar-header">
          <h1 className="ar-title">Irchel Go</h1>
          <button
            className="stop-ar-button"
            type="button"
            onClick={onStopAR}
          >
            Stop AR
          </button>
        </header>
        <div className="troubleshooting">
          <button
            className="troubleshooting-toggle"
            type="button"
            aria-expanded={troubleshootingOpen}
            aria-controls="troubleshooting-panel"
            onClick={onToggleTroubleshooting}
          >
            {troubleshootingOpen ? "Close Help" : "Help"}
          </button>
          {troubleshootingPanel}
        </div>
      </div>
    </XRDomOverlay>
  );
}

export default function App() {
    const eightWallCanvasRef = useRef<HTMLCanvasElement>(null);
    const activeXRSessionRef = useRef<XRSession | null>(null);
    const [xrError, setXrError] = useState<string | null>(null);
    const [xrSupported, setXrSupported] = useState<boolean | null>(null);
    const [experienceMode, setExperienceMode] = useState<"idle" | "webxr" | "eightwall">("idle");
    const [startupPermissionsSettled, setStartupPermissionsSettled] = useState(false);
    const [cameraAccessStatus, setCameraAccessStatus] = useState(
      "Camera access will be requested shortly.",
    );
    const cameraPromptedRef = useRef(false);
    const [motionSensorStatus, setMotionSensorStatus] = useState(
      "Motion sensor access has not been checked.",
    );
    const [checkingMotionSensors, setCheckingMotionSensors] = useState(false);
    const [selectedAnimalId, setSelectedAnimalId] = useState<AnimalId | null>(null);
    const [currentAnimalId, setCurrentAnimalId] = useState<AnimalId | null>(null);
    const [completedSurveySession, setCompletedSurveySession] =
      useState<SurveySession | null>(null);
    const [previousEncounters, setPreviousEncounters] = useState<AnimalId[]>([]);
    const [encounterNumber, setEncounterNumber] = useState(0);
    const [locationStatus, setLocationStatus] = useState("Loading animal areas...");
    const [locationRetryCount, setLocationRetryCount] = useState(0);
    const [planeUseStatus, setPlaneUseStatus] = useState<"confirmed" | "estimated" | null>(null);
    const [troubleshootingOpen, setTroubleshootingOpen] = useState(false);
    const [availableFlagsOpen, setAvailableFlagsOpen] = useState(false);
    const [debugEvents, setDebugEvents] = useState<string[]>([]);
    const selectedAnimalIdRef = useRef<AnimalId | null>(null);
    const currentAnimalIdRef = useRef<AnimalId | null>(null);
    const encounterNumberRef = useRef(0);
    const previousEncountersRef = useRef<AnimalId[]>([]);
    const isArActiveRef = useRef(false);
    const animalPoolRef = useRef<readonly AnimalId[]>([]);
    const currentAreaIdRef = useRef<string | null>(null);
    const latestPlayerPosition = useRef<GeolocationCoordinates | null>(null);
    const lastEncounterPosition = useRef<GeolocationCoordinates | null>(null);
    const lastEightWallStatusRef = useRef<string | null>(null);
    const lastGpsDebugAreaRef = useRef<string | null>(null);
    const currentSurveyAreaRef = useRef<SurveyArea | null>(null);
    const selectedSurveyAreaRef = useRef<SurveyArea | null>(null);
    const activeSurveySessionRef = useRef<{
      arMode: SurveyARMode;
      areas: Set<SurveyArea>;
      overall: number;
      animals: Set<AnimalId>;
    } | null>(null);

    const recordDebugEvent = useCallback((message: string) => {
      if (!debugEnabled) return;
      const timestamp = new Date().toLocaleTimeString();
      const entry = `[${timestamp}] ${message}`;
      console.info(`[IrchelGO debug] ${entry}`);
      setDebugEvents((events) => [...events.slice(-149), entry]);
    }, []);

    function recordPreviousEncounter(animalId: AnimalId) {
      const updatedEncounters = [...previousEncountersRef.current, animalId];
      previousEncountersRef.current = updatedEncounters;
      setPreviousEncounters(updatedEncounters);
    }

    function archiveCurrentEncounter() {
      const currentAnimal = currentAnimalIdRef.current;
      if (currentAnimal) {
        recordPreviousEncounter(currentAnimal);
      }
      currentAnimalIdRef.current = null;
      setCurrentAnimalId(null);
    }

    function clearSelectedAnimal() {
      selectedAnimalIdRef.current = null;
      setSelectedAnimalId(null);
    }

    function confirmAnimalPlacement(animalId: AnimalId, placedEncounterNumber: number) {
      if (
        !isArActiveRef.current ||
        selectedAnimalIdRef.current !== animalId ||
        encounterNumberRef.current !== placedEncounterNumber ||
        currentAnimalIdRef.current !== null
      ) {
        return;
      }

      currentAnimalIdRef.current = animalId;
      setCurrentAnimalId(animalId);
      const activeSurveySession = activeSurveySessionRef.current;
      if (activeSurveySession) {
        activeSurveySession.overall += 1;
        activeSurveySession.animals.add(animalId);
        if (selectedSurveyAreaRef.current) {
          activeSurveySession.areas.add(selectedSurveyAreaRef.current);
        }
      }
    }

    function beginSurveySession(arMode: SurveyARMode) {
      activeSurveySessionRef.current = {
        arMode,
        areas: new Set(),
        overall: 0,
        animals: new Set(),
      };
      selectedSurveyAreaRef.current = null;
      setCompletedSurveySession(null);
    }

    function cancelSurveySession() {
      activeSurveySessionRef.current = null;
      selectedSurveyAreaRef.current = null;
    }

    function startRandomEncounter() {
      if (!isArActiveRef.current) return;
      const animals = animalPoolRef.current;
      setPlaneUseStatus(null);
      if (animals.length === 0) return;

      archiveCurrentEncounter();
      const animal = chooseRandomAnimal(animals);
      selectedAnimalIdRef.current = animal.id;
      selectedSurveyAreaRef.current = currentSurveyAreaRef.current;
      setSelectedAnimalId(animal.id);
      encounterNumberRef.current += 1;
      setEncounterNumber(encounterNumberRef.current);
      lastEncounterPosition.current = latestPlayerPosition.current;
    }

    function finishARSession() {
      recordDebugEvent("AR: session closed; encounter state cleared.");
      isArActiveRef.current = false;
      activeXRSessionRef.current = null;
      const activeSurveySession = activeSurveySessionRef.current;
      if (activeSurveySession) {
        setCompletedSurveySession({
          arMode: activeSurveySession.arMode,
          areas: [...activeSurveySession.areas],
          overall: activeSurveySession.overall,
          unique: activeSurveySession.animals.size,
        });
      }
      cancelSurveySession();
      archiveCurrentEncounter();
      clearSelectedAnimal();
      currentSurveyAreaRef.current = null;
      lastEncounterPosition.current = null;
      setPlaneUseStatus(null);
      setXrError(null);
      setExperienceMode("idle");
    }

    useEffect(() => {
        if (animalGalleryEnabled) return;
        let cancelled = false;
        async function checkXRSupport() {
          const xr = navigator.xr;
          if (!xr) {
            if (!cancelled) {
              setXrSupported(false);
            }
            return;
          }
          try {
            const supported = await xr.isSessionSupported("immersive-ar");
            if (!cancelled) {
              setXrSupported(supported);
            }
          } catch (error) {
            console.error("Could not check WebXR support:", error);
            if (!cancelled) {
              setXrSupported(false);
            }
          }
        }
        void checkXRSupport();
        return () => {
          cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (animalGalleryEnabled) return;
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
              {
              signal: controller.signal,
              },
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

            if (controller.signal.aborted) return;

            setLocationStatus("Animal areas loaded. Waiting for a GPS position...");
            const geolocation = getGeolocation();
            watchId = geolocation.watchPosition(
              ({ coords }) => {
                const feature = findGeoJSONFeatureAtLocation(data, coords);
                latestPlayerPosition.current = coords;

                if (!feature?.properties) {
                  if (debugEnabled && lastGpsDebugAreaRef.current !== "outside") {
                    lastGpsDebugAreaRef.current = "outside";
                    recordDebugEvent(
                      `GPS: outside all animal areas; accuracy=${Math.round(coords.accuracy)}m`,
                    );
                  }
                  if (currentAreaIdRef.current !== null) {
                    currentAreaIdRef.current = null;
                    animalPoolRef.current = [];
                    currentSurveyAreaRef.current = null;
                    lastEncounterPosition.current = null;
                    archiveCurrentEncounter();
                    clearSelectedAnimal();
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
                if (debugEnabled && lastGpsDebugAreaRef.current !== areaId) {
                  lastGpsDebugAreaRef.current = areaId;
                  recordDebugEvent(
                    `GPS: area=${areaName} (${areaId}), canton=${feature.properties.cantonISO ?? "unknown"}, ` +
                      `accuracy=${Math.round(coords.accuracy)}m, animalPool=${animals.join(",")}`,
                  );
                }
                if (currentAreaIdRef.current !== areaId) {
                  currentAreaIdRef.current = areaId;
                  animalPoolRef.current = animals;
                  if (isArActiveRef.current) {
                    archiveCurrentEncounter();
                    startRandomEncounter();
                  }
                } else if (
                  isArActiveRef.current &&
                  (selectedAnimalIdRef.current === null ||
                    (lastEncounterPosition.current !== null &&
                    distanceBetweenLocations(lastEncounterPosition.current, coords) >=
                      moveOnDistanceMeters))
                ) {
                  startRandomEncounter();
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
                console.error("Could not get player location:", error);
                if (error.code === 1) {
                  recordDebugEvent("GPS: location permission was denied.");
                  currentAreaIdRef.current = null;
                  animalPoolRef.current = [];
                  lastEncounterPosition.current = null;
                  archiveCurrentEncounter();
                  clearSelectedAnimal();
                  setLocationStatus(
                    "Location permission was denied. Allow access in browser settings, then request access again here.",
                  );
                } else if (error.code === 2) {
                  setLocationStatus("The device cannot determine a location right now. Check device location services.");
                } else if (error.code === 3) {
                  setLocationStatus("Still waiting for a GPS fix. Keep the app open; Android may need more time or a clearer view of the sky.");
                } else {
                  setLocationStatus(`Could not get player location: ${error.message}`);
                }
              },
              { enableHighAccuracy: true, maximumAge: 0, timeout: 120000 },
            );
          } catch (error) {
            if (controller.signal.aborted && !loadTimedOut) return;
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
          if (!cameraPromptedRef.current) {
            cameraPromptedRef.current = true;
            setCameraAccessStatus("Requesting camera access...");
            void requestCameraAccess().then(
              () => {
                if (!cancelled) {
                  setCameraAccessStatus("Camera access is available.");
                  setStartupPermissionsSettled(true);
                }
              },
              (error: unknown) => {
                console.error("Could not request camera access:", error);
                if (!cancelled) {
                  setCameraAccessStatus(
                    `Camera access is unavailable: ${String(error)}`,
                  );
                  setStartupPermissionsSettled(true);
                }
              },
            );
          }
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
    }, [locationRetryCount, recordDebugEvent]);

    function retryCameraAccess() {
      setCameraAccessStatus("Requesting camera access...");
      void requestCameraAccess().then(
        () => setCameraAccessStatus("Camera access is available."),
        (error: unknown) => {
          console.error("Could not request camera access again:", error);
          setCameraAccessStatus(`Camera access is unavailable: ${String(error)}`);
        },
      );
    }

    function retryLocationAccess() {
      setLocationStatus("Requesting location access...");
      setLocationRetryCount((count) => count + 1);
    }

    async function startARSession() {
      recordDebugEvent("WebXR: start requested.");
      setPlaneUseStatus(null);
      try {
        if (!navigator.xr || !await navigator.xr.isSessionSupported("immersive-ar")) {
          recordDebugEvent("WebXR: immersive-ar is not supported by this browser/device.");
          setXrError("WebXR AR is unavailable in this browser.");
          return;
        }
        recordDebugEvent("WebXR: immersive-ar is supported; requesting session.");
        const session = await xrStore.enterAR();
        if (!session) {
          recordDebugEvent("WebXR: enterAR returned no session.");
          setXrError("The browser did not start a WebXR session.");
          return;
        }
        recordDebugEvent(
          `WebXR: session started; requestedMode=immersive-ar, visibility=${session.visibilityState}, ` +
            `blend=${session.environmentBlendMode}, enabledFeatures=${session.enabledFeatures?.join(",") ?? "not reported"}.`,
        );
        activeXRSessionRef.current = session;
        beginSurveySession("WebXR");
        session.addEventListener("visibilitychange", () => {
          recordDebugEvent(`WebXR: visibility changed to ${session.visibilityState}.`);
        });
        isArActiveRef.current = true;
        setExperienceMode("webxr");
        startRandomEncounter();
        session.addEventListener(
          "end",
          () => {
            recordDebugEvent("WebXR: session end event received.");
            finishARSession();
          },
          { once: true },
        );
        setXrError(null);
      } catch (error) {
        cancelSurveySession();
        recordDebugEvent(`WebXR: startup failed: ${String(error)}`);
        isArActiveRef.current = false;
        console.error("Failed to start AR session:", error);
        if (
          typeof error === "object" &&
          error !== null &&
          "name" in error &&
          error.name === "NotAllowedError"
        ) {
          setCameraAccessStatus("Camera or AR permission was denied.");
        }
        setXrError(`Could not start WebXR AR: ${String(error)}`);
        setExperienceMode("idle");
      }
    }

    async function start8thWallSession() {
      recordDebugEvent("8th Wall: start requested.");
      setPlaneUseStatus(null);
      lastEightWallStatusRef.current = null;
      isArActiveRef.current = true;
      setExperienceMode("eightwall");
      setXrError(null);
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      });
      const canvas = eightWallCanvasRef.current;
      if (!canvas) {
        recordDebugEvent("8th Wall: camera canvas was not available.");
        cancelSurveySession();
        finishARSession();
        setXrError("Could not create the 8th Wall camera canvas.");
        return;
      }
      beginSurveySession("8thWall");
      startRandomEncounter();
      try {
        await startEightWall({
          canvas,
          animalId: selectedAnimalIdRef.current,
          showDebug: debugEnabled,
          onStatus: (status) => {
            if (
              status.includes("Experimental plane estimated from") &&
              status.includes("animal placed")
            ) {
              setPlaneUseStatus("estimated");
            } else if (status.includes("Animal placed on a horizontal surface")) {
              setPlaneUseStatus("confirmed");
            }
            if (debugEnabled && status !== lastEightWallStatusRef.current) {
              lastEightWallStatusRef.current = status;
              recordDebugEvent(`8th Wall: ${status}`);
            }
          },
          onRuntimeError: (message) => {
            recordDebugEvent(`8th Wall: runtime error: ${message}`);
            if (message.toLowerCase().includes("could not access the camera")) {
              setCameraAccessStatus("Camera permission was denied or blocked.");
            }
            setXrError(message);
            stopEightWall();
            finishARSession();
          },
          onEncounter: startRandomEncounter,
          onPlaced: confirmAnimalPlacement,
          encounterNumber: encounterNumberRef.current,
        });
      } catch (error) {
        cancelSurveySession();
        recordDebugEvent(`8th Wall: startup failed: ${String(error)}`);
        console.error("Failed to start 8th Wall AR:", error);
        stopEightWall();
        finishARSession();
        setXrError(`Could not start 8th Wall AR: ${String(error)}`);
      }
    }

    useEffect(() => {
      if (animalGalleryEnabled) return;
      setEightWallEncounterAnimal(selectedAnimalId, encounterNumber);
    }, [selectedAnimalId, encounterNumber]);

    useEffect(() => {
      if (animalGalleryEnabled) return;
      return () => stopEightWall();
    }, []);

    async function stopARSession() {
      if (experienceMode === "webxr") {
        recordDebugEvent("WebXR: Stop AR requested.");
        const session = activeXRSessionRef.current;
        if (!session) {
          finishARSession();
          return;
        }
        try {
          await session.end();
          if (isArActiveRef.current) finishARSession();
        } catch (error) {
          console.error("Could not end WebXR session:", error);
          setXrError(`Could not stop WebXR AR: ${String(error)}`);
        }
        return;
      }

      if (experienceMode === "eightwall") {
        recordDebugEvent("8th Wall: Stop AR requested.");
        stopEightWall();
        finishARSession();
      }
    }

    async function checkMotionSensors() {
      setCheckingMotionSensors(true);
      setMotionSensorStatus("Checking sensor APIs, permissions, and events...");
      try {
        setMotionSensorStatus(await checkMotionSensorAccess());
      } catch (error) {
        console.error("Could not check motion sensor access:", error);
        setMotionSensorStatus(`Motion sensor check failed: ${String(error)}`);
      } finally {
        setCheckingMotionSensors(false);
      }
    }

    async function copyDebugLog() {
      try {
        await navigator.clipboard.writeText(summarizeDebugEvents(debugEvents).reverse().join("\n"));
        recordDebugEvent("Debug log copied to clipboard.");
      } catch (error) {
        recordDebugEvent(`Could not copy debug log: ${String(error)}`);
      }
    }

    function startGame() {
      const startMode = getARStartMode(forceEightWallEnabled, xrSupported);
      if (startMode === "eightwall") {
        void start8thWallSession();
        return;
      }
      if (startMode === "webxr") void startARSession();
    }

    const arPathStatus = forceEightWallEnabled
      ? "AR path: forced 8th Wall mode is enabled."
      : experienceMode === "webxr"
        ? "AR path: WebXR (primary) is active."
        : experienceMode === "eightwall"
          ? "AR path: 8th Wall (fallback) is active or starting."
          : xrSupported === null
            ? "AR path: checking WebXR support..."
            : xrSupported
              ? xrError
                ? "AR path: WebXR primary failed; 8th Wall fallback is available."
                : "AR path: WebXR primary available; 8th Wall fallback available."
              : "AR path: WebXR unavailable; 8th Wall fallback available.";

    const currentAnimalName = experienceMode !== "idle" && currentAnimalId
      ? getAnimalDefinition(currentAnimalId).name
      : null;
    const troubleshootingPanel = troubleshootingOpen ? (
      <section
        id="troubleshooting-panel"
        className="troubleshooting-panel"
        aria-label="Troubleshooting information"
      >
        <h2>Need help?</h2>
        <h3>What is happening?</h3>
        <p>
          {experienceMode === "webxr"
            ? "WebXR is being used."
            : experienceMode === "eightwall"
              ? "8th Wall is being used."
              : "AR has not started yet."}
        </p>
        <p>
          {planeUseStatus === "confirmed"
            ? "A confirmed surface is being used."
            : planeUseStatus === "estimated"
              ? "An estimated surface is being used."
              : "No suitable surface has been detected at the moment."}
        </p>
        <h3>Location</h3>
        <p>{locationStatus}</p>
        {locationStatus.toLowerCase().includes("permission was denied") ? (
          <button
            className="permission-retry-button"
            type="button"
            onClick={retryLocationAccess}
          >
            Request location access again
          </button>
        ) : null}
        {cameraAccessStatus.toLowerCase().includes("unavailable") ||
        cameraAccessStatus.toLowerCase().includes("denied") ? (
          <>
            <h3>Camera access</h3>
            <p>{cameraAccessStatus}</p>
            {experienceMode === "idle" ? (
              <button
                className="permission-retry-button"
                type="button"
                onClick={retryCameraAccess}
              >
                Request camera access again
              </button>
            ) : null}
          </>
        ) : null}
        {currentAnimalName ? (
          <>
            <h3>Current encounter</h3>
            <p>{currentAnimalName}</p>
          </>
        ) : null}
        <h3>Previous encounters</h3>
        {previousEncounters.length > 0 ? (
          <ul>
            {[...previousEncounters].reverse().map((animalId, index) => (
              <li key={`${animalId}-${index}`}>
                {getAnimalDefinition(animalId).name}
              </li>
            ))}
          </ul>
        ) : (
          <p>No previous encounters yet.</p>
        )}
        {xrError ? (
          <>
            <h3>AR issue</h3>
            <p role="status">{xrError}</p>
          </>
        ) : null}
        <h3>How the experience works</h3>
        <ul>
          {experienceMode === "idle" ? (
            <li>AR starts after you tap Start Game.</li>
          ) : null}
          <li>Allow location and camera access when prompted. Keep the camera aimed at a well-lit, textured surface while tracking starts.</li>
          <li>
            Entering an animal territory starts an animal encounter. Walking
            at least {moveOnDistanceMeters} m starts another.
          </li>
          <li>
            After {Math.round(
              (encounterRules.cameraTurnThresholdRadians * 180) / Math.PI,
            )}° camera turn and a{" "}
            {encounterRules.cameraTurnCooldownMs / 1000}-second cooldown,
            there is a{" "}
            {Math.round(encounterRules.cameraTurnChance * 100)}% chance of
            another encounter.
          </li>
        </ul>
        {experienceMode === "eightwall" ? (
          <>
            <h3>8th Wall license</h3>
            <p>
              <a
                href={`${import.meta.env.BASE_URL}xr-runtime/LICENSE`}
                target="_blank"
                rel="noreferrer"
              >
                8th Wall XR Engine by Niantic Spatial — license and warranty disclaimer
              </a>
            </p>
          </>
        ) : null}
      </section>
    ) : null;

    /*
     * Screen-space camera fallback, intentionally disabled while WebXR and
     * 8th Wall are being tested. Restore this if both AR paths fail:
     *
     * const [fallbackPosition, setFallbackPosition] =
     *   useState<[number, number] | null>(null);
     * <div onPointerDown={placeFallbackAnimal}>
     * function placeFallbackAnimal(event: PointerEvent<HTMLDivElement>) {
     *   if (!(event.target instanceof HTMLCanvasElement)) return;
     *   const bounds = event.currentTarget.getBoundingClientRect();
     *   setFallbackPosition([
     *     (event.clientX - bounds.left) / bounds.width,
     *     (event.clientY - bounds.top) / bounds.height,
     *   ]);
     * }
     * Restore a camera preview using startCamera() and:
     * {fallbackPosition && (
     *   <CameraFallbackAnimal animalId={currentAnimalId} screenPosition={fallbackPosition} />
     * )}
     * </div>
     * This is only screen-relative placement; it is not world-locked.
     */

  if (animalGalleryEnabled) {
    return (
      <div className="app-shell">
        <AnimalGallery />
        <div className="troubleshooting">
          <button
            className="troubleshooting-toggle"
            type="button"
            aria-expanded={troubleshootingOpen}
            aria-controls="troubleshooting-panel"
            onClick={() => setTroubleshootingOpen((open) => !open)}
          >
            {troubleshootingOpen ? "Close Help" : "Help"}
          </button>
          {troubleshootingPanel}
        </div>
      </div>
    );
  }

  return (
     <div className="app-shell">
      {experienceMode === "idle" ? (
        <img
          className="welcome-art"
          src={`${import.meta.env.BASE_URL}irchelgo-welcome.svg`}
          alt="The Mystical Fox overlooking a moonlit campus garden"
        />
      ) : null}
      {experienceMode !== "eightwall" ? (
        <Canvas
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 1,
            touchAction: "none",
          }}
        >
          <XR store={xrStore}>
            <ambientLight intensity={2} />
            <directionalLight position={[3, 5, 4]} intensity={2.5} />
            <RedWalls debug={debugEnabled} />
            <WebXRDomOverlay
              troubleshootingOpen={troubleshootingOpen}
              onToggleTroubleshooting={() =>
                setTroubleshootingOpen((open) => !open)
              }
              troubleshootingPanel={troubleshootingPanel}
              onStopAR={() => void stopARSession()}
            />
            {selectedAnimalId && (
              <AnimalEncounter
                key={encounterNumber}
                animalId={selectedAnimalId}
                debugEnabled={debugEnabled}
                onDebug={recordDebugEvent}
                onPlaneUsed={setPlaneUseStatus}
                onNewEncounter={startRandomEncounter}
                encounterNumber={encounterNumber}
                onPlaced={confirmAnimalPlacement}
              />
            )}
          </XR>
        </Canvas>
      ) : null}
      {experienceMode === "eightwall" ? (
        <canvas
          ref={eightWallCanvasRef}
          className="camera-layer"
          style={{
            zIndex: 1,
            touchAction: "none",
          }}
        />
      ) : null}
      {experienceMode === "idle" ? (
        <section className="welcome-panel" aria-labelledby="welcome-heading">
          <h2 id="welcome-heading">Welcome to Irchel Go!</h2>
          <p>
            When asked, allow camera, location, and motion/orientation access so
            the AR experience and nearby animal matching can work.
          </p>
          <button
            className="start-game-button"
            type="button"
            onClick={startGame}
            disabled={
              !startupPermissionsSettled ||
              (!forceEightWallEnabled && xrSupported === null)
            }
          >
            {forceEightWallEnabled ? "Start 8th Wall AR" : "Start Game!"}
          </button>
          {completedSurveySession ? (
            <a
              className="take-survey-button"
              href={buildSurveyUrl(completedSurveySession)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Take Survey
            </a>
          ) : null}
          {!startupPermissionsSettled ? (
            <p className="welcome-hint">Preparing camera and location access…</p>
          ) : xrSupported === null && !forceEightWallEnabled ? (
            <p className="welcome-hint">Checking AR support…</p>
          ) : null}
        </section>
      ) : null}
      <div className="session-controls">
        {experienceMode === "idle" && xrSupported && xrError ? (
          <button
            type="button"
            onClick={() => void start8thWallSession()}
          >
            Try 8th Wall
          </button>
        ) : null}
      </div>
      {experienceMode === "eightwall" ? (
        <header className="ar-header">
          <h1 className="ar-title">Irchel Go</h1>
          <button
            className="stop-ar-button"
            type="button"
            onClick={() => void stopARSession()}
          >
            Stop AR
          </button>
        </header>
      ) : null}
      {experienceMode !== "webxr" ? (
        <div className="troubleshooting">
          <button
            className="troubleshooting-toggle"
            type="button"
            aria-expanded={troubleshootingOpen}
            aria-controls="troubleshooting-panel"
            onClick={() => setTroubleshootingOpen((open) => !open)}
          >
            {troubleshootingOpen ? "Close Help" : "Help"}
          </button>
          {troubleshootingPanel}
        </div>
      ) : null}
      {debugEnabled ? (
        <p
          role="status"
          aria-live="polite"
          className="debug-path-status"
        >
          {arPathStatus}
        </p>
      ) : null}
      {debugEnabled ? (
        <section className="debug-log-panel" aria-label="AR debug log">
          <div className="debug-log-header">
            <strong>AR debug log</strong>
            <button
              type="button"
              aria-expanded={availableFlagsOpen}
              onClick={() => setAvailableFlagsOpen((open) => !open)}
            >
              {availableFlagsOpen ? "Hide flags" : "Show flags"}
            </button>
            <button type="button" onClick={() => void copyDebugLog()}>
              Copy log
            </button>
          </div>
          {availableFlagsOpen ? (
            <ul className="available-flags">
              <li><code>?debug=1</code> — show diagnostics.</li>
              <li><code>?force8thwall=1</code> — start 8th Wall directly.</li>
              <li><code>?outside=1</code> — use a 25 m move-on distance.</li>
              <li><code>?animal=1</code> — browse and spin through the animals without AR or location access; choose Simple for procedural animals or Final for registered GLB files.</li>
              <li><code>?simple=1</code> — use the simple animal roster.</li>
              <li>Flags can be combined, for example <code>?debug=1&amp;simple=1</code>.</li>
            </ul>
          ) : null}
          <pre aria-live="polite">
            {debugEvents.length > 0
              ? summarizeDebugEvents(debugEvents).reverse().join("\n")
              : "Debug events will appear here. During immersive AR, the browser may hide page UI; diagnostics are also written to the browser console."}
          </pre>
        </section>
      ) : null}
      {experienceMode === "idle" ? (
        <>
          {debugEnabled ? (
            <div className="debug-sensor-panel">
              <button
                type="button"
                onClick={() => void checkMotionSensors()}
                disabled={checkingMotionSensors}
              >
                {checkingMotionSensors
                  ? "Checking motion sensors..."
                  : "Check motion sensor access"}
              </button>
              <p role="status" aria-live="polite">
                {motionSensorStatus}
              </p>
            </div>
          ) : null}
        </>
      ) : null}
      {debugEnabled && xrError && (
        <p role="alert" style={{ position: "absolute", top: "92px", right: "20px", zIndex: 2, color: "white" }}>
          {xrError}
        </p>
      )}
      {debugEnabled ? (
        <p
          aria-live="polite"
          className="location-status"
        >
          {locationStatus}
        </p>
      ) : null}
      {experienceMode === "eightwall" ? (
        <>
          {debugEnabled ? (
            <div
              aria-label="Hit-test marker color legend"
              className="debug-hit-legend"
            >
              <span style={{ color: "#00ff66" }}>●</span> detected surface{" "}
              <span style={{ color: "#ffcc00" }}>●</span> estimated surface{" "}
              <span style={{ color: "#00ccff" }}>●</span> feature point{" "}
              <span style={{ color: "#ff00ff" }}>●</span> other hit
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}