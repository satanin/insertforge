import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { CardSize, ProjectCardSleeve } from '$lib/types/project';
import { defaultCardStorageParams, resolveCardStorage } from './cardStorageTray';
import { DEFAULT_CARD_SLEEVE_THICKNESSES } from '$lib/utils/projectCards';
import { createSlottedShelfDividers, resolveShelfManufacturing, type ShelfManufacturingSettings } from './shelfManufacturing';
import { KALLAX_MODULAR_DRAWER_WALL } from './shelfReference';

export interface ShelfDrawerParams {
  cardSizeId: string; sleeve: ProjectCardSleeve; orientation: 'vertical' | 'horizontal';
  depth: number; shellThickness: number; drawerWall: number; drawerFloor: number;
  slidingClearance: number; cardClearance: number; headroom: number;
  extraCavityWidth?: number;
  extraCavityHeight?: number;
  drawerWallOverride?: number;
  openShellBack?: boolean;
  fixedCardDividers?: number;
  slottedCardDividers?: number;
  slottedDividerSlots?: boolean;
  slottedDividerLabels?: string[];
  looseCardDividers?: number;
  stackingEnabled?: boolean; labelWindow?: boolean; labelWidth?: number; labelHeight?: number;
  handleColor?: string;
  drawerColor?: string;
  shellColor?: string;
  roofThickness?: number; socketWebThickness?: number; handleClearance?: number; handleRetention?: boolean;
  manufacturing?: ShelfManufacturingSettings;
  bottomTracks?: boolean;
  columns?: 1 | 2 | 3;
  rows?: 1 | 2;
  stackedDrawers?: boolean;
  lowDrawers?: boolean;
  lowDrawerRows?: [boolean, boolean];
  upperDrawer?: ShelfDrawerTierOptions;
  separateDrawerSettings?: boolean;
  fullHeightWalls?: boolean;
  centerDivider?: boolean;
  /** Number of longitudinal compartments when dividers are enabled; defaults to module width. */
  interiorRows?: 2 | 3;
  labelWindows?: 1 | 2 | 3;
  wideHandle?: boolean;
  /** Oriented card envelope used to size the structure before content was changed.
   * A snapshot, independent of the card catalogue and the current contents. */
  systemCardEnvelope?: { width: number; height: number };
}
export type ShelfDrawerTierOptions = Partial<Pick<ShelfDrawerParams,
  'fullHeightWalls' | 'centerDivider' | 'interiorRows' | 'labelWindow' | 'labelWindows' | 'wideHandle' | 'drawerColor' | 'handleColor' | 'drawerWallOverride' | 'fixedCardDividers' | 'slottedCardDividers' | 'slottedDividerSlots' | 'slottedDividerLabels' | 'looseCardDividers'>> &
  { customWindow?: boolean; jointStyle?: ShelfManufacturingSettings['jointStyle'] };

export function upperShelfDrawerParams(params: ShelfDrawerParams): ShelfDrawerParams {
  const { jointStyle, customWindow: _customWindow, ...drawerOptions } = (params.separateDrawerSettings !== false ? params.upperDrawer : undefined) ?? {};
  return { ...params, ...drawerOptions,
    ...(jointStyle && params.manufacturing ? { manufacturing: { ...params.manufacturing, jointStyle } } : {}),
    rows: 1, stackedDrawers: isCompactShelfDrawerPair(params), upperDrawer: undefined };
}
export function isCompactShelfDrawerPair(params: ShelfDrawerParams): boolean {
  return params.stackedDrawers === true && ((params.rows ?? 1) === 1 || params.lowDrawers === true);
}
export function hasShelfDividerSlots(params: ShelfDrawerParams): boolean {
  return params.slottedDividerSlots ?? ((params.slottedCardDividers ?? params.fixedCardDividers ?? 0) > 0);
}
export function shelfMixedDrawerRows(params: ShelfDrawerParams): [boolean, boolean] | undefined {
  const rows = params.lowDrawerRows;
  return params.rows === 2 && params.stackedDrawers && rows && rows[0] !== rows[1] ? rows : undefined;
}

export function mixedShelfDrawerRowParams(params: ShelfDrawerParams, row: 0 | 1): ShelfDrawerParams {
  const drawer = row === 0 ? params : upperShelfDrawerParams(params);
  return { ...drawer, rows: 1, stackedDrawers: shelfMixedDrawerRows(params)?.[row] === true,
    lowDrawers: undefined, lowDrawerRows: undefined, upperDrawer: undefined };
}
export interface ShelfDrawerModule { id: string; name: string; nameMode?: 'auto' | 'custom'; type: 'card-drawer'; params: ShelfDrawerParams; placement?: { column: number; row: number }; customSettings?: { depth?: boolean; labelWindow?: boolean }; }
export interface ShelfFrameParams { columns: number; rows: number; pitchWidth: number; pitchHeight: number; depth: number; wall: number; }
export interface ShelfFrameModule { id: string; name: string; type: 'open-frame'; params: ShelfFrameParams; }
export type ShelfModule = ShelfDrawerModule | ShelfFrameModule;
export type ShelfPartId = 'shell' | 'drawer' | 'handle';
export const STANDARD_SHELF_DEPTH = 380;
export const DEFAULT_SHELF_DRAWER_COLOR = '#85a6c2';
export const DEFAULT_SHELF_SHELL_COLOR = '#334d6e';
export const DEFAULT_SHELF_TRIM_COLOR = '#405c6e';
export const defaultShelfDrawerParams: ShelfDrawerParams = {
  cardSizeId: 'standard', sleeve: 'none', orientation: 'vertical', depth: STANDARD_SHELF_DEPTH,
  shellThickness: 3, drawerWall: 2, drawerFloor: 2, slidingClearance: 0.5,
  cardClearance: 1, headroom: 8, stackingEnabled: true,
  labelWindow: true, labelWidth: 63, labelHeight: 88, handleColor: '#df9756', drawerColor: DEFAULT_SHELF_DRAWER_COLOR, shellColor: DEFAULT_SHELF_SHELL_COLOR
};
export const MIN_STACK_SOCKET_WEB = 1.2;
// Keep custom sides thinner than the fixed frontal wall and guide lead-in.
export const MAX_SHELF_DRAWER_WALL_OVERRIDE = 6;
export function minimumShelfDrawerWallOverride(jointStyle: ShelfManufacturingSettings['jointStyle']) {
  return jointStyle === 'lap-keys' || jointStyle === 'seated-keys' ? 2 : 1.2;
}
const JOINT_HEIGHT = 2.4, JOINT_NECK = 27, JOINT_HEAD = 30, JOINT_GAP = 0.2, HANDLE_GAP = 0.25;
const { cuboid, polygon } = jscad.primitives;
const { union, subtract, intersect } = jscad.booleans;
const { translate, rotateX, rotateY, rotateZ } = jscad.transforms;
const { extrudeLinear } = jscad.extrusions;

