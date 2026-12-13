import {
  createPartition,
  usefulRect,
  validatePartition,
  type Constraints,
  type Insets,
  type Partition,
  type Rect
} from '$lib/layout/partition';
import { planRemovableDividers, REMOVABLE_DIVIDER } from './kallaxCustomRemovablePlan';
import { KALLAX_REFERENCE } from './shelfReference';

export const KALLAX_CUSTOM_WORKSPACE_NAME = 'Kallax Custom Designer';
export interface KallaxCustomDesigner {
  version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  drawerFronts?: {
    defaultMode: DrawerFrontMode;
    overrides: { levelId: string; regionId: string; mode: DrawerFrontMode }[];
  };
  emptyShellIds?: string[];
  manufacturing?: CustomPrintVolume;
  depth: number;
  wallThickness: number;
  layout: Partition;
  interiors?: { options: InteriorOptions; levels: InteriorLevel[] };
  overrides?: { shells: ShellOverride[]; drawers: DrawerOverride[] };
}
export interface CustomPrintVolume {
  bedWidth: number;
  bedDepth: number;
  buildHeight: number;
  margin: number;
}
export type DrawerFrontMode = 'plain' | 'finger-opening' | 'integrated-pull' | 'top-notch';
export const CUSTOM_DRAWER_FRONT_PRESETS = {
  plain: { width: 0, minWidth: 0, minHeight: 0, projection: 0 },
  'finger-opening': { width: 42, minWidth: 58, minHeight: 26, projection: 0 },
  'top-notch': { width: 42, minWidth: 58, minHeight: 24, projection: 0 },
  'integrated-pull': { width: 34, minWidth: 58, minHeight: 32, projection: 12 }
} as const;
function parseDrawerFrontMode(value: unknown): DrawerFrontMode {
  if (value !== 'plain' && value !== 'finger-opening' && value !== 'integrated-pull' && value !== 'top-notch')
    throw new Error('Invalid drawer front mode.');
  return value;
}
export function effectiveDrawerFrontMode(
  data: KallaxCustomDesigner,
  levelId?: string,
  regionId?: string
): DrawerFrontMode {
  return (
    data.drawerFronts?.overrides.find((r) => r.levelId === levelId && r.regionId === regionId)?.mode ??
    data.drawerFronts?.defaultMode ??
    'plain'
  );
}
export function setDrawerFrontMode(
  data: KallaxCustomDesigner,
  mode: DrawerFrontMode | undefined,
  target?: { levelId: string; regionId: string }
): KallaxCustomDesigner {
  const base = setCustomPrintVolume(data, data.manufacturing);
  if (!target && mode === undefined) throw new Error('Choose a global drawer front mode.');
  const fronts = data.drawerFronts ?? { defaultMode: 'plain' as const, overrides: [] };
  return parseCustomDesigner({
    ...base,
    version: mode === 'top-notch' ? 9 : data.version >= 6 ? data.version : 6,
    drawerFronts: target
      ? {
          ...fronts,
          overrides: [
            ...fronts.overrides.filter((r) => r.levelId !== target.levelId || r.regionId !== target.regionId),
            ...(mode === undefined ? [] : [{ ...target, mode }])
          ]
        }
      : { ...fronts, defaultMode: mode }
  });
}
/** Explicit bulk fallback: preserve custom fronts and use plain exceptions only where the new default cannot fit. */
export function setCompatibleDrawerFrontMode(data: KallaxCustomDesigner, mode: DrawerFrontMode) {
  let next = setCustomPrintVolume(data, data.manufacturing);
  const overrides = [...(data.drawerFronts?.overrides ?? [])];
  const skipped: string[] = [];
  for (const [shellIndex, shell] of data.layout.regions.entries()) {
    if (data.emptyShellIds?.includes(shell.id)) continue;
    let level = childLevel(next, null, shell.id);
    const candidates = level ? level.layout.regions.filter((r) => !level!.openIds.includes(r.id)) : [shell];
    for (const [drawerIndex, region] of candidates.entries()) {
      if (level && overrides.some((o) => o.levelId === level!.id && o.regionId === region.id)) continue;
      const options = level
        ? effectiveDrawerOptions(next, level.id, region.id)
        : (next.interiors?.options ?? defaultInteriorOptions);
      const useful = usefulRect(region);
      try {
        validateDrawerFrontFit(
          mode,
          level ? useful.width + 2 * options.drawerWall : useful.width - 2 * options.clearance,
          level ? useful.height + options.drawerFloor : useful.height - 2 * options.clearance,
          options.drawerWall,
          options.drawerFloor
        );
      } catch {
        if (!level) {
          let id = `front-exception-${shell.id}`;
          while (next.interiors?.levels.some((l) => l.id === id)) id += '-1';
          next = enterInterior(next, null, shell.id, id);
          level = childLevel(next, null, shell.id)!;
        }
        overrides.push({
          levelId: level.id,
          regionId: candidates[0] === shell ? level.layout.regions[0].id : region.id,
          mode: 'plain'
        });
        skipped.push(`Shell ${shellIndex + 1} · Drawer ${drawerIndex + 1}`);
      }
    }
  }
  return {
    designer: parseCustomDesigner({
      ...next,
      version: mode === 'top-notch' ? 9 : Math.max(next.version, 6),
      drawerFronts: { defaultMode: mode, overrides }
    }),
    skipped
  };
}

