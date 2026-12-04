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
  const displayName = glbFile.replace(/\.glb$/i, "");
  onStatusRef.current = onStatus;

  useEffect(() => {
    let active = true;
    let loadedModel: Group | null = null;
    setModel(null);
    onStatusRef.current?.(`Loading ${displayName}...`);

    void loadAnimalGLB(glbFile).then(
      (loaded) => {
        if (!active) {
          disposeThreeObject(loaded);
          return;
        }
        loadedModel = loaded;
        setModel(loaded);
        onStatusRef.current?.(`${displayName} loaded.`);
      },
      (error: unknown) => {
        if (!active) return;
        const safeError = String(error).replace(/\.glb\b/gi, "");
        const message = `Could not load ${displayName}: ${safeError}`;
        console.error(message, error);
        onStatusRef.current?.(message);
      },
    );

    return () => {
      active = false;
      if (loadedModel) disposeThreeObject(loadedModel);
    };
  }, [displayName, glbFile]);

  if (!model) return null;

  return (
    <primitive
      object={model}
      position={position}
      rotation={rotation}
    />
  );
}
