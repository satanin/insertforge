import jscad from '@jscad/modeling';
import { packShelfPrintPieces } from './shelfPlatePacking';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { CardSize, Project } from '$lib/types/project';
import { createShelfDrawerParts, hasShelfDividerSlots, mixedShelfDrawerRowParams, resolveShelfDrawer, shelfDividerSideClearance, shelfDividerSlotDimensions, shelfPrintGeometry, upperShelfDrawerParams, type ShelfDrawerParams, type ShelfPartId, type ShelfPreviewCote } from './shelfStorage';
import { createDividerTextGeometry, CARD_STORAGE_DIVIDER_TEXT_DEPTH, CARD_STORAGE_DIVIDER_TEXT_STROKE } from './cardStorageTray';

export interface ShelfManufacturingSettings {
  split: boolean;
  bedWidth: number;
  bedDepth: number;
  buildHeight: number;
  margin: number;
  jointClearance: number;
  jointStyle?: 'keys' | 'lap-keys' | 'seated-keys' | 'divider-dovetail';
  /** Legacy project setting. Lap and keys now always includes floor keys. */
  floorKeys?: boolean;
  /** Legacy compatibility only; exports always use Extra Draft. */
  bambuProcess?: 'standard' | 'draft';
  /** Export-only outer brim width; absent preserves the native automatic brim. */
  bambuBrimWidth?: number;
}
export const defaultShelfManufacturing: ShelfManufacturingSettings = {
  split: false, bedWidth: 250, bedDepth: 250, buildHeight: 250, margin: 5, jointClearance: 0.15,
  jointStyle: 'divider-dovetail'
};
export const shelfPrintVolumeFields = [
  { key: 'bedWidth', label: 'Bed width', min: 50, max: 2000 },
  { key: 'bedDepth', label: 'Bed depth', min: 50, max: 2000 },
  { key: 'buildHeight', label: 'Build height', min: 40, max: 2000 },
  { key: 'margin', label: 'Bed margin per edge', min: 0, max: 30 }
] as const;
export type ShelfPrintVolume = Pick<ShelfManufacturingSettings, typeof shelfPrintVolumeFields[number]['key']>;

export function shelfPrintVolumeOf(settings?: Partial<ShelfPrintVolume>): ShelfPrintVolume {
  const { bedWidth, bedDepth, buildHeight, margin } = { ...defaultShelfManufacturing, ...settings };
  return { bedWidth, bedDepth, buildHeight, margin };
}

export function validateShelfPrintVolume(volume: ShelfPrintVolume): string[] {
  const errors = shelfPrintVolumeFields.flatMap(({ key, label, min, max }) =>
    Number.isFinite(volume[key]) && volume[key] >= min && volume[key] <= max ? [] : [`${label}: choose ${min}–${max} mm.`]);
  if (volume.bedWidth <= 2 * volume.margin || volume.bedDepth <= 2 * volume.margin)
    errors.push('The bed margin must leave room on both bed axes.');
  return errors;
}

export function getShelfPrintVolume(project: Project): ShelfPrintVolume {
  const reference = project.shelfModules?.find(module => module.type === 'card-drawer');
  const volume = shelfPrintVolumeOf(project.shelfPrintVolume ?? reference?.params.manufacturing);
  return validateShelfPrintVolume(volume).length ? shelfPrintVolumeOf() : volume;
}

