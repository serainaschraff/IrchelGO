import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  TorusGeometry,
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
    new TorusGeometry(0.28, 0.025, 8, 32),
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
