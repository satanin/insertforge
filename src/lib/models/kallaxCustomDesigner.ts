import {
  createPartition,
  validatePartition,
  type Constraints,
  type Insets,
  type Partition,
  type Rect
} from '$lib/layout/partition';
import { KALLAX_REFERENCE } from './shelfReference';

export const KALLAX_CUSTOM_WORKSPACE_NAME = 'Kallax Custom Designer';
export interface KallaxCustomDesigner {
  version: 1;
  depth: number;
  wallThickness: number;
  layout: Partition;
}
export const wallInsets = (wall: number): Insets => ({ left: wall, right: wall, top: wall, bottom: wall });
export function createCustomDesigner(): KallaxCustomDesigner {
  // Same nominal opening reference and 3.6 mm trial shell wall as Modular Drawers.
  const result = createPartition(KALLAX_REFERENCE.width, KALLAX_REFERENCE.height, 'shell-1', wallInsets(3.6));
  if (!result.ok) throw new Error(result.issues[0].message);
  return { version: 1, depth: KALLAX_REFERENCE.depth, wallThickness: 3.6, layout: result.layout };
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Custom Designer object.');
  return value as Record<string, unknown>;
}
function number(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Error('Custom Designer dimensions must be finite numbers.');
  return value;
}
function id(value: unknown): string {
  if (typeof value !== 'string' || !value || value.length > 200) throw new Error('Invalid Custom Designer region ID.');
  return value;
}
function rect(value: unknown): Rect {
  const r = object(value);
  return { x: number(r.x), y: number(r.y), width: number(r.width), height: number(r.height) };
}
function insets(value: unknown): Insets {
  const i = object(value);
  return { left: number(i.left), right: number(i.right), top: number(i.top), bottom: number(i.bottom) };
}
/** Strict bounded decoder: never feed untrusted JSON directly to the typed geometry validator. */
export function parseCustomDesigner(value: unknown): KallaxCustomDesigner {
  const data = object(value);
  if (data.version !== 1) throw new Error('Unsupported Custom Designer version.');
  const depth = number(data.depth),
    wallThickness = number(data.wallThickness),
    source = object(data.layout);
  if (depth <= 0 || depth > 10000 || wallThickness <= 0 || wallThickness > 100)
    throw new Error('Invalid depth or shell wall thickness.');
  if (
    !Array.isArray(source.regions) ||
    !source.regions.length ||
    source.regions.length > 500 ||
    !Array.isArray(source.separators) ||
    source.separators.length !== 0
  ) {
    throw new Error('This version supports 1–500 independent shells, with no shared separator bands.');
  }
  const layout: Partition = {
    width: number(source.width),
    height: number(source.height),
    separators: [],
    regions: source.regions.map((value) => {
      const r = object(value),
        rawConstraints = object(r.constraints),
        constraints: Constraints = {};
      for (const key of ['minUsefulWidth', 'minUsefulHeight', 'lockedUsefulWidth', 'lockedUsefulHeight'] as const) {
        if (rawConstraints[key] !== undefined) constraints[key] = number(rawConstraints[key]);
      }
      const reserves = insets(r.insets);
      if (Object.values(reserves).some((n) => n !== wallThickness))
        throw new Error('Shell wall reserves must match the common wall thickness.');
      return { id: id(r.id), rect: rect(r.rect), insets: reserves, constraints };
    })
  };
  if (layout.width > 10000 || layout.height > 10000) throw new Error('The opening dimensions are too large.');
  const issues = validatePartition(layout);
  if (issues.length) throw new Error(issues[0].message);
  return { version: 1, depth, wallThickness, layout };
}

/** Explicit opening edit: keep proportions and wall thickness; locks can reject the edit. */
export function resizeCustomDesigner(data: KallaxCustomDesigner, width: number, height: number): KallaxCustomDesigner {
  return parseCustomDesigner({
    ...data,
    layout: {
      ...data.layout,
      width,
      height,
      regions: data.layout.regions.map((r) => ({
        ...r,
        rect: {
          x: (r.rect.x * width) / data.layout.width,
          y: (r.rect.y * height) / data.layout.height,
          width: (r.rect.width * width) / data.layout.width,
          height: (r.rect.height * height) / data.layout.height
        }
      }))
    }
  });
}
