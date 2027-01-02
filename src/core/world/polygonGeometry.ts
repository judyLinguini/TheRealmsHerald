import { isTerritoryMarkedConflict, type MapPoint, type MapTerritory, type WorldKingdom } from './worldAtlas';

export interface ComputedDisputedZone {
  readonly id: string;
  readonly kingdomIds: readonly [string, string];
  readonly kingdomNames: readonly [string, string];
  readonly territoryIds: readonly [string, string];
  readonly territoryNames: readonly [string, string];
  readonly polygons: readonly (readonly MapPoint[])[];
  readonly centroid: MapPoint;
  readonly area: number;
}

interface BoundingBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

const EPSILON = 1e-6;
const MIN_DISPUTED_AREA = 0.08;

function cross2d(origin: MapPoint, a: MapPoint, b: MapPoint): number {
  return (a.x - origin.x) * (b.y - origin.y) - (a.y - origin.y) * (b.x - origin.x);
}

export function computeSignedPolygonArea(points: readonly MapPoint[]): number {
  if (points.length < 3) {
    return 0;
  }
  let doubleArea = 0;
  for (let i = 0; i < points.length; i += 1) {
    const curr = points[i];
    const next = points[(i + 1) % points.length];
    if (!curr || !next) continue;
    doubleArea += curr.x * next.y - next.x * curr.y;
  }
  return doubleArea * 0.5;
}

export function computePolygonArea(points: readonly MapPoint[]): number {
  return Math.abs(computeSignedPolygonArea(points));
}

function normalizePositiveWinding(points: readonly MapPoint[]): MapPoint[] {
  const area = computeSignedPolygonArea(points);
  if (area < 0) {
    return [...points].reverse();
  }
  return [...points];
}

function computeBoundingBox(points: readonly MapPoint[]): BoundingBox {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const pt of points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  return { minX, maxX, minY, maxY };
}

function boxesOverlap(a: BoundingBox, b: BoundingBox): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

function isPointInsideTriangle(
  pt: MapPoint,
  a: MapPoint,
  b: MapPoint,
  c: MapPoint,
): boolean {
  const c1 = cross2d(a, b, pt);
  const c2 = cross2d(b, c, pt);
  const c3 = cross2d(c, a, pt);
  return c1 >= -EPSILON && c2 >= -EPSILON && c3 >= -EPSILON;
}

function hasVertexInsideTriangle(
  vertices: readonly MapPoint[],
  prevIdx: number,
  currIdx: number,
  nextIdx: number,
  triangle: readonly [MapPoint, MapPoint, MapPoint],
): boolean {
  const [a, b, c] = triangle;
  for (let i = 0; i < vertices.length; i += 1) {
    if (i === prevIdx || i === currIdx || i === nextIdx) continue;
    const candidate = vertices[i];
    if (candidate && isPointInsideTriangle(candidate, a, b, c)) {
      return true;
    }
  }
  return false;
}

function isEarVertex(vertices: readonly MapPoint[], idx: number): boolean {
  const n = vertices.length;
  const prevIdx = (idx - 1 + n) % n;
  const nextIdx = (idx + 1) % n;
  const prev = vertices[prevIdx];
  const curr = vertices[idx];
  const next = vertices[nextIdx];
  if (!prev || !curr || !next) return false;
  if (cross2d(prev, curr, next) <= EPSILON) {
    return false;
  }
  return !hasVertexInsideTriangle(vertices, prevIdx, idx, nextIdx, [prev, curr, next]);
}

function findNextEarIndex(vertices: readonly MapPoint[]): number {
  for (let i = 0; i < vertices.length; i += 1) {
    if (isEarVertex(vertices, i)) {
      return i;
    }
  }
  return -1;
}

export function triangulatePolygon(points: readonly MapPoint[]): MapPoint[][] {
  if (points.length < 3) {
    return [];
  }
  const remaining = normalizePositiveWinding(points);
  const triangles: MapPoint[][] = [];
  let safety = remaining.length * 3;

  while (remaining.length > 3 && safety > 0) {
    safety -= 1;
    const earIdx = findNextEarIndex(remaining);
    if (earIdx === -1) break;
    const n = remaining.length;
    const prev = remaining[(earIdx - 1 + n) % n];
    const curr = remaining[earIdx];
    const next = remaining[(earIdx + 1) % n];
    if (prev && curr && next) {
      triangles.push([prev, curr, next]);
    }
    remaining.splice(earIdx, 1);
  }

  if (remaining.length === 3) {
    triangles.push([...remaining]);
  }
  return triangles;
}

function intersectSegmentWithEdge(
  segStart: MapPoint,
  segEnd: MapPoint,
  edgeStart: MapPoint,
  edgeEnd: MapPoint,
): MapPoint {
  const dx1 = segEnd.x - segStart.x;
  const dy1 = segEnd.y - segStart.y;
  const dx2 = edgeEnd.x - edgeStart.x;
  const dy2 = edgeEnd.y - edgeStart.y;
  const denom = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(denom) <= EPSILON) {
    return segEnd;
  }
  const t = ((edgeStart.x - segStart.x) * dy2 - (edgeStart.y - segStart.y) * dx2) / denom;
  return {
    x: segStart.x + t * dx1,
    y: segStart.y + t * dy1,
  };
}