/** Nominal prototype margins; rejects too-small fronts rather than shrinking the grip or content. */
function validateDrawerFrontFit(mode: DrawerFrontMode, width: number, height: number, wall: number, floor: number) {
  const preset = CUSTOM_DRAWER_FRONT_PRESETS[mode];
  if (
    mode !== 'plain' &&
    (width < preset.minWidth - 1e-6 || height < preset.minHeight - 1e-6 || wall < 2 || floor < 1.6)
  )
    throw new Error(
      `${mode}: drawer front needs at least ${preset.minWidth} × ${preset.minHeight} mm, walls 2 mm and floor 1.6 mm. Available ${width.toFixed(2)} × ${height.toFixed(2)} mm. Enlarge the drawer or choose Plain front.`
    );
}
export function parseCustomPrintVolume(value: unknown): CustomPrintVolume {
  const data = object(value);
  const result = Object.fromEntries(
    ['bedWidth', 'bedDepth', 'buildHeight', 'margin'].map((key) => [key, number(data[key])])
  ) as unknown as CustomPrintVolume;
  if (
    Object.keys(data).some((key) => !['bedWidth', 'bedDepth', 'buildHeight', 'margin'].includes(key)) ||
    [result.bedWidth, result.bedDepth, result.buildHeight].some((n) => n <= 0 || n > 10000) ||
    result.margin < 0 ||
    result.margin * 2 >= Math.min(result.bedWidth, result.bedDepth)
  )
    throw new Error('Choose a positive print volume with margins smaller than half the bed.');
  return result;
}
export function setCustomPrintVolume(data: KallaxCustomDesigner, volume?: CustomPrintVolume): KallaxCustomDesigner {
  return parseCustomDesigner({
    ...data,
    version: data.version >= 4 ? data.version : 4,
    manufacturing: volume,
    interiors: data.interiors ?? { options: { ...defaultInteriorOptions }, levels: [] },
    overrides: data.overrides ?? { shells: [], drawers: [] }
  });
}
export type ShellOptions = Pick<KallaxCustomDesigner, 'wallThickness'> & Pick<InteriorOptions, 'shelfThickness'>;
export type ShellAbsorbSide = 'left' | 'right' | 'top' | 'bottom';
/** Sides tiled by complete neighbouring rectangles can absorb the region without introducing overlaps. */
export function shellRemovalOptions(
  data: KallaxCustomDesigner,
  regionId: string
): { side: ShellAbsorbSide; ids: string[] }[] {
  const target = data.layout.regions.find((r) => r.id === regionId);
  if (!target) return [];
  const a = target.rect,
    epsilon = 1e-6;
  const choices: { side: ShellAbsorbSide; ids: string[] }[] = [];
  for (const side of ['left', 'right', 'top', 'bottom'] as const) {
    const horizontal = side === 'left' || side === 'right';
    const start = horizontal ? a.y : a.x,
      end = start + (horizontal ? a.height : a.width);
    const neighbours = data.layout.regions
      .filter((r) => {
        if (r.id === regionId) return false;
        const b = r.rect;
        const touches =
          side === 'left'
            ? Math.abs(b.x + b.width - a.x) < epsilon
            : side === 'right'
              ? Math.abs(b.x - a.x - a.width) < epsilon
              : side === 'top'
                ? Math.abs(b.y + b.height - a.y) < epsilon
                : Math.abs(b.y - a.y - a.height) < epsilon;
        const low = horizontal ? b.y : b.x,
          high = low + (horizontal ? b.height : b.width);
        return touches && low >= start - epsilon && high <= end + epsilon;
      })
      .sort((a, b) => (horizontal ? a.rect.y - b.rect.y : a.rect.x - b.rect.x));
    let cursor = start;
    const complete = neighbours.every((r) => {
      const low = horizontal ? r.rect.y : r.rect.x;
      if (Math.abs(low - cursor) > epsilon) return false;
      cursor = low + (horizontal ? r.rect.height : r.rect.width);
      return true;
    });
    if (complete && Math.abs(cursor - end) < epsilon) choices.push({ side, ids: neighbours.map((r) => r.id) });
  }
  return choices.sort((a, b) => a.ids.length - b.ids.length);
}

