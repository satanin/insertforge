/** Pure 2D partitions in millimetres. No renderer or manufacturing dependencies. */
export const LAYOUT_EPSILON = 1e-6;
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export interface Constraints {
  minUsefulWidth?: number;
  minUsefulHeight?: number;
  lockedUsefulWidth?: number;
  lockedUsefulHeight?: number;
}
export interface Region {
  id: string;
  rect: Rect;
  insets: Insets;
  constraints: Constraints;
}
export interface Separator {
  id: string;
  rect: Rect;
  axis: 'x' | 'y';
}
/** Regions and separator bands tile the entire domain, including reserved walls. */
export interface Partition {
  width: number;
  height: number;
  regions: Region[];
  separators: Separator[];
}
export interface LayoutIssue {
  code: 'dimensions' | 'id' | 'overlap' | 'coverage' | 'minimum' | 'locked' | 'selection';
  message: string;
  id?: string;
}
export type LayoutResult = { ok: true; layout: Partition } | { ok: false; issues: LayoutIssue[] };
export const emptyInsets = (): Insets => ({ left: 0, right: 0, top: 0, bottom: 0 });
const finite = (n: number) => Number.isFinite(n);
const positive = (n: number) => finite(n) && n > LAYOUT_EPSILON;
const close = (a: number, b: number) => Math.abs(a - b) <= LAYOUT_EPSILON;
const area = (r: Rect) => r.width * r.height;
const right = (r: Rect) => r.x + r.width;
const bottom = (r: Rect) => r.y + r.height;
function intersection(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x),
    y = Math.max(a.y, b.y);
  const width = Math.min(right(a), right(b)) - x;
  const height = Math.min(bottom(a), bottom(b)) - y;
  return width > LAYOUT_EPSILON && height > LAYOUT_EPSILON ? { x, y, width, height } : null;
}
function failure(code: LayoutIssue['code'], message: string, id?: string): LayoutResult {
  return { ok: false, issues: [{ code, message, ...(id ? { id } : {}) }] };
}
export function usefulRect(region: Region): Rect {
  const { rect: r, insets: i } = region;
  return { x: r.x + i.left, y: r.y + i.top, width: r.width - i.left - i.right, height: r.height - i.top - i.bottom };
}

/** Validates typed engine input. Untrusted JSON needs a separate structural decoder. */
export function validatePartition(layout: Partition): LayoutIssue[] {
  const issues: LayoutIssue[] = [];
  if (!positive(layout.width) || !positive(layout.height) || !finite(layout.width * layout.height)) {
    return [{ code: 'dimensions', message: 'Layout dimensions must be finite and positive.' }];
  }
  const all = [...layout.regions, ...layout.separators];
  const ids = new Set<string>();
  for (const item of all) {
    if (!item.id || ids.has(item.id))
      issues.push({ code: 'id', id: item.id, message: 'Every region and separator needs a unique ID.' });
    ids.add(item.id);
    const r = item.rect;
    if (
      ![r.x, r.y, r.width, r.height, right(r), bottom(r)].every(finite) ||
      !positive(r.width) ||
      !positive(r.height) ||
      r.x < -LAYOUT_EPSILON ||
      r.y < -LAYOUT_EPSILON ||
      right(r) > layout.width + LAYOUT_EPSILON ||
      bottom(r) > layout.height + LAYOUT_EPSILON
    ) {
      issues.push({ code: 'dimensions', id: item.id, message: 'Regions and separators must fit within the layout.' });
    }
  }
  if (issues.length) return issues;
  for (let a = 0; a < all.length; a++) {
    for (let b = a + 1; b < all.length; b++) {
      if (intersection(all[a].rect, all[b].rect))
        issues.push({ code: 'overlap', id: all[b].id, message: 'Regions and separator bands cannot overlap.' });
    }
  }
  // Area tolerance is derived from a linear tolerance and domain perimeter.
  const areaTolerance = LAYOUT_EPSILON * 2 * (layout.width + layout.height);
  if (Math.abs(all.reduce((sum, item) => sum + area(item.rect), 0) - layout.width * layout.height) > areaTolerance) {
    issues.push({ code: 'coverage', message: 'Regions and separator bands must cover the available space.' });
  }
  for (const region of layout.regions) {
    const i = region.insets,
      c = region.constraints,
      u = usefulRect(region);
    if (
      ![i.left, i.right, i.top, i.bottom].every((n) => finite(n) && n >= 0) ||
      !positive(u.width) ||
      !positive(u.height)
    ) {
      issues.push({
        code: 'dimensions',
        id: region.id,
        message: 'Wall reserves must leave positive useful dimensions.'
      });
      continue;
    }
    for (const [value, minimum, locked] of [
      [u.width, c.minUsefulWidth, c.lockedUsefulWidth],
      [u.height, c.minUsefulHeight, c.lockedUsefulHeight]
    ] as const) {
      if (minimum !== undefined && (!positive(minimum) || value + LAYOUT_EPSILON < minimum)) {
        issues.push({ code: 'minimum', id: region.id, message: 'The useful dimension is below its minimum.' });
      }
      if (locked !== undefined && (!positive(locked) || !close(value, locked))) {
        issues.push({ code: 'locked', id: region.id, message: 'The locked useful dimension must remain unchanged.' });
      }
    }
  }
  return issues;
}
function checked(layout: Partition): LayoutResult {
  const issues = validatePartition(layout);
  return issues.length ? { ok: false, issues } : { ok: true, layout };
}
export function createPartition(width: number, height: number, id: string, insets = emptyInsets()): LayoutResult {
  return checked({
    width,
    height,
    regions: [{ id, rect: { x: 0, y: 0, width, height }, insets: { ...insets }, constraints: {} }],
    separators: []
  });
}