/** Keep module snapshots usable by standalone manufacturing previews and exports. */
export function applyShelfPrintVolume(project: Project, volume: ShelfPrintVolume): void {
  project.shelfPrintVolume = volume;
  for (const module of project.shelfModules ?? []) {
    if (module.type !== 'card-drawer') continue;
    module.params.manufacturing = { ...defaultShelfManufacturing, ...module.params.manufacturing, ...volume };
  }
}
export interface ShelfManufacturingItem {
  id: string; name: string; part: ShelfPartId | 'divider' | 'key' | 'sample'; quantity: number;
  geometry: Geom3; printGeometry: Geom3; assembledSize: [number, number, number]; size: [number, number, number]; fits: boolean;
}
const { translate, rotateX, rotateZ } = jscad.transforms;
const { union, subtract, intersect } = jscad.booleans;
const { cuboid, polygon } = jscad.primitives;
const KEY_HEIGHT = 7, SEAM_GAP = 0.15;
const KEY_HEAD = 0.8, KEY_SETBACK = 0.1, KEY_SHOULDER = 1.2;
const LAP_LENGTH = 12, LAP_GAP = 0.1, MIN_LAP_WEB = 0.8;
const DIVIDER_DEPTH = 7;
/** Usable card spans in drawer-local Y, excluding the complete depth joint. */
export function shelfCardSpans(plan: ReturnType<typeof resolveShelfManufacturing>, clearance: number): [number, number][] {
  const r = plan.resolved;
  const spans: [number, number][] = [];
  let start = r.frontReserve + clearance;
  if (plan.divider) for (const seam of plan.drawerCuts) {
    spans.push([start, seam - plan.dividerDepth - clearance]);
    start = seam + SEAM_GAP / 2 - 0.01 + 2.4 + clearance;
  }
  spans.push([start, r.drawerDepth - plan.drawerWall - clearance]);
  return spans.filter(([start, end]) => end > start);
}
function block(x: number, y: number, z: number, w: number, d: number, h: number) {
  return cuboid({ size: [w, d, h], center: [x + w / 2, y + d / 2, z + h / 2] });
}
function dimensions(g: Geom3): [number, number, number] {
  const b = jscad.measurements.measureBoundingBox(g);
  return b[1].map((v, i) => v - b[0][i]) as [number, number, number];
}
function onBed(g: Geom3) {
  const b = jscad.measurements.measureBoundingBox(g);
  return translate(b[0].map(v => -v) as [number, number, number], g);
}
export function fitShelfPrint(g: Geom3, s: ShelfManufacturingSettings) {
  let placed = onBed(g), size = dimensions(placed);
  const x = s.bedWidth - 2 * s.margin, y = s.bedDepth - 2 * s.margin;
  if (!(size[0] <= x + 1e-6 && size[1] <= y + 1e-6) && size[1] <= x + 1e-6 && size[0] <= y + 1e-6) {
    placed = onBed(rotateZ(Math.PI / 2, placed)); size = dimensions(placed);
  }
  return { printGeometry: placed, size,
    fits: size[0] <= x + 1e-6 && size[1] <= y + 1e-6 && size[2] <= s.buildHeight + 1e-6 };
}
function balancedCuts(length: number, limit: number, firstMinimum: number, stagger = 0) {
  const count = Math.max(1, Math.ceil(length / limit));
  if (count === 1) return [];
  const step = length / count;
  const shift = Math.min(stagger, Math.max(0, limit - step), Math.max(0, step - firstMinimum));
  return Array.from({ length: count - 1 }, (_, i) => step * (i + 1) - shift);
}
export function resolveShelfManufacturing(p: ShelfDrawerParams, cards: CardSize[], tier: 'lower' | 'upper' = 'lower') {
  const settings = { ...defaultShelfManufacturing, ...p.manufacturing };
  const r = resolveShelfDrawer(p, cards, tier), errors: string[] = [...r.errors];
  errors.push(...validateShelfPrintVolume(settings));
  if (!Number.isFinite(settings.jointClearance) || settings.jointClearance < 0.08 || settings.jointClearance > 0.3)
    errors.push('Joint clearance: choose 0.08–0.3 mm.');
  const usableX = settings.bedWidth - 2 * settings.margin, usableY = settings.bedDepth - 2 * settings.margin;
  const crossFits = (w: number, d: number) => (w <= usableX && d <= usableY) || (d <= usableX && w <= usableY);
  if (!crossFits(r.width, r.height)) errors.push('Shell cross-section exceeds the bed. Depth splitting cannot reduce its width or height.');
  if (r.drawerHeight > settings.buildHeight) errors.push('Upright drawer exceeds the build height.');
  const drawerLimit = Math.max(r.drawerWidth <= usableX ? usableY : 0, r.drawerWidth <= usableY ? usableX : 0);
  if (drawerLimit < 60) errors.push('Drawer width leaves no usable printing orientation on this bed.');
  const shellCuts = settings.split && !errors.length ? balancedCuts(p.depth, settings.buildHeight, 35) : [];
  // Keep seams away from the front/handle load path and stagger relative to the shell where possible.
  let drawerCuts = settings.split && !errors.length ? balancedCuts(r.drawerDepth, drawerLimit, r.rampEnd + 20, 25) : [];
  const hybrid = settings.jointStyle === 'lap-keys';
  const keysOnly = settings.jointStyle === 'seated-keys';
  const rearDrawerFloorDown = keysOnly || (hybrid && hasShelfDividerSlots(p));
  const divider = settings.jointStyle === 'divider-dovetail';
  const floorKeys = hybrid || keysOnly;
  const floorKeysPerJoint = keysOnly ? r.columns * 2 : hybrid ? 2 : 0;
  const lapWeb = (p.drawerFloor - LAP_GAP) / 2;
  if (settings.jointStyle !== undefined && !['keys', 'lap-keys', 'seated-keys', 'divider-dovetail'].includes(settings.jointStyle)) errors.push('Unknown joint style.');
  if (divider && drawerCuts.length) {
    const lower = Math.max(r.rampEnd + 20, r.drawerDepth - drawerLimit + DIVIDER_DEPTH);
    const upper = Math.min(drawerLimit, r.drawerDepth - 35);
    if (lower > upper) errors.push('The divider joint needs two floor-down sections that fit the bed.');
    else drawerCuts = [Math.max(lower, Math.min(upper, r.drawerDepth / 2))];
    if (r.drawerWidth - 2 * r.drawerWall < 30 || r.sideHeight - p.drawerFloor < 20)
      errors.push('The divider needs at least 30 mm of clear width and 20 mm of height.');
  }
  if (floorKeys) {
    if (floorKeys && p.drawerFloor < 2) errors.push('Seated floor keys require at least 2 mm of full floor thickness.');
    if (r.drawerWall < 2 || r.shellSkin < 2.4 || r.roofThickness < 2.4)
      errors.push('Seated keys require drawer walls at least 2 mm and shell/roof walls at least 2.4 mm.');
    const overlap = hybrid ? LAP_LENGTH : 0;
    const rearLimit = rearDrawerFloorDown ? drawerLimit : settings.buildHeight;
    const placementRearLimit = keysOnly ? drawerLimit : settings.buildHeight;
    if (drawerCuts.length && r.drawerDepth <= drawerLimit + placementRearLimit - overlap) {
      const lower = Math.max(r.rampEnd + 20, r.drawerDepth - placementRearLimit + overlap / 2);
      const upper = drawerLimit - overlap / 2;
      if (lower <= upper) drawerCuts = [Math.min(upper, Math.max(lower, r.drawerDepth / 2 - 25))];
    }
    if (hybrid && lapWeb < MIN_LAP_WEB - 1e-6) errors.push('C+F requires a drawer floor of at least 1.7 mm (two 0.8 mm lips and 0.1 mm gap).');
    if (p.bottomTracks !== false) errors.push('Apply the flat shell floor / thicker drawer floor before enabling C+F.');
    if (drawerCuts.length > 1) errors.push('C+F currently supports two drawer sections. More sections need a separate print-orientation design.');
    if (drawerCuts.length && (drawerCuts[0] + overlap / 2 > drawerLimit ||
      r.drawerDepth - drawerCuts[0] + overlap / 2 > rearLimit))
      errors.push(keysOnly ? 'The floor-down drawer sections exceed the usable bed. Increase bed size or reduce module length.' : rearDrawerFloorDown
        ? 'The floor-down drawer sections, including the 12 mm overlap, exceed the usable bed. Increase bed size or reduce module length.'
        : 'The 12 mm floor overlap exceeds the usable print volume. Increase bed depth/build height.');
  }
  if (shellCuts.length || drawerCuts.length) {
    if (shellCuts.length && (r.bodyWidth < 76 || r.bodyHeight < 96 || r.shellSkin < 2.4 || r.roofThickness < 2.4))
      errors.push('Flush shell keys require a body at least 76 × 96 mm and shell/roof walls at least 2.4 mm.');
    if (!divider && drawerCuts.length && (r.drawerWall < 2 || r.sideHeight - p.drawerFloor < 38))
      errors.push('Drawer keys require side walls at least 2 mm thick and 38 mm high above the floor.');
    if ([...shellCuts.map((v, i) => v - (shellCuts[i - 1] ?? 0)),
      p.depth - (shellCuts.at(-1) ?? 0)].some(v => v < 35)) errors.push('Shell sections are too short for the joining keys.');
    if (drawerCuts.length && (drawerCuts[0] < r.rampEnd + 20 || r.drawerDepth - drawerCuts.at(-1)! < 35))
      errors.push('Drawer sections leave insufficient material beside the front or back. Choose a larger bed.');
  }
  const slotsEnabled = hasShelfDividerSlots(p);
  const slottedDividerCount = slotsEnabled ? p.slottedCardDividers ?? p.fixedCardDividers ?? 0 : 0;
  const dividerSlots: number[] = [];
  if (r.valid && slotsEnabled) {
    const front = r.fullHeightWalls ? r.frontReserve + 12 : r.rampEnd + 2;
    const first = Math.ceil(front / 10) * 10;
    const last = r.drawerDepth - r.drawerWall - 3.6;
    // At the bottom of the 8 mm notch the top key is already tapering.
    // Include its pocket clearance and 2 mm normal to its 45-degree edge.
    const { notchDepth } = shelfDividerSlotDimensions(r);
    const keySlotReserve = 16 - Math.max(0, 10 - notchDepth) + 0.8 +
      Math.SQRT2 * (2 + settings.jointClearance);
    const jointSlots = drawerCuts.flatMap(seam => divider ? [
      seam - DIVIDER_DEPTH - 3.6,
      seam + SEAM_GAP / 2 - 0.01 + 2.4 + 3.6
    ] : floorKeys ? [seam - keySlotReserve, seam + keySlotReserve] : [])
      .filter(y => y >= front && y <= last);
    const endSlots = last >= front && drawerCuts.every(seam => divider
      ? last + 3.6 <= seam - DIVIDER_DEPTH || last - 3.6 >= seam + SEAM_GAP / 2 - 0.01 + 2.4
      : Math.abs(seam - last) >= (floorKeys ? keySlotReserve : 20))
      ? [last] : [];
    const extraSlots = [...jointSlots, ...endSlots.filter(y => jointSlots.every(slot => Math.abs(slot - y) >= 5.2))];
    for (let y = first; y <= last; y += 10) {
      // The rounded notch extends 1.6 mm from its centre. Leave a further
      // 2 mm of intact side wall between it and the dovetail crosswall.
      const clearOfJoint = drawerCuts.every(seam => divider
        ? y + 1.6 + 2 <= seam - DIVIDER_DEPTH ||
          y - 1.6 - 2 >= seam + SEAM_GAP / 2 - 0.01 + 2.4
        : Math.abs(seam - y) >= (floorKeys ? keySlotReserve : 20));
      // Prioritise the positions beside the crosswall. Two 3.2 mm notch
      // mouths need 5.2 mm between centres to retain 2 mm between them.
      if (clearOfJoint && extraSlots.every(slot => Math.abs(slot - y) >= 5.2)) dividerSlots.push(y);
    }
    dividerSlots.push(...extraSlots);
    dividerSlots.sort((a, b) => a - b);
    if (dividerSlots.length < Math.max(1, slottedDividerCount)) errors.push('There is not enough clear depth for the selected divider slots.');
  }
  return { valid: !errors.length, errors, settings, shellCuts, drawerCuts, dividerSlots, slottedDividerCount, hybrid, keysOnly, divider, floorKeys, floorKeysPerJoint, rearDrawerFloorDown, lapWeb, dividerDepth: DIVIDER_DEPTH,
    lapLength: LAP_LENGTH, lapGap: LAP_GAP, keySeatDepth: KEY_HEAD + KEY_SETBACK, drawerWall: r.drawerWall,
    drawerFloor: p.drawerFloor, sampleWidth: floorKeys ? 42 : 30,
    shellCount: shellCuts.length + 1, drawerCount: (drawerCuts.length + 1) * r.drawerUnits, resolved: r };
}
// Longitudinal double dovetail: heads resist axial pull; 45° shoulders print from the floor.
// Through-wall keys stay 0.1 mm inside both faces, so neither cards nor external interfaces shrink.
function keyProfile(clearance = 0) {
  const profile = polygon({ points: [[-16, 0], [-9, -7], [-5, -3], [5, -3], [9, -7],
    [16, 0], [9, 7], [5, 3], [-5, 3], [-9, 7]] });
  return clearance ? jscad.expansions.expand({ delta: clearance, corners: 'chamfer' }, profile) : profile;
}
function flatKey(thickness: number, clearance: number, pocket = false) {
  const plate = jscad.extrusions.extrudeLinear({ height: thickness }, keyProfile(pocket ? clearance : 0));
  if (pocket) return plate;
  // Four sacrificial crush ribs retain the key normal to the wall. No positive snap is claimed.
  const ribs = [-9, 9].flatMap(x => [-1, 1].map(sign => block(x - 0.18,
    sign > 0 ? KEY_HEIGHT - 0.5 : -KEY_HEIGHT - clearance - 0.08,
    0, 0.36, 0.5 + clearance + 0.08, thickness)));
  return union(plate, ...ribs);
}
export function seatedKey(wall: number, clearance: number, pocket = false): Geom3 {
  // Explicit nested outline keeps a real bearing shoulder at concave corners too.
  const neck = 3 - 1.5 * KEY_SHOULDER, headHalf = 7 - 2 * KEY_SHOULDER, end = 16 - 3 * KEY_SHOULDER;
  const shaftPoints: [number, number][] = [[-end, 0], [-9, -headHalf], [-5, -neck], [5, -neck], [9, -headHalf],
    [end, 0], [9, headHalf], [5, neck], [-5, neck], [-9, headHalf]];
  const shaft = polygon({ points: shaftPoints });
  const profile = (g: ReturnType<typeof keyProfile>, gap: number) => gap
    ? jscad.expansions.expand({ delta: gap, corners: 'chamfer' }, g) : g;
  if (pocket) return union(
    translate([0, 0, -0.02], jscad.extrusions.extrudeLinear({ height: wall + 0.04 }, profile(shaft, clearance))),
    translate([0, 0, -0.02], jscad.extrusions.extrudeLinear({ height: KEY_HEAD + KEY_SETBACK + 0.02 }, keyProfile(clearance))));
  // Stitch the two nested outlines explicitly: boolean unions of thin stepped
  // extrusions otherwise leave collinear T-junctions on this bearing ledge.
  // Four shaft tips have sacrificial interference; the head itself is a clean stop.
  const tip = headHalf + clearance + 0.08;
  const stemPoints = shaftPoints.map(([x, y]): [number, number] => [x, Math.abs(x) === 9 ? Math.sign(y) * tip : y]);
  const outer: [number, number][] = [[-16, 0], [-9, -7], [-5, -3], [5, -3], [9, -7], [16, 0], [9, 7], [5, 3], [-5, 3], [-9, 7]];
  const low = KEY_SETBACK, seat = KEY_SETBACK + KEY_HEAD, high = wall - KEY_SETBACK;
  const at = ([x, y]: [number, number], z: number): [number, number, number] => [x, y, z];
  const cap = (points: [number, number][], z: number, up: boolean) => jscad.geometries.geom3.toPolygons(
    jscad.extrusions.extrudeLinear({ height: 1 }, polygon({ points })))
    .filter(poly => poly.vertices.every(v => Math.abs(v[2] - (up ? 1 : 0)) < 1e-8))
    .map(poly => jscad.geometries.poly3.fromPoints(poly.vertices.map(v => [v[0], v[1], z])));
  const faces = [...cap(outer, low, false), ...cap(stemPoints, high, true)];
  for (let i = 0; i < outer.length; i++) {
    const next = (i + 1) % outer.length;
    for (const points of [
      [at(outer[i], low), at(outer[next], low), at(outer[next], seat), at(outer[i], seat)],
      [at(outer[i], seat), at(outer[next], seat), at(stemPoints[next], seat), at(stemPoints[i], seat)],
      [at(stemPoints[i], seat), at(stemPoints[next], seat), at(stemPoints[next], high), at(stemPoints[i], high)]
    ]) faces.push(jscad.geometries.poly3.fromPoints(points));
  }
  return jscad.geometries.geom3.create(faces);
}
type KeySite = { id: string; wall: 'side' | 'horizontal'; x: number; y: number; z: number; thickness: number; outerMax?: boolean };
function normalGeometry(g: Geom3, site: KeySite) {
  return site.outerMax ? translate([0, 0, site.thickness], jscad.transforms.mirrorZ(g)) : g;
}
function placeKey(g: Geom3, site: KeySite) {
  // Flat profile X becomes longitudinal Y; profile Y becomes wall height Z or transverse X.
  const oriented = site.wall === 'side'
    ? jscad.transforms.rotateY(Math.PI / 2, rotateZ(Math.PI / 2, g))
    : rotateZ(Math.PI / 2, g);
  return translate([site.x, site.y, site.z], oriented);
}

