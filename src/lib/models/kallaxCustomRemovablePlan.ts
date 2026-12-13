import type { Partition } from '$lib/layout/partition';

export const REMOVABLE_DIVIDER = {
  clearance: 0.2,
  slotDepth: 0.8,
  minimumBacking: 1.2,
  minimumHeight: 6,
  minimumThickness: 2,
  minimumBridge: 2
} as const;
export interface RemovablePanel {
  normal: 'x' | 'y';
  position: number;
  start: number;
  end: number;
  notches: number[];
}
const EPS = 1e-6;
/** Complete straight strips, independent of the order/IDs of the rectangular cells. */
export function planRemovableDividers(layout: Partition, thickness: number): RemovablePanel[] {
  const raw: RemovablePanel[] = [];
  for (let i = 0; i < layout.regions.length; i++)
    for (let j = i + 1; j < layout.regions.length; j++) {
      const a = layout.regions[i].rect,
        b = layout.regions[j].rect;
      if (Math.abs(a.x + a.width - b.x) < EPS || Math.abs(b.x + b.width - a.x) < EPS) {
        const start = Math.max(a.y, b.y),
          end = Math.min(a.y + a.height, b.y + b.height);
        if (end - start > EPS) raw.push({ normal: 'x', position: Math.max(a.x, b.x), start, end, notches: [] });
      }
      if (Math.abs(a.y + a.height - b.y) < EPS || Math.abs(b.y + b.height - a.y) < EPS) {
        const start = Math.max(a.x, b.x),
          end = Math.min(a.x + a.width, b.x + b.width);
        if (end - start > EPS) raw.push({ normal: 'y', position: Math.max(a.y, b.y), start, end, notches: [] });
      }
    }
  raw.sort((a, b) => a.normal.localeCompare(b.normal) || a.position - b.position || a.start - b.start);
  const panels: RemovablePanel[] = [];
  for (const segment of raw) {
    const last = panels.at(-1);
    if (
      last &&
      last.normal === segment.normal &&
      Math.abs(last.position - segment.position) < EPS &&
      segment.start <= last.end + EPS
    )
      last.end = Math.max(last.end, segment.end);
    else panels.push({ ...segment });
  }
  for (const a of panels.filter((p) => p.normal === 'x'))
    for (const b of panels.filter((p) => p.normal === 'y')) {
      if (
        b.position >= a.start - EPS &&
        b.position <= a.end + EPS &&
        a.position >= b.start - EPS &&
        a.position <= b.end + EPS
      ) {
        a.notches.push(b.position);
        b.notches.push(a.position);
      }
    }
  for (const panel of panels) {
    const length = panel.normal === 'x' ? layout.height : layout.width;
    const across = panel.normal === 'x' ? layout.width : layout.height;
    if (
      Math.min(panel.position - thickness / 2, across - panel.position - thickness / 2) <
      REMOVABLE_DIVIDER.minimumBridge - EPS
    )
      throw new Error('Divider slots are too close to an outer corner. Widen the adjacent compartments.');
    panel.notches = [...new Set(panel.notches)].sort((a, b) => a - b);
    if (panel.end - panel.start < Math.max(10, thickness + 4) - EPS)
      throw new Error('Removable divider is too short. Enlarge the adjacent compartments.');
    for (const end of [panel.start, panel.end])
      if (end > EPS && end < length - EPS && !panel.notches.some((n) => Math.abs(n - end) < EPS))
        throw new Error('A removable divider has an unsupported end. Reconfigure its junction.');
    const internal = panel.notches.filter((n) => n > panel.start + EPS && n < panel.end - EPS);
    if (
      internal.some(
        (n) => Math.min(n - panel.start, panel.end - n) < thickness / 2 + REMOVABLE_DIVIDER.minimumBridge - EPS
      ) ||
      panel.notches.some(
        (n, i) => i > 0 && n - panel.notches[i - 1] < thickness + REMOVABLE_DIVIDER.minimumBridge - EPS
      )
    )
      throw new Error('Divider slots leave too little material between junctions. Widen the adjacent compartments.');
  }
  for (let i = 0; i < panels.length; i++)
    for (const b of panels.slice(i + 1)) {
      const a = panels[i];
      if (
        a.normal === b.normal &&
        Math.min(a.end, b.end) - Math.max(a.start, b.start) > EPS &&
        Math.abs(a.position - b.position) < thickness + REMOVABLE_DIVIDER.minimumBridge - EPS
      )
        throw new Error('Parallel divider slots leave too little wall material. Widen the compartment between them.');
    }
  return panels;
}
