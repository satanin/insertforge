import type { CardSleeveSelection } from '$lib/types/project';
import { effectiveCardSize } from '$lib/utils/projectCards';
import type { Box, CardSize } from '$lib/types/project';
import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { CounterStack } from './counterTray';
import { createBoxWithLidGrooves, createLid, createLidTextInlay, defaultLidParams } from './lid';
import { createOuterBody, getOuterCornerRadius } from './outerCorners';
import { vectorTextWithAccents } from './vectorTextWithAccents';
import { parseLabelFont, type LabelFontId } from './labelFontCatalog';
import { outlineLabelText, extrudeOutlineLabelText } from './labelFontGeometry';
import { createSnapBox, resolveSnapBox, snapTextDepth, type SnapBoxOptions } from './snapCardBox';
import { createCardAccessCutout } from './cardAccessCutout';

const { cuboid, polygon } = jscad.primitives;
const { union, subtract, intersect } = jscad.booleans;
const { translate, rotateX, rotateY, scale } = jscad.transforms;
const { path2 } = jscad.geometries;
const { expand } = jscad.expansions;
const { extrudeLinear } = jscad.extrusions;

export const DEFAULT_STORAGE_DIVIDER_COLOR = '#e8ad58';
export const CARD_STORAGE_DIVIDER_TEXT_DEPTH = 0.4;
export const CARD_STORAGE_DIVIDER_TEXT_STROKE = 1.2;
export const MIN_CARD_STORAGE_LID_WALL_THICKNESS = 3;
const MIN_CARD_STORAGE_LID_GUIDE_WEB = 0.6;
const LID_GUIDE_FIXED_DEPTH = 0.5;

export function minimumCardStorageLidWallThickness(lidClearance: number): number {
  const clearance = Number.isFinite(lidClearance) ? lidClearance : defaultCardStorageParams.lidClearance;
  const required = 2 * (clearance + LID_GUIDE_FIXED_DEPTH + MIN_CARD_STORAGE_LID_GUIDE_WEB);
  return Math.max(MIN_CARD_STORAGE_LID_WALL_THICKNESS, Math.ceil(required * 10) / 10);
}

export function storageColor(hex: string): [number, number, number, number] {
  const value = /^#[\da-f]{6}$/i.test(hex) ? hex : DEFAULT_STORAGE_DIVIDER_COLOR;
  return [
    parseInt(value.slice(1, 3), 16) / 255,
    parseInt(value.slice(3, 5), 16) / 255,
    parseInt(value.slice(5, 7), 16) / 255,
    1
  ];
}
function previewColor(hex: string): [number, number, number, number] {
  const [r, g, b] = storageColor(hex);
  const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return [linear(r), linear(g), linear(b), 1];
}

export function createDividerTextGeometry(text: string, strokeWidth: number, depth: number, font?: LabelFontId, mergeShortEdges = false): Geom3 | null {
  const selected = parseLabelFont(font);
  if (selected !== 'legacy') return text.trim() ? extrudeOutlineLabelText(outlineLabelText(text, selected, 8), depth, mergeShortEdges) : null;
  const shapes = vectorTextWithAccents({ height: 8, text })
    .filter((segment) => segment.length >= 2)
    .map((segment) =>
      extrudeLinear(
        { height: depth },
        expand(
          { delta: strokeWidth / 2, corners: 'round', segments: 128 },
          path2.fromPoints({ closed: false }, segment)
        )
      )
    );
  return shapes.length ? union(...shapes) : null;
}