function clipPolygonByEdge(
  subject: readonly MapPoint[],
  edgeStart: MapPoint,
  edgeEnd: MapPoint,
): MapPoint[] {
  if (subject.length === 0) return [];
  const output: MapPoint[] = [];
  for (let i = 0; i < subject.length; i += 1) {
    const prev = subject[(i - 1 + subject.length) % subject.length];
    const curr = subject[i];
    if (!prev || !curr) continue;
    const prevInside = cross2d(edgeStart, edgeEnd, prev) >= -EPSILON;
    const currInside = cross2d(edgeStart, edgeEnd, curr) >= -EPSILON;
    if (currInside) {
      if (!prevInside) {
        output.push(intersectSegmentWithEdge(prev, curr, edgeStart, edgeEnd));
      }
      output.push(curr);
    } else if (prevInside) {
      output.push(intersectSegmentWithEdge(prev, curr, edgeStart, edgeEnd));
    }
  }
  return output;
}

export function clipConvexPolygon(
  subject: readonly MapPoint[],
  clip: readonly MapPoint[],
): MapPoint[] {
  let output = normalizePositiveWinding(subject);
  const clipNorm = normalizePositiveWinding(clip);
  for (let i = 0; i < clipNorm.length; i += 1) {
    const edgeStart = clipNorm[i];
    const edgeEnd = clipNorm[(i + 1) % clipNorm.length];
    if (!edgeStart || !edgeEnd || output.length === 0) {
      return [];
    }
    output = clipPolygonByEdge(output, edgeStart, edgeEnd);
  }
  return output;
}

export function computePolygonIntersectionPieces(
  polyA: readonly MapPoint[],
  polyB: readonly MapPoint[],
): MapPoint[][] {
  if (polyA.length < 3 || polyB.length < 3) {
    return [];
  }
  if (!boxesOverlap(computeBoundingBox(polyA), computeBoundingBox(polyB))) {
    return [];
  }
  const trisA = triangulatePolygon(polyA);
  const trisB = triangulatePolygon(polyB);
  const pieces: MapPoint[][] = [];
  for (const triA of trisA) {
    for (const triB of trisB) {
      const clipped = clipConvexPolygon(triA, triB);
      if (clipped.length >= 3 && computePolygonArea(clipped) > EPSILON) {
        pieces.push(clipped);
      }
    }
  }
  return pieces;
}

function computeExactPolygonCentroid(poly: readonly MapPoint[]): MapPoint {
  const signedArea = computeSignedPolygonArea(poly);
  if (Math.abs(signedArea) <= EPSILON) {
    return poly[0] ?? { x: 50, y: 50 };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const curr = poly[i];
    const next = poly[(i + 1) % poly.length];
    if (!curr || !next) continue;
    const cross = curr.x * next.y - next.x * curr.y;
    cx += (curr.x + next.x) * cross;
    cy += (curr.y + next.y) * cross;
  }
  const factor = 1 / (6 * signedArea);
  return { x: cx * factor, y: cy * factor };
}

function computeWeightedCentroid(polygons: readonly (readonly MapPoint[])[]): {
  readonly centroid: MapPoint;
  readonly totalArea: number;
} {
  let totalArea = 0;
  let weightedX = 0;
  let weightedY = 0;

  for (const poly of polygons) {
    const area = computePolygonArea(poly);
    if (area <= EPSILON) continue;
    const pieceCenter = computeExactPolygonCentroid(poly);
    weightedX += pieceCenter.x * area;
    weightedY += pieceCenter.y * area;
    totalArea += area;
  }

  if (totalArea <= EPSILON) {
    return { centroid: { x: 50, y: 50 }, totalArea: 0 };
  }
  return {
    centroid: { x: weightedX / totalArea, y: weightedY / totalArea },
    totalArea,
  };
}

function isDomainTerritory(territory: MapTerritory): boolean {
  return (
    Boolean(territory.kingdomId) &&
    !isTerritoryMarkedConflict(territory) &&
    territory.points.length >= 3
  );
}

function resolveKingdomName(kingdomId: string, kingdoms: readonly WorldKingdom[]): string {
  return kingdoms.find((k) => k.id === kingdomId)?.name ?? kingdomId;
}

export function computeOverlappingDisputedZones(
  territories: readonly MapTerritory[],
  kingdoms: readonly WorldKingdom[],
): readonly ComputedDisputedZone[] {
  const domains = territories.filter(isDomainTerritory);
  const disputedZones: ComputedDisputedZone[] = [];

  for (let i = 0; i < domains.length; i += 1) {
    const terrA = domains[i];
    if (!terrA) continue;
    for (let j = i + 1; j < domains.length; j += 1) {
      const terrB = domains[j];
      if (!terrB || terrA.kingdomId === terrB.kingdomId) continue;

      const pieces = computePolygonIntersectionPieces(terrA.points, terrB.points);
      if (pieces.length === 0) continue;

      const { centroid, totalArea } = computeWeightedCentroid(pieces);
      if (totalArea < MIN_DISPUTED_AREA) continue;

      disputedZones.push({
        id: `auto-dispute-${terrA.id}-${terrB.id}`,
        kingdomIds: [terrA.kingdomId, terrB.kingdomId],
        kingdomNames: [
          resolveKingdomName(terrA.kingdomId, kingdoms),
          resolveKingdomName(terrB.kingdomId, kingdoms),
        ],
        territoryIds: [terrA.id, terrB.id],
        territoryNames: [terrA.name, terrB.name],
        polygons: pieces,
        centroid,
        area: Number(totalArea.toFixed(2)),
      });
    }
  }

  return disputedZones;
}
