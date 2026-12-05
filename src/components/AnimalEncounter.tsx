import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useXR, useXRHitTest } from "@react-three/xr";
import { Matrix4, Quaternion, Vector3 } from "three";
import GLBAnimalModel from "./GLBAnimalModel";
import AnimalLocator from "./AnimalLocator";
import {
  getDetectedSurfacePlacementTarget,
  getSampledSurfacePlacementTarget,
  PREFERRED_SURFACE_DISTANCE_METERS,
} from "../utils/surfacePlacement";
import {
  getAnimalDefinition,
  shouldStartEncounterAfterCameraPan,
  type AnimalId,
} from "../utils/animals";

type AnimalEncounterProps = {
  animalId: AnimalId;
  encounterNumber: number;
  debugEnabled: boolean;
  onPlaneUsed: (status: "confirmed") => void;
  onDebug: (message: string) => void;
  onNewEncounter: () => void;
  onPlaced: (animalId: AnimalId, encounterNumber: number) => void;
};

type AnimalPlacement = {
  position: [number, number, number];
  yaw: number;
};

const hitMatrix = new Matrix4();
const hitPosition = new Vector3();
const hitQuaternion = new Quaternion();
const surfaceUp = new Vector3();
const viewerPosition = new Vector3();
const hitScale = new Vector3();
const cameraDirection = new Vector3();
const planeLocalHit = new Vector3();
const planeLocalViewer = new Vector3();
const planeWorldTarget = new Vector3();

type DetectedHorizontalSurface = {
  matrix: Matrix4;
  inverseMatrix: Matrix4;
  polygon: Array<{ x: number; y: number }>;
};

function getDetectedPlaneTarget(
  hitPosition: Vector3,
  viewerPosition: Vector3,
  surfaces: readonly DetectedHorizontalSurface[],
) {
  for (const surface of surfaces) {
    planeLocalHit.copy(hitPosition).applyMatrix4(surface.inverseMatrix);
    if (Math.abs(planeLocalHit.z) > 0.1) continue;

    planeLocalViewer.copy(viewerPosition).applyMatrix4(surface.inverseMatrix);
    const target = getDetectedSurfacePlacementTarget(
      { x: planeLocalViewer.x, y: planeLocalViewer.y },
      { x: planeLocalHit.x, y: planeLocalHit.y },
      surface.polygon,
    );
    if (!target) continue;

    planeWorldTarget
      .set(target.position.x, target.position.y, 0)
      .applyMatrix4(surface.matrix);
    return {
      position: planeWorldTarget.clone(),
      distance: target.distance,
      reachedPreferredDistance: target.reachedPreferredDistance,
    };
  }
  return null;
}