export function resolveShelfDrawer(p: ShelfDrawerParams, cards: CardSize[], tier: 'lower' | 'upper' = 'lower') {
  const errors: string[] = [];
  for (const [count, max] of [[p.slottedCardDividers ?? p.fixedCardDividers, 12], [p.looseCardDividers, 12]] as const) {
    if (count !== undefined && (!Number.isInteger(count) || count < 0 || count > max))
      errors.push(`Choose a divider count from 0 to ${max}.`);
  }
  const drawerWall = p.drawerWallOverride ?? (p.extraCavityWidth === undefined ? p.drawerWall
    : p.manufacturing?.jointStyle === 'lap-keys' || p.manufacturing?.jointStyle === 'seated-keys' ? KALLAX_MODULAR_DRAWER_WALL : defaultShelfDrawerParams.drawerWall);
  const minimumDrawerWall = minimumShelfDrawerWallOverride(p.manufacturing?.jointStyle);
  if (p.drawerWallOverride !== undefined && (!Number.isFinite(drawerWall) || drawerWall < minimumDrawerWall || drawerWall > MAX_SHELF_DRAWER_WALL_OVERRIDE))
    errors.push(`Drawer wall thickness: choose a value between ${minimumDrawerWall} and ${MAX_SHELF_DRAWER_WALL_OVERRIDE} mm.`);
  for (const [key, min, max] of [
    ['depth', 45, 1000], ['shellThickness', 1.2, 10], ['drawerWall', 1.2, 10],
    ['drawerFloor', 0.8, 10], ['slidingClearance', 0.1, 3], ['cardClearance', 0.2, 10], ['headroom', 0, 40]
  ] as [keyof ShelfDrawerParams, number, number][]) {
    const value = p[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
      errors.push(`${key}: choose a value between ${min} and ${max} mm.`);
  }
  if (p.extraCavityWidth !== undefined && (!Number.isFinite(p.extraCavityWidth) || p.extraCavityWidth < 0))
    errors.push('Extra cavity width must be a non-negative number.');
  if (p.extraCavityHeight !== undefined && (!Number.isFinite(p.extraCavityHeight) || p.extraCavityHeight < 0))
    errors.push('Extra cavity height must be a non-negative number.');
  const stacking = p.stackingEnabled !== false;
  const socketWebThickness = p.socketWebThickness ?? MIN_STACK_SOCKET_WEB;
  const roofThickness = p.roofThickness ?? p.shellThickness;
  const handleClearance = p.handleClearance ?? HANDLE_GAP;
  for (const [name, value, min, max] of [
    ['Socket backing', socketWebThickness, 1, 3], ['Roof thickness', roofThickness, 1.2, 10],
    ['Handle clearance', handleClearance, 0.08, 0.5]
  ] as [string, number, number, number][]) {
    if (!Number.isFinite(value) || value < min || value > max) errors.push(`${name}: choose ${min}–${max} mm.`);
  }
  const handleRetention = p.handleRetention === true;
  const panelThickness = stacking ? Math.max(p.shellThickness, JOINT_HEIGHT + JOINT_GAP + socketWebThickness) : p.shellThickness;
  const compactPair = isCompactShelfDrawerPair(p);
  const labelWindow = !compactPair && p.labelWindow !== false;
  // Reserve a Premium-sleeved label independently of the stored card sleeve.
  const premiumThickness = Math.max(DEFAULT_CARD_SLEEVE_THICKNESSES.premium,
    ...cards.filter(card => !card.id.startsWith('inventory-'))
      .map(card => card.sleeveThicknesses?.premium ?? 0).filter(value => Number.isFinite(value) && value > 0));
  const labelFaceWall = 2.4, labelBackWall = 2.4;
  const handleTongueThickness = 1.4;
  const labelSlotDepth = Math.max(handleTongueThickness + 2 * handleClearance, premiumThickness + 0.6);
  const labelSlotY = labelFaceWall;
  const frontThickness = Math.max(labelFaceWall + labelSlotDepth + labelBackWall, drawerWall);
  const handleWall = 2.4, handleDrop = 8;
  const handleRise = 0, handleStopHeight = 3, handleStopWidth = 3;
  const handleSeatDepth = handleWall + HANDLE_GAP;
  const handleBayDepth = handleWall + 3 * handleClearance;
  const frontReserve = frontThickness + handleBayDepth;
  const shellSkin = p.shellThickness;
  const drawerDepth = p.depth - shellSkin - 2 * p.slidingClearance;
  const content = resolveCardStorage({ ...defaultCardStorageParams,
    cardSizeId: p.cardSizeId, sleeve: p.sleeve, orientation: p.orientation,
    sizing: 'length', exteriorLength: drawerDepth - (frontReserve - drawerWall),
    wallThickness: drawerWall, floorThickness: p.drawerFloor, clearance: p.cardClearance,
    lid: false, maxHeight: null, dividers: []
  }, cards);
  errors.push(...content.errors);
  const systemCardWidth = p.systemCardEnvelope?.width ?? content.cardWidth;
  const systemCardHeight = p.systemCardEnvelope?.height ?? content.cardHeight;
  if (![systemCardWidth, systemCardHeight].every(value => Number.isFinite(value) && value > 0))
    errors.push('System card envelope must contain positive finite dimensions.');
  const labelCardWidth = p.labelWidth ?? 63, labelCardHeight = p.labelHeight ?? 88;
  if (!Number.isFinite(labelCardWidth) || labelCardWidth < 20 || labelCardWidth > 150 ||
    !Number.isFinite(labelCardHeight) || labelCardHeight < 20 || labelCardHeight > 180)
    errors.push('Identification card must be 20–150 mm wide and 20–180 mm high.');
  // 1.5 mm per edge is an explicit sleeve envelope allowance, not a universal sleeve standard.
  const labelSleeveMargin = 1.5;
  const labelWidth = labelCardWidth + 2 * labelSleeveMargin;
  const labelHeight = labelCardHeight + 2 * labelSleeveMargin;
  const columns = p.columns ?? 1;
  if (![1, 2, 3].includes(columns)) errors.push('Choose a single, double or triple-width drawer.');
  const centerDivider = columns > 1 && p.centerDivider !== false;
  const compartments = centerDivider ? (p.interiorRows ?? columns) : 1;
  if (centerDivider && (!Number.isInteger(compartments) || compartments < 2 || compartments > columns)) errors.push('Choose a supported number of interior compartments.');
  const cardRows = centerDivider ? compartments : columns;
  const labelWindows = centerDivider && p.labelWindows === compartments ? compartments : 1;
  const singleDrawerWidth = Math.max(systemCardWidth + 2 * (p.cardClearance + p.drawerWall), labelWidth + 0.6 + 2 * p.drawerWall)
    + (p.extraCavityWidth ?? 0);
  const cellWidth = singleDrawerWidth + panelThickness + shellSkin + 2 * p.slidingClearance;
  const drawerWidth = columns === 1 ? singleDrawerWidth : columns * cellWidth - panelThickness - shellSkin - 2 * p.slidingClearance;
  const labelSlotWidth = labelWidth + 0.6;
  const labelSlotXs = labelWindows > 1
    ? Array.from({ length: compartments }, (_, index) => compartments === columns
      ? (drawerWidth - (columns - 1) * cellWidth - labelSlotWidth) / 2 + index * cellWidth
      : drawerWall + (drawerWidth - (compartments + 1) * drawerWall) / compartments * (index + 0.5) + index * drawerWall - labelSlotWidth / 2)
    : [(drawerWidth - labelSlotWidth) / 2];
  const wideHandle = columns > 1 && p.wideHandle === true;
  const labelHandleGap = 0.85;
  const rows = p.rows ?? 1;
  if (rows !== 1 && rows !== 2) errors.push('Choose a standard or double-height drawer.');
  const standardDrawerHeight = Math.max(p.drawerFloor + systemCardHeight + p.headroom,
    p.drawerFloor + labelHeight + handleDrop + labelHandleGap) + (p.extraCavityHeight ?? 0);
  const bottomTracks = p.bottomTracks !== false;
  const trackHeight = bottomTracks ? 0.5 : 0, trackWidth = Math.max(3, p.drawerWall);
  const drawerZ = panelThickness + trackHeight;
  const cellHeight = drawerZ + standardDrawerHeight + p.slidingClearance + roofThickness;
  const mixedRows = shelfMixedDrawerRows(p);
  const drawerUnits = mixedRows ? 3 : compactPair ? 2 * rows : rows === 2 && p.stackedDrawers === true ? 2 : 1;
  const extraHeight = rows === 2 && drawerUnits === 1 ? cellHeight : 0;
  const lipClearance = 2, lipThickness = 2.4;
  const sideGap = p.slidingClearance;
  const lipRootThickness = lipThickness + sideGap + p.drawerWall;
  const rebatedHeight = p.drawerFloor + systemCardHeight * 0.5 + extraHeight;
  const lipZ = drawerZ + rebatedHeight + lipClearance;
  const drawerTierPitch = compactPair ? lipZ + lipRootThickness - drawerZ : cellHeight;
  const lowDrawerHeight = compactPair
    ? Math.min(lipZ - drawerZ, cellHeight - roofThickness - lipZ - lipRootThickness) - p.slidingClearance
    : standardDrawerHeight + extraHeight;
  const drawerHeight = compactPair && tier === 'lower'
    ? drawerTierPitch - p.slidingClearance
    : lowDrawerHeight;
  const labelZ = p.drawerFloor + extraHeight;
  const availableCardWidth = (drawerWidth - 2 * drawerWall - (centerDivider ? (compartments - 1) * drawerWall : 0)) / cardRows - 2 * p.cardClearance;
  const availableCardHeight = drawerHeight - p.drawerFloor - p.headroom;
  if (!compactPair && (content.cardWidth > availableCardWidth + 1e-6 || content.cardHeight > availableCardHeight + 1e-6))
    errors.push(`These cards need ${content.cardWidth.toFixed(1)} × ${content.cardHeight.toFixed(1)} mm; this drawer allows ${availableCardWidth.toFixed(1)} × ${availableCardHeight.toFixed(1)} mm per row including the configured clearances and headroom. Choose another format, sleeve or orientation.`);
  const handleStopZ = drawerHeight - handleWall - HANDLE_GAP;
  if (2 * trackWidth >= drawerWidth || drawerWidth < 26 || drawerHeight < p.drawerFloor + 30 || content.cardHeight < 14)
    errors.push('Card format is too small for the handle and bearing tracks.');
  const frontOverhang = 0;
  const bodyWidth = drawerWidth + panelThickness + shellSkin + 2 * sideGap;
  // Only bottom/left contain female sockets and need the thicker backing.
  const bodyHeight = cellHeight * rows;
  const fullHeightWalls = compactPair || p.fullHeightWalls === true;
  const sideHeight = fullHeightWalls ? lowDrawerHeight : rebatedHeight;
  const rampStart = Math.min(drawerDepth * 0.15, frontThickness + 14);
  const rampEnd = Math.min(drawerDepth - drawerWall, rampStart + Math.min(55, drawerDepth * 0.35));
  const lipStart = compactPair ? Math.max(10, frontThickness + handleClearance + handleWall + 2 * p.slidingClearance) : rampEnd + p.slidingClearance;
  const drawerZOffsets = mixedRows ? mixedRows.flatMap((low, row) => {
    const z = row * cellHeight;
    return low ? [z, z + lipZ + lipRootThickness - drawerZ] : [z];
  }) : Array.from({ length: drawerUnits }, (_, index) => compactPair
    ? Math.floor(index / 2) * cellHeight + (index % 2) * drawerTierPitch
    : index * drawerTierPitch);
  const stackKeyHeight = stacking ? JOINT_HEIGHT : 0;
  return { valid: errors.length === 0, errors,
    width: bodyWidth + stackKeyHeight, depth: p.depth, height: bodyHeight + stackKeyHeight, drawerWall,
    bodyWidth, bodyHeight, cellWidth, cellHeight, columns, rows, drawerUnits, mixedRows, compactPair, drawerTierPitch, drawerZOffsets, centerDivider, compartments, cardRows, labelWindows, labelSlotXs, wideHandle, drawerWidth, drawerDepth, drawerHeight, drawerZ,
    capacity: content.capacity * cardRows * drawerUnits, capacityPerRow: content.capacity, cardWidth: content.cardWidth, cardHeight: content.cardHeight,
    cardThickness: content.cardThickness, frontThickness, panelThickness, shellSkin, roofThickness, socketWebThickness, bottomTracks, trackHeight, trackWidth,
    frontReserve, handleWall, handleTongueThickness, handleDrop, handleRise, handleSeatDepth, handleBayDepth,
    handleStopHeight, handleStopWidth, handleStopZ, labelHandleGap,
    handleHeight: handleDrop, sideGap, frontOverhang,
    handleClearance, handleRetention,
    fullHeightWalls, sideHeight, rampStart, rampEnd, lipStart, lipClearance, lipThickness, lipRootThickness, lipZ,
    systemCardWidth, systemCardHeight, availableCardWidth, availableCardHeight,
    stacking, stackKeyHeight, stackClearance: JOINT_GAP,
    socketWeb: stacking ? panelThickness - JOINT_HEIGHT - JOINT_GAP : 0,
    jointStart: 10, labelWindow, labelWidth, labelHeight, labelZ,
    labelCardWidth, labelCardHeight, labelSleeveMargin, premiumThickness,
    labelFaceWall, labelBackWall, labelSlotDepth, labelSlotY,
    labelX: (drawerWidth - labelWidth) / 2,
    labelSlotX: (drawerWidth - labelWidth - 0.6) / 2, labelSlotWidth: labelWidth + 0.6,
    handleProjection: 16 - p.slidingClearance
  };
}

function block(x: number, y: number, z: number, w: number, d: number, h: number): Geom3 {
  return cuboid({ size: [w, d, h], center: [x + w / 2, y + d / 2, z + h / 2] });
}
function sideProfile(x: number, thickness: number, points: [number, number][]): Geom3 {
  return translate([x, 0, 0], rotateZ(Math.PI / 2, rotateX(Math.PI / 2,
    extrudeLinear({ height: thickness }, polygon({ points })))));
}
function alongY(profile: ReturnType<typeof polygon>, start: number, end: number): Geom3 {
  return translate([0, end, 0], rotateX(Math.PI / 2, extrudeLinear({ height: end - start }, profile)));
}
export function jointProfile(clearance = 0) {
  const shape = polygon({ points: [[-JOINT_NECK / 2, -0.1], [JOINT_NECK / 2, -0.1],
    [JOINT_HEAD / 2, JOINT_HEIGHT], [-JOINT_HEAD / 2, JOINT_HEIGHT]] });
  return clearance ? jscad.expansions.expand({ delta: clearance, corners: 'chamfer' }, shape) : shape;
}
export function shelfSocketProfile() {
  // Widen each flank by 0.1 mm without deepening the socket or changing its stop.
  const socket = jointProfile(JOINT_GAP);
  return jscad.hulls.hull(...[-0.1, 0.1].map(x => jscad.transforms.translate([x, 0], socket)));
}
export function shelfPartRgb(hex: string | undefined, fallback = '#df9756'): [number, number, number] {
  const value = /^#[0-9a-f]{6}$/i.test(hex ?? '') ? hex! : fallback;
  return [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16) / 255) as [number, number, number];
}