export interface StorageDivider {
  id: string;
  label: string;
  tab: 'left' | 'center' | 'right' | 'full';
  color?: string;
  font?: LabelFontId;
}
export interface CardStorageParams extends CardSleeveSelection {
  snapBox?: SnapBoxOptions & { font: LabelFontId };
  outerCornerRadius?: number;
  cardSizeId: string;
  orientation: 'vertical' | 'horizontal';
  sizing: 'count' | 'length';
  count: number;
  exteriorLength: number;
  maxHeight: number | null;
  cardAngleMode?: 'fit' | 'upright';
  addTiltSupport?: boolean;
  cardAccessCutouts?: boolean;
  cardAccessDepthPercent?: number;
  wallThickness: number;
  floorThickness: number;
  clearance: number;
  dividerThickness: number;
  dividerColor?: string;
  tabHeight: number;
  lid: boolean;
  lidThickness: number;
  lidClearance: number;
  lidText?: string;
  lidTextColor?: string;
  lidTextMode?: 'emboss' | 'inlay';
  dividers: StorageDivider[];
}
export const defaultCardStorageParams: CardStorageParams = {
  outerCornerRadius: 3,
  cardSizeId: 'standard',
  orientation: 'horizontal',
  sizing: 'count',
  count: 100,
  exteriorLength: 150,
  maxHeight: null,
  addTiltSupport: true,
  wallThickness: 1.5,
  floorThickness: 1.5,
  clearance: 1,
  dividerThickness: 1.2,
  tabHeight: 10,
  lid: false,
  lidThickness: 3,
  lidClearance: 0.3,
  dividers: []
};

export function lidTextColor(p: CardStorageParams) {
  return p.lidTextColor && /^#[\da-f]{6}$/i.test(p.lidTextColor) ? p.lidTextColor : p.snapBox ? '#fafafa' : '#101010';
}

export function snapCardStorageParams(cardSizeId: string, lidText: string): CardStorageParams {
  return {
    ...defaultCardStorageParams, cardSizeId, lidText, lid: true, lidTextMode: 'inlay',
    wallThickness: 3, floorThickness: 2, outerCornerRadius: 2, dividers: [],
    snapBox: { magnetDepth: 2, pocketDiameter: 10.1, jointClearance: 0.2, font: 'cinzel-black' }
  };
}

export function getCardStorageAccessDepthPercent(p: CardStorageParams): number {
  const value = p.cardAccessDepthPercent;
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(100, value))
    : p.cardAccessCutouts === false ? 0 : 100;
}