export default function AnimalEncounter({
  animalId,
  encounterNumber,
  debugEnabled,
  onPlaneUsed,
  onDebug,
  onNewEncounter,
  onPlaced,
}: AnimalEncounterProps) {
  const camera = useThree((state) => state.camera);
  const detectedPlanes = useXR((state) => state.detectedPlanes);
  const originReferenceSpace = useXR((state) => state.originReferenceSpace);
  const [placement, setPlacement] = useState<AnimalPlacement | null>(null);
  const hasPlacement = useRef(false);
  const hasReportedPlaneUse = useRef(false);
  const hasReportedPlacement = useRef(false);
  const lastStatus = useRef<string | null>(null);
  const encounterDirection = useRef<Vector3 | null>(null);
  const cameraPanState = useRef({ latched: false, lastAttemptAt: 0 });
  const lastDebugAt = useRef(0);
  const detectedSurfaces = useRef<DetectedHorizontalSurface[]>([]);

  useFrame((_state, _delta, frame) => {
    if (!frame || !originReferenceSpace) {
      detectedSurfaces.current = [];
      return;
    }

    detectedSurfaces.current = detectedPlanes.flatMap((plane) => {
      if (plane.orientation !== "horizontal") return [];
      const pose = frame.getPose(plane.planeSpace, originReferenceSpace);
      if (!pose) return [];

      const matrix = new Matrix4().fromArray(pose.transform.matrix);
      return [{
        matrix,
        inverseMatrix: matrix.clone().invert(),
        polygon: plane.polygon.map(({ x, y }) => ({ x, y })),
      }];
    });
  });

  function getCameraDirection() {
    camera.getWorldDirection(cameraDirection);
    return cameraDirection.clone();
  }

  function updateStatus(status: string) {
    if (lastStatus.current === status) return;
    lastStatus.current = status;
  }

  function reportHitTestDebug(summary: string, force = false) {
    if (!debugEnabled) return;
    const now = performance.now();
    if (!force && now - lastDebugAt.current < 1000) {
      return;
    }
    lastDebugAt.current = now;
    onDebug(summary);
  }

  useEffect(() => {
    const status = "Scanning for a horizontal surface to place the animal...";
    hasReportedPlaneUse.current = false;
    lastStatus.current = status;
    if (debugEnabled) {
      onDebug(`WebXR: placement scan started for animal=${animalId}, encounter=${encounterNumber}.`);
    }
    return () => {
      lastStatus.current = null;
    };
  }, [animalId, debugEnabled, encounterNumber, onDebug]);

  useEffect(() => {
    if (!placement || hasReportedPlacement.current) return;
    hasReportedPlacement.current = true;
    onPlaced(animalId, encounterNumber);
  }, [animalId, encounterNumber, onPlaced, placement]);

  useXRHitTest(
    (results, getWorldMatrix) => {
      if (hasPlacement.current) return;
      camera.getWorldPosition(viewerPosition);
      let usablePoseCount = 0;
      let horizontalCandidateCount = 0;
      let placementCandidate: AnimalPlacement | null = null;
      let placementStatus = "Animal placed on a detected horizontal surface.";
      const candidates: string[] = [];

      for (const result of results) {
        if (!getWorldMatrix(hitMatrix, result)) {
          if (candidates.length < 5) candidates.push("unavailable pose");
          continue;
        }

        usablePoseCount += 1;
        hitMatrix.decompose(hitPosition, hitQuaternion, hitScale);
        surfaceUp.set(0, 1, 0).applyQuaternion(hitQuaternion);
        const distance = viewerPosition.distanceTo(hitPosition);
        const horizontal = Math.abs(surfaceUp.y) >= 0.9;
        if (horizontal) horizontalCandidateCount += 1;
        if (candidates.length < 5) {
          candidates.push(
            `d=${distance.toFixed(2)}m upY=${surfaceUp.y.toFixed(2)} ` +
              `at=(${hitPosition.x.toFixed(2)},${hitPosition.y.toFixed(2)},${hitPosition.z.toFixed(2)})` +
              (horizontal ? " horizontal" : " rejected: tilted"),
          );
        }
        if (horizontal && placementCandidate === null) {
          const detectedTarget = getDetectedPlaneTarget(
            hitPosition,
            viewerPosition,
            detectedSurfaces.current,
          );
          const fallbackTarget = detectedTarget
            ? null
            : getSampledSurfacePlacementTarget(
                viewerPosition,
                hitPosition,
                [hitPosition],
              );
          const position = detectedTarget?.position ??
            new Vector3(
              fallbackTarget?.position.x ?? hitPosition.x,
              fallbackTarget?.position.y ?? hitPosition.y,
              fallbackTarget?.position.z ?? hitPosition.z,
            );
          const reachedPreferredDistance =
            detectedTarget?.reachedPreferredDistance ??
            fallbackTarget?.reachedPreferredDistance ??
            false;
          placementStatus = reachedPreferredDistance
            ? `Animal placed ${PREFERRED_SURFACE_DISTANCE_METERS} m away on the detected surface.`
            : detectedTarget
              ? `Animal placed at the furthest point of the detected surface (${detectedTarget.distance.toFixed(1)} m; under ${PREFERRED_SURFACE_DISTANCE_METERS} m).`
              : `Animal placed at the furthest available surface hit (${(fallbackTarget?.distance ?? distance).toFixed(1)} m).`;
          placementCandidate = {
            position: [position.x, position.y + 0.005, position.z],
            yaw: Math.atan2(
              viewerPosition.x - position.x,
              viewerPosition.z - position.z,
            ),
          };
        }
      }

      if (results.length === 0) {
        updateStatus(
          "No plane hits yet. Slowly scan the area and point the camera toward the floor.",
        );
      } else if (placementCandidate) {
        hasPlacement.current = true;
        if (!hasReportedPlaneUse.current) {
          hasReportedPlaneUse.current = true;
          onPlaneUsed("confirmed");
        }
        encounterDirection.current = getCameraDirection();
        cameraPanState.current.lastAttemptAt = performance.now();
        setPlacement(placementCandidate);
        updateStatus(placementStatus);
      } else {
        updateStatus(
          usablePoseCount > 0
            ? "A surface was detected, but it is not horizontal enough. Point the camera toward a level floor or table."
            : "Plane hits were returned, but no usable surface pose is available. Scan the area again.",
        );
      }

      reportHitTestDebug(
        `WebXR hit-test: hits=${results.length}, usablePoses=${usablePoseCount}, ` +
          `horizontalCandidates=${horizontalCandidateCount}, status=${lastStatus.current ?? "unknown"}, ` +
          `viewer=(${viewerPosition.x.toFixed(2)},${viewerPosition.y.toFixed(2)},${viewerPosition.z.toFixed(2)}), ` +
          `candidates=[${candidates.join("; ")}]`,
        placementCandidate !== null,
      );
    },
    "viewer",
    "plane",
  );

  useFrame(() => {
    const initialDirection = encounterDirection.current;
    if (initialDirection === null) return;
    camera.getWorldDirection(cameraDirection);
    const turnAngle = initialDirection.angleTo(cameraDirection);
    if (
      shouldStartEncounterAfterCameraPan(
        turnAngle,
        performance.now(),
        cameraPanState.current,
      )
    ) {
      onNewEncounter();
    }
  });

  if (!placement) return null;
  const animal = getAnimalDefinition(animalId);
  if (animal.glbFile) {
    return (
      <>
        <GLBAnimalModel
          glbFile={animal.glbFile}
          position={placement.position}
          rotation={[0, placement.yaw, 0]}
          onStatus={updateStatus}
        />
        <AnimalLocator position={placement.position} />
      </>
    );
  }
  const AnimalModel = animal.WebXRModel;
  if (!AnimalModel) {
    throw new Error(`Animal "${animalId}" has no WebXR model or GLB file.`);
  }
  return (
    <>
      <AnimalModel
        position={placement.position}
        rotation={[0, placement.yaw, 0]}
      />
      <AnimalLocator position={placement.position} />
    </>
  );
}
