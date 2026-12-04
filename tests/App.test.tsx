// @vitest-environment jsdom

import { StrictMode, useEffect } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  enterAR: vi.fn(),
  requestCameraAccess: vi.fn(),
}));

vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@react-three/xr", () => ({
  createXRStore: () => ({ enterAR: mocks.enterAR }),
  XR: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  XRDomOverlay: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("../src/components/AnimalEncounter", () => ({
  default: ({
    animalId,
    encounterNumber,
    onPlaced,
  }: {
    animalId: string;
    encounterNumber: number;
    onPlaced: (animalId: string, encounterNumber: number) => void;
  }) => {
    useEffect(() => onPlaced(animalId, encounterNumber), [animalId, encounterNumber]);
    return <div data-testid="encounter">{animalId}</div>;
  },
}));

vi.mock("../src/components/AnimalGallery", () => ({ default: () => null }));
vi.mock("../src/components/RedWalls", () => ({ RedWalls: () => null }));
vi.mock("../src/components/WebXRDomOverlay", () => ({ default: () => null }));
vi.mock("../src/utils/camera", () => ({
  requestCameraAccess: mocks.requestCameraAccess,
}));
vi.mock("../src/utils/eightWall", () => ({
  setEightWallEncounterAnimal: vi.fn(),
  startEightWall: vi.fn(),
  stopEightWall: vi.fn(),
}));
vi.mock("../src/utils/motionSensors", () => ({
  checkMotionSensorAccess: vi.fn(),
}));

import App from "../src/App";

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

describe("App AR session lifecycle", () => {
  let successCallback: PositionCallback | undefined;
  let geolocationDescriptor: PropertyDescriptor | undefined;
  let xrDescriptor: PropertyDescriptor | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/");
    mocks.enterAR.mockReset();
    mocks.requestCameraAccess.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => map,
      }),
    );

    successCallback = undefined;
    geolocationDescriptor = Object.getOwnPropertyDescriptor(
      navigator,
      "geolocation",
    );
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition: vi.fn((success: PositionCallback) => {
          successCallback = success;
          success({
            coords: {
              latitude: 0.5,
              longitude: 0.5,
              accuracy: 3,
            } as GeolocationCoordinates,
          } as GeolocationPosition);
          return 1;
        }),
        clearWatch: vi.fn(),
      },
    });

    xrDescriptor = Object.getOwnPropertyDescriptor(navigator, "xr");
    Object.defineProperty(navigator, "xr", {
      configurable: true,
      value: { isSessionSupported: vi.fn().mockResolvedValue(true) },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    if (geolocationDescriptor) {
      Object.defineProperty(navigator, "geolocation", geolocationDescriptor);
    } else {
      Reflect.deleteProperty(navigator, "geolocation");
    }
    if (xrDescriptor) {
      Object.defineProperty(navigator, "xr", xrDescriptor);
    } else {
      Reflect.deleteProperty(navigator, "xr");
    }
  });

  it("requests startup access once in StrictMode and records a placed encounter in the survey", async () => {
    let endSession: (() => void) | undefined;
    const session = {
      visibilityState: "visible",
      environmentBlendMode: "alpha",
      enabledFeatures: ["hit-test"],
      addEventListener: vi.fn(
        (type: string, listener: EventListenerOrEventListenerObject) => {
          if (type === "end") endSession = listener as () => void;
        },
      ),
    };
    mocks.enterAR.mockResolvedValue(session);

    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );

    expect(screen.getByText("Welcome to Irchel Go!")).toBeTruthy();
    expect(mocks.requestCameraAccess).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(mocks.requestCameraAccess).toHaveBeenCalledOnce();
    expect(successCallback).toBeDefined();

    const startButton = screen.getByRole("button", { name: "Start Game!" });
    expect((startButton as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      fireEvent.click(startButton);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByTestId("encounter")).toBeTruthy();
    expect(endSession).toBeTypeOf("function");
    act(() => endSession?.());

    const surveyLink = screen.getByRole("link", { name: "Take Survey" });
    const surveyUrl = new URL(surveyLink.getAttribute("href") ?? "");
    expect(surveyUrl.searchParams.get("AR")).toBe("WebXR");
    expect(surveyUrl.searchParams.get("Area")).toBe("Irchel");
    expect(surveyUrl.searchParams.get("No_1")).toBe("1");
    expect(surveyUrl.searchParams.get("No_2")).toBe("1");
  });
});