/** Remove the region and its owned content; surviving neighbours retain IDs/options and fill its full area. */
export function deleteShell(
  data: KallaxCustomDesigner,
  regionId: string,
  side?: ShellAbsorbSide
): KallaxCustomDesigner {
  const target = data.layout.regions.find((r) => r.id === regionId);
  if (!target) throw new Error('Shell region not found.');
  if (data.layout.regions.length === 1) throw new Error('The last shell region cannot be deleted.');
  const choices = shellRemovalOptions(data, regionId).filter((choice) => !side || choice.side === side);
  if (!choices.length)
    throw new Error(
      'No adjacent side can fill this region while keeping rectangular shells. Reconfigure its boundaries first.'
    );
  const removedLevels = new Set(
    data.interiors?.levels.filter((l) => l.parentLevelId === null && l.parentRegionId === regionId).map((l) => l.id)
  );
  let changed = true;
  while (changed) {
    changed = false;
    for (const level of data.interiors?.levels ?? []) {
      if (level.parentLevelId && removedLevels.has(level.parentLevelId) && !removedLevels.has(level.id)) {
        removedLevels.add(level.id);
        changed = true;
      }
    }
  }
  let failure: unknown;
  for (const choice of choices) {
    const a = target.rect;
    try {
      return reflowInteriors({
        ...data,
        layout: {
          ...data.layout,
          regions: data.layout.regions
            .filter((r) => r.id !== regionId)
            .map((r) => {
              if (!choice.ids.includes(r.id)) return r;
              const b = r.rect;
              return {
                ...r,
                rect:
                  choice.side === 'left'
                    ? { ...b, width: b.width + a.width }
                    : choice.side === 'right'
                      ? { ...b, x: a.x, width: b.width + a.width }
                      : choice.side === 'top'
                        ? { ...b, height: b.height + a.height }
                        : { ...b, y: a.y, height: b.height + a.height }
              };
            })
        },
        ...(data.emptyShellIds
          ? { emptyShellIds: data.emptyShellIds.filter((id) => id !== regionId && !choice.ids.includes(id)) }
          : {}),
        ...(data.drawerFronts
          ? {
              drawerFronts: {
                ...data.drawerFronts,
                overrides: data.drawerFronts.overrides.filter((r) => !removedLevels.has(r.levelId))
              }
            }
          : {}),
        ...(data.interiors
          ? { interiors: { ...data.interiors, levels: data.interiors.levels.filter((l) => !removedLevels.has(l.id)) } }
          : {}),
        ...(data.overrides
          ? {
              overrides: {
                shells: data.overrides.shells.filter((r) => r.regionId !== regionId),
                drawers: data.overrides.drawers.filter((r) => !removedLevels.has(r.levelId))
              }
            }
          : {})
      });
    } catch (e) {
      failure = e;
    }
  }
  throw new Error(
    `Adjacent shells cannot absorb this space: ${failure instanceof Error ? failure.message : 'check useful size locks and interior layouts.'}`
  );
}
/** Retain the allocated region and its settings so restoration is lossless. */
export function setShellEmpty(data: KallaxCustomDesigner, regionId: string, empty: boolean): KallaxCustomDesigner {
  if (!data.layout.regions.some((r) => r.id === regionId)) throw new Error('Shell region not found.');
  const base = setCustomPrintVolume(data, data.manufacturing);
  return parseCustomDesigner({
    ...base,
    version: data.version >= 5 ? data.version : 5,
    emptyShellIds: empty
      ? [...new Set([...(data.emptyShellIds ?? []), regionId])]
      : (data.emptyShellIds ?? []).filter((id) => id !== regionId)
  });
}
export type DrawerOptions = Pick<InteriorOptions, 'drawerWall' | 'drawerFloor' | 'clearance' | 'dividerThickness'>;
export type ShellOverride = { regionId: string } & Partial<ShellOptions>;
export type DrawerOverride = { levelId: string; regionId: string } & Partial<DrawerOptions>;
const shellKeys = ['wallThickness', 'shelfThickness'] as const;
const drawerKeys = ['drawerWall', 'drawerFloor', 'clearance', 'dividerThickness'] as const;
export function effectiveShellOptions(data: KallaxCustomDesigner, regionId: string): ShellOptions {
  const override = data.overrides?.shells.find((r) => r.regionId === regionId);
  return {
    wallThickness: override?.wallThickness ?? data.wallThickness,
    shelfThickness:
      override?.shelfThickness ?? data.interiors?.options.shelfThickness ?? defaultInteriorOptions.shelfThickness
  };
}
export function effectiveDrawerOptions(data: KallaxCustomDesigner, levelId: string, regionId: string): DrawerOptions {
  const global = data.interiors?.options ?? defaultInteriorOptions;
  const override = data.overrides?.drawers.find((r) => r.levelId === levelId && r.regionId === regionId);
  return Object.fromEntries(drawerKeys.map((key) => [key, override?.[key] ?? global[key]])) as DrawerOptions;
}
function parseOverrides(value: unknown): NonNullable<KallaxCustomDesigner['overrides']> {
  const raw = object(value);
  if (!Array.isArray(raw.shells) || raw.shells.length > 500 || !Array.isArray(raw.drawers) || raw.drawers.length > 1500)
    throw new Error('Invalid individual settings.');
  function values(value: unknown, keys: readonly string[], identity: readonly string[]) {
    const row = object(value);
    if (Object.keys(row).some((key) => ![...keys, ...identity].includes(key)))
      throw new Error('Unsupported individual option. Depth must remain common.');
    const fields: Record<string, number> = {};
    for (const key of keys)
      if (row[key] !== undefined) {
        const n = number(row[key]);
        if (n < (key === 'clearance' ? 0 : 0.1) || n > 100)
          throw new Error('Invalid individual thickness or clearance.');
        fields[key] = n;
      }
    if (!Object.keys(fields).length) throw new Error('Empty individual settings are not allowed.');
    return { row, fields };
  }
  const shells = raw.shells.map((value) => {
    const { row, fields } = values(value, shellKeys, ['regionId']);
    return { regionId: id(row.regionId), ...fields };
  });
  const drawers = raw.drawers.map((value) => {
    const { row, fields } = values(value, drawerKeys, ['regionId', 'levelId']);
    return { regionId: id(row.regionId), levelId: id(row.levelId), ...fields };
  });
  if (
    new Set(shells.map((r) => r.regionId)).size !== shells.length ||
    new Set(drawers.map((r) => JSON.stringify([r.levelId, r.regionId]))).size !== drawers.length
  )
    throw new Error('Duplicate individual settings.');
  return { shells, drawers };
}
export interface InteriorOptions {
  shelfThickness: number;
  drawerWall: number;
  drawerFloor: number;
  clearance: number;
  dividerThickness: number;
}
export interface InteriorLevel {
  id: string;
  kind: 'drawers' | 'compartments';
  parentLevelId: string | null;
  parentRegionId: string;
  layout: Partition;
  openIds: string[];
  dividerHeight?: number;
  dividerMode?: 'fixed' | 'removable';
}
export const MIN_CUSTOM_DIVIDER_HEIGHT = 2;
export function compartmentUsefulHeight(data: KallaxCustomDesigner, levelId: string): number {
  const level = data.interiors?.levels.find((l) => l.id === levelId);
  const parent = data.interiors?.levels.find((l) => l.id === level?.parentLevelId);
  const drawer = parent?.layout.regions.find((r) => r.id === level?.parentRegionId);
  if (level?.kind !== 'compartments' || parent?.kind !== 'drawers' || !drawer)
    throw new Error('Select a drawer compartment layout to set divider height.');
  return usefulRect(drawer).height;
}
export function setCompartmentDividerHeight(
  data: KallaxCustomDesigner,
  levelId: string,
  height?: number
): KallaxCustomDesigner {
  const level = data.interiors?.levels.find((l) => l.id === levelId);
  if (level?.kind !== 'compartments') throw new Error('Divider height belongs to a compartment layout.');
  if (level.dividerHeight === height) return data;
  const base = setCustomPrintVolume(data, data.manufacturing);
  return parseCustomDesigner({
    ...base,
    version: data.version >= 7 ? data.version : 7,
    interiors: {
      ...base.interiors!,
      levels: base.interiors!.levels.map((l) => (l.id === levelId ? { ...l, dividerHeight: height } : l))
    }
  });
}
export function setCompartmentDividerMode(
  data: KallaxCustomDesigner,
  levelId: string,
  mode: 'fixed' | 'removable'
): KallaxCustomDesigner {
  const level = data.interiors?.levels.find((l) => l.id === levelId);
  if (level?.kind !== 'compartments') throw new Error('Divider type belongs to a compartment layout.');
  if ((level.dividerMode ?? 'fixed') === mode) return data;
  const base = setCustomPrintVolume(data, data.manufacturing);
  return parseCustomDesigner({
    ...base,
    version: Math.max(data.version, 8),
    interiors: {
      ...base.interiors!,
      levels: base.interiors!.levels.map((l) =>
        l.id === levelId ? { ...l, dividerMode: mode === 'fixed' ? undefined : mode } : l
      )
    }
  });
}
// Drawer walls/floor/clearance match the existing Shelf defaults; divider is a 2D trial.
export const defaultInteriorOptions: InteriorOptions = {
  shelfThickness: 3.6,
  drawerWall: 2,
  drawerFloor: 2,
  clearance: 0.5,
  dividerThickness: 2
};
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
  if (
    data.version !== 1 &&
    data.version !== 2 &&
    data.version !== 3 &&
    data.version !== 4 &&
    data.version !== 5 &&
    data.version !== 6 &&
    data.version !== 7 &&
    data.version !== 8 &&
    data.version !== 9
  )
    throw new Error('Unsupported Custom Designer version.');
  if (data.version < 3 && data.overrides !== undefined)
    throw new Error('Individual settings require document version 3.');
  const overrides = data.version >= 3 ? parseOverrides(data.overrides) : undefined;
  if (data.manufacturing !== undefined && data.version < 4) throw new Error('Print setup requires document version 4.');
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
      const effectiveWall = overrides?.shells.find((row) => row.regionId === r.id)?.wallThickness ?? wallThickness;
      if (Object.values(reserves).some((n) => n !== effectiveWall))
        throw new Error('Shell wall reserves must match the effective wall thickness.');
      return { id: id(r.id), rect: rect(r.rect), insets: reserves, constraints };
    })
  };
  if (layout.width > 10000 || layout.height > 10000) throw new Error('The opening dimensions are too large.');
  const issues = validatePartition(layout);
  if (issues.length) throw new Error(issues[0].message);
  if (data.emptyShellIds !== undefined) {
    if (
      data.version < 5 ||
      !Array.isArray(data.emptyShellIds) ||
      data.emptyShellIds.some((id) => typeof id !== 'string' || !layout.regions.some((r) => r.id === id)) ||
      new Set(data.emptyShellIds).size !== data.emptyShellIds.length
    )
      throw new Error('Empty shell regions require valid unique region IDs and document version 5.');
  }
  const result: KallaxCustomDesigner = {
    version: data.version,
    depth,
    wallThickness,
    layout,
    ...(data.emptyShellIds !== undefined ? { emptyShellIds: [...(data.emptyShellIds as string[])] } : {}),
    ...(overrides ? { overrides } : {}),
    ...(data.manufacturing !== undefined ? { manufacturing: parseCustomPrintVolume(data.manufacturing) } : {})
  };
  if (overrides?.shells.some((row) => !layout.regions.some((r) => r.id === row.regionId)))
    throw new Error('Individual shell settings reference a missing region.');
  if (data.version === 1 && data.interiors !== undefined) throw new Error('Nested layouts require document version 2.');
  if (data.version >= 2) {
    const raw = object(data.interiors),
      rawOptions = object(raw.options);
    const options = Object.fromEntries(
      Object.keys(defaultInteriorOptions).map((key) => {
        const n = number(rawOptions[key]);
        if (n < (key === 'clearance' ? 0 : 0.1) || n > 100) throw new Error('Invalid interior thickness or clearance.');
        return [key, n];
      })
    ) as unknown as InteriorOptions;
    if (!Array.isArray(raw.levels) || raw.levels.length > 500) throw new Error('Invalid nested layout list.');
    let count = layout.regions.length;
    const levels: InteriorLevel[] = raw.levels.map((value) => {
      const level = object(value),
        rawLayout = object(level.layout);
      if (level.kind !== 'drawers' && level.kind !== 'compartments') throw new Error('Invalid interior level type.');
      // Bound the flat partitions before decoding; physical reserves are checked below.
      if (!Array.isArray(rawLayout.regions)) throw new Error('Invalid interior regions.');
      count += rawLayout.regions.length;
      if (count > 1500) throw new Error('Too many nested regions.');
      if (
        !rawLayout.regions.length ||
        rawLayout.regions.length > 500 ||
        !Array.isArray(rawLayout.separators) ||
        rawLayout.separators.length
      )
        throw new Error('Invalid interior partition.');
      const decoded: Partition = {
        width: number(rawLayout.width),
        height: number(rawLayout.height),
        separators: [],
        regions: rawLayout.regions.map((value) => {
          const r = object(value);
          return { id: id(r.id), rect: rect(r.rect), insets: wallInsets(0), constraints: {} };
        })
      };
      decoded.regions = rawLayout.regions.map((value, index) => {
        const region = object(value),
          c = object(region.constraints),
          constraints: Constraints = {};
        for (const key of ['minUsefulWidth', 'minUsefulHeight', 'lockedUsefulWidth', 'lockedUsefulHeight'] as const)
          if (c[key] !== undefined) constraints[key] = number(c[key]);
        return { ...decoded.regions[index], insets: insets(region.insets), constraints };
      });
      if (!Array.isArray(level.openIds) || level.openIds.length > decoded.regions.length)
        throw new Error('Invalid open regions.');
      const openIds = level.openIds.map(id);
      if (
        new Set(openIds).size !== openIds.length ||
        openIds.some((id) => !decoded.regions.some((r) => r.id === id)) ||
        (level.kind === 'compartments' && openIds.length)
      )
        throw new Error('Invalid open region references.');
      if (level.dividerHeight !== undefined && (result.version < 7 || level.kind !== 'compartments'))
        throw new Error('Custom divider height requires a compartment layout and document version 7.');
      if (
        level.dividerMode !== undefined &&
        (result.version < 8 ||
          level.kind !== 'compartments' ||
          (level.dividerMode !== 'fixed' && level.dividerMode !== 'removable'))
      )
        throw new Error('Removable dividers require a compartment layout and document version 8.');
      return {
        id: id(level.id),
        parentLevelId: level.parentLevelId === null ? null : id(level.parentLevelId),
        parentRegionId: id(level.parentRegionId),
        kind: level.kind,
        openIds,
        layout: decoded,
        ...(level.dividerHeight !== undefined ? { dividerHeight: number(level.dividerHeight) } : {}),
        ...(level.dividerMode !== undefined ? { dividerMode: level.dividerMode as 'fixed' | 'removable' } : {})
      };
    });
    result.interiors = { options, levels };
    if (
      overrides?.drawers.some(
        (row) =>
          !levels.some(
            (l) => l.id === row.levelId && l.kind === 'drawers' && l.layout.regions.some((r) => r.id === row.regionId)
          )
      )
    )
      throw new Error('Individual drawer settings reference a missing drawer.');
    validateInteriors(result);
  }
  if (data.drawerFronts !== undefined) {
    if (data.version < 6) throw new Error('Drawer fronts require document version 6.');
    const raw = object(data.drawerFronts);
    if (
      Object.keys(raw).some((key) => !['defaultMode', 'overrides'].includes(key)) ||
      !Array.isArray(raw.overrides) ||
      raw.overrides.length > 1500
    )
      throw new Error('Invalid drawer front settings.');
    const rows = raw.overrides.map((value) => {
      const row = object(value),
        levelId = id(row.levelId),
        regionId = id(row.regionId);
      if (
        Object.keys(row).some((key) => !['levelId', 'regionId', 'mode'].includes(key)) ||
        !result.interiors?.levels.some(
          (l) => l.id === levelId && l.kind === 'drawers' && l.layout.regions.some((r) => r.id === regionId)
        )
      )
        throw new Error('Drawer front references a missing drawer.');
      return { levelId, regionId, mode: parseDrawerFrontMode(row.mode) };
    });
    if (new Set(rows.map((r) => JSON.stringify([r.levelId, r.regionId]))).size !== rows.length)
      throw new Error('Duplicate drawer front setting.');
    result.drawerFronts = { defaultMode: parseDrawerFrontMode(raw.defaultMode), overrides: rows };
    if (
      result.version < 9 &&
      (result.drawerFronts.defaultMode === 'top-notch' || rows.some((row) => row.mode === 'top-notch'))
    )
      throw new Error('Top finger notch requires document version 9.');
    for (const shell of result.layout.regions) {
      if (result.emptyShellIds?.includes(shell.id)) continue;
      const level = childLevel(result, null, shell.id);
      if (level) {
        for (const region of level.layout.regions) {
          if (level.openIds.includes(region.id)) continue;
          const options = effectiveDrawerOptions(result, level.id, region.id),
            useful = usefulRect(region);
          validateDrawerFrontFit(
            effectiveDrawerFrontMode(result, level.id, region.id),
            useful.width + 2 * options.drawerWall,
            useful.height + options.drawerFloor,
            options.drawerWall,
            options.drawerFloor
          );
        }
      } else {
        const inner = usefulRect(shell),
          options = result.interiors?.options ?? defaultInteriorOptions;
        validateDrawerFrontFit(
          result.drawerFronts.defaultMode,
          inner.width - 2 * options.clearance,
          inner.height - 2 * options.clearance,
          options.drawerWall,
          options.drawerFloor
        );
      }
    }
  }
  for (const level of result.interiors?.levels ?? [])
    if (level.dividerMode === 'removable') {
      const options = effectiveDrawerOptions(result, level.parentLevelId!, level.parentRegionId);
      const height = level.dividerHeight ?? compartmentUsefulHeight(result, level.id);
      if (
        options.dividerThickness < REMOVABLE_DIVIDER.minimumThickness ||
        options.drawerWall < 2 ||
        options.drawerFloor < 2 ||
        height < REMOVABLE_DIVIDER.minimumHeight
      )
        throw new Error(
          'Removable dividers need nominal thickness 2 mm, drawer walls/floor 2 mm and height 6 mm or more.'
        );
      const panels = planRemovableDividers(level.layout, options.dividerThickness);
      if (
        ['finger-opening', 'top-notch'].includes(
          effectiveDrawerFrontMode(result, level.parentLevelId!, level.parentRegionId)
        )
      ) {
        if (
          panels.some(
            (p) =>
              p.normal === 'x' &&
              p.start < 1e-6 &&
              Math.abs(p.position - level.layout.width / 2) <
                21 + options.dividerThickness / 2 + REMOVABLE_DIVIDER.minimumBridge
          )
        )
          throw new Error(
            'A divider slot intersects or is too close to the finger opening. Move that divider or use a plain front / integrated pull.'
          );
      }
    }
  return result;
}