export function resolveCardStorage(p: CardStorageParams, cards: CardSize[]) {
  const card = effectiveCardSize(cards.find((c) => c.id === p.cardSizeId), p);
  const errors: string[] = [];
  if (!card) errors.push('Choose an available card size.');
  const w = p.orientation === 'vertical' ? (card?.width ?? 63) : (card?.length ?? 88);
  const h = p.orientation === 'vertical' ? (card?.length ?? 88) : (card?.width ?? 63);
  const thickness = card?.thickness ?? 0.5;
  for (const [name, value, min] of [
    ['Wall', p.wallThickness, 1.2],
    ['Floor', p.floorThickness, 0.8],
    ['Clearance', p.clearance, 0.2],
    ['Divider thickness', p.dividerThickness, 0.8],
    ['Tab height', p.tabHeight, 4],
    ['Lid thickness', p.lidThickness, 1],
    ['Lid clearance', p.lidClearance, 0.1],
    ['Card width', w, 1],
    ['Card height', h, 1],
    ['Card thickness', thickness, 0.01]
  ] as [string, number, number][]) {
    if (!Number.isFinite(value) || value < min) errors.push(`${name} must be at least ${min} mm.`);
  }
  if (p.sizing === 'count' && (!Number.isInteger(p.count) || p.count < 1))
    errors.push('Card count must be a positive integer.');
  if (p.snapBox) {
    if (!p.lid || p.wallThickness !== 3 || p.dividers.length)
      errors.push('Snap boxes require the matching lid, 3 mm walls and no dividers.');
    try {
      const font = parseLabelFont(p.snapBox.font);
      if (font === 'legacy') throw new Error('Choose an outline font for the snap lid.');
      if (p.lidText?.trim()) outlineLabelText(p.lidText.trim(), font, 8);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Invalid lid text.');
    }
  } else if (p.lid) {
    const minimumWall = minimumCardStorageLidWallThickness(p.lidClearance);
    if (p.wallThickness < minimumWall)
      errors.push(`Wall must be at least ${minimumWall.toFixed(1)} mm with the current sliding-lid clearance.`);
  }
  if (p.dividers.some((d) => (d.tab === 'full' ? w : w / 3) <= 2))
    errors.push('The card width is too small for the selected tabs.');
  p.dividers.forEach((divider, index) => {
    try {
      const font = parseLabelFont(divider.font);
      if (font !== 'legacy' && divider.label.trim()) outlineLabelText(divider.label.trim(), font, 8);
    } catch (error) {
      errors.push(`Divider ${index + 1}: ${error instanceof Error ? error.message : 'Invalid label font.'}`);
    }
  });
  if (p.sizing === 'length' && (!Number.isFinite(p.exteriorLength) || p.exteriorLength <= 0))
    errors.push('Exterior length must be positive.');
  if (p.maxHeight !== null && (!Number.isFinite(p.maxHeight) || p.maxHeight <= 0))
    errors.push('Maximum height must be positive or Auto.');
  const tallest = h + (p.dividers.length ? p.tabHeight : 0);
  const plateThickness = Math.max(thickness, p.dividers.length ? p.dividerThickness : 0);
  // Reserve the protruding millimetre of a partially seated magnet above the cards.
  const overhead = p.floorThickness + (p.snapBox ? (p.snapBox.magnetDepth ? 3 : 2) + p.clearance
    : p.lid ? p.lidThickness + p.lidClearance : 0);
  const upright = !p.lid && p.cardAngleMode === 'upright';
  if (upright && p.maxHeight !== null && p.maxHeight <= p.floorThickness)
    errors.push('Maximum height must leave room for walls above the floor.');
  const projectedHeight = (a: number) => tallest * Math.cos(a) + plateThickness * Math.sin(a);
  let angle = 0;
  if (p.snapBox && p.maxHeight !== null && h + overhead > p.maxHeight) {
    errors.push('Maximum height is too small for upright cards and the snap lid.');
  } else if (!upright && p.maxHeight !== null && projectedHeight(0) + overhead > p.maxHeight) {
    // Limit to 60 degrees from upright to retain useful support and a finite pitch.
    const limit = Math.PI / 3;
    if (projectedHeight(limit) + overhead > p.maxHeight) {
      errors.push('Maximum height is too small for the cards, tabs and lid (maximum tilt 60°).');
      angle = limit;
    } else {
      let lo = 0,
        hi = limit;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (projectedHeight(mid) + overhead > p.maxHeight) lo = mid;
        else hi = mid;
      }
      angle = hi;
    }
  }
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const dividerDepth = (p.dividers.length * p.dividerThickness) / cos;
  // All plates rest on the floor. Their pitch is thickness / cos(angle).
  // Reserve the full tallest lean once, at the rear support, not once per group.
  const fixedDepth = 2 * (p.wallThickness + p.clearance) + tallest * sin + dividerDepth;
  const capacity =
    p.sizing === 'count'
      ? p.count
      : Math.max(0, Math.floor(((p.exteriorLength - fixedDepth) * cos) / thickness + 1e-8));
  const depth = p.sizing === 'length' ? p.exteriorLength : fixedDepth + (capacity * thickness) / cos;
  if (capacity < 1) errors.push('Exterior length cannot fit the separators and at least one card at this height.');
  const loadedHeight = overhead + projectedHeight(angle);
  const width = w + 2 * (p.clearance + p.wallThickness);
  const snap = p.snapBox && resolveSnapBox({ ...p.snapBox, width, depth, height: loadedHeight, floor: p.floorThickness });
  if (snap) errors.push(...snap.errors);
  const wallHeight = snap ? snap.half : upright
    ? Math.min(p.maxHeight ?? Infinity, p.floorThickness + h)
    : p.lid ? loadedHeight - p.lidThickness : p.floorThickness + h * cos + thickness * sin;
  const height = upright ? wallHeight : loadedHeight;
  const finiteDimension = (n: number) => (Number.isFinite(n) && n > 0 ? n : 1);
  return {
    width: finiteDimension(width),
    depth: finiteDimension(depth),
    height: finiteDimension(height),
    wallHeight,
    cardOverhang: upright ? Math.max(0, p.floorThickness + h - wallHeight) : 0,
    capacity: Number.isFinite(capacity) ? capacity : 0,
    angle,
    cardWidth: w,
    cardHeight: h,
    cardThickness: thickness,
    tallest,
    errors,
    valid: errors.length === 0
  };
}

