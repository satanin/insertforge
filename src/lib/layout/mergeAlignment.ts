import { moveRegionBoundary, regionBoundaries } from './boundaries';
import { mergeRegions, type Constraints, type Insets, type Partition } from './partition';

export const MERGE_ALIGNMENT_THRESHOLD_MM = 5;
/** A repair candidate, never a relaxation of the rectangular partition checks. */
export function proposeMergeAlignment(
  layout: Partition,
  ids: string[],
  replacement: { id: string; insets: Insets; constraints?: Constraints }
) {
  if (mergeRegions(layout, ids, replacement).ok) return null;
  const boundaries = regionBoundaries(layout).filter((b) => {
    const adjacent = [...b.beforeIds, ...b.afterIds];
    return adjacent.some((id) => ids.includes(id)) && adjacent.some((id) => !ids.includes(id));
  });
  const candidates = [];
  for (const boundary of boundaries) {
    for (const target of boundaries) {
      const delta = target.position - boundary.position;
      // Strictly below the UI threshold; geometric and fit tolerances remain unchanged.
      if (target.axis !== boundary.axis || Math.abs(delta) < 1e-6 || Math.abs(delta) >= MERGE_ALIGNMENT_THRESHOLD_MM)
        continue;
      const moved = moveRegionBoundary(layout, boundary.id, delta);
      if (!moved.ok) continue;
      const merged = mergeRegions(moved.layout, ids, replacement);
      if (!merged.ok) continue;
      candidates.push({
        layout: merged.layout,
        axis: boundary.axis,
        delta,
        position: boundary.position,
        target: target.position,
        affectedIds: [...new Set([...boundary.beforeIds, ...boundary.afterIds])],
        cost: Math.abs(delta) * (boundary.end - boundary.start)
      });
    }
  }
  return candidates.sort((a, b) => a.cost - b.cost || Math.abs(a.delta) - Math.abs(b.delta))[0] ?? null;
}
