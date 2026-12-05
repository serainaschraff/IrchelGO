import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { disposeThreeObject } from "../utils/three";
import {
  createAnimalLocator,
  updateAnimalLocator,
} from "../utils/animalLocator";

type AnimalLocatorProps = {
  position: [number, number, number];
};

export default function AnimalLocator({ position }: AnimalLocatorProps) {
  const locator = useMemo(() => createAnimalLocator(), []);
  const elapsedMs = useRef(0);

  useEffect(() => () => disposeThreeObject(locator), [locator]);

  useFrame((_state, delta) => {
    elapsedMs.current += delta * 1000;
    updateAnimalLocator(locator, elapsedMs.current);
  });

  return <primitive object={locator} position={position} />;
}
