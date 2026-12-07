import {
  LAYOUT_EPSILON,
  usefulRect,
  validatePartition,
  type LayoutResult,
  type Partition,
  type Region
} from './partition';

export interface RegionBoundary {
  id: string;
  axis: 'x' | 'y';
  position: number;
  start: number;
  end: number;
  beforeIds: string[];
  afterIds: string[];
  minDelta: number;
  maxDelta: number;
}
const near = (a: number, b: number) => Math.abs(a - b) <= LAYOUT_EPSILON;
const fail = (message: string): LayoutResult => ({ ok: false, issues: [{ code: 'dimensions', message }] });

/**
 * Derives movable sides for a gapless partition (walls are region insets).
 * T junctions move together when they share a region's entire side. Aligned
 * cuts in independent rows/columns remain separate at a four-way junction.
 * Separator bands require a different adapter and are deliberately excluded.
 */
export function regionBoundaries(layout: Partition): RegionBoundary[] {
  if (layout.separators.length) return [];
  const result: RegionBoundary[] = [];
  for (const axis of ['x', 'y'] as const) {
    const length = axis === 'x' ? 'width' : 'height';
    const cross = axis === 'x' ? 'y' : 'x';
    const crossLength = axis === 'x' ? 'height' : 'width';
    const edges: { before: Region; after: Region; position: number; start: number; end: number }[] = [];
    for (const before of layout.regions) {
      for (const after of layout.regions) {
        if (before === after || !near(before.rect[axis] + before.rect[length], after.rect[axis])) continue;
        const start = Math.max(before.rect[cross], after.rect[cross]);
        const end = Math.min(
          before.rect[cross] + before.rect[crossLength],
          after.rect[cross] + after.rect[crossLength]
        );
        if (end - start > LAYOUT_EPSILON) edges.push({ before, after, position: after.rect[axis], start, end });
      }
    }
    const remaining = new Set(edges);
    while (remaining.size) {
      const first = remaining.values().next().value!;
      const group = [first];
      remaining.delete(first);
      // Flood through shared sides, not through mere endpoint contact.
      for (let index = 0; index < group.length; index++) {
        const edge = group[index];
        for (const candidate of remaining) {
          if (
            near(first.position, candidate.position) &&
            (edge.before.id === candidate.before.id || edge.after.id === candidate.after.id)
          ) {
            group.push(candidate);
            remaining.delete(candidate);
          }
        }
      }
      const before = [...new Set(group.map((e) => e.before))];
      const after = [...new Set(group.map((e) => e.after))];
      const beforeIds = before.map((r) => r.id).sort(),
        afterIds = after.map((r) => r.id).sort();
      let minDelta = -Infinity,
        maxDelta = Infinity;
      for (const [regions, sign] of [
        [before, 1],
        [after, -1]
      ] as const) {
        for (const region of regions) {
          const useful = usefulRect(region)[length];
          const minimum = Math.max(
            2 * LAYOUT_EPSILON,
            (axis === 'x' ? region.constraints.minUsefulWidth : region.constraints.minUsefulHeight) ?? 0
          );
          if (sign === 1) minDelta = Math.max(minDelta, minimum - useful);
          else maxDelta = Math.min(maxDelta, useful - minimum);
          const lock = axis === 'x' ? region.constraints.lockedUsefulWidth : region.constraints.lockedUsefulHeight;
          if (lock !== undefined) {
            minDelta = Math.max(minDelta, 0);
            maxDelta = Math.min(maxDelta, 0);
          }
        }
      }
      result.push({
        id: JSON.stringify([axis, beforeIds, afterIds]),
        axis,
        position: first.position,
        start: Math.min(...group.map((e) => e.start)),
        end: Math.max(...group.map((e) => e.end)),
        beforeIds,
        afterIds,
        minDelta,
        maxDelta
      });
    }
  }
  return result.sort((a, b) => a.axis.localeCompare(b.axis) || a.position - b.position || a.start - b.start);
}

/** Move from an immutable gesture baseline, avoiding accumulated pixel/rounding errors. */
export function moveRegionBoundary(layout: Partition, boundaryId: string, delta: number, clamp = false): LayoutResult {
  const issues = validatePartition(layout);
  if (issues.length) return { ok: false, issues };
  if (!Number.isFinite(delta)) return fail('Enter a finite separator position.');
  const boundary = regionBoundaries(layout).find((b) => b.id === boundaryId);
  if (!boundary) return fail('This internal separator is no longer available.');
  if (!clamp && (delta < boundary.minDelta - LAYOUT_EPSILON || delta > boundary.maxDelta + LAYOUT_EPSILON)) {
    return fail('The requested size conflicts with a locked useful dimension or a minimum size.');
  }
  const applied = Math.max(boundary.minDelta, Math.min(boundary.maxDelta, delta));
  if (applied === 0) return { ok: true, layout };
  const length = boundary.axis === 'x' ? 'width' : 'height';
  const before = new Set(boundary.beforeIds),
    after = new Set(boundary.afterIds);
  const next: Partition = {
    ...layout,
    regions: layout.regions.map((region) => {
      if (before.has(region.id))
        return { ...region, rect: { ...region.rect, [length]: region.rect[length] + applied } };
      if (after.has(region.id))
        return {
          ...region,
          rect: {
            ...region.rect,
            [boundary.axis]: region.rect[boundary.axis] + applied,
            [length]: region.rect[length] - applied
          }
        };
      return region;
    })
  };
  const errors = validatePartition(next);
  return errors.length ? { ok: false, issues: errors } : { ok: true, layout: next };
}

/** Prefer right/bottom, then left/top if that side cannot satisfy the exact useful size. */
export function setRegionUsefulSize(
  layout: Partition,
  regionId: string,
  axis: 'x' | 'y',
  target: number
): LayoutResult {
  const issues = validatePartition(layout);
  if (issues.length) return { ok: false, issues };
  const region = layout.regions.find((r) => r.id === regionId);
  if (!region || !Number.isFinite(target) || target <= 0)
    return fail('Enter a positive useful dimension for an existing region.');
  const length = axis === 'x' ? 'width' : 'height';
  const delta = target - usefulRect(region)[length];
  if (Math.abs(delta) <= LAYOUT_EPSILON) return { ok: true, layout };
  const candidates = regionBoundaries(layout)
    .filter((b) => b.axis === axis && (b.beforeIds.includes(regionId) || b.afterIds.includes(regionId)))
    .sort((a, b) => Number(b.beforeIds.includes(regionId)) - Number(a.beforeIds.includes(regionId)));
  for (const boundary of candidates) {
    const result = moveRegionBoundary(layout, boundary.id, boundary.beforeIds.includes(regionId) ? delta : -delta);
    if (result.ok) return result;
  }
  return fail(
    candidates.length
      ? 'The requested useful dimension cannot fit without changing a locked dimension or a minimum size.'
      : 'This dimension spans the opening. Change the opening size or add a division first.'
  );
}
