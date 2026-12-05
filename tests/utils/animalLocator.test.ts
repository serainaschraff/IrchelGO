import { describe, expect, it } from "vitest";
import {
  ANIMAL_LOCATOR_DURATION_MS,
  createAnimalLocator,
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
});