function dividerJoint(width: number, seam: number, floor: number, height: number, clearance: number, columns = 1, femaleDepth = DIVIDER_DEPTH) {
  const centers = Array.from({ length: columns }, (_, index) => width * (index + 0.5) / columns);
  const joints = centers.map(half => {
  const profile = polygon({ points: [[half - 7, seam + 0.2], [half - 11, seam - 5],
    [half + 11, seam - 5], [half + 7, seam + 0.2]] });
  const extrude = (shape: typeof profile, z: number, length: number) =>
    translate([0, 0, z], jscad.extrusions.extrudeLinear({ height: length }, shape));
  const pocket = jscad.expansions.expand({ delta: clearance, corners: 'chamfer' }, profile);
  // The lead-in grows one millimetre horizontally per millimetre of height
  // when the rear prints floor down. The socket stops at the intact front floor.
  const low = block(half - 12, seam + 0.02, floor + clearance, 24, 0.15, 0.01);
  const high = block(half - 12, seam - 5.01, floor + clearance + 5.05, 24, 5.2, height - floor - clearance - 5.05);
  const ramp = jscad.hulls.hull(low, high);
  return {
    pocket: extrude(pocket, floor, height - floor + 0.1),
    male: intersect(ramp, extrude(profile, floor + clearance, height - floor - clearance))
  };
  });
  const pocket = union(...joints.map(joint => joint.pocket));
  return {
    pocket,
    front: subtract(block(0, seam - femaleDepth, floor - 0.1, width, femaleDepth, height - floor + 0.1), pocket),
    rear: union(block(0, seam + SEAM_GAP / 2 - 0.01, floor - 0.1, width, 2.4, height - floor + 0.1),
      ...joints.map(joint => joint.male))
  };
}
export function createShelfManufacturing(p: ShelfDrawerParams, cards: CardSize[]) {
  const lower = createShelfManufacturingCore(p, cards);
  if (lower.resolved.mixedRows) return createMixedShelfManufacturing(p, cards, lower);
  const distinctUpper = lower.resolved.drawerUnits > 1 && (lower.resolved.compactPair || (!!p.upperDrawer && p.separateDrawerSettings !== false));
  if (!distinctUpper) return { ...lower, distinctUpper, items: lower.items.map(item => item.part === 'divider'
    ? { ...item, quantity: item.quantity * lower.resolved.drawerUnits } : item) };
  const upper = createShelfManufacturingCore(upperShelfDrawerParams(p), cards, 'upper');
  const upperItems = upper.items.filter(item => item.part === 'drawer' || item.part === 'handle' || item.part === 'divider');
  const copies = lower.resolved.compactPair ? lower.resolved.rows : 1;
  const items = lower.items.map(item => {
    if (item.part === 'drawer' || item.part === 'handle' || item.part === 'divider') return { ...item, quantity: item.part === 'divider' ? item.quantity * copies : copies, name: `Lower · ${item.name}` };
    return item;
  });
  items.push(...upperItems.map(item => ({ ...item, quantity: item.part === 'divider' ? item.quantity * copies : copies, id: `upper-${item.id}`, name: `Upper · ${item.name}` })));
  for (const item of upper.items.filter(item => item.part === 'key')) {
    if (!items.some(existing => existing.id === item.id)) items.push(item);
  }
  const assembly = [...lower.assembly, ...upper.assembly.filter(item => item.owner !== 'shell')
    .map(item => ({ ...item, upper: true }))];
  return { ...lower, items, assembly, distinctUpper };
}