export interface SplitRequest {
  regionId: string;
  axis: 'x' | 'y';
  gap: number;
  /** Fraction of the space remaining after reserving the separator. Defaults to 1/2. */
  ratio?: number;
  firstId: string;
  secondId: string;
  separatorId: string;
  /** Context adapter explicitly supplies each child's wall reserves and constraints. */
  first?: { insets?: Insets; constraints?: Constraints };
  second?: { insets?: Insets; constraints?: Constraints };
}
export function splitRegion(layout: Partition, request: SplitRequest): LayoutResult {
  const errors = validatePartition(layout);
  if (errors.length) return { ok: false, issues: errors };
  const parent = layout.regions.find((r) => r.id === request.regionId);
  if (!parent) return failure('selection', 'Select an existing region to divide.');
  if (hasLock(parent)) return failure('locked', 'Unlock the region before replacing it with new regions.', parent.id);
  const { axis, gap } = request,
    ratio = request.ratio ?? 0.5;
  if (!finite(gap) || gap < 0 || !finite(ratio) || ratio <= 0 || ratio >= 1)
    return failure('dimensions', 'The separator and split position are invalid.');
  const key = axis === 'x' ? 'width' : 'height';
  const start = axis === 'x' ? 'x' : 'y';
  const available = parent.rect[key] - gap;
  const firstLength = available * ratio;
  const secondLength = available - firstLength;
  if (!positive(firstLength) || !positive(secondLength) || (gap > 0 && !positive(gap)))
    return failure('dimensions', 'There is not enough space for this division.');
  const firstRect = { ...parent.rect, [key]: firstLength };
  const secondRect = { ...parent.rect, [start]: parent.rect[start] + firstLength + gap, [key]: secondLength };
  const child = (id: string, rect: Rect, options: SplitRequest['first']): Region => ({
    id,
    rect,
    insets: { ...(options?.insets ?? parent.insets) },
    constraints: {
      minUsefulWidth: parent.constraints.minUsefulWidth,
      minUsefulHeight: parent.constraints.minUsefulHeight,
      ...options?.constraints
    }
  });
  return checked({
    ...layout,
    regions: layout.regions
      .filter((r) => r.id !== parent.id)
      .concat([child(request.firstId, firstRect, request.first), child(request.secondId, secondRect, request.second)]),
    separators:
      gap === 0
        ? [...layout.separators]
        : [
            ...layout.separators,
            {
              id: request.separatorId,
              axis,
              rect: { ...parent.rect, [start]: parent.rect[start] + firstLength, [key]: gap }
            }
          ]
  });
}
function hasLock(r: Region): boolean {
  return r.constraints.lockedUsefulWidth !== undefined || r.constraints.lockedUsefulHeight !== undefined;
}

/** Updates only this region's reserves/constraints. Never grows the outer envelope. */
export function configureRegion(
  layout: Partition,
  id: string,
  changes: { insets?: Insets; constraints?: Constraints }
): LayoutResult {
  const errors = validatePartition(layout);
  if (errors.length) return { ok: false, issues: errors };
  if (!layout.regions.some((r) => r.id === id)) return failure('selection', 'Select an existing region.');
  return checked({
    ...layout,
    regions: layout.regions.map((r) =>
      r.id === id
        ? {
            ...r,
            insets: { ...(changes.insets ?? r.insets) },
            constraints: { ...r.constraints, ...changes.constraints }
          }
        : r
    )
  });
}

/** Rectangle difference, used to retain the exterior segments of a removed separator. */
function subtractRect(source: Rect, cut: Rect): Rect[] {
  const hit = intersection(source, cut);
  if (!hit) return [source];
  return [
    { x: source.x, y: source.y, width: source.width, height: hit.y - source.y },
    { x: source.x, y: bottom(hit), width: source.width, height: bottom(source) - bottom(hit) },
    { x: source.x, y: hit.y, width: hit.x - source.x, height: hit.height },
    { x: right(hit), y: hit.y, width: right(source) - right(hit), height: hit.height }
  ].filter((r) => positive(r.width) && positive(r.height));
}

/** Merge any rectangular selection, independent of the order of previous splits. */
export function mergeRegions(
  layout: Partition,
  regionIds: string[],
  replacement: { id: string; insets: Insets; constraints?: Constraints }
): LayoutResult {
  const errors = validatePartition(layout);
  if (errors.length) return { ok: false, issues: errors };
  const ids = new Set(regionIds);
  const selected = layout.regions.filter((r) => ids.has(r.id));
  if (ids.size < 2 || ids.size !== regionIds.length || selected.length !== ids.size)
    return failure('selection', 'Select at least two distinct existing regions.');
  if (selected.some(hasLock))
    return failure('locked', 'Unlock selected regions before replacing them with a merged region.');
  const x = Math.min(...selected.map((r) => r.rect.x)),
    y = Math.min(...selected.map((r) => r.rect.y));
  const bounds = {
    x,
    y,
    width: Math.max(...selected.map((r) => right(r.rect))) - x,
    height: Math.max(...selected.map((r) => bottom(r.rect))) - y
  };
  const remaining = layout.regions.filter((r) => !ids.has(r.id));
  if (remaining.some((r) => intersection(r.rect, bounds)))
    return failure('selection', 'The selected regions must form a rectangle without including other regions.');
  const separators = layout.separators.flatMap((s) => {
    if (!intersection(s.rect, bounds)) return [s];
    return subtractRect(s.rect, bounds).map((rect, index) => ({ ...s, id: `${s.id}/remainder-${index}`, rect }));
  });
  return checked({
    ...layout,
    regions: [
      ...remaining,
      {
        id: replacement.id,
        rect: bounds,
        insets: { ...replacement.insets },
        constraints: { ...replacement.constraints }
      }
    ],
    separators
  });
}
