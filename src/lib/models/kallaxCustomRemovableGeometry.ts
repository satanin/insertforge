import type { Partition } from '$lib/layout/partition';
import type { BasicBox } from './kallaxCustomBasic3d';
import { planRemovableDividers, REMOVABLE_DIVIDER as R } from './kallaxCustomRemovablePlan';

/** Use coordinates, seated on the groove floor. No print rotations or new content reserves. */
export function removableDividerGeometry(layout: Partition, content: BasicBox, nominal: number, height: number) {
  const plan = planRemovableDividers(layout, nominal),
    cuts: BasicBox[] = [];
  const panels = plan.map((p) => {
    const along = p.normal === 'x' ? content.depth : content.width;
    const origin = p.normal === 'x' ? content.y : content.x;
    const startWall = p.start < 1e-6,
      endWall = p.end > along - 1e-6;
    const low = origin + p.start - (startWall ? R.slotDepth - R.clearance : nominal / 2);
    const high = origin + p.end + (endWall ? R.slotDepth - R.clearance : nominal / 2);
    const position = (p.normal === 'x' ? content.x : content.y) + p.position;
    const bottom = content.z - R.slotDepth,
      top = content.z + height - R.clearance,
      mid = (bottom + top) / 2;
    const thickness = nominal - 2 * R.clearance;
    const outer: BasicBox =
      p.normal === 'x'
        ? { x: position - thickness / 2, y: low, z: bottom, width: thickness, depth: high - low, height: top - bottom }
        : { x: low, y: position - thickness / 2, z: bottom, width: high - low, depth: thickness, height: top - bottom };
    const strip = (a: number, b: number, z: number, h: number): BasicBox =>
      p.normal === 'x'
        ? { x: position - nominal / 2, y: a, z, width: nominal, depth: b - a, height: h }
        : { x: a, y: position - nominal / 2, z, width: b - a, depth: nominal, height: h };
    cuts.push(
      strip(
        origin + p.start - (startWall ? R.slotDepth : nominal / 2),
        origin + p.end + (endWall ? R.slotDepth : nominal / 2),
        bottom,
        R.slotDepth + 0.01
      )
    );
    if (startWall) cuts.push(strip(origin - R.slotDepth, origin + 0.01, bottom, content.height + R.slotDepth + 0.01));
    if (endWall)
      cuts.push(
        strip(origin + along - 0.01, origin + along + R.slotDepth, bottom, content.height + R.slotDepth + 0.01)
      );
    const notches: BasicBox[] = p.notches.map((n) => {
      const z = p.normal === 'x' ? mid - R.clearance / 2 : bottom - 0.1;
      const highZ = p.normal === 'x' ? top + 0.1 : mid + R.clearance / 2;
      const at = origin + n;
      return p.normal === 'x'
        ? { x: outer.x - 0.1, y: at - nominal / 2, z, width: thickness + 0.2, depth: nominal, height: highZ - z }
        : { x: at - nominal / 2, y: outer.y - 0.1, z, width: nominal, depth: thickness + 0.2, height: highZ - z };
    });
    return { normal: p.normal, outer, notches };
  });
  return { cuts, panels };
}