function createMixedShelfManufacturing(p: ShelfDrawerParams, cards: CardSize[], shell: ReturnType<typeof createShelfManufacturingCore>) {
  const rows = ([0, 1] as const).map(row => {
    const config = mixedShelfDrawerRowParams(p, row);
    const base = createShelfManufacturingCore(config, cards);
    return base.resolved.compactPair ? [base, createShelfManufacturingCore(config, cards, 'upper')] : [base];
  });
  const items = shell.items.filter(item => item.part !== 'drawer' && item.part !== 'handle' && item.part !== 'divider');
  const assembly = shell.assembly.filter(item => item.owner === 'shell');
  let index = 0;
  for (const row of rows) for (const drawer of row) {
    const z = shell.resolved.drawerZOffsets[index];
    index++;
    for (const item of drawer.items) {
      if (item.part === 'drawer' || item.part === 'handle' || item.part === 'divider') {
        items.push({ ...item, id: `drawer-${index}-${item.id}`, name: `Drawer ${index} · ${item.name}`, quantity: item.part === 'divider' ? item.quantity : 1 });
      } else if (item.part === 'key' && !items.some(existing => existing.id === item.id)) items.push(item);
    }
    assembly.push(...drawer.assembly.filter(item => item.owner !== 'shell').map(item => ({ ...item, tierZ: z })));
  }
  return { ...shell, items, assembly, drawerCount: items.filter(item => item.part === 'drawer').length, distinctUpper: false };
}