export const levelLayout = (data: KallaxCustomDesigner, levelId: string | null) =>
  levelId === null ? data.layout : data.interiors!.levels.find((level) => level.id === levelId)!.layout;
export function childLevel(data: KallaxCustomDesigner, parentLevelId: string | null, regionId: string) {
  return data.interiors?.levels.find(
    (level) => level.parentLevelId === parentLevelId && level.parentRegionId === regionId
  );
}
function levelDomain(data: KallaxCustomDesigner, level: InteriorLevel) {
  const parent =
    level.parentLevelId === null ? undefined : data.interiors!.levels.find((l) => l.id === level.parentLevelId);
  if (
    (level.kind === 'drawers' && level.parentLevelId !== null) ||
    (level.kind === 'compartments' && parent?.kind !== 'drawers')
  )
    throw new Error('Invalid or cyclic interior hierarchy.');
  const region = (parent?.layout ?? data.layout).regions.find((r) => r.id === level.parentRegionId);
  if (!region || parent?.openIds.includes(region.id))
    throw new Error(
      'This region contains an interior layout. Remove that interior explicitly before replacing the region.'
    );
  const useful = usefulRect(region),
    options = parent ? effectiveDrawerOptions(data, parent.id, region.id) : data.interiors!.options;
  const wall = parent ? effectiveShellOptions(data, parent.parentRegionId).wallThickness : data.wallThickness;
  return {
    width: useful.width,
    height:
      level.kind === 'drawers' ? useful.height : data.depth - wall - 2 * options.clearance - 2 * options.drawerWall
  };
}
function reserveInterior(layout: Partition, level: InteriorLevel, data: KallaxCustomDesigner): Partition {
  const compartmentOptions =
    level.kind === 'compartments'
      ? effectiveDrawerOptions(data, level.parentLevelId!, level.parentRegionId)
      : undefined;
  const half =
    level.kind === 'drawers'
      ? effectiveShellOptions(data, level.parentRegionId).shelfThickness / 2
      : compartmentOptions!.dividerThickness / 2;
  return {
    ...layout,
    regions: layout.regions.map((r) => {
      const options = compartmentOptions ?? effectiveDrawerOptions(data, level.id, r.id);
      const drawer = level.kind === 'drawers' && !level.openIds.includes(r.id);
      const horizontal = drawer ? options.clearance + options.drawerWall : 0;
      const top = drawer ? options.clearance : 0,
        bottom = drawer ? options.clearance + options.drawerFloor : 0;
      return {
        ...r,
        insets: {
          left: horizontal + (r.rect.x > 1e-6 ? half : 0),
          right: horizontal + (r.rect.x + r.rect.width < layout.width - 1e-6 ? half : 0),
          top: top + (r.rect.y > 1e-6 ? half : 0),
          bottom: bottom + (r.rect.y + r.rect.height < layout.height - 1e-6 ? half : 0)
        }
      };
    })
  };
}
function validateInteriors(data: KallaxCustomDesigner) {
  const { levels } = data.interiors!;
  if (
    new Set(levels.map((l) => l.id)).size !== levels.length ||
    new Set(levels.map((l) => JSON.stringify([l.parentLevelId, l.parentRegionId]))).size !== levels.length
  )
    throw new Error('Duplicate interior IDs or parents.');
  // Validate parents first, regardless of serialized order; depth is bounded to two.
  for (const level of [...levels].sort(
    (a, b) => Number(a.kind === 'compartments') - Number(b.kind === 'compartments')
  )) {
    const domain = levelDomain(data, level);
    if (level.dividerHeight !== undefined) {
      const maximum = compartmentUsefulHeight(data, level.id);
      if (level.dividerHeight < MIN_CUSTOM_DIVIDER_HEIGHT || level.dividerHeight > maximum + 1e-6)
        throw new Error(
          `Divider height must be between ${MIN_CUSTOM_DIVIDER_HEIGHT} and ${maximum.toFixed(2)} mm, measured above the drawer floor.`
        );
    }
    if (Math.abs(domain.width - level.layout.width) > 1e-6 || Math.abs(domain.height - level.layout.height) > 1e-6)
      throw new Error('Interior dimensions do not match the useful parent space.');
    const expected = reserveInterior(level.layout, level, data);
    for (let i = 0; i < expected.regions.length; i++)
      for (const key of ['left', 'right', 'top', 'bottom'] as const) {
        if (Math.abs(expected.regions[i].insets[key] - level.layout.regions[i].insets[key]) > 1e-6)
          throw new Error('Interior wall reserves do not match the configuration.');
      }
    const issues = validatePartition(level.layout);
    if (issues.length) throw new Error(issues[0].message);
  }
}
/** Explicit parent edits redistribute descendants proportionally, retaining all useful locks. */
export function reflowInteriors(data: KallaxCustomDesigner): KallaxCustomDesigner {
  data = {
    ...data,
    layout: {
      ...data.layout,
      regions: data.layout.regions.map((r) => ({
        ...r,
        insets: wallInsets(effectiveShellOptions(data, r.id).wallThickness)
      }))
    }
  };
  if (!data.interiors) return parseCustomDesigner(data);
  const next = { ...data, interiors: { ...data.interiors, levels: data.interiors.levels.map((l) => ({ ...l })) } };
  for (const level of [...next.interiors.levels].sort(
    (a, b) => Number(a.kind === 'compartments') - Number(b.kind === 'compartments')
  )) {
    const domain = levelDomain(next, level),
      source = level.layout;
    level.layout = reserveInterior(
      {
        ...source,
        ...domain,
        regions: source.regions.map((r) => ({
          ...r,
          rect: {
            x: domain.width === source.width ? r.rect.x : (r.rect.x * domain.width) / source.width,
            y: domain.height === source.height ? r.rect.y : (r.rect.y * domain.height) / source.height,
            width: domain.width === source.width ? r.rect.width : (r.rect.width * domain.width) / source.width,
            height: domain.height === source.height ? r.rect.height : (r.rect.height * domain.height) / source.height
          }
        }))
      },
      level,
      next
    );
  }
  return parseCustomDesigner(next);
}
export function replaceLevelLayout(
  data: KallaxCustomDesigner,
  levelId: string | null,
  layout: Partition
): KallaxCustomDesigner {
  return reflowInteriors(
    levelId === null
      ? { ...data, layout }
      : {
          ...data,
          interiors: {
            ...data.interiors!,
            levels: data.interiors!.levels.map((l) => (l.id === levelId ? { ...l, layout } : l))
          }
        }
  );
}
export function enterInterior(
  data: KallaxCustomDesigner,
  parentLevelId: string | null,
  regionId: string,
  newId: string
): KallaxCustomDesigner {
  if (parentLevelId === null && data.emptyShellIds?.includes(regionId))
    throw new Error('Restore the shell before editing its drawers.');
  if (childLevel(data, parentLevelId, regionId)) return data;
  const parent = data.interiors?.levels.find((l) => l.id === parentLevelId);
  if (parent?.kind === 'compartments') throw new Error('Compartments have no further interior level.');
  const next: KallaxCustomDesigner = {
    ...data,
    version: data.version >= 3 ? data.version : 2,
    interiors: {
      options: { ...(data.interiors?.options ?? defaultInteriorOptions) },
      levels: [...(data.interiors?.levels ?? [])]
    }
  };
  const level: InteriorLevel = {
    id: newId,
    kind: parentLevelId === null ? 'drawers' : 'compartments',
    parentLevelId,
    parentRegionId: regionId,
    openIds: [],
    layout: data.layout
  };
  const domain = levelDomain(next, level),
    created = createPartition(domain.width, domain.height, `${newId}-region`);
  if (!created.ok) throw new Error(created.issues[0].message);
  level.layout = created.layout;
  next.interiors!.levels.push(level);
  return reflowInteriors(next);
}
export function removeInterior(data: KallaxCustomDesigner, levelId: string): KallaxCustomDesigner {
  const remove = new Set([levelId]);
  for (const level of data.interiors?.levels ?? []) if (level.parentLevelId === levelId) remove.add(level.id);
  return parseCustomDesigner({
    ...data,
    ...(data.drawerFronts
      ? {
          drawerFronts: {
            ...data.drawerFronts,
            overrides: data.drawerFronts.overrides.filter((r) => !remove.has(r.levelId))
          }
        }
      : {}),
    ...(data.overrides
      ? { overrides: { ...data.overrides, drawers: data.overrides.drawers.filter((row) => !remove.has(row.levelId)) } }
      : {}),
    interiors: { ...data.interiors!, levels: data.interiors!.levels.filter((l) => !remove.has(l.id)) }
  });
}

