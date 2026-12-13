import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import { resolveCustomBasic3d, type BasicPart } from './kallaxCustomBasic3d';
import {
  defaultInteriorOptions,
  effectiveDrawerOptions,
  effectiveShellOptions,
  parseCustomDesigner,
  type CustomPrintVolume,
  type KallaxCustomDesigner
} from './kallaxCustomDesigner';
import { createCustomDovetailPreview } from './kallaxCustomDovetails3d';
import { seatedKey, type ShelfManufacturingSettings } from './shelfManufacturing';
import { packShelfPrintPieces } from './shelfPlatePacking';

type Axis = 0 | 1 | 2;
type V = [number, number, number];
type Bounds = [V, V];
interface Panel {
  axis: Axis;
  low: number;
  high: number;
  sign: 1 | -1;
}
interface Site {
  axis: Axis;
  panel: Panel;
  point: V;
  support: Geom3;
  pocket: Geom3;
  key: Geom3;
}
export interface CustomPrintPiece {
  id: string;
  name: string;
  kind: 'shell' | 'drawer' | 'key' | 'divider';
  ownerShellId: string;
  geometry: Geom3;
  useGeometry: Geom3;
  sourceId: string;
  size: V;
  fits: boolean;
  orientation: string;
  plateIndex: number;
  parallelAxis?: number;
}
export interface CustomPrintSource {
  name: string;
  sections: number;
  keys: number;
  cuts: number[][];
  warning?: string;
}
const EPS = 1e-5,
  SEAM = 0.15,
  MIN_SECTION = 36.4;
const bounds = (g: Geom3) => jscad.measurements.measureBoundingBox(g) as Bounds;
const volume = (g: Geom3) => Math.abs(jscad.measurements.measureVolume(g));
const size = (g: Geom3): V => {
  const [a, b] = bounds(g);
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
};
const box = (low: V, high: V) =>
  jscad.primitives.cuboid({
    size: high.map((v, i) => v - low[i]) as V,
    center: high.map((v, i) => (v + low[i]) / 2) as V
  });
