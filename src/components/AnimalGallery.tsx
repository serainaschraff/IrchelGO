import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import GLBAnimalModel from "./GLBAnimalModel";
import { animalRegistry } from "../utils/animals";
import { disposeThreeObject } from "../utils/three";
import type { AnimalDefinition } from "../animals/types";

type GalleryMode = "simple" | "final";

const simpleAnimals = animalRegistry.filter(
  (animal) => animal.createWorldModel && animal.WebXRModel,
);
const finalAnimals = animalRegistry.filter((animal) => animal.glbFile);

function SpinningAnimal({
  animal,
  onModelStatus,
}: {
  animal: AnimalDefinition;
  onModelStatus: (status: string) => void;
}) {
  const group = useRef<Group>(null);
  const elapsed = useRef(0);
  const model = useMemo(() => animal.createWorldModel?.() ?? null, [animal]);

  useFrame((_, delta) => {
    if (!group.current || elapsed.current >= 1.8) return;
    elapsed.current = Math.min(1.8, elapsed.current + delta);
    group.current.rotation.y = (elapsed.current / 1.8) * Math.PI * 2;
  });

  useEffect(() => () => {
    if (model) disposeThreeObject(model);
  }, [model]);

  return (
    <group ref={group}>
      <group position={[0, -0.42, 0]}>
        {animal.glbFile ? (
          <GLBAnimalModel
            glbFile={animal.glbFile}
            position={[0, 0, 0]}
            rotation={[0, 0, 0]}
            onStatus={onModelStatus}
          />
        ) : model ? (
          <primitive object={model} />
        ) : null}
      </group>
    </group>
  );
}

export default function AnimalGallery() {
  const [mode, setMode] = useState<GalleryMode>("simple");
  const [index, setIndex] = useState(0);
  const [modelStatus, setModelStatus] = useState("");
  const animals = mode === "simple" ? simpleAnimals : finalAnimals;
  const animal = animals[index];

  function changeMode(nextMode: GalleryMode) {
    setMode(nextMode);
    setIndex(0);
    setModelStatus("");
  }

  function showNextAnimal() {
    if (animals.length > 0) {
      setIndex((current) => (current + 1) % animals.length);
      setModelStatus("");
    }
  }

  return (
    <main className="animal-gallery">
      <label className="animal-gallery-mode">
        Animal models
        <select
          value={mode}
          onChange={(event) =>
            changeMode(event.target.value === "final" ? "final" : "simple")
          }
        >
          <option value="simple">Simple</option>
          <option value="final">Final</option>
        </select>
      </label>
      {animal ? (
        <button
          className="animal-gallery-next"
          type="button"
          onClick={showNextAnimal}
          aria-label={`Show next animal. Currently showing ${animal.name}.`}
        >
          <Canvas
            className="animal-gallery-canvas"
            camera={{ position: [0, 0.35, 3.2], fov: 40 }}
            onCreated={({ camera }) => camera.lookAt(0, 0.12, 0)}
          >
            <ambientLight intensity={2} />
            <directionalLight position={[3, 5, 4]} intensity={2.5} />
            <SpinningAnimal
              key={animal.id}
              animal={animal}
              onModelStatus={setModelStatus}
            />
          </Canvas>
          <span className="animal-gallery-caption">
            <strong>{animal.name}</strong>
            <span>
              {modelStatus ||
                `Tap anywhere to see the next animal (${index + 1} of ${animals.length})`}
            </span>
          </span>
        </button>
      ) : (
        <p className="animal-gallery-empty">
          No final GLB models are registered yet. Add each <code>.glb</code> to{" "}
          <code>public/models/</code> and register its ID, name, and filename in{" "}
          <code>src/animals/finalAnimals.ts</code>.
        </p>
      )}
    </main>
  );
}