export function createSlottedShelfDividers(p: ShelfDrawerParams, plan: Pick<ReturnType<typeof resolveShelfManufacturing>, 'slottedDividerCount' | 'resolved'>) {
  if (!plan.slottedDividerCount) return [];
  const r = plan.resolved;
  const { compartmentWidth, earReach, notchDepth } = shelfDividerSlotDimensions(r);
  const width = compartmentWidth - 2 * shelfDividerSideClearance(p);
  const usableHeight = r.drawerHeight - p.drawerFloor - 0.5;
  const earBottom = r.sideHeight - p.drawerFloor - notchDepth + 0.5;
  const earTop = r.sideHeight - p.drawerFloor - 0.2;
  const faceHeight = Math.min(Math.max(r.cardHeight, earBottom + 1), usableHeight - 4);
  const tabHeight = Math.min(7, usableHeight - faceHeight);
  const tabWidth = Math.min(width - 2, 36);
  const plate = union(block(0, 0, 0, width, faceHeight, 1.2),
    block((width - tabWidth) / 2, faceHeight - 0.1, 0, tabWidth, tabHeight + 0.1, 1.2),
    block(-earReach, earBottom, 0, width + 2 * earReach, earTop - earBottom, 1.2));
  return Array.from({ length: plan.slottedDividerCount }, (_, index) => {
    const label = p.slottedDividerLabels?.[index]?.trim().slice(0, 24) ?? '';
    const text = label ? createDividerTextGeometry(label, CARD_STORAGE_DIVIDER_TEXT_STROKE, CARD_STORAGE_DIVIDER_TEXT_DEPTH + 0.02) : null;
    let geometry = plate;
    if (text) {
      const [min, max] = jscad.measurements.measureBoundingBox(text);
      const factor = Math.min(1, (tabWidth - 2) / (max[0] - min[0]), (tabHeight - 2) / (max[1] - min[1]));
      geometry = subtract(plate, translate([width / 2 - (min[0] + max[0]) * factor / 2,
        faceHeight + tabHeight / 2 - (min[1] + max[1]) * factor / 2, 1.2 - CARD_STORAGE_DIVIDER_TEXT_DEPTH],
      jscad.transforms.scale([factor, factor, 1], text)));
    }
    return { id: `slotted-divider-${index + 1}`, name: label ? `Slotted divider · ${label}` : `Slotted divider ${index + 1}`, geometry };
  });
}

