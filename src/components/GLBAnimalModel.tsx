import { useEffect, useRef, useState } from "react";
import type { Group } from "three";
import { disposeThreeObject } from "../utils/three";
import { loadAnimalGLB } from "../utils/animalGLB";
import type { AnimalModelProps } from "../animals/types";

type GLBAnimalModelProps = AnimalModelProps & {
  glbFile: string;
  onStatus?: (status: string) => void;
};

export default function GLBAnimalModel({
  glbFile,
  position,
  rotation,
  onStatus,
}: GLBAnimalModelProps) {
  const [model, setModel] = useState<Group | null>(null);
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;

  useEffect(() => {
    let active = true;
    let loadedModel: Group | null = null;
    setModel(null);
    onStatusRef.current?.(`Loading ${glbFile}...`);

    void loadAnimalGLB(glbFile).then(
      (loaded) => {
        if (!active) {
          disposeThreeObject(loaded);
          return;
        }
        loadedModel = loaded;
        setModel(loaded);
        onStatusRef.current?.(`${glbFile} loaded.`);
      },
      (error: unknown) => {
        if (!active) return;
        const message = `Could not load ${glbFile}: ${String(error)}`;
        console.error(message, error);
        onStatusRef.current?.(message);
      },
    );

    return () => {
      active = false;
      if (loadedModel) disposeThreeObject(loadedModel);
    };
  }, [glbFile]);

  if (!model) return null;

  return (
    <primitive
      object={model}
      position={position}
      rotation={rotation}
    />
  );
}