const normalise = (g: Geom3) => jscad.transforms.translate(bounds(g)[0].map((v) => -v) as V, g);
const axes: Axis[] = [0, 1, 2];
function orient(g: Geom3, kind: 'shell' | 'drawer', back = false) {
  return normalise(kind === 'shell' ? jscad.transforms.rotateX(back ? -Math.PI / 2 : Math.PI / 2, g) : g);
}
function panels(part: BasicPart, allowed: number[]): Panel[] {
  const o = part.outer,
    low: V = [o.x, o.y, o.z],
    high: V = [o.x + o.width, o.y + o.depth, o.z + o.height];
  const holes = part.cavities.map((c) => ({
    low: [c.x, c.y, c.z] as V,
    high: [c.x + c.width, c.y + c.depth, c.z + c.height] as V
  }));
  const result = new Map<string, Panel>();
  const add = (axis: Axis, a: number, b: number, sign: 1 | -1) => {
    if (b - a < 1.9 || b - a > 100 || !allowed.some((t) => Math.abs(t - (b - a)) < EPS)) return;
    result.set(`${axis}/${a.toFixed(5)}/${b.toFixed(5)}/${sign}`, { axis, low: a, high: b, sign });
  };
  for (const axis of axes) {
    add(axis, low[axis], Math.min(...holes.map((h) => h.low[axis])), 1);
    add(axis, Math.max(...holes.map((h) => h.high[axis])), high[axis], -1);
    for (const a of holes)
      for (const b of holes)
        if (
          a !== b &&
          a.high[axis] < b.low[axis] - EPS &&
          axes
            .filter((x) => x !== axis)
            .every((x) => Math.min(a.high[x], b.high[x]) - Math.max(a.low[x], b.low[x]) > EPS)
        )
          add(axis, a.high[axis], b.low[axis], 1);
  }
  return [...result.values()];
}
function axisCuts(low: number, high: number, limit: number, forbidden: Panel[], axis: Axis): number[] | null {
  if (high - low <= limit + EPS) return [];
  if (limit < MIN_SECTION) return null;
  const first = Math.ceil((high - low) / limit);
  for (let count = first; count <= Math.min(first + 2, 16); count++) {
    if ((high - low) / count < MIN_SECTION) continue;
    let attempts = 0;
    const search = (index: number, previous: number, result: number[]): number[] | null => {
      if (++attempts > 5000) return null;
      if (index === count)
        return high - previous <= limit + EPS && high - previous >= MIN_SECTION - EPS ? result : null;
      const lo = Math.max(previous + MIN_SECTION, high - (count - index) * limit),
        hi = Math.min(previous + limit, high - (count - index) * MIN_SECTION);
      if (lo > hi + EPS) return null;
      const ideal = Math.max(lo, Math.min(hi, low + ((high - low) * index) / count));
      const options = [ideal, ...forbidden.filter((p) => p.axis === axis).flatMap((p) => [p.low - 0.25, p.high + 0.25])]
        .filter(
          (p) =>
            p >= lo - EPS &&
            p <= hi + EPS &&
            !forbidden.some((f) => f.axis === axis && p > f.low - 0.2 && p < f.high + 0.2)
        )
        .sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal));
      for (const point of options) {
        const next = search(index + 1, point, [...result, point]);
        if (next) return next;
      }
      return null;
    };
    const found = search(1, low, []);
    if (found) return found;
  }
  return null;
}
function placeKey(g: Geom3, site: Pick<Site, 'axis' | 'panel' | 'point'>) {
  if (site.panel.sign < 0) g = jscad.transforms.mirrorZ(g);
  if (site.panel.axis === 2) {
    if (site.axis === 1) g = jscad.transforms.rotateZ(Math.PI / 2, g);
  } else if (site.panel.axis === 0) {
    if (site.axis === 1) g = jscad.transforms.rotateZ(Math.PI / 2, g);
    g = jscad.transforms.rotateY(Math.PI / 2, g);
  } else {
    if (site.axis === 2) g = jscad.transforms.rotateZ(Math.PI / 2, g);
    g = jscad.transforms.rotateX(-Math.PI / 2, g);
  }
  return jscad.transforms.translate(site.point, g);
}
function splitComponents(g: Geom3): Geom3[] {
  const polygons = jscad.geometries.geom3.toPolygons(g),
    parent = polygons.map((_, i) => i),
    vertices = new Map<string, number>();
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  polygons.forEach((p, i) =>
    p.vertices.forEach((v) => {
      const key = v.map((n) => Math.round(n / EPS)).join('/'),
        other = vertices.get(key);
      if (other !== undefined) parent[find(i)] = find(other);
      else vertices.set(key, i);
    })
  );
  const groups = new Map<number, typeof polygons>();
  polygons.forEach((p, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root)!.push(p);
  });
  return [...groups.values()].map((p) => jscad.geometries.geom3.create(p)).filter((g) => volume(g) > EPS);
}
function divide(g: Geom3, part: BasicPart, walls: Panel[], cuts: number[][]) {
  const [low, high] = bounds(g),
    lines = axes.map((a) => [low[a], ...cuts[a], high[a]]);
  if (lines.reduce((n, a) => n * (a.length - 1), 1) > 128) throw new Error('More than 128 sections would be required.');
  const sites: Site[] = [];
  for (const axis of axes)
    for (const seam of cuts[axis])
      for (const panel of walls.filter((p) => p.axis !== axis)) {
        const thickness = panel.high - panel.low;
        if (thickness < (part.kind === 'shell' ? 2.4 : 2) - EPS) continue;
        // Never cut a panel through its thickness or straddle another section with a key.
        if (cuts[panel.axis].some((c) => c > panel.low - EPS && c < panel.high + EPS)) continue;
        const third = axes.find((a) => a !== axis && a !== panel.axis)!;
        for (let index = 0; index < lines[third].length - 1; index++) {
          const min = lines[third][index] + 9.2,
            max = lines[third][index + 1] - 9.2;
          if (min > max) continue;
          const positions = [min + (max - min) * 0.25, min + (max - min) * 0.75, (min + max) / 2];
          let placed = 0;
          for (const [candidateIndex, position] of positions.entries()) {
            if (candidateIndex === 2 && placed) continue;
            const point: V = [0, 0, 0];
            point[axis] = seam;
            point[third] = position;
            point[panel.axis] = panel.sign > 0 ? panel.low : panel.high;
            const lo: V = [...point],
              hi: V = [...point];
            lo[axis] -= 18.2;
            hi[axis] += 18.2;
            lo[third] -= 9.2;
            hi[third] += 9.2;
            // Probe inside the faces, beyond the CSG coplanar tolerance. This
            // changes only the test volume; socket/key geometry stays unchanged.
            lo[panel.axis] = panel.low + 0.01;
            hi[panel.axis] = panel.high - 0.01;
            const support = box(lo, hi),
              expected = volume(support);
            if (Math.abs(volume(jscad.booleans.intersect(g, support)) - expected) > Math.max(EPS, expected * 1e-6))
              continue;
            const airLo: V = [...lo],
              airHi: V = [...hi];
            airLo[panel.axis] = panel.sign > 0 ? panel.low - thickness - 1 : panel.high + 0.01;
            airHi[panel.axis] = panel.sign > 0 ? panel.low - 0.01 : panel.high + thickness + 1;
            if (volume(jscad.booleans.intersect(g, box(airLo, airHi))) > EPS) continue;
            const site = { axis, panel, point, support };
            const pocket = placeKey(seatedKey(thickness, 0.15, true), site),
              pocketBounds = bounds(pocket);
            if (
              sites.some((s) => {
                const b = bounds(s.pocket);
                return axes.every(
                  (a) => Math.min(b[1][a], pocketBounds[1][a]) - Math.max(b[0][a], pocketBounds[0][a]) > -2
                );
              })
            )
              continue;
            sites.push({ ...site, pocket, key: placeKey(seatedKey(thickness, 0.15), site) });
            placed++;
          }
        }
      }
  const keyed = sites.length ? jscad.booleans.subtract(g, ...sites.map((s) => s.pocket)) : g;
  const sections: Geom3[] = [];
  for (let x = 0; x < lines[0].length - 1; x++)
    for (let y = 0; y < lines[1].length - 1; y++)
      for (let z = 0; z < lines[2].length - 1; z++) {
        const indices = [x, y, z],
          a: V = [0, 0, 0],
          b: V = [0, 0, 0];
        for (const axis of axes) {
          const index = indices[axis];
          a[axis] = lines[axis][index] + (index ? SEAM / 2 : -0.01);
          b[axis] = lines[axis][index + 1] - (index < lines[axis].length - 2 ? SEAM / 2 : -0.01);
        }
        const fragment = jscad.booleans.intersect(keyed, box(a, b));
        if (volume(fragment) > EPS) sections.push(...splitComponents(fragment));
      }
  if (!sections.length || sections.length > 256)
    throw new Error('The cut plan has no usable sections or too many fragments.');
  const parent = sections.map((_, i) => i),
    find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (const site of sites) {
    const owners = sections
      .map((section, i) => (volume(jscad.booleans.intersect(section, site.support)) > EPS ? i : -1))
      .filter((i) => i >= 0);
    if (owners.length !== 2) throw new Error('A section key would not join exactly two supported fragments.');
    parent[find(owners[0])] = find(owners[1]);
  }
  if (new Set(parent.map((_, i) => find(i))).size !== 1)
    throw new Error(
      `${sections.length} fragments form ${new Set(parent.map((_, i) => find(i))).size} groups with ${sites.length} supported section keys. Some fragments cannot be joined safely with the available wall material.`
    );
  return { sections, sites };
}