export interface CardStoragePart {
  id: string;
  name: string;
  geometry: Geom3;
  text?: Geom3;
  assembled: Geom3;
  assembledText?: Geom3;
  /** Original solid before cutting a flush inlay, for single-material STL. */
  singleColor?: Geom3;
}

// With a lid, its cavity extends into the outer half of the wall. Keep
// rounding entirely in that exterior band so the square guides still fit.
export function getCardStorageCornerMargin(p: CardStorageParams): number {
  if (p.snapBox) return 2;
  return p.lid ? Math.max(0, p.wallThickness / 2 - p.lidClearance) : p.wallThickness;
}

export function getCardStorageCornerRadius(p: CardStorageParams, cards: CardSize[]): number {
  const r = resolveCardStorage(p, cards);
  return getOuterCornerRadius(p.outerCornerRadius, r.width, r.depth, getCardStorageCornerMargin(p));
}

function storageSequence(p: CardStorageParams, r: ReturnType<typeof resolveCardStorage>) {
  let remaining = r.capacity,
    cursor = 0;
  const cos = Math.cos(r.angle);
  return Array.from({ length: p.dividers.length + 1 }, (_, i) => {
    const count = Math.floor(remaining / (p.dividers.length + 1 - i));
    remaining -= count;
    const start = cursor;
    cursor += (count * r.cardThickness) / cos;
    const dividerStart = cursor;
    cursor += p.dividerThickness / cos;
    return { count, start, dividerStart };
  });
}

const block = (x: number, y: number, z: number, dx: number, dy: number, dz: number) =>
  cuboid({ size: [dx, dy, dz], center: [x + dx / 2, y + dy / 2, z + dz / 2] });

