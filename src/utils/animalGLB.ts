import { Box3, Group, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { disposeThreeObject } from "./three";

const TARGET_LONGEST_DIMENSION = 1.4;
const TARGET_DRAGONFLY_WIDTH = 1.8;

export function normalizeAnimalModel(model: Group, fileName: string): Group {
  model.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(model);
  const size = bounds.getSize(new Vector3());
  const isDragonfly =
    fileName.replace(/\\/g, "/").split("/").at(-1)?.toLowerCase() ===
    "dragonfly.glb";
  const normalizationDimension = isDragonfly
    ? size.x
    : Math.max(size.x, size.y, size.z);

  if (!Number.isFinite(normalizationDimension) || normalizationDimension <= 0) {
    disposeThreeObject(model);
    throw new Error(`Animal model "${fileName}" has no measurable dimensions.`);
  }

  const targetDimension = isDragonfly
    ? TARGET_DRAGONFLY_WIDTH
    : TARGET_LONGEST_DIMENSION;
  model.scale.multiplyScalar(targetDimension / normalizationDimension);
  model.updateMatrixWorld(true);
  const normalizedBounds = new Box3().setFromObject(model);
  const center = normalizedBounds.getCenter(new Vector3());
  model.position.x -= center.x;
  model.position.y -= normalizedBounds.min.y;
  model.position.z -= center.z;
  model.updateMatrixWorld(true);
  return model;
}

export function getAnimalGLBUrl(fileName: string): string {
  const normalizedPath = fileName.replace(/\\/g, "/");
  const segments = normalizedPath.split("/");
  const validPath =
    segments.length <= 2 &&
    segments.every((segment) => /^[\w .-]+$/.test(segment)) &&
    (segments.length === 1 || segments[0] === "optimized");
  if (!validPath || !segments.at(-1)?.toLowerCase().endsWith(".glb")) {
    throw new Error(`Animal model path must be a GLB filename under models/: "${fileName}".`);
  }

  const encodedPath = segments.map((segment) => encodeURIComponent(segment)).join("/");
  return `${import.meta.env.BASE_URL}models/${encodedPath}`;
}

export async function loadAnimalGLB(fileName: string): Promise<Group> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.loadAsync(getAnimalGLBUrl(fileName));
  const model = new Group();
  model.add(clone(scene));
  return normalizeAnimalModel(model, fileName);
}