export function createCustomManufacturing(input: KallaxCustomDesigner) {
  const data = parseCustomDesigner(input),
    volumeSettings = data.manufacturing,
    assembled = createCustomDovetailPreview(data);
  const basic = new Map(resolveCustomBasic3d(data).map((p) => [p.id, p]));
  const rootNames = new Map(
    [...data.layout.regions]
      .sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x)
      .map((r, i) => [r.id, `Shell ${i + 1}`])
  );
  const sources: CustomPrintSource[] = [],
    pieces: CustomPrintPiece[] = [],
    warnings = [...assembled.dovetails.warnings];
  const add = (
    id: string,
    name: string,
    kind: CustomPrintPiece['kind'],
    ownerShellId: string,
    g: Geom3,
    orientation: string,
    useGeometry: Geom3,
    sourceId: string
  ) => {
    const geometry = normalise(g),
      dimensions = size(geometry);
    const fits =
      !volumeSettings ||
      (((dimensions[0] <= volumeSettings.bedWidth - 2 * volumeSettings.margin + EPS &&
        dimensions[1] <= volumeSettings.bedDepth - 2 * volumeSettings.margin + EPS) ||
        (dimensions[1] <= volumeSettings.bedWidth - 2 * volumeSettings.margin + EPS &&
          dimensions[0] <= volumeSettings.bedDepth - 2 * volumeSettings.margin + EPS)) &&
        dimensions[2] <= volumeSettings.buildHeight + EPS);
    pieces.push({
      id,
      name,
      kind,
      ownerShellId,
      geometry,
      useGeometry,
      sourceId,
      size: dimensions,
      fits,
      orientation,
      plateIndex: 0,
      ...(kind === 'key' ? {} : { parallelAxis: dimensions[0] >= dimensions[1] ? 0 : 1 })
    });
  };
  for (const source of assembled.parts) {
    const part = basic.get(source.id)!,
      owner = source.ownerShellId;
    if (source.kind === 'divider') {
      const drawerIndex =
        assembled.parts
          .filter((p) => p.kind === 'drawer' && p.ownerShellId === owner)
          .findIndex((p) => p.id === source.ownerDrawerId) + 1;
      const index =
        assembled.parts
          .filter((p) => p.kind === 'divider' && p.ownerDrawerId === source.ownerDrawerId)
          .findIndex((p) => p.id === source.id) + 1;
      const name = `${rootNames.get(owner)} · drawer ${drawerIndex} · removable divider ${index} · ${part.dividerNormal === 'x' ? 'lengthwise' : 'crosswise'}`;
      const flat =
        part.dividerNormal === 'x'
          ? jscad.transforms.rotateY(Math.PI / 2, source.geometry)
          : jscad.transforms.rotateX(Math.PI / 2, source.geometry);
      add(source.id, name, 'divider', owner, flat, 'flat down', source.geometry, source.id);
      sources.push({ name, sections: 1, keys: 0, cuts: [[], [], []] });
      if (!pieces.at(-1)!.fits)
        warnings.push(
          `${name} exceeds the bed when printed flat. Removable divider segmentation is not available; export remains blocked for this piece.`
        );
      continue;
    }
    const bodyKind = source.kind;
    const name =
      source.kind === 'shell'
        ? rootNames.get(owner)!
        : `${rootNames.get(owner)} · drawer ${assembled.parts.filter((p) => p.kind === 'drawer' && p.ownerShellId === owner).findIndex((p) => p.id === source.id) + 1}`;
    const complete = orient(source.geometry, source.kind),
      [low, high] = bounds(source.geometry);
    const shellOptions = effectiveShellOptions(data, owner),
      global = data.interiors?.options ?? defaultInteriorOptions;
    let drawerOptions = global;
    for (const level of data.interiors?.levels ?? [])
      if (level.kind === 'drawers')
        for (const region of level.layout.regions)
          if (`${level.id}/${region.id}` === source.id)
            drawerOptions = { ...global, ...effectiveDrawerOptions(data, level.id, region.id) };
    const walls = panels(
      part,
      source.kind === 'shell'
        ? [shellOptions.wallThickness, shellOptions.shelfThickness]
        : [drawerOptions.drawerWall, drawerOptions.drawerFloor, drawerOptions.dividerThickness]
    );
    let cuts: number[][] = [[], [], []],
      sections = [source.geometry],
      sites: Site[] = [],
      warning: string | undefined;
    if (volumeSettings) {
      const w = volumeSettings.bedWidth - 2 * volumeSettings.margin,
        d = volumeSettings.bedDepth - 2 * volumeSettings.margin,
        h = volumeSettings.buildHeight;
      const limits: V[] =
        source.kind === 'shell'
          ? [
              [w, h, d],
              [d, h, w]
            ]
          : [
              [w, d, h],
              [d, w, h]
            ];
      const candidates = limits
        .map((limit) => axes.map((axis) => axisCuts(low[axis], high[axis], limit[axis], walls, axis)))
        .filter((c): c is number[][] => c.every((a) => a !== null))
        .sort((a, b) => a.reduce((n, c) => n * (c.length + 1), 1) - b.reduce((n, c) => n * (c.length + 1), 1));
      let success = false,
        last = 'No safe cut layout fits this print volume with the unchanged joining keys.';
      for (const candidate of candidates)
        try {
          if (candidate.every((c) => !c.length)) {
            cuts = candidate;
            success = true;
            break;
          }
          const result = divide(source.geometry, part, walls, candidate);
          cuts = candidate;
          sections = result.sections;
          sites = result.sites;
          success = true;
          break;
        } catch (error) {
          last = error instanceof Error ? error.message : last;
        }
      if (!success) {
        warning = `${name}: ${last} Kept whole; review the piece or print volume.`;
        warnings.push(warning);
      }
    }
    sources.push({
      name,
      sections: sections.length,
      keys: sites.length,
      cuts: cuts.map((a, axis) => a.map((value) => value - low[axis])),
      ...(warning ? { warning } : {})
    });
    if ((part.compartmentCount ?? 0) > 1 && sites.length)
      warnings.push(
        `${name}: fixed dividers are preserved. This preview uses section keys; divider-integrated joints need a separate structural check.`
      );
    sections.forEach((section, index) => {
      const rear = source.kind === 'shell' && sections.length > 1 && Math.abs(bounds(section)[1][1] - high[1]) < EPS;
      add(
        `${source.id}/section-${index}`,
        `${name}${sections.length > 1 ? ` · section ${index + 1}/${sections.length}` : ' · whole'}`,
        source.kind,
        owner,
        sections.length === 1 ? complete : orient(section, bodyKind, rear),
        source.kind === 'drawer' ? 'floor / cut face down' : rear ? 'back down' : 'front / cut face down',
        section,
        source.id
      );
    });
    sites.forEach((site, index) =>
      add(
        `${source.id}/key-${index}`,
        `${name} · section key ${index + 1}`,
        'key',
        owner,
        seatedKey(site.panel.high - site.panel.low, 0.15),
        'key head down',
        site.key,
        source.id
      )
    );
  }
  if (pieces.length > 2000) throw new Error('More than 2000 print pieces would be required.');
  if (volumeSettings) {
    const settings: ShelfManufacturingSettings = {
      ...volumeSettings,
      split: true,
      jointClearance: 0.15,
      jointStyle: 'seated-keys'
    };
    const packed = packShelfPrintPieces(
      pieces.map((p) => ({ ...p, key: p.kind === 'key' })),
      settings
    );
    if (packed.some((p) => !p.fits))
      warnings.push(
        'Some pieces do not fit. Oversized pieces remain whole on separate plates; they are not ready to print.'
      );
    if (pieces.some((p) => p.kind === 'key'))
      warnings.push(
        'Section keys use the existing seated profile. X/Z cuts and new support orientations require slicer and physical checks; retention is not validated for every layout.'
      );
    return {
      pieces: packed,
      sources,
      warnings,
      configured: true,
      plates: Math.max(-1, ...packed.map((p) => p.plateIndex)) + 1
    };
  }
  let x = 0;
  const display = pieces.map((p) => {
    const geometry = jscad.transforms.translate([x, 0, 0], p.geometry);
    x += p.size[0] + 20;
    return { ...p, geometry };
  });
  return { pieces: display, sources, warnings, configured: false, plates: 0 };
}