// Assembly: X left→right, Y front→back, Z bottom→top.
export function createShelfDrawerParts(p: ShelfDrawerParams, cards: CardSize[], tier: 'lower' | 'upper' = 'lower', dividerSlots?: number[]) {
  const r = resolveShelfDrawer(p, cards, tier);
  if (!r.valid) throw new Error(r.errors.join(' '));
  const s = r.panelThickness, g = p.slidingClearance, t = r.drawerWall, f = p.drawerFloor;
  const w = r.drawerWidth, d = r.drawerDepth, h = r.drawerHeight;
  const floor = block(0, 0, 0, r.bodyWidth, p.depth, s);
  const skin = r.shellSkin;
  const leftWall = block(0, 0, s, s, p.depth, r.bodyHeight - s - r.roofThickness);
  const rightWall = block(r.bodyWidth - skin, 0, s, skin, p.depth, r.bodyHeight - s - r.roofThickness);
  const backPanel = block(s, p.depth - skin, s, r.bodyWidth - s - skin, skin, r.bodyHeight - s - r.roofThickness);
  const roof = block(0, 0, r.bodyHeight - r.roofThickness, r.bodyWidth, p.depth, r.roofThickness);
  const drawerX = s + r.sideGap;
  const tracks = r.bottomTracks ? [drawerX, drawerX + w - r.trackWidth].map(x => sideProfile(x, r.trackWidth, [
    [0, s], [p.depth - s, s], [p.depth - s, s + r.trackHeight], [4, s + r.trackHeight], [0, s + 0.2]
  ])) : [];
  // Keep the guide entirely behind the printed drawer's tall front transition.
  // Its reach grows at 45 degrees from the side wall for front-rim-down
  // printing. The taper removes material from the former rectangular guide.
  const lipReach = r.sideGap + p.drawerWall;
  // Both bearing faces are flat. Keep the full root thickness through the tip
  // so the upper surface can support a future tier without weakening the root.
  function createLip(start: number, right = false): Geom3 {
    const end = p.depth - skin + 0.1;
    if (start >= end) return jscad.geometries.geom3.create();
    const leadLength = Math.min(lipReach, end - start);
    const points: [number, number][] = [
      [s - 0.1, start], [s, start], [s + leadLength, start + leadLength],
      ...(start + leadLength < end ? [[s + leadLength, end] as [number, number]] : []),
      [s - 0.1, end]
    ];
    const footprint = right ? points.map(([x, y]): [number, number] =>
      [r.bodyWidth - skin + s - x, y]).reverse() : points;
    return translate([0, 0, r.lipZ], extrudeLinear({ height: r.lipRootThickness }, polygon({ points: footprint })));
  }
  const leftLip = createLip(r.lipStart);
  const rightLip = createLip(r.lipStart, true);
  const standardLips = union(leftLip, rightLip);
  const guideLips = r.fullHeightWalls && !r.compactPair ? jscad.geometries.geom3.create() : standardLips;
  const male: Geom3[] = [], female: Geom3[] = [];
  if (r.stacking) {
    const rail = alongY(jointProfile(), r.jointStart, p.depth);
    const socket = alongY(shelfSocketProfile(), r.jointStart - JOINT_GAP, p.depth + 0.1);
    for (let column = 0; column < r.columns; column++) {
      const x = (column + 0.5) * r.cellWidth;
      male.push(translate([x, 0, r.bodyHeight], rail));
      female.push(translate([x, 0, 0], socket));
    }
    for (let row = 0; row < r.rows; row++) {
      const z = (row + 0.5) * r.cellHeight;
      male.push(translate([r.bodyWidth, 0, z], rotateY(Math.PI / 2, rail)));
      female.push(translate([0, 0, z], rotateY(Math.PI / 2, socket)));
    }
  }
  const sharedDoubleHeight = r.rows === 2 && r.drawerUnits > 1;
  // Keep a continuous bearing rim and both sides of the rear stop. Separate
  // openings leave the shared middle floor supported at the back.
  const back = p.openShellBack ? subtract(backPanel, ...(sharedDoubleHeight ? [0, r.cellHeight] : [0]).map(base => {
    const rim = 7;
    const bottom = base + s + rim;
    const top = base + (sharedDoubleHeight ? r.cellHeight : r.bodyHeight) - r.roofThickness - rim;
    const width = r.bodyWidth - s - skin - 2 * rim;
    const opening = jscad.primitives.roundedRectangle({
      size: [width, top - bottom],
      center: [s + rim + width / 2, (bottom + top) / 2],
      roundRadius: 4, segments: 16
    });
    return alongY(opening, p.depth - skin - 0.1, p.depth + 0.1);
  })) : backPanel;
  const upperTracks = sharedDoubleHeight ? tracks.map(track => translate([0, 0, r.cellHeight], track)) : [];
  // Match a standard shell's roof clearance at the front. Behind the face,
  // taper back to the original floor with a 45° slope for rear-down printing.
  const middleFloor = sharedDoubleHeight ? [
    translate([0, 0, r.cellHeight], floor),
    sideProfile(0, r.bodyWidth, [
      [0, r.cellHeight - r.roofThickness],
      [r.roofThickness, r.cellHeight],
      [r.roofThickness, r.cellHeight + 0.1],
      [0, r.cellHeight + 0.1]
    ])
  ] : [];
  const guideTiers = !r.fullHeightWalls || r.compactPair ? [0] : [];
  if (sharedDoubleHeight && (r.compactPair || !upperShelfDrawerParams(p).fullHeightWalls)) guideTiers.push(r.cellHeight);
  const mixedGuides = r.mixedRows?.flatMap((low, index) => {
    const row = index as 0 | 1;
    const config = resolveShelfDrawer(mixedShelfDrawerRowParams(p, row), cards);
    if (config.fullHeightWalls && !low) return [];
    return [{ z: row * r.cellHeight, start: config.lipStart }];
  });
  const shellGuides = mixedGuides?.map(({ z, start }) => translate([0, 0, z], union(
    createLip(start), createLip(start, true)
  ))) ?? guideTiers.map(z => translate([0, 0, z], standardLips));
  const cutawayGuides = mixedGuides?.map(({ z, start }) => translate([0, 0, z],
    createLip(start)))
    ?? guideTiers.map(z => translate([0, 0, z], leftLip));
  const shellBase = union(floor, leftWall, rightWall, back, roof, ...middleFloor, ...tracks, ...upperTracks,
    ...shellGuides, ...male);
  const shell = female.length ? subtract(shellBase, ...female) : shellBase;
  const cutawayBase = union(floor, leftWall, back, ...middleFloor, ...tracks, ...upperTracks,
    ...cutawayGuides);
  const shellCutaway = female.length ? subtract(cutawayBase, ...female) : cutawayBase;
  const sideHeight = r.sideHeight;
  const rampStart = Math.min(d * 0.15, r.frontThickness + 14);
  const rampEnd = Math.min(d - t, rampStart + Math.min(55, d * 0.35));
  const sidePoints: [number, number][] = r.fullHeightWalls ? [[0, f], [d, f], [d, sideHeight], [0, sideHeight]]
    : [[0, f], [d, f], [d, sideHeight],
    [rampEnd, sideHeight], [rampStart, h], [0, h]];
  const faceLeft = -r.frontOverhang, faceWidth = w + 2 * r.frontOverhang;
  const frontBase = block(faceLeft, 0, f, faceWidth, r.frontThickness, h - f);
  let front = frontBase;
  if (r.labelWindow) {
    // Both cuts open at the top. No protruding frame or upper crossbar needs
    // to bridge empty space as the upright drawer is printed from its floor.
    front = subtract(frontBase, ...r.labelSlotXs.flatMap(x => [
      block(x, r.labelSlotY, r.labelZ, r.labelSlotWidth, r.labelSlotDepth, h - r.labelZ + 0.1),
      block(x + 3, -0.1, r.labelZ + 3, r.labelSlotWidth - 6, r.labelFaceWall + 0.2, h - r.labelZ - 3 + 0.1)]));
  } else {
    const faceThickness = Math.min(r.frontThickness, Math.max(t, r.labelFaceWall));
    const reinforcementBottom = h - r.handleDrop - r.handleClearance - r.labelBackWall;
    const rampBottom = reinforcementBottom - (r.frontThickness - faceThickness);
    // Grow the upper socket backing at 45 degrees from the thin front wall.
    // The solid band extends one backing-wall thickness below the tongue seat.
    front = sideProfile(faceLeft, faceWidth, [
      [0, f], [faceThickness, f], [faceThickness, rampBottom],
      [r.frontThickness, reinforcementBottom], [r.frontThickness, h], [0, h]
    ]);
  }
  const dividerFront = r.labelWindow ? r.frontThickness : Math.min(r.frontThickness, Math.max(t, r.labelFaceWall));
  const centerWalls = r.centerDivider ? Array.from({ length: r.compartments - 1 }, (_, index) =>
    block(t + (index + 1) * (w - 2 * t + t) / r.compartments - t, dividerFront - 0.1, f - 0.1,
      t, d - dividerFront - t + 0.2, sideHeight - f + 0.1)) : [];
  const drawerBase = union(block(0, 0, 0, w, d, f), block(faceLeft, 0, 0, faceWidth, r.frontThickness, f), front, ...centerWalls,
    block(0, d - t, f, w, t, sideHeight - f), sideProfile(0, t, sidePoints),
    sideProfile(w - t, t, sidePoints));
  // Recess only the central frontal edge. Both full-height side-wall junctions
  // stay continuous, and their inner faces guide the removable handle sideways.
  const fit = r.handleClearance;
  const handleLeft = (r.wideHandle ? t : Math.max(t, r.labelSlotX)) + fit;
  const handleWidth = w - 2 * handleLeft;
  const recessedDrawer = subtract(drawerBase,
    block(t, -0.1, h - r.handleSeatDepth, w - 2 * t, r.frontThickness + 0.1, r.handleSeatDepth + 0.1),
    ...r.labelSlotXs.map(x => block(x, r.labelSlotY, h - r.handleDrop - fit,
      r.labelSlotWidth, r.labelSlotDepth, r.handleDrop + fit + 0.1)));
  // The tall backing remains the load path between the two U legs. Shoulders
  // support the bridge at its ends, behind (never inside) the card channel.
  const stopBands = [
    [r.labelSlotY + r.labelSlotDepth, r.frontThickness - r.labelSlotY - r.labelSlotDepth]];
  const stops = [t, w - t - r.handleStopWidth].flatMap(x => stopBands.map(([y, depth]) =>
    block(x, y, r.handleStopZ - r.handleStopHeight - 0.1, r.handleStopWidth, depth,
      r.handleStopHeight + 0.1)));
  let drawer = union(recessedDrawer, ...stops);
  const slots = dividerSlots ?? (hasShelfDividerSlots(p) ? resolveShelfManufacturing(p, cards, tier).dividerSlots : []);
  if (slots.length) {
    const { notchDepth } = shelfDividerSlotDimensions(r);
    const bottom = sideHeight - notchDepth;
    const radius = 0.8;
    const cuts = slots.map(y => {
      const arc = Array.from({ length: 7 }, (_, index): [number, number] => {
        const angle = index * Math.PI / 12;
        return [0.8 + radius * (1 - Math.cos(angle)), sideHeight - radius + radius * Math.sin(angle)];
      });
      return sideProfile(-0.1, w + 0.2, [
        [y - 0.45, bottom], [y + 0.45, bottom], [y + 0.8, bottom + 0.35],
        ...arc.map(([x, z]): [number, number] => [y + x, z]),
        [y + 0.8 + radius, sideHeight + 0.1], [y - 0.8 - radius, sideHeight + 0.1],
        ...arc.toReversed().map(([x, z]): [number, number] => [y - x, z]),
        [y - 0.8, bottom + 0.35]
      ]);
    });
    drawer = subtract(drawer, ...cuts);
  }
  const outerFront = r.labelSlotY + fit;
  const innerFront = outerFront + r.handleTongueThickness;
  const outerBack = r.frontThickness + fit + r.handleWall;
  const low = h - r.handleDrop, cap = h - r.handleWall;
  // The U bridge sits flush with the drawer top, entirely between its sides.
  let saddle = sideProfile(handleLeft, handleWidth, [
    [outerFront, low], [innerFront, low], [innerFront, cap],
    [r.frontThickness + fit, cap], [r.frontThickness + fit, low],
    [outerBack, low], [outerBack, h], [outerFront, h]
  ]);
  // Tongues enter only the actual label sockets; the upper bridge stays continuous.
  if (r.wideHandle || r.labelWindows > 1) {
    const tongue = block(handleLeft, outerFront, low, handleWidth, r.handleTongueThickness, cap - low);
    const tongues = r.labelSlotXs.map(x => intersect(tongue,
      block(x + fit, outerFront - 0.01, low - 0.01, r.labelSlotWidth - 2 * fit, r.handleTongueThickness + 0.02, cap - low + 0.02)));
    saddle = union(subtract(saddle, tongue), ...tongues);
  }
  // A short L grip replaces the tall wedge. Its continuous flat top is the
  // print-bed face: the U legs and finger lip grow upwards without bridging.
  const grip = sideProfile(handleLeft, handleWidth, [
    [-16, low + 1], [-15, low], [-16 + r.handleWall, low],
    [-16 + r.handleWall, cap], [outerFront + 0.1, cap],
    [outerFront + 0.1, h], [-16, h]
  ]);
  let handleBody = union(saddle, grip);
  let retentionClip: Geom3 | null = null;
  if (r.handleRetention) {
    // Rear spring tongue grows directly from the U bridge when printed inverted.
    // Thicken toward the rear relief, preserving the mating face and bump.
    // Two open-ended slots isolate the flexure; no suspended beam is added.
    const clipThickness = 1.2;
    const clipX = w / 2 - 3, clipY = r.frontThickness + fit;
    const clipZ = low + 1;
    handleBody = subtract(handleBody,
      block(clipX - 0.6, clipY - 0.01, low - 0.1, 0.6, r.handleWall + 0.02, cap - low + 0.1),
      block(clipX + 6, clipY - 0.01, low - 0.1, 0.6, r.handleWall + 0.02, cap - low + 0.1),
      block(clipX, clipY + clipThickness, low - 0.1, 6, r.handleWall - clipThickness + 0.01, cap - low + 0.1));
    const bump = sideProfile(clipX, 6, [[clipY + 0.01, clipZ - 0.5],
      [clipY + 0.01, clipZ + 0.5], [clipY - 0.3, clipZ]]);
    retentionClip = union(block(clipX, clipY, low, 6, clipThickness, cap - low), bump);
    handleBody = union(handleBody, bump);
    drawer = subtract(drawer,
      block(clipX - 0.2, r.frontThickness - 0.35, clipZ - 0.65, 6.4, 0.36, 1.3));
  }
  drawer = jscad.colors.colorize([...shelfPartRgb(p.drawerColor, DEFAULT_SHELF_DRAWER_COLOR), 1], drawer);
  const handle = jscad.colors.colorize([...shelfPartRgb(p.handleColor), 1], handleBody);
  const shellRgb: [number, number, number, number] = [...shelfPartRgb(p.shellColor, DEFAULT_SHELF_SHELL_COLOR), 1];
  return { shell: jscad.colors.colorize(shellRgb, shell), shellCutaway: jscad.colors.colorize(shellRgb, shellCutaway), drawer, handle, guideLips, retentionClip,
    dividerSlots: slots,
    drawerOffset: [drawerX, g, r.drawerZ] as [number, number, number], resolved: r };
}

