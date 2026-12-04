import { describe, expect, it } from "vitest";
import { getARStartMode, getAppFlags } from "../../src/utils/runtimeOptions";

describe("getARStartMode", () => {
  it("forces 8th Wall even while WebXR support is still being checked", () => {
    expect(getARStartMode(true, null)).toBe("eightwall");
    expect(getARStartMode(true, true)).toBe("eightwall");
  });

  describe("getAppFlags", () => {
    it("supports multiple flags in one query string", () => {
      expect(getAppFlags("?debug=1&force8thwall=1&outside=1&animal=1&simple=1")).toEqual({
        debug: true,
        forceEightWall: true,
        outside: true,
        animalGallery: true,
        simpleAnimals: true,
      });
    });

    it("leaves flags disabled when they are absent or not set to 1", () => {
      expect(getAppFlags("?debug=true")).toEqual({
        debug: false,
        forceEightWall: false,
        outside: false,
        animalGallery: false,
        simpleAnimals: false,
      });
    });

    it("ignores the removed map selection flags", () => {
      expect(getAppFlags("?ch=1&buli=1")).toEqual({
        debug: false,
        forceEightWall: false,
        outside: false,
        animalGallery: false,
        simpleAnimals: false,
      });
    });
  });

  it("prefers WebXR when it is available and forcing is disabled", () => {
    expect(getARStartMode(false, true)).toBe("webxr");
  });

  it("uses 8th Wall when WebXR is unavailable", () => {
    expect(getARStartMode(false, false)).toBe("eightwall");
  });

  it("waits for WebXR support detection before choosing a path", () => {
    expect(getARStartMode(false, null)).toBeNull();
  });
});