export function setIndividualOption(
  data: KallaxCustomDesigner,
  levelId: string | null,
  regionId: string,
  key: keyof ShellOptions | keyof DrawerOptions,
  value: number | undefined
): KallaxCustomDesigner {
  const shell = levelId === null;
  const allowed: readonly string[] = shell ? shellKeys : drawerKeys;
  if (!allowed.includes(key)) throw new Error('This option does not belong to the selected scope.');
  const base = data.overrides ?? { shells: [], drawers: [] };
  const existing = shell
    ? base.shells.find((r) => r.regionId === regionId)
    : base.drawers.find((r) => r.levelId === levelId && r.regionId === regionId);
  const row: Record<string, unknown> = { ...existing, regionId, ...(shell ? {} : { levelId }) };
  if (value === undefined) delete row[key];
  else row[key] = value;
  const hasValues = Object.keys(row).some((k) => k !== 'regionId' && k !== 'levelId');
  const overrides = {
    shells: shell
      ? [...base.shells.filter((r) => r.regionId !== regionId), ...(hasValues ? [row as unknown as ShellOverride] : [])]
      : base.shells,
    drawers: shell
      ? base.drawers
      : [
          ...base.drawers.filter((r) => r.levelId !== levelId || r.regionId !== regionId),
          ...(hasValues ? [row as unknown as DrawerOverride] : [])
        ]
  };
  return reflowInteriors({
    ...data,
    version: data.version >= 4 ? data.version : 3,
    interiors: data.interiors ?? { options: { ...defaultInteriorOptions }, levels: [] },
    overrides
  });
}
/** Splits copy explicit exceptions; merging different modes/values requires an explicit reset first. */
export function inheritIndividualOptions(
  data: KallaxCustomDesigner,
  levelId: string | null,
  oldIds: string[],
  newIds: string[]
): KallaxCustomDesigner {
  if (levelId !== null && data.drawerFronts) {
    const fronts = data.drawerFronts;
    const modes = oldIds.map((id) => fronts.overrides.find((r) => r.levelId === levelId && r.regionId === id)?.mode);
    if (modes.some((mode) => mode !== modes[0]))
      throw new Error('Match drawer fronts or use global before merging these drawers.');
    data = {
      ...data,
      drawerFronts: {
        ...fronts,
        overrides: [
          ...fronts.overrides.filter((r) => r.levelId !== levelId || !oldIds.includes(r.regionId)),
          ...(modes[0] ? newIds.map((regionId) => ({ levelId, regionId, mode: modes[0]! })) : [])
        ]
      }
    };
  }
  if (!data.overrides) return data;
  const rows = levelId === null ? data.overrides.shells : data.overrides.drawers.filter((r) => r.levelId === levelId);
  const profiles = oldIds.map((regionId) => {
    const row = rows.find((r) => r.regionId === regionId);
    return Object.fromEntries(
      (levelId === null ? shellKeys : drawerKeys)
        .filter((key) => row && (row as Record<string, unknown>)[key] !== undefined)
        .map((key) => [key, (row as unknown as Record<string, unknown>)[key]])
    );
  });
  if (profiles.some((profile) => JSON.stringify(profile) !== JSON.stringify(profiles[0])))
    throw new Error('Match individual settings or restore global values before merging these regions.');
  const copies = Object.keys(profiles[0]).length
    ? newIds.map((regionId) => ({ regionId, ...(levelId === null ? {} : { levelId }), ...profiles[0] }))
    : [];
  return {
    ...data,
    overrides:
      levelId === null
        ? {
            ...data.overrides,
            shells: [
              ...data.overrides.shells.filter((r) => !oldIds.includes(r.regionId)),
              ...(copies as ShellOverride[])
            ]
          }
        : {
            ...data.overrides,
            drawers: [
              ...data.overrides.drawers.filter((r) => r.levelId !== levelId || !oldIds.includes(r.regionId)),
              ...(copies as DrawerOverride[])
            ]
          }
  };
}

/** Explicit opening edit: keep proportions and wall thickness; locks can reject the edit. */
export function resizeCustomDesigner(data: KallaxCustomDesigner, width: number, height: number): KallaxCustomDesigner {
  return reflowInteriors({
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
