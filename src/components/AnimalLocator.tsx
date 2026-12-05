import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { disposeThreeObject } from "../utils/three";
import {
  createAnimalDirectionArrow,
  createAnimalLocator,
  updateAnimalDirectionArrow,
  updateAnimalLocator,
} from "../utils/animalLocator";

type AnimalLocatorProps = {
  position: [number, number, number];
};

export default function AnimalLocator({ position }: AnimalLocatorProps) {
  const locator = useMemo(() => createAnimalLocator(), []);
  const directionArrow = useMemo(() => createAnimalDirectionArrow(), []);
  const elapsedMs = useRef(0);
  const targetPosition = useMemo(() => new Vector3(), []);

  useEffect(() => () => {
    directionArrow.parent?.remove(directionArrow);
    disposeThreeObject(locator);
    disposeThreeObject(directionArrow);
  }, [directionArrow, locator]);

  useFrame((state, delta) => {
    elapsedMs.current += delta * 1000;
    updateAnimalLocator(locator, elapsedMs.current);
    const camera = state.camera;
    if (directionArrow.parent !== camera) camera.add(directionArrow);
    targetPosition.set(position[0], position[1] + 0.7, position[2]);
    updateAnimalDirectionArrow(directionArrow, targetPosition, camera);
  });

  return (
    <>
      <primitive object={locator} position={position} />
      <primitive object={directionArrow} />
    </>
  );
}