export function createCardStorageParts(p: CardStorageParams, cards: CardSize[], bodyColor?: string): CardStoragePart[] {
  const r = resolveCardStorage(p, cards);
  if (!r.valid) throw new Error(r.errors.join(' '));
  const { width: W, depth: D, wallHeight: H } = r;
  if (p.snapBox) {
    const text = p.lidText?.trim();
    const inlay = p.lidTextMode === 'inlay';
    const parts: CardStoragePart[] = createSnapBox({ ...p.snapBox, width: W, depth: D, height: r.height, floor: p.floorThickness },
      text ? createDividerTextGeometry(text, 1.2, snapTextDepth(inlay), p.snapBox.font, p.snapBox.font === 'cinzel-black') : null, inlay);
    if (bodyColor) for (const part of parts) part.geometry.color = storageColor(bodyColor);
    if (parts[1].text) parts[1].text.color = storageColor(lidTextColor(p));
    return parts;
  }
  const cornerRadius = getCardStorageCornerRadius(p, cards);
  const w = p.wallThickness,
    f = p.floorThickness,
    c = p.clearance;
  const box: Box = {
    id: 'card-storage-shell',
    name: p.lidText ?? 'Card Storage',
    trays: [],
    wallThickness: w,
    floorThickness: f,
    tolerance: c,
    fillSolidEmpty: false,
    customWidth: W,
    customDepth: D,
    customBoxHeight: H,
    lidParams: {
      ...defaultLidParams,
      thickness: p.lidThickness,
      showName: !!(p.lidText ?? 'Card Storage').trim(),
      textMode: p.lidTextMode ?? 'emboss'
    }
  };
  // Card Storage always opens along the card-stack direction. Box keeps its
  // longest-side default when no explicit direction is supplied.
  const fit = { clearance: p.lidClearance, plateThickness: p.lidThickness, slideAlong: 'y' as const };
  let body = p.lid
    ? createBoxWithLidGrooves(box, [], [], undefined, fit)!
    : subtract(block(0, 0, 0, W, D, H), block(w, w, f, W - 2 * w, D - 2 * w, H));
  if (r.angle > 0 && p.addTiltSupport !== false) {
    const supportHeight = r.cardHeight * Math.cos(r.angle);
    const lean = supportHeight * Math.tan(r.angle);
    const back = lean + c + w / 2;
    const wedge = extrudeLinear(
      { height: W - 2 * w },
      polygon({
        points: [
          [0, 0],
          [supportHeight, lean],
          [supportHeight, back],
          [0, back]
        ]
      })
    );
    // Local polygon (height, depth), extrusion along X after rotation.
    const support = translate([W - w, D - w - c - lean, f], rotateY(-Math.PI / 2, wedge));
    body = union(body, support);
  }
  const accessDepth = getCardStorageAccessDepthPercent(p);
  if (accessDepth > 0) {
    // Continue the opening through the centre of the tilted rear support.
    const cardHeight = r.cardHeight * Math.cos(r.angle);
    body = subtract(body, createCardAccessCutout(W / 2, r.cardWidth, cardHeight, f, w, H, D, accessDepth));
  }
  // Trim after adding the tilted rear support, keeping a single exterior
  // contour. Skip the Boolean for old projects and explicit square corners.
  if (cornerRadius > 0) body = intersect(body, createOuterBody(W, D, H, cornerRadius, cornerRadius));
  const parts: CardStoragePart[] = [];
  if (p.lid) {
    let lid = createLid(box, [], [], fit)!;
    if (cornerRadius > 0) {
      lid = intersect(lid, createOuterBody(W, D, w + p.lidThickness, cornerRadius, cornerRadius));
    }
    const text = createLidTextInlay(box) ?? undefined;
    if (text && p.lidTextColor) text.color = storageColor(lidTextColor(p));
    // Turn the printable lid over around its Y sliding axis, keeping the entry side.
    const pose = (g: Geom3) => translate([W, 0, H + p.lidThickness], rotateY(Math.PI, g));
    parts.push({
      id: 'lid',
      name: 'lid',
      geometry: lid,
      text,
      assembled: pose(lid),
      assembledText: text ? pose(text) : undefined
    });
  }
  parts.unshift({ id: 'body', name: 'body', geometry: body, assembled: body });
  p.dividers.forEach((divider, index) => {
    const tabWidth = divider.tab === 'full' ? r.cardWidth : r.cardWidth / 3;
    const tabX =
      divider.tab === 'right' ? r.cardWidth - tabWidth : divider.tab === 'center' ? (r.cardWidth - tabWidth) / 2 : 0;
    let plate = union(
      block(0, 0, 0, r.cardWidth, r.cardHeight, p.dividerThickness),
      block(tabX, r.cardHeight - 0.1, 0, tabWidth, p.tabHeight + 0.1, p.dividerThickness)
    );
    let text: Geom3 | undefined;
    if (divider.label.trim()) {
      const textGeometry = createDividerTextGeometry(
        divider.label.trim(),
        CARD_STORAGE_DIVIDER_TEXT_STROKE,
        CARD_STORAGE_DIVIDER_TEXT_DEPTH,
        divider.font
      );
      if (textGeometry) {
        const textBounds = jscad.measurements.measureBoundingBox(textGeometry);
        const factor = Math.min(
          1,
          (tabWidth - 2) / (textBounds[1][0] - textBounds[0][0]),
          (p.tabHeight - 2) / (textBounds[1][1] - textBounds[0][1])
        );
        const placeText = (geometry: Geom3) => {
          const bounds = jscad.measurements.measureBoundingBox(geometry);
          return translate(
            [
              tabX + tabWidth / 2 - ((bounds[0][0] + bounds[1][0]) * factor) / 2,
              r.cardHeight + p.tabHeight / 2 - ((bounds[0][1] + bounds[1][1]) * factor) / 2,
              p.dividerThickness - CARD_STORAGE_DIVIDER_TEXT_DEPTH
            ],
            scale([factor, factor, 1], geometry)
          );
        };
        text = placeText(textGeometry);
        plate = subtract(plate, text);
      }
    }
    plate.color = storageColor(divider.color ?? p.dividerColor ?? DEFAULT_STORAGE_DIVIDER_COLOR);
    // Rotate the upright divider around its vertical axis. Flipping only its
    // face would mirror the lettering and swap the perceived left/right tabs.
    // Export geometry remains flat in its print pose.
    const faceOpening = (geometry: Geom3) =>
      translate([r.cardWidth, 0, p.dividerThickness], rotateY(Math.PI, geometry));
    const pose = (geometry: Geom3) =>
      translate(
        [w + c, w + c + storageSequence(p, r)[index].dividerStart + p.dividerThickness * Math.cos(r.angle), f],
        rotateX(Math.PI / 2 - r.angle, faceOpening(geometry))
      );
    parts.push({
      id: divider.id,
      name: `divider-${index + 1}-${divider.label || 'blank'}`,
      geometry: plate,
      text,
      assembled: pose(plate),
      assembledText: text ? pose(text) : undefined
    });
  });
  return parts;
}