function createShelfManufacturingCore(p: ShelfDrawerParams, cards: CardSize[], tier: 'lower' | 'upper' = 'lower') {
  const plan = resolveShelfManufacturing(p, cards, tier);
  if (!plan.valid) throw new Error(plan.errors.join(' '));
  const parts = createShelfDrawerParts(p, cards, tier, plan.dividerSlots), r = plan.resolved, s = plan.settings;
  const items: ShelfManufacturingItem[] = [], keyGroups = new Map<string, { geometry: Geom3; quantity: number; thickness: number; owner: 'shell' | 'drawer' }>();
  const assembly: { part: ShelfPartId | 'key'; owner: 'shell' | 'drawer' | 'handle'; section: number; geometry: Geom3; upper?: boolean; tierZ?: number }[] = [];
  const add = (id: string, name: string, part: ShelfManufacturingItem['part'], geometry: Geom3, oriented: Geom3, quantity = 1) => {
    if ((part === 'drawer' || part === 'shell') && parts[part].color) {
      geometry = jscad.colors.colorize(parts[part].color!, geometry);
      oriented = jscad.colors.colorize(parts[part].color!, oriented);
    }
    const copies = part === 'drawer' || part === 'handle' ? r.drawerUnits : quantity;
    items.push({ id, name, part, geometry, quantity: copies, assembledSize: dimensions(geometry), ...fitShelfPrint(oriented, s) });
  };
  for (const part of ['shell', 'drawer'] as const) {
    const dividerDrawer = part === 'drawer' && plan.divider;
    const seated = plan.floorKeys || (part === 'shell' && plan.divider);
    const cuts = part === 'shell' ? plan.shellCuts : plan.drawerCuts;
    if (!cuts.length) {
      add(part, part === 'shell' ? 'Shell · whole' : 'Drawer · whole', part, parts[part], shelfPrintGeometry(parts, part));
      assembly.push({ part, owner: part, section: 0, geometry: parts[part] }); continue;
    }
    const sites: KeySite[] = [];
    cuts.forEach((y, seam) => {
      if (part === 'shell') {
        const verticalSites = Array.from({ length: r.rows }, (_, row) =>
          [(row + 0.2) * r.cellHeight, (row + 0.8) * r.cellHeight]).flat();
        for (const z of verticalSites) {
          sites.push({ id: `s${seam}`, wall: 'side', x: 0, y, z, thickness: r.panelThickness },
            { id: `s${seam}`, wall: 'side', x: r.bodyWidth - r.shellSkin, y, z, thickness: r.shellSkin, outerMax: true });
        }
        const horizontalSites = Array.from({ length: r.columns }, (_, column) =>
          [column * r.cellWidth + r.cellWidth * 0.2, column * r.cellWidth + r.cellWidth * 0.8]).flat();
        for (const x of horizontalSites) {
          sites.push({ id: `s${seam}`, wall: 'horizontal', x, y, z: 0, thickness: r.panelThickness },
            { id: `s${seam}`, wall: 'horizontal', x, y, z: r.bodyHeight - r.roofThickness, thickness: r.roofThickness, outerMax: true });
        }
      } else if (!dividerDrawer) {
        for (const z of [p.drawerFloor + 10, r.sideHeight - 10]) {
          sites.push({ id: `d${seam}`, wall: 'side', x: 0, y, z, thickness: r.drawerWall },
            { id: `d${seam}`, wall: 'side', x: r.drawerWidth - r.drawerWall, y, z, thickness: r.drawerWall, outerMax: true });
        }
        for (let index = 0; index < plan.floorKeysPerJoint; index++) {
          const x = r.drawerWidth * (index + 0.5) / plan.floorKeysPerJoint;
          sites.push({ id: `d${seam}`, wall: 'horizontal', x, y, z: 0, thickness: p.drawerFloor, outerMax: true });
        }
      }
    });
    const pockets = sites.map(site => seated
      ? placeKey(normalGeometry(seatedKey(site.thickness, s.jointClearance, true), site), site)
      : placeKey(flatKey(site.thickness + 0.02, s.jointClearance, true),
        { ...site, ...(site.wall === 'side' ? { x: site.x - 0.01 } : { z: site.z - 0.01 }) }));
    const keyed = pockets.length ? subtract(parts[part], ...pockets) : parts[part];
    const length = part === 'shell' ? p.depth : r.drawerDepth;
    const boundaries = [0, ...cuts, length];
    for (let i = 0; i < boundaries.length - 1; i++) {
      const start = boundaries[i] + (i ? SEAM_GAP / 2 : 0), end = boundaries[i + 1] - (i < cuts.length ? SEAM_GAP / 2 : 0);
      let g = intersect(keyed, block(-1, start, -1, r.width + 2, end - start, r.height + 2));
      if (plan.hybrid && part === 'drawer') g = lapDrawerSection(keyed, g, i, cuts[0], r.drawerWidth, r.drawerWall, p.drawerFloor, plan.lapWeb,
        plan.floorKeys ? floorKeyBands(r.drawerWidth, s.jointClearance) : []);
      if (dividerDrawer) {
        const joint = dividerJoint(r.drawerWidth, cuts[0], p.drawerFloor, r.sideHeight, s.jointClearance, r.cardRows, plan.dividerDepth);
        if (i === 0 && r.centerDivider) g = subtract(g, joint.pocket);
        g = union(g, i === 0 ? joint.front : joint.rear);
      }
      // Front shell rests on its opening rim, rear shell on its back.
      // Both mating ends face upward for the two-section shell.
      let oriented = g;
      if (part === 'shell') oriented = rotateX(i === 0 ? Math.PI / 2 : -Math.PI / 2, g);
      else if (plan.hybrid && i === 1 && !plan.rearDrawerFloorDown) oriented = rotateX(-Math.PI / 2, g);
      add(`${part}-${i + 1}`, `${part === 'shell' ? 'Shell' : 'Drawer'} · section ${i + 1}/${boundaries.length - 1}`, part,
        g, oriented);
      if (dividerDrawer) {
        const coupon = intersect(g, block(-1, cuts[0] - 24, -1, r.drawerWidth + 2, 48, r.drawerHeight + 2));
        add(`divider-test-${i + 1}`, `Divider test · section ${i + 1}`, 'sample', coupon, coupon);
      }
      assembly.push({ part, owner: part, section: i, geometry: g });
    }
    for (const site of sites) {
      const thickness = site.thickness - 0.2;
      const key = seated ? seatedKey(site.thickness, s.jointClearance) : flatKey(thickness, s.jointClearance);
      const groupId = `${seated ? 'seated-key' : 'key'}-${site.thickness.toFixed(3)}`;
      const existing = keyGroups.get(groupId);
      const quantity = part === 'drawer' ? r.drawerUnits : 1;
      if (existing) existing.quantity += quantity;
      else keyGroups.set(groupId, { geometry: key, quantity, thickness: site.thickness, owner: part });
      assembly.push({ part: 'key', owner: part, section: cuts.indexOf(site.y), geometry: seated
        ? placeKey(normalGeometry(key, site), site) : placeKey(key, { ...site,
          ...(site.wall === 'side' ? { x: site.x + 0.1 } : { z: site.z + 0.1 }) }) });
    }
  }
  add('handle', 'Handle', 'handle', parts.handle, shelfPrintGeometry(parts, 'handle'));
  for (const { id, name, geometry } of createSlottedShelfDividers(p, plan))
    add(id, name, 'divider', geometry, geometry);
  if (p.looseCardDividers) {
    const { compartmentWidth } = shelfDividerSlotDimensions(r);
    const width = Math.min(r.cardWidth, compartmentWidth - 2 * shelfDividerSideClearance(p));
    const height = Math.min(r.cardHeight, r.sideHeight - p.drawerFloor, r.drawerHeight - p.drawerFloor - 5.5);
    const tabWidth = Math.min(20, width / 2);
    const plate = union(block(0, 0, 0, width, height, 1.2),
      block((width - tabWidth) / 2, height - 0.1, 0, tabWidth, 5.1, 1.2));
    add('loose-card-divider', 'Removable card divider', 'divider', plate, plate, p.looseCardDividers);
  }
  assembly.push({ part: 'handle', owner: 'handle', section: 0, geometry: parts.handle });
  if (plan.hybrid) {
    const sampleKeys: [number, 'shell' | 'drawer'][] = [[r.shellSkin, 'shell'], [r.drawerWall, 'drawer']];
    if (plan.floorKeys) sampleKeys.push([p.drawerFloor, 'drawer']);
    for (const [thickness, owner] of sampleKeys) {
      const id = `seated-key-${thickness.toFixed(3)}`;
      if (!keyGroups.has(id)) keyGroups.set(id, { geometry: seatedKey(thickness, s.jointClearance), quantity: 1, thickness, owner });
    }
  }
  for (const [id, group] of keyGroups) {
    const seated = id.startsWith('seated-key-');
    add(id, `${seated ? 'Seated key' : 'Joining key'} · ${group.thickness.toFixed(1)} mm section`, 'key', group.geometry, group.geometry, group.quantity);
    // Low-cost fit samples: same pocket, wall thickness and wall printing direction.
    // A shell sample stands on its longitudinal end; a drawer sample stands on its lower edge.
    const owner = group.owner;
    const pocket = seated ? seatedKey(group.thickness, s.jointClearance, true) : flatKey(group.thickness + 0.02, s.jointClearance, true);
    const plate = subtract(block(-24, -12, -0.01, 48, 24, group.thickness + 0.02), pocket);
    for (const [side, start] of [['A', -24], ['B', SEAM_GAP / 2]] as const) {
      const width = 24 - SEAM_GAP / 2;
      const flat = intersect(plate, block(start, -13, 0, width, 26, group.thickness));
      const oriented = placeKey(flat, { id: '', wall: 'side', x: 0, y: 0, z: 0, thickness: group.thickness });
      add(`sample-${id}-${side}`, `${owner === 'shell' ? 'Shell' : 'Drawer'} joint sample ${side} · ${group.thickness.toFixed(1)} mm`,
        'sample', flat, owner === 'shell' ? rotateX(-Math.PI / 2, oriented) : oriented);
    }
  }
  if (plan.hybrid) {
    const width = plan.sampleWidth, length = 48, seam = length / 2;
    const floorSite: KeySite = { id: 'sample-floor', wall: 'horizontal', x: width / 2, y: seam, z: 0, thickness: p.drawerFloor, outerMax: true };
    const floor = plan.floorKeys ? subtract(block(0, 0, 0, width, length, p.drawerFloor),
      placeKey(normalGeometry(seatedKey(p.drawerFloor, s.jointClearance, true), floorSite), floorSite)) : block(0, 0, 0, width, length, p.drawerFloor);
    const bands = plan.floorKeys ? floorKeyBands(width, s.jointClearance, [width / 2]) : [];
    for (let i = 0; i < 2; i++) {
      const basic = intersect(floor, block(-1, i ? seam + SEAM_GAP / 2 : 0, -1,
        width + 2, seam - SEAM_GAP / 2, p.drawerFloor + 2));
      // Samples use the exact same lap helper and 3 mm edge bands as the real drawer.
      const g = lapDrawerSection(floor, basic, i, seam, width, r.drawerWall, p.drawerFloor, plan.lapWeb, bands);
      add(`sample-floor-${i ? 'B' : 'A'}`, `Floor lap sample ${i ? 'B · rear end down' : 'A · floor down'}`,
        'sample', g, i ? rotateX(-Math.PI / 2, g) : g);
    }
    const side = block(0, 0, p.drawerFloor, r.drawerWall, length, 30 - p.drawerFloor);
    const site: KeySite = { id: 'corner', wall: 'side', x: 0, y: seam, z: p.drawerFloor + 14, thickness: r.drawerWall };
    const corner = subtract(union(floor, side), placeKey(seatedKey(r.drawerWall, s.jointClearance, true), site));
    for (let i = 0; i < 2; i++) {
      const basic = intersect(corner, block(-1, i ? seam + SEAM_GAP / 2 : 0, -1,
        width + 2, seam - SEAM_GAP / 2, 32));
      const g = lapDrawerSection(corner, basic, i, seam, width, r.drawerWall, p.drawerFloor, plan.lapWeb, bands);
      add(`sample-corner-${i ? 'B' : 'A'}`, `C+F corner sample ${i ? 'B · rear end down' : 'A · floor down'}`,
        'sample', g, i ? rotateX(-Math.PI / 2, g) : g);
    }
  }
  return { ...plan, items, assembly, drawerOffset: parts.drawerOffset };
}

