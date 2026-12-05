import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Camera,
} from "three";

export const ANIMAL_LOCATOR_DURATION_MS = 8000;

type LocatorGeometry =
  | TorusGeometry
  | CylinderGeometry
  | SphereGeometry
  | ConeGeometry;
type LocatorMesh<Geometry extends LocatorGeometry> = Mesh<
  Geometry,
  MeshBasicMaterial
>;

export type AnimalLocator = Group & {
  parts: {
    ring: LocatorMesh<TorusGeometry>;
    beam: LocatorMesh<CylinderGeometry>;
    glow: LocatorMesh<SphereGeometry>;
    marker: LocatorMesh<ConeGeometry>;
  };
};

export type AnimalDirectionArrow = Group & {
  arrow: Mesh<ShapeGeometry, MeshBasicMaterial>;
};

const arrowTarget = new Vector3();
const arrowDirection = new Vector3();

function createMaterial(opacity: number) {
  return new MeshBasicMaterial({
    color: 0xffb000,
    transparent: true,
    opacity,
    depthWrite: false,
  });
}

export function createAnimalLocator(): AnimalLocator {
  const ring = new Mesh(
    new TorusGeometry(0.36, 0.025, 8, 32),
    createMaterial(0.9),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.035;

  const beam = new Mesh(
    new CylinderGeometry(0.025, 0.055, 1.25, 10, 1, true),
    createMaterial(0.38),
  );
  beam.position.y = 0.72;

  const glow = new Mesh(
    new SphereGeometry(0.2, 12, 8),
    createMaterial(0.2),
  );
  glow.position.y = 1.48;

  const marker = new Mesh(
    new ConeGeometry(0.13, 0.28, 10),
    createMaterial(0.95),
  );
  marker.rotation.x = Math.PI;
  marker.position.y = 1.32;

  const locator = Object.assign(new Group(), {
    parts: { ring, beam, glow, marker },
  });
  locator.add(ring, beam, glow, marker);
  return locator;
}

export function createAnimalDirectionArrow(): AnimalDirectionArrow {
  const shape = new Shape();
  shape.moveTo(0, 0.2);
  shape.lineTo(-0.15, -0.08);
  shape.lineTo(-0.045, -0.055);
  shape.lineTo(-0.045, -0.2);
  shape.lineTo(0.045, -0.2);
  shape.lineTo(0.045, -0.055);
  shape.lineTo(0.15, -0.08);
  shape.closePath();

  const arrow = new Mesh(
    new ShapeGeometry(shape),
    new MeshBasicMaterial({
      color: 0xffb000,
      depthTest: false,
      depthWrite: false,
    }),
  );
  arrow.scale.setScalar(0.65);
  arrow.renderOrder = 1000;
  const indicator = Object.assign(new Group(), { arrow });
  indicator.add(arrow);
  indicator.visible = false;
  return indicator;
}

export function updateAnimalDirectionArrow(
  indicator: AnimalDirectionArrow,
  targetPosition: Vector3,
  camera: Camera,
): boolean {
  camera.updateMatrixWorld(true);
  arrowTarget.copy(targetPosition);
  const cameraSpaceTarget = arrowTarget.applyMatrix4(camera.matrixWorldInverse);
  const projectedTarget = targetPosition.clone().project(camera);
  const isBehindCamera = cameraSpaceTarget.z >= 0;
  const isWithinView =
    !isBehindCamera &&
    projectedTarget.z >= -1 &&
    projectedTarget.z <= 1 &&
    Math.abs(projectedTarget.x) <= 0.86 &&
    Math.abs(projectedTarget.y) <= 0.86;

  if (isWithinView) {
    indicator.visible = false;
    return false;
  }

  let directionX = isBehindCamera ? -cameraSpaceTarget.x : projectedTarget.x;
  let directionY = isBehindCamera ? -cameraSpaceTarget.y : projectedTarget.y;
  if (Math.hypot(directionX, directionY) < 1e-6) {
    directionX = 0;
    directionY = -1;
  }
  const directionLength = Math.hypot(directionX, directionY);
  directionX /= directionLength;
  directionY /= directionLength;

  const edgeScale = Math.min(
    0.76 / Math.max(Math.abs(directionX), 1e-6),
    0.82 / Math.max(Math.abs(directionY), 1e-6),
  );
  const edgeX = directionX * edgeScale;
  const edgeY = directionY * edgeScale;
  const edgePoint = new Vector3(edgeX, edgeY, 0.5).unproject(camera);
  arrowDirection
    .copy(edgePoint)
    .applyMatrix4(camera.matrixWorldInverse)
    .normalize()
    .multiplyScalar(1.5);
  indicator.position.copy(arrowDirection);
  indicator.arrow.rotation.z = Math.atan2(directionY, directionX) - Math.PI / 2;
  indicator.visible = true;
  return true;
}

export function updateAnimalLocator(
  locator: AnimalLocator,
  elapsedMs: number,
): boolean {
  if (elapsedMs >= ANIMAL_LOCATOR_DURATION_MS) {
    locator.visible = false;
    return false;
  }

  const fadeStart = ANIMAL_LOCATOR_DURATION_MS * 0.7;
  const fade = elapsedMs <= fadeStart
    ? 1
    : 1 - (elapsedMs - fadeStart) / (ANIMAL_LOCATOR_DURATION_MS - fadeStart);
  const pulse = 1 + Math.sin(elapsedMs / 220) * 0.16;
  const { ring, beam, glow, marker } = locator.parts;

  ring.scale.setScalar(pulse);
  ring.material.opacity = 0.9 * fade;
  beam.material.opacity = 0.38 * fade;
  glow.scale.setScalar(pulse);
  glow.material.opacity = 0.2 * fade;
  marker.scale.setScalar(pulse);
  marker.material.opacity = 0.95 * fade;
  locator.visible = true;
  return true;
}
