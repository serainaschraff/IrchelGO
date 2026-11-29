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

  it("normalizes the model height and places the full mesh bounds on the floor", () => {
    const root = new Group();
    const mesh = new Mesh(new BoxGeometry(2, 4, 6), new MeshBasicMaterial());
    mesh.position.set(3, -1, 5);
    root.add(mesh);

    const normalized = normalizeAnimalModel(root, "test.glb");
    const bounds = new Box3().setFromObject(normalized);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());

    expect(size.y).toBeCloseTo(1.4);
    expect(bounds.min.y).toBeCloseTo(0);
    expect(center.x).toBeCloseTo(0);
    expect(center.z).toBeCloseTo(0);
  });

  it("rejects models without measurable height", () => {
    expect(() => normalizeAnimalModel(new Group(), "empty.glb")).toThrow(
      'Animal model "empty.glb" has no measurable height.',
    );
  });
});
