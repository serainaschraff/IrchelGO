import { describe, expect, it } from "vitest";
import {
  getDetectedSurfacePlacementTarget,
  getSampledSurfacePlacementTarget,
} from "../../src/utils/surfacePlacement";

describe("getSampledSurfacePlacementTarget", () => {
  it("uses the preferred distance when sampled support extends beyond it", () => {
    const target = getSampledSurfacePlacementTarget(
      { x: 0, y: 1.6, z: 0 },
      { x: 2, y: 0, z: 0 },
      [
        { x: 2, y: 0, z: 0 },
        { x: 7, y: 0, z: 0 },
      ],
    );

    expect(target).toEqual({
      position: { x: 5, y: 0, z: 0 },
      distance: 5,
      reachedPreferredDistance: true,
    });
  });

  it("uses the furthest sampled point when support ends before the preferred distance", () => {
    const furthestPoint = { x: 3.2, y: 0, z: 0.1 };
    const target = getSampledSurfacePlacementTarget(
      { x: 0, y: 1.6, z: 0 },
      { x: 1, y: 0, z: 0 },
      [
        { x: 1.5, y: 0, z: 0 },
        furthestPoint,
      ],
    );

    expect(target).toEqual({
      position: furthestPoint,
      distance: 3.2,
      reachedPreferredDistance: false,
    });
  });
});

describe("getDetectedSurfacePlacementTarget", () => {
  it("places at five metres when the hit plane polygon contains that point", () => {
    const target = getDetectedSurfacePlacementTarget(
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      [
        { x: 0, y: -2 },
        { x: 8, y: -2 },
        { x: 8, y: 2 },
        { x: 0, y: 2 },
      ],
    );

    expect(target).toEqual({
      position: { x: 5, y: 0 },
      distance: 5,
      reachedPreferredDistance: true,
    });
  });

  it("places at the far edge when the detected surface is shorter than five metres", () => {
    const target = getDetectedSurfacePlacementTarget(
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      [
        { x: 0, y: -1 },
        { x: 3, y: -1 },
        { x: 3, y: 1 },
        { x: 0, y: 1 },
      ],
    );

    expect(target).toEqual({
      position: { x: 3, y: 0 },
      distance: 3,
      reachedPreferredDistance: false,
    });
  });

  it("uses the farthest point on the hit surface when five metres falls before it", () => {
    const target = getDetectedSurfacePlacementTarget(
      { x: 0, y: 0 },
      { x: 6, y: 0 },
      [
        { x: 6, y: -1 },
        { x: 8, y: -1 },
        { x: 8, y: 1 },
        { x: 6, y: 1 },
      ],
    );

    expect(target).toEqual({
      position: { x: 8, y: 0 },
      distance: 8,
      reachedPreferredDistance: false,
    });
  });
});