export function shelfDividerSlotDimensions(r: ReturnType<typeof resolveShelfDrawer>) {
  return {
    compartmentWidth: (r.drawerWidth - (r.compartments + 1) * r.drawerWall) / r.compartments,
    // Two dividers can share a centre-wall notch at the same depth.
    earReach: r.compartments === 1 ? r.drawerWall : r.drawerWall / 2,
    notchDepth: 8
  };
}

export function shelfDividerSideClearance(p: ShelfDrawerParams): number {
  const joint = p.manufacturing?.jointStyle;
  return joint === 'keys' || joint === 'seated-keys' || joint === 'lap-keys' ? 0.4 : 0.2;
}

export function shelfPrintGeometry(parts: ReturnType<typeof createShelfDrawerParts>, part: ShelfPartId): Geom3 {
  // Shell on its back; handle on the continuous top bridge of the inverted U.
  const oriented = part === 'shell' ? rotateX(-Math.PI / 2, parts.shell)
    : part === 'handle' ? rotateX(Math.PI, parts.handle) : parts.drawer;
  const bounds = jscad.measurements.measureBoundingBox(oriented);
  return translate(bounds[0].map(v => -v) as [number, number, number], oriented);
}

export function shelfExplodeOffsets(amount: number, drawerDepth: number, handleHeight: number) {
  const progress = Number.isFinite(amount) ? Math.max(0, Math.min(100, amount)) : 0;
  return {
    drawerTravel: Math.min(progress / 70, 1) * (drawerDepth + 20),
    handleLift: Math.max(0, (progress - 70) / 30) * (handleHeight + 10)
  };
}

