// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { PerspectiveCamera, Scene } from "three";
import { startEightWall, stopEightWall } from "../../src/utils/eightWall";

function createReadyRuntime() {
  return {
    addCameraPipelineModules: vi.fn(),
    run: vi.fn(),
    stop: vi.fn(),
    GlTextureRenderer: {
      pipelineModule: vi.fn(() => ({ name: "gl-texture-renderer" })),
    },
    Threejs: {
      pipelineModule: vi.fn(() => ({ name: "threejs" })),
      xrScene: vi.fn(() => ({
        scene: new Scene(),
        camera: new PerspectiveCamera(),
      })),
    },
    XrController: {
      configure: vi.fn(),
      hitTest: vi.fn(() => []),
      pipelineModule: vi.fn(() => ({ name: "xr-controller" })),
    },
    XrConfig: {
      device: vi.fn(() => ({ MOBILE: 1 })),
    },
  };
}

afterEach(() => {
  stopEightWall();
  Reflect.deleteProperty(window, "XR8");
});

describe("8th Wall startup", () => {
  it("does not start the camera pipeline when stopped during runtime loading", async () => {
    const runtime = createReadyRuntime();
    Object.defineProperty(window, "XR8", {
      configurable: true,
      value: runtime,
    });

    const startPromise = startEightWall({
      canvas: document.createElement("canvas"),
      animalId: "final-fox",
      showDebug: false,
      onStatus: vi.fn(),
      onRuntimeError: vi.fn(),
      onEncounter: vi.fn(),
      onPlaced: vi.fn(),
      encounterNumber: 1,
    });
    stopEightWall();

    await expect(startPromise).resolves.toBe(false);
    expect(runtime.run).not.toHaveBeenCalled();
    expect(runtime.addCameraPipelineModules).not.toHaveBeenCalled();
  });
});