/** Replacement for the rear of an already printed 390 mm divider drawer. */
export function shelfDividerRearReplacement(p: ShelfDrawerParams, cards: CardSize[]) {
  const plan = resolveShelfManufacturing(p, cards);
  if (!plan.valid || !plan.divider || p.depth !== 390 || plan.drawerCuts.length !== 1)
    throw new Error('Select the original split 390 mm divider drawer.');
  const target = createShelfDrawerParts({ ...p, depth: 380 }, cards);
  const seam = plan.drawerCuts[0];
  const start = seam + SEAM_GAP / 2;
  const r = plan.resolved;
  const body = intersect(target.drawer, block(-1, start, -1, r.width + 2,
    target.resolved.drawerDepth - start, r.height + 2));
  const joint = dividerJoint(r.drawerWidth, seam, p.drawerFloor, r.sideHeight, plan.settings.jointClearance, r.cardRows, plan.dividerDepth);
  return fitShelfPrint(union(body, joint.rear), plan.settings);
}

export function shelfClosedFrontSample(p: ShelfDrawerParams, cards: CardSize[]) {
  const parts = createShelfDrawerParts({ ...p, labelWindow: false }, cards);
  const r = parts.resolved;
  const depth = Math.min(r.drawerDepth, Math.max(25, r.frontReserve + 5));
  const sample = intersect(parts.drawer, block(-1, -1, -1, r.drawerWidth + 2, depth + 1, r.drawerHeight + 2));
  return { geometry: sample, ...fitShelfPrint(sample, { ...defaultShelfManufacturing, ...p.manufacturing }) };
}

export function shelfCornerSamplePlate(model: ReturnType<typeof createShelfManufacturing>) {
  if (!model.hybrid) throw new Error('Select C+F to export the corner test set.');
  const ids = ['sample-corner-A', 'sample-corner-B', `seated-key-${model.drawerWall.toFixed(3)}`];
  if (model.floorKeys) ids.push(`seated-key-${model.drawerFloor.toFixed(3)}`);
  const selected = ids.map(id => model.items.find(i => i.id === id));
  if (selected.some(i => !i)) throw new Error('Corner test set is unavailable for this configuration.');
  const { settings: s } = model;
  let x = s.margin, y = s.margin, rowDepth = 0;
  return selected.map(item => {
    if (!item!.fits) throw new Error('A test part exceeds the configured print volume.');
    const [w, d] = item!.size;
    if (x + w > s.bedWidth - s.margin + 1e-6) { x = s.margin; y += rowDepth + 4; rowDepth = 0; }
    if (y + d > s.bedDepth - s.margin + 1e-6) throw new Error('The test set does not fit one plate. Export samples individually.');
    const geometry = translate([x, y, 0], item!.printGeometry);
    x += w + 4; rowDepth = Math.max(rowDepth, d);
    return geometry;
  });
}

function lapDrawerSection(source: Geom3, basic: Geom3, section: number, seam: number,
  width: number, wall: number, floor: number, web: number, keepBands: [number, number][] = []) {
  const edge = wall + 1, half = LAP_LENGTH / 2;
  const spans: [number, number][] = [];
  let start = edge;
  for (const [left, right] of [...keepBands].sort((a, b) => a[0] - b[0])) {
    if (left > start) spans.push([start, Math.min(left, width - edge)]);
    start = Math.max(start, right);
  }
  if (start < width - edge) spans.push([start, width - edge]);
  const valid = spans.filter(([a, b]) => b - a > 1e-6);
  if (!valid.length) return basic;
  const cuts = valid.map(([x, end]) => section === 0
    ? block(x, seam - half - SEAM_GAP / 2, web, end - x, half + 1, floor - web + 0.01)
    : block(x, seam - 1, -0.01, end - x, half + 1 + SEAM_GAP / 2, web + LAP_GAP + 0.01));
  const tongues = valid.map(([x, end]) => intersect(source, section === 0
    ? block(x, seam - SEAM_GAP / 2 - 0.01, 0, end - x, half + 0.01, web)
    : block(x, seam - half + SEAM_GAP / 2, web + LAP_GAP, end - x, half + 0.01, floor - web - LAP_GAP)));
  return union(subtract(basic, ...cuts), ...tongues);
}

function floorKeyBands(width: number, clearance: number, centers = [width * 0.25, width * 0.75]): [number, number][] {
  // Full-depth material continues at least 1.5 mm beyond each head pocket.
  const reach = KEY_HEIGHT + clearance + 1.5;
  return centers.map(x => [x - reach, x + reach]);
}

