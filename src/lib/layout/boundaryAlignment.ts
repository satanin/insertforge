import { regionBoundaries, type RegionBoundary } from './boundaries';
import { LAYOUT_EPSILON, type Partition } from './partition';

export const ALIGNMENT_NOTICE_MM = 5;
export const ALIGNMENT_MAGNET_MM = 3;
export interface BoundaryAlignment {
  id: string;
  axis: 'x' | 'y';
  first: RegionBoundary;
  second: RegionBoundary;
  junction: number;
  delta: number;
  aligned: boolean;
}
const near = (a: number, b: number) => Math.abs(a - b) <= LAYOUT_EPSILON;

/** Only independent segments continuing across the same junction, never parallel neighbours or remote cuts. */
export function boundaryAlignments(boundaries: RegionBoundary[], distance = ALIGNMENT_NOTICE_MM): BoundaryAlignment[] {
  const result: BoundaryAlignment[] = [];
  for (let i = 0; i < boundaries.length; i++)
    for (let j = i + 1; j < boundaries.length; j++) {
      const a = boundaries[i],
        b = boundaries[j];
      if (a.axis !== b.axis || Math.abs(a.position - b.position) > distance) continue;
      const first = near(a.end, b.start) ? a : near(b.end, a.start) ? b : null;
      if (!first) continue;
      const second = first === a ? b : a;
      result.push({
        id: JSON.stringify([first.id, second.id]),
        axis: a.axis,
        first,
        second,
        junction: first.end,
        delta: second.position - first.position,
        aligned: near(a.position, b.position)
      });
    }
  return result;
}

export function alignmentDistance(value: number): string {
  const distance = Math.abs(value);
  return distance > LAYOUT_EPSILON && distance < 0.01 ? '<0.01 mm' : `${distance.toFixed(2)} mm`;
}

/** Half of the rectangular space occupied by the regions on both sides of this separator. */
export function boundaryCenters(layout: Partition, boundaries = regionBoundaries(layout)) {
  return boundaries.flatMap((boundary) => {
    const ids = new Set([...boundary.beforeIds, ...boundary.afterIds]);
    const regions = layout.regions.filter((region) => ids.has(region.id));
    if (!regions.length) return [];
    const cross = boundary.axis === 'x' ? 'y' : 'x';
    const length = boundary.axis === 'x' ? 'width' : 'height';
    const crossLength = boundary.axis === 'x' ? 'height' : 'width';
    const low = Math.min(...regions.map((r) => r.rect[boundary.axis]));
    const high = Math.max(...regions.map((r) => r.rect[boundary.axis] + r.rect[length]));
    const start = Math.min(...regions.map((r) => r.rect[cross]));
    const end = Math.max(...regions.map((r) => r.rect[cross] + r.rect[crossLength]));
    const area = regions.reduce((total, r) => total + r.rect.width * r.rect.height, 0);
    const tolerance = LAYOUT_EPSILON * Math.max(high - low, end - start, 1) * regions.length;
    if (Math.abs(area - (high - low) * (end - start)) > tolerance) return [];
    const position = (low + high) / 2;
    return [
      {
        boundary,
        position,
        start,
        end,
        delta: position - boundary.position,
        centered: near(position, boundary.position)
      }
    ];
  });
}

/** Ranked snap proposals. The caller must additionally validate nested interiors before accepting a move. */
export function alignmentSnapCandidates(
  layout: Partition,
  boundaryId: string,
  delta: number,
  distance = ALIGNMENT_MAGNET_MM
): number[] {
  if (!Number.isFinite(delta)) return [];
  const boundaries = regionBoundaries(layout),
    moving = boundaries.find((b) => b.id === boundaryId);
  if (!moving) return [];
  const clamped = Math.max(moving.minDelta, Math.min(moving.maxDelta, delta));
  const targets = boundaries
    .filter(
      (target) =>
        target.id !== moving.id &&
        target.axis === moving.axis &&
        (near(moving.end, target.start) || near(target.end, moving.start))
    )
    .map((target) => target.position - moving.position);
  const center = boundaryCenters(layout, [moving])[0];
  if (center) targets.push(center.delta);
  return [...new Set(targets)]
    .filter(
      (snap) =>
        Math.abs(snap - clamped) < distance &&
        snap >= moving.minDelta - LAYOUT_EPSILON &&
        snap <= moving.maxDelta + LAYOUT_EPSILON
    )
    .sort((a, b) => Math.abs(a - clamped) - Math.abs(b - clamped));
}
