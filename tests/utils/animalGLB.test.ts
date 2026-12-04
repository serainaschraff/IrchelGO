import { describe, expect, it } from "vitest";
import { Box3, BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { getAnimalGLBUrl, normalizeAnimalModel } from "../../src/utils/animalGLB";

describe("animal GLB asset URLs", () => {
  it("uses the base-path-aware public models directory", () => {
    expect(getAnimalGLBUrl("fox-final.glb")).toBe(
      `${import.meta.env.BASE_URL}models/fox-final.glb`,
    );
    expect(getAnimalGLBUrl("optimized/fox-final.glb")).toBe(
      `${import.meta.env.BASE_URL}models/optimized/fox-final.glb`,
    );
  });

  it("encodes spaces in GLB filenames", () => {
    expect(getAnimalGLBUrl("red fox.glb")).toBe(
      `${import.meta.env.BASE_URL}models/red%20fox.glb`,
    );
  });

  it("rejects non-GLB files and paths outside the models directory", () => {
    expect(() => getAnimalGLBUrl("fox.obj")).toThrow("GLB filename");
    expect(() => getAnimalGLBUrl("../fox.glb")).toThrow("GLB filename");
    expect(() => getAnimalGLBUrl("unoptimized/fox.glb")).toThrow("GLB filename");
  });

  it("normalizes the longest model dimension and places the bounds on the floor", () => {
    const root = new Group();
    const mesh = new Mesh(new BoxGeometry(2, 4, 6), new MeshBasicMaterial());
    mesh.position.set(3, -1, 5);
    root.add(mesh);

    const normalized = normalizeAnimalModel(root, "test.glb");
    const bounds = new Box3().setFromObject(normalized);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());

    expect(size.z).toBeCloseTo(1.4);
    expect(size.x).toBeCloseTo(2 / 6 * 1.4);
    expect(size.y).toBeCloseTo(4 / 6 * 1.4);
    expect(bounds.min.y).toBeCloseTo(0);
    expect(center.x).toBeCloseTo(0);
    expect(center.z).toBeCloseTo(0);
  });

  it("normalizes the Dragonfly width to 1.8 m", () => {
    const root = new Group();
    root.add(new Mesh(new BoxGeometry(4, 2, 1), new MeshBasicMaterial()));

    const normalized = normalizeAnimalModel(root, "optimized/Dragonfly.glb");
    const size = new Box3().setFromObject(normalized).getSize(new Vector3());

    expect(size.x).toBeCloseTo(1.8);
    expect(size.y).toBeCloseTo(0.9);
    expect(size.z).toBeCloseTo(0.45);
  });

  it("rejects models without measurable dimensions", () => {
    expect(() => normalizeAnimalModel(new Group(), "empty.glb")).toThrow(
      'Animal model "empty.glb" has no measurable dimensions.',
    );
  });
});
