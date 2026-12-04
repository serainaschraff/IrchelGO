// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnimalId } from "../../src/animals/types";
import { useTerritoryTracking } from "../../src/hooks/useTerritoryTracking";

const map = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { area: "park", fid: 1, source: "Irchel" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
            [0, 0],
          ],
        ],
      },
    },
  ],
};

describe("useTerritoryTracking", () => {
  let successCallback: PositionCallback | undefined;
  let errorCallback: PositionErrorCallback | undefined;
  let watchPosition: ReturnType<typeof vi.fn>;
  let clearWatch: ReturnType<typeof vi.fn>;
  let geolocationDescriptor: PropertyDescriptor | undefined;
  const isArActiveRef = { current: true };
  const selectedAnimalIdRef = { current: null as AnimalId | null };
  const onEncounterNeeded = vi.fn();
  const onTerritoryChanged = vi.fn();
  const onTerritoryExited = vi.fn();
  const onDebugEvent = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    successCallback = undefined;
    errorCallback = undefined;
    watchPosition = vi.fn(
      (success: PositionCallback, error: PositionErrorCallback) => {
        successCallback = success;
        errorCallback = error;
        return 12;
      },
    );
    clearWatch = vi.fn();
    geolocationDescriptor = Object.getOwnPropertyDescriptor(
      navigator,
      "geolocation",
    );
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { watchPosition, clearWatch },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => map,
      }),
    );
    isArActiveRef.current = true;
    selectedAnimalIdRef.current = null;
    onEncounterNeeded.mockReset();
    onTerritoryChanged.mockReset();
    onTerritoryExited.mockReset();
    onDebugEvent.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    if (geolocationDescriptor) {
      Object.defineProperty(navigator, "geolocation", geolocationDescriptor);
    } else {
      Reflect.deleteProperty(navigator, "geolocation");
    }
  });

  function renderTracking() {
    return renderHook(() =>
      useTerritoryTracking({
        enabled: true,
        simpleAnimalsEnabled: false,
        moveOnDistanceMeters: 10,
        isArActiveRef,
        selectedAnimalIdRef,
        onEncounterNeeded,
        onTerritoryChanged,
        onTerritoryExited,
        onDebugEvent,
      }),
    );
  }

  async function beginLocationWatch(expectedCalls: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(watchPosition).toHaveBeenCalledTimes(expectedCalls);
  }

  function reportPosition(latitude: number, longitude: number) {
    const coords = {
      latitude,
      longitude,
      accuracy: 3,
    } as GeolocationCoordinates;
    act(() => {
      successCallback?.({ coords } as GeolocationPosition);
    });
  }

  it("selects a territory animal and triggers another encounter after the move threshold", async () => {
    const { result, unmount } = renderTracking();
    await beginLocationWatch(1);

    reportPosition(0.5, 0.5);
    expect(onTerritoryChanged).toHaveBeenCalledOnce();
    expect(result.current.currentSurveyAreaRef.current).toBe("Irchel");
    expect(result.current.animalPoolRef.current).toEqual([
      "final-hedgehog",
      "final-badger",
    ]);

    selectedAnimalIdRef.current = "final-hedgehog";
    act(() => result.current.markEncounterStarted());
    reportPosition(0.50005, 0.5);
    expect(onEncounterNeeded).not.toHaveBeenCalled();
    reportPosition(0.5002, 0.5);
    expect(onEncounterNeeded).toHaveBeenCalledOnce();

    unmount();
    expect(clearWatch).toHaveBeenCalledWith(12);
  });

  it("clears territory state on denied permission and resumes on retry", async () => {
    const { result, unmount } = renderTracking();
    await beginLocationWatch(1);
    reportPosition(0.5, 0.5);

    act(() => {
      errorCallback?.({
        code: 1,
        message: "Permission denied",
      } as GeolocationPositionError);
    });
    expect(onTerritoryExited).toHaveBeenCalledOnce();
    expect(result.current.animalPoolRef.current).toEqual([]);
    expect(result.current.currentSurveyAreaRef.current).toBeNull();

    act(() => result.current.retryLocationAccess());
    expect(result.current.locationStatus).toBe("Requesting location access...");
    await beginLocationWatch(2);
    reportPosition(0.5, 0.5);
    expect(onTerritoryChanged).toHaveBeenCalledTimes(2);
    expect(result.current.currentSurveyAreaRef.current).toBe("Irchel");

    unmount();
  });
});