export type ShelfPreviewCote = { part: string; bounds: [[number, number, number], [number, number, number]] };

export function createShelfPreview(p: ShelfDrawerParams, cards: CardSize[], extraction: number, contents: boolean,
  options: { cutaway?: boolean; stack?: boolean; adjacent?: boolean; print?: boolean; drawerOpenFraction?: number; focusDrawer?: number; cotes?: ShelfPreviewCote[]; assembledDrawer?: Geom3; assembledUpper?: Geom3; cardSpans?: [number, number][]; upperCardSpans?: [number, number][] } = {}) {
  const parts = createShelfDrawerParts(p, cards), r = parts.resolved;
  const upperParams = !r.mixedRows && r.drawerUnits > 1 && (r.compactPair || (p.upperDrawer && p.separateDrawerSettings !== false))
    ? upperShelfDrawerParams(p) : null;
  const upper = upperParams ? createShelfDrawerParts(upperParams, cards, 'upper') : null;
  const mixedParts = r.mixedRows ? ([0, 1] as const).flatMap(row => {
    const params = mixedShelfDrawerRowParams(p, row);
    const parts = createShelfDrawerParts(params, cards);
    const lower = { params, parts };
    return parts.resolved.compactPair ? [lower, { params, parts: createShelfDrawerParts(params, cards, 'upper') }] : [lower];
  }) : undefined;
  const drawer = options.assembledDrawer ?? parts.drawer;
  const color = (geom: Geom3, rgb: [number, number, number]) => jscad.colors.colorize([...rgb, 1], geom);
  const geoms: Geom3[] = [];
  if (options.print) {
    let x = 0;
    for (const part of ['shell', 'drawer', 'handle'] as const) {
      const geom = shelfPrintGeometry(parts, part);
      geoms.push(color(translate([x, 0, 0], geom), part === 'handle' ? shelfPartRgb(p.handleColor) : part === 'shell' ? shelfPartRgb(p.shellColor, DEFAULT_SHELF_SHELL_COLOR) : shelfPartRgb(p.drawerColor, DEFAULT_SHELF_DRAWER_COLOR)));
      x += jscad.measurements.measureBoundingBox(geom)[1][0] + 15;
    }
  } else {
    const offset = [...parts.drawerOffset] as [number, number, number];
    const exploded = shelfExplodeOffsets(extraction, r.drawerDepth, r.handleHeight);
    offset[1] -= options.drawerOpenFraction === undefined ? exploded.drawerTravel : options.drawerOpenFraction * r.drawerDepth;
    const handleOffset = [...offset] as [number, number, number];
    handleOffset[2] += exploded.handleLift;
    const lateralTravel = (r.bodyWidth + 18) * Math.max(0, Math.min(1, (extraction - 60) / 10));
    const focusedTravel = options.drawerOpenFraction === undefined
      ? (r.drawerDepth + 20) * Math.min(extraction / 60, 1) - exploded.drawerTravel
      : 0;
    const lateralOffset = (tier: number) => tier === options.focusDrawer
      ? lateralTravel * (options.adjacent && r.stacking ? -1 : 1)
      : 0;
    const installedDividers = Array.from({ length: r.drawerUnits }, (_, tier) => {
      const mixed = mixedParts?.[tier];
      const tierParts = mixed?.parts ?? (tier % 2 && upper ? upper : parts);
      const tierParams = mixed?.params ?? (tier % 2 && upperParams ? upperParams : p);
      const slots = tierParts.dividerSlots;
      const count = tierParams.slottedCardDividers ?? tierParams.fixedCardDividers ?? 0;
      if (!count || slots.length < count) return [];
      return createSlottedShelfDividers(tierParams, { resolved: tierParts.resolved, slottedDividerCount: count })
        .map(({ geometry }, index) => {
          const y = slots[Math.floor((index + 1) * slots.length / (count + 1))];
          return { y, geometry: translate([tierParts.resolved.drawerWall + shelfDividerSideClearance(tierParams), y + 0.6, tierParams.drawerFloor],
            rotateX(Math.PI / 2, geometry)) };
        });
    });
    options.cotes?.push({ part: 'Shell', bounds: jscad.measurements.measureBoundingBox(parts.shell) });
    const addDrawers = (drawerPosition: [number, number, number], handlePosition: [number, number, number], primary = false) => {
      for (let tier = 0; tier < r.drawerUnits; tier++) {
        const lift: [number, number, number] = [
          primary ? lateralOffset(tier) : 0,
          primary && tier === options.focusDrawer ? -focusedTravel : 0,
          r.drawerZOffsets[tier]
        ];
        const mixed = mixedParts?.[tier];
        const isUpper = tier % 2 === 1 && upper;
        const tierParams = mixed?.params ?? (isUpper && upperParams ? upperParams : p);
        const drawerGeometry = translate(lift, translate(drawerPosition, mixed?.parts.drawer ?? (isUpper ? options.assembledUpper ?? upper.drawer : drawer)));
        const handleGeometry = translate(lift, translate(handlePosition, mixed?.parts.handle ?? (isUpper ? upper.handle : parts.handle)));
        if (primary && tier === (options.focusDrawer ?? 0)) {
          options.cotes?.push({ part: 'Drawer', bounds: jscad.measurements.measureBoundingBox(drawerGeometry) },
            { part: 'Handle', bounds: jscad.measurements.measureBoundingBox(handleGeometry) });
        }
        geoms.push(color(drawerGeometry, shelfPartRgb(tierParams.drawerColor, DEFAULT_SHELF_DRAWER_COLOR)),
          color(handleGeometry, shelfPartRgb(tierParams.handleColor)));
        for (const divider of installedDividers[tier])
          geoms.push(color(translate(lift, translate(drawerPosition, divider.geometry)), [0.94, 0.64, 0.29]));
      }
    };
    geoms.push(color(options.cutaway ? parts.shellCutaway : parts.shell, shelfPartRgb(p.shellColor, DEFAULT_SHELF_SHELL_COLOR)));
    addDrawers(offset, handleOffset, true);
    const neighbours = [...(options.stack && r.stacking ? [[0, 0, r.bodyHeight]] : []),
      ...(options.adjacent && r.stacking ? [[r.bodyWidth, 0, 0]] : [])];
    for (const position of neighbours) {
      const pos = position as [number, number, number];
      geoms.push(color(translate(pos, parts.shell), shelfPartRgb(p.shellColor, DEFAULT_SHELF_SHELL_COLOR)));
      const drawerPos = parts.drawerOffset.map((v, i) => v + pos[i]) as [number, number, number];
      addDrawers(drawerPos, drawerPos);
    }
    if (contents && !r.compactPair && !r.mixedRows) for (let tier = 0; tier < r.drawerUnits; tier++) {
      const tierDimensions = tier && upper ? upper.resolved : r;
      const tierOffset: [number, number, number] = [
        offset[0] + lateralOffset(tier),
        offset[1] - (tier === options.focusDrawer ? focusedTravel : 0),
        offset[2] + r.drawerZOffsets[tier]
      ];
      const { drawerWall } = tierDimensions;
      const dividerThickness = tierDimensions.centerDivider ? drawerWall : 0;
      const rowWidth = (tierDimensions.drawerWidth - 2 * drawerWall - (tierDimensions.cardRows - 1) * dividerThickness) / tierDimensions.cardRows;
      const spans = (tier && upper ? options.upperCardSpans : options.cardSpans) ?? [[tierDimensions.frontReserve + p.cardClearance,
        tierDimensions.frontReserve + p.cardClearance + tierDimensions.capacityPerRow * tierDimensions.cardThickness]];
      for (let column = 0; column < tierDimensions.cardRows; column++) for (const [start, end] of spans.flatMap(([low, high]) => {
        const cuts = column === 0 ? installedDividers[tier].map(part => part.y).filter(y => y > low && y < high) : [];
        return [low, ...cuts.map(y => y + 0.8)].map((start, index): [number, number] =>
          [start, index < cuts.length ? cuts[index] - 0.8 : high]);
      })) {
        const depth = Math.floor((end - start) / tierDimensions.cardThickness) * tierDimensions.cardThickness;
        if (depth <= 0) continue;
        geoms.push(color(translate(tierOffset, block(drawerWall + (rowWidth - tierDimensions.cardWidth) / 2 + column * (rowWidth + dividerThickness), start,
          p.drawerFloor, tierDimensions.cardWidth, depth, tierDimensions.cardHeight)), [0.8, 0.62, 0.35]));
      }
      if (tierDimensions.labelWindow) for (const x of tierDimensions.labelSlotXs) geoms.push(color(translate(tierOffset,
        block(x + 0.3, tierDimensions.labelSlotY + (tierDimensions.labelSlotDepth - tierDimensions.premiumThickness) / 2, tierDimensions.labelZ,
          tierDimensions.labelWidth, tierDimensions.premiumThickness, tierDimensions.labelHeight)), [0.85, 0.78, 0.62]));
    }
  }
  return jscad.geometries.geom3.create(geoms.flatMap(g => jscad.geometries.geom3.toPolygons(g).map(poly => ({ ...poly, color: g.color }))));
}
