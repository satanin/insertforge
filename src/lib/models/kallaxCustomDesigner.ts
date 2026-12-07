import {
  createPartition,
  usefulRect,
  validatePartition,
  type Constraints,
  type Insets,
  type Partition,
  type Rect
} from '$lib/layout/partition';
import { KALLAX_REFERENCE } from './shelfReference';

export const KALLAX_CUSTOM_WORKSPACE_NAME = 'Kallax Custom Designer';
export interface KallaxCustomDesigner {
  version: 1 | 2 | 3;
  depth: number;
  wallThickness: number;
  layout: Partition;
  interiors?: { options: InteriorOptions; levels: InteriorLevel[] };
  overrides?: { shells: ShellOverride[]; drawers: DrawerOverride[] };
}
export type ShellOptions = Pick<KallaxCustomDesigner, 'wallThickness'> & Pick<InteriorOptions, 'shelfThickness'>;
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
  if (data.version !== 1 && data.version !== 2 && data.version !== 3)
    throw new Error('Unsupported Custom Designer version.');
  if (data.version !== 3 && data.overrides !== undefined)
    throw new Error('Individual settings require document version 3.');
  const overrides = data.version === 3 ? parseOverrides(data.overrides) : undefined;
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
  const result: KallaxCustomDesigner = {
    version: data.version,
    depth,
    wallThickness,
    layout,
    ...(overrides ? { overrides } : {})
  };
  if (overrides?.shells.some((row) => !layout.regions.some((r) => r.id === row.regionId)))
    throw new Error('Individual shell settings reference a missing region.');
  if (data.version === 1 && data.interiors !== undefined) throw new Error('Nested layouts require document version 2.');
  if (data.version === 2 || data.version === 3) {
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
      return {
        id: id(level.id),
        parentLevelId: level.parentLevelId === null ? null : id(level.parentLevelId),
        parentRegionId: id(level.parentRegionId),
        kind: level.kind,
        openIds,
        layout: decoded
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
  if (childLevel(data, parentLevelId, regionId)) return data;
  const parent = data.interiors?.levels.find((l) => l.id === parentLevelId);
  if (parent?.kind === 'compartments') throw new Error('Compartments have no further interior level.');
  const next: KallaxCustomDesigner = {
    ...data,
    version: data.version === 3 ? 3 : 2,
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
    version: 3,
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
