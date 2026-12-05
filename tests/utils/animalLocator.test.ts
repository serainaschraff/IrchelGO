import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import {
  ANIMAL_LOCATOR_DURATION_MS,
  createAnimalDirectionArrow,
  createAnimalLocator,
  updateAnimalDirectionArrow,
  updateAnimalLocator,
} from "../../src/utils/animalLocator";

describe("animal locator", () => {
  it("pulses at the placement point and fades out after eight seconds", () => {
    const locator = createAnimalLocator();

    expect(updateAnimalLocator(locator, 0)).toBe(true);
    expect(locator.visible).toBe(true);
    expect(locator.parts.marker.material.opacity).toBe(0.95);

    expect(updateAnimalLocator(locator, ANIMAL_LOCATOR_DURATION_MS * 0.85)).toBe(
      true,
    );
    expect(locator.parts.marker.material.opacity).toBeCloseTo(0.475);

    expect(updateAnimalLocator(locator, ANIMAL_LOCATOR_DURATION_MS)).toBe(false);
    expect(locator.visible).toBe(false);
  });

  it("uses a wider ground ring", () => {
    const locator = createAnimalLocator();

    expect(locator.parts.ring.geometry.parameters.radius).toBe(0.36);
  });
});

describe("animal direction arrow", () => {
  const createCamera = () => {
    const camera = new PerspectiveCamera(60, 1, 0.1, 100);
    camera.lookAt(0, 0, -1);
    camera.updateMatrixWorld(true);
    return camera;
  };

  it("shows an arrow toward an animal outside the camera view", () => {
    const camera = createCamera();
    const indicator = createAnimalDirectionArrow();
    camera.add(indicator);

    expect(
      updateAnimalDirectionArrow(
        indicator,
        new Vector3(8, 0, -5),
        camera,
      ),
    ).toBe(true);
    expect(indicator.visible).toBe(true);
    expect(indicator.position.x).toBeGreaterThan(0);
  });

  it("hides the arrow while the animal is in view", () => {
    const camera = createCamera();
    const indicator = createAnimalDirectionArrow();
    camera.add(indicator);
    indicator.visible = true;

    expect(
      updateAnimalDirectionArrow(
        indicator,
        new Vector3(0, 0, -5),
        camera,
      ),
    ).toBe(false);
    expect(indicator.visible).toBe(false);
  });

  it("points downward when the animal is directly behind the camera", () => {
    const camera = createCamera();
    const indicator = createAnimalDirectionArrow();
    camera.add(indicator);

    expect(
      updateAnimalDirectionArrow(
        indicator,
        new Vector3(0, 0, 5),
        camera,
      ),
    ).toBe(true);
    expect(indicator.visible).toBe(true);
    expect(indicator.position.y).toBeLessThan(0);
  });
});
