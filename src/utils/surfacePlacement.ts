export type SurfacePoint2D = {
  x: number;
  y: number;
};

export type SurfacePoint3D = {
  x: number;
  y: number;
  z: number;
};

export type SurfacePlacementTarget = {
  position: SurfacePoint3D;
  distance: number;
  reachedPreferredDistance: boolean;
};

export const PREFERRED_SURFACE_DISTANCE_METERS = 3;

const GEOMETRY_EPSILON = 1e-6;

export function getSampledSurfacePlacementTarget(
  origin: SurfacePoint3D,
  aimedPoint: SurfacePoint3D,
  supportPoints: readonly SurfacePoint3D[],
  preferredDistance = PREFERRED_SURFACE_DISTANCE_METERS,
): SurfacePlacementTarget {
  const directionX = aimedPoint.x - origin.x;
  const directionZ = aimedPoint.z - origin.z;
  const horizontalLength = Math.hypot(directionX, directionZ);
  if (horizontalLength < GEOMETRY_EPSILON) {
    return {
      position: aimedPoint,
      distance: 0,
      reachedPreferredDistance: false,
    };
  }

  const unitX = directionX / horizontalLength;
  const unitZ = directionZ / horizontalLength;
  let furthestPoint: SurfacePoint3D | undefined;
  let furthestDistance = 0;

  for (const point of supportPoints) {
    const distance =
      (point.x - origin.x) * unitX + (point.z - origin.z) * unitZ;
    if (distance > furthestDistance) {
      furthestDistance = distance;
      furthestPoint = point;
    }
  }

  if (furthestDistance >= preferredDistance) {
    return {
      position: {
        x: origin.x + unitX * preferredDistance,
        y: aimedPoint.y,
        z: origin.z + unitZ * preferredDistance,
      },
      distance: preferredDistance,
      reachedPreferredDistance: true,
    };
  }

  if (!furthestPoint) {
    return {
      position: aimedPoint,
      distance: horizontalLength,
      reachedPreferredDistance: false,
    };
  }

  return {
    position: furthestPoint,
    distance: furthestDistance,
    reachedPreferredDistance: false,
  };
}

export function getDetectedSurfacePlacementTarget(
  origin: SurfacePoint2D,
  hitPoint: SurfacePoint2D,
  polygon: readonly SurfacePoint2D[],
  preferredDistance = PREFERRED_SURFACE_DISTANCE_METERS,
): { position: SurfacePoint2D; distance: number; reachedPreferredDistance: boolean } | null {
  if (polygon.length < 3) return null;

  const directionX = hitPoint.x - origin.x;
  const directionY = hitPoint.y - origin.y;
  const hitDistance = Math.hypot(directionX, directionY);
  if (hitDistance < GEOMETRY_EPSILON || !isPointInPolygon(hitPoint, polygon)) {
    return null;
  }

  const unitX = directionX / hitDistance;
  const unitY = directionY / hitDistance;
  const intersections = [0];

  for (let index = 0; index < polygon.length; index += 1) {
    const start = polygon[index];
    const end = polygon[(index + 1) % polygon.length];
    if (!start || !end) continue;

    const edgeX = end.x - start.x;
    const edgeY = end.y - start.y;
    const offsetX = start.x - origin.x;
    const offsetY = start.y - origin.y;
    const denominator = cross(unitX, unitY, edgeX, edgeY);
    if (Math.abs(denominator) < GEOMETRY_EPSILON) continue;

    const distance = cross(offsetX, offsetY, edgeX, edgeY) / denominator;
    const edgePosition = cross(offsetX, offsetY, unitX, unitY) / denominator;
    if (
      distance >= -GEOMETRY_EPSILON &&
      edgePosition >= -GEOMETRY_EPSILON &&
      edgePosition <= 1 + GEOMETRY_EPSILON
    ) {
      intersections.push(Math.max(0, distance));
    }
  }

  intersections.sort((first, second) => first - second);
  const uniqueIntersections = intersections.filter(
    (distance, index) =>
      index === 0 ||
      Math.abs(distance - (intersections[index - 1] ?? distance)) >
        GEOMETRY_EPSILON,
  );
  let containingInterval: { start: number; end: number } | undefined;

  for (let index = 0; index < uniqueIntersections.length - 1; index += 1) {
    const start = uniqueIntersections[index];
    const end = uniqueIntersections[index + 1];
    if (start === undefined || end === undefined || end - start < GEOMETRY_EPSILON) {
      continue;
    }

    const midpoint = {
      x: origin.x + unitX * ((start + end) / 2),
      y: origin.y + unitY * ((start + end) / 2),
    };
    if (
      isPointInPolygon(midpoint, polygon) &&
      hitDistance >= start - GEOMETRY_EPSILON &&
      hitDistance <= end + GEOMETRY_EPSILON
    ) {
      containingInterval = { start, end };
      break;
    }
  }

  if (!containingInterval) return null;

  const reachedPreferredDistance =
    preferredDistance >= containingInterval.start - GEOMETRY_EPSILON &&
    preferredDistance <= containingInterval.end + GEOMETRY_EPSILON;
  const distance = reachedPreferredDistance
    ? preferredDistance
    : containingInterval.end;

  return {
    position: {
      x: origin.x + unitX * distance,
      y: origin.y + unitY * distance,
    },
    distance,
    reachedPreferredDistance,
  };
}

function isPointInPolygon(
  point: SurfacePoint2D,
  polygon: readonly SurfacePoint2D[],
): boolean {
  let isInside = false;
  for (
    let index = 0, previous = polygon.length - 1;
    index < polygon.length;
    previous = index, index += 1
  ) {
    const currentPoint = polygon[index];
    const previousPoint = polygon[previous];
    if (!currentPoint || !previousPoint) continue;

    const edgeX = currentPoint.x - previousPoint.x;
    const edgeY = currentPoint.y - previousPoint.y;
    const pointX = point.x - previousPoint.x;
    const pointY = point.y - previousPoint.y;
    const edgeLengthSquared = edgeX * edgeX + edgeY * edgeY;
    const projection = pointX * edgeX + pointY * edgeY;
    if (
      Math.abs(cross(edgeX, edgeY, pointX, pointY)) < GEOMETRY_EPSILON &&
      projection >= -GEOMETRY_EPSILON &&
      projection <= edgeLengthSquared + GEOMETRY_EPSILON
    ) {
      return true;
    }

    const crossesRay =
      currentPoint.y > point.y !== previousPoint.y > point.y &&
      point.x <
        ((previousPoint.x - currentPoint.x) *
          (point.y - currentPoint.y)) /
          (previousPoint.y - currentPoint.y) +
          currentPoint.x;
    if (crossesRay) isInside = !isInside;
  }
  return isInside;
}

function cross(
  firstX: number,
  firstY: number,
  secondX: number,
  secondY: number,
): number {
  return firstX * secondY - firstY * secondX;
}