function combined(geometries: Geom3[]) {
  return jscad.geometries.geom3.create(geometries.flatMap(g => jscad.geometries.geom3.toPolygons(g)
    .map(poly => ({ ...poly, color: g.color ?? poly.color }))));
}
export function shelfJointPreview(model: ReturnType<typeof createShelfManufacturing>, separation: number, cotes?: ShelfPreviewCote[]) {
  const travel = Math.max(0, Math.min(50, separation));
  const geoms = model.assembly.map(item => {
    const offset: [number, number, number] = item.owner === 'shell' ? [0, 0, 0]
      : [...model.drawerOffset];
    offset[2] += item.tierZ ?? (item.upper ? model.resolved.drawerTierPitch : 0);
    if (item.owner !== 'shell') offset[0] += model.resolved.width + 30;
    offset[1] += travel * (item.section + (item.part === 'key' ? 0.5 : 0));
    const color: [number, number, number, number] = item.part === 'key' ? [0.95, 0.64, 0.25, 1] : item.owner === 'shell'
      ? (item.section % 2 ? [0.38, 0.53, 0.66, 1] : [0.2, 0.3, 0.43, 1])
      : [0.52, 0.65, 0.76, 1];
    const placed = translate(offset, item.geometry);
    if (cotes && item.part !== 'key') {
      const name = item.part === 'handle' ? 'Handle' : `${item.part === 'shell' ? 'Shell' : 'Drawer'} ${item.section + 1}`;
      cotes.push({ part: name, bounds: jscad.measurements.measureBoundingBox(placed) });
    }
    return jscad.colors.colorize(color, placed);
  });
  return combined(geoms);
}
export function shelfCornerAssemblyPreview(model: ReturnType<typeof createShelfManufacturing>, separation: number) {
  const front = model.items.find(i => i.id === 'sample-corner-A');
  const rear = model.items.find(i => i.id === 'sample-corner-B');
  const key = model.items.find(i => i.id === `seated-key-${model.drawerWall.toFixed(3)}`);
  if (!front || !rear || !key) throw new Error('Select C+F to view the corner samples.');
  const travel = Math.max(0, Math.min(50, separation));
  const site: KeySite = { id: 'sample', wall: 'side', x: 0, y: 24, z: model.lapWeb * 2 + model.lapGap + 14, thickness: model.drawerWall };
  const geometries = [
    jscad.colors.colorize([0.2, 0.3, 0.43, 1], front.geometry),
    jscad.colors.colorize([0.52, 0.65, 0.76, 1], translate([0, travel, 0], rear.geometry)),
    jscad.colors.colorize([0.95, 0.64, 0.25, 1], translate([-travel / 2, travel / 2, 0], placeKey(key.geometry, site)))
  ];
  if (model.floorKeys) {
    const floorKey = model.items.find(i => i.id === `seated-key-${model.drawerFloor.toFixed(3)}`)!;
    const floorSite: KeySite = { id: 'sample-floor', wall: 'horizontal', x: model.sampleWidth / 2, y: 24, z: 0, thickness: model.drawerFloor, outerMax: true };
    geometries.push(jscad.colors.colorize([0.95, 0.64, 0.25, 1], translate([0, travel / 2, travel / 2], placeKey(normalGeometry(floorKey.geometry, floorSite), floorSite))));
  }
  return combined(geometries);
}
export function shelfBedPreview(item: ShelfManufacturingItem, s: ShelfManufacturingSettings) {
  const frame = (x: number, y: number, w: number, d: number, thickness: number) => subtract(
    block(x, y, -0.4, w, d, 0.3), block(x + thickness, y + thickness, -0.5, w - 2 * thickness, d - 2 * thickness, 0.5));
  const bed = jscad.colors.colorize([0.4, 0.48, 0.55, 1], frame(0, 0, s.bedWidth, s.bedDepth, 1));
  const margin = jscad.colors.colorize([0.45, 0.7, 0.5, 1], frame(s.margin, s.margin,
    s.bedWidth - 2 * s.margin, s.bedDepth - 2 * s.margin, 0.5));
  const part = jscad.colors.colorize(item.fits ? [0.52, 0.65, 0.76, 1] : [0.9, 0.3, 0.25, 1],
    translate([s.margin, s.margin, 0], item.printGeometry));
  return combined([bed, margin, part]);
}

export function shelfPrintBed(s: ShelfManufacturingSettings): Geom3 {
  const bed = jscad.colors.colorize([0.18, 0.21, 0.25, 1], block(0, 0, -0.8, s.bedWidth, s.bedDepth, 0.6));
  const grid: Geom3[] = [];
  for (let x = 10; x < s.bedWidth; x += 10)
    grid.push(block(x - 0.1, 0, -0.19, 0.2, s.bedDepth, 0.02));
  for (let y = 10; y < s.bedDepth; y += 10)
    grid.push(block(0, y - 0.1, -0.19, s.bedWidth, 0.2, 0.02));
  return combined([bed, ...grid.map(line => jscad.colors.colorize([0.35, 0.39, 0.44, 1], line))]);
}

export function shelfManufacturingSets(model: ReturnType<typeof createShelfManufacturing>, combineDrawerHandle = false) {
  return (['shell', 'drawer', 'handle', 'divider'] as const).filter(part =>
    (part !== 'handle' || !combineDrawerHandle) && (part !== 'divider' || model.items.some(item => item.part === 'divider'))).map(part => {
    const items = model.items.filter(item => item.part === part || (combineDrawerHandle && part === 'drawer' && item.part === 'handle'));
    const pieces = items.flatMap(item => Array.from({ length: item.quantity }, () => ({
      name: item.name, geometry: item.printGeometry, size: item.size, key: false,
      parallelAxis: (item.part === 'shell' || (item.part === 'drawer' && Math.abs(item.size[2] - item.assembledSize[2]) < 1e-6))
        ? Math.abs(item.size[0] - item.assembledSize[0]) <= Math.abs(item.size[1] - item.assembledSize[0]) ? 1 : 0
        : undefined
    })));
    if (part === 'shell' || part === 'drawer') {
      const keys = model.assembly.filter(item => item.part === 'key' && item.owner === part);
      for (const item of model.items.filter(item => item.part === 'key')) {
        const count = keys.filter(key => {
          const size = dimensions(key.geometry);
          return Math.abs(Math.min(...size) - item.size[2]) < 0.001;
        }).length;
        const copies = part !== 'drawer' || model.resolved.mixedRows ? 1 : model.distinctUpper ? model.resolved.drawerUnits / 2 : model.resolved.drawerUnits;
        for (let i = 0; i < count * copies; i++) pieces.push({
          name: item.name, geometry: item.printGeometry, size: item.size, key: true, parallelAxis: undefined
        });
      }
    }
    // Shared preview/export layout. Keep distinct objects and their bed orientation.
    const placed = packShelfPrintPieces(pieces, model.settings);
    return {
      id: `set-${part}`, name: part === 'shell' ? 'Shell' : part === 'drawer' ? combineDrawerHandle ? 'Drawer + handle' : 'Drawer' : part === 'divider' ? 'Removable card dividers' : 'Handle',
      part, items, pieces: placed, plates: Math.max(0, ...placed.map(piece => piece.plateIndex)) + 1,
      fits: items.every(item => item.fits),
      geometry: combined([
        ...Array.from({ length: Math.max(0, ...placed.map(piece => piece.plateIndex)) + 1 }, (_, index) =>
          translate([index * (model.settings.bedWidth + 20), 0, 0], shelfPrintBed(model.settings))),
        ...placed.map((piece, index) => {
        const color: [number, number, number] | [number, number, number, number] = piece.key ? [0.95, 0.64, 0.25, 1]
          : piece.geometry.color ?? (part === 'handle' ? [0.87, 0.59, 0.34, 1]
          : index % 2 ? [0.52, 0.65, 0.76, 1] : [0.28, 0.39, 0.51, 1]);
        return jscad.colors.colorize(color, piece.geometry);
      })])
    };
  });
}