export function createCardStoragePreview(
  p: CardStorageParams,
  cards: CardSize[],
  bodyColor = '#3d7a6a',
  layout: 'assembled' | 'sideBySide' | 'bodyOnly' = 'assembled',
  parts?: CardStoragePart[]
): Geom3 {
  const r = resolveCardStorage(p, cards);
  // Keep the rest of the project view usable while invalid inputs are being edited.
  if (!r.valid) return jscad.geometries.geom3.create();
  return jscad.geometries.geom3.create(
    (parts ?? createCardStorageParts(p, cards)).flatMap((part) => {
      if (layout === 'bodyOnly' && part.id === 'lid') return [];
      const beside = part.id === 'lid' && layout === 'sideBySide';
      const geometry = beside ? translate([r.width + 10, 0, 0], part.geometry) : part.assembled;
      const text = beside ? part.text && translate([r.width + 10, 0, 0], part.text) : part.assembledText;
      return [
        ...jscad.geometries.geom3.toPolygons(geometry).map((poly) => ({
          ...poly,
          color: previewColor(
            part.id === 'body' || part.id === 'lid'
              ? bodyColor
              : (p.dividers.find((divider) => divider.id === part.id)?.color ??
                  p.dividerColor ??
                  DEFAULT_STORAGE_DIVIDER_COLOR)
          )
        })),
        ...(text
          ? jscad.geometries.geom3
              .toPolygons(text)
              .map((poly) => ({ ...poly, color: part.id === 'lid' ? previewColor(lidTextColor(p)) : [0.04, 0.04, 0.04, 1] as [number, number, number, number] }))
          : [])
      ];
    })
  );
}

export function getCardStoragePositions(p: CardStorageParams, cards: CardSize[]): CounterStack[] {
  const r = resolveCardStorage(p, cards);
  if (!r.valid) return [];
  const cos = Math.cos(r.angle),
    sin = Math.sin(r.angle);
  // Partition the illustrative stack around the loose plates, without saving group counts.
  return storageSequence(p, r)
    .map(({ count, start }) => {
      return {
        shape: 'custom',
        customBaseShape: 'rectangle',
        customShapeName: 'Card',
        x: p.wallThickness + p.clearance,
        y: p.wallThickness + p.clearance + start - (r.cardThickness * sin * sin) / (2 * cos),
        z: p.floorThickness + (r.cardThickness * sin) / 2,
        width: r.cardWidth,
        length: r.cardWidth,
        thickness: r.cardThickness,
        count,
        color: '#b5c8d8',
        hexPointyTop: false,
        isEdgeLoaded: true,
        edgeOrientation: 'crosswise',
        slotWidth: r.cardWidth,
        slotDepth: (count * r.cardThickness) / cos,
        isCardDivider: true,
        cardDividerHeight: r.cardHeight,
        cardDividerProjectedHeight: r.cardHeight * cos,
        cardDividerBaseDepth: (count * r.cardThickness) / cos,
        cardDividerLeanOffset: r.cardHeight * sin,
        cardDividerTiltAngle: r.angle
      };
    })
    .filter((stack) => stack.count > 0) as CounterStack[];
}
