import jscad from '@jscad/modeling';
import type { CardSize } from '$lib/types/project';
import { jointProfile, resolveShelfDrawer, type ShelfModule } from './shelfStorage';
import { layoutShelfOpening } from './shelfLayout';
import { KALLAX_REFERENCE } from './shelfReference';
import { createShelfTrimHook, TRIM_RETURN } from './shelfTrim';

export interface ShelfBottomSupport {
  index: number; position: 'front' | 'rear'; x: number; y: number;
  width: number; height: number; connectorXs: number[];
}

// User measured 8 mm above shell bodies, before subtracting the 2.4 mm roof keys.
export const BOTTOM_MEASURED_BODY_CLEARANCE = 8;
export const BOTTOM_ROOF_MARGIN = 0.6;
export const BOTTOM_PORT_WALL = 0.9;
export const BOTTOM_PORT_WIDTH = 20;
export const BOTTOM_KEY_THICKNESS = 2.8;
export const BOTTOM_KEY_SHIFT = 8;
export function createShelfBottomKey() {
  return createShelfTrimHook({ bladeThickness: BOTTOM_KEY_THICKNESS, shaftTop: 18 });
}

export function planShelfBottomSupports(modules: ShelfModule[], cards: CardSize[]): { pieces: ShelfBottomSupport[]; error: string } {
  const layout = layoutShelfOpening(modules, cards);
  if (layout.fittedHeight) return { pieces: [], error: 'The fitted module height replaces bottom supports.' };
  const reference = modules.find(module => module.type === 'card-drawer');
  if (reference?.type !== 'card-drawer' || !layout.placed.length) return { pieces: [], error: 'Add stacking drawers first.' };
  const r = resolveShelfDrawer(reference.params, cards);
  const { columns } = layout;
  const bottom = layout.placed.filter(piece => piece.row === 0);
  if (bottom.reduce((sum, piece) => sum + piece.columns, 0) !== columns) return { pieces: [], error: 'Fill the bottom row first.' };
  const bottomIds = new Set(bottom.map(piece => piece.id));
  const depths = modules.flatMap(module => module.type === 'card-drawer' && bottomIds.has(module.id) ? [module.params.depth] : []);
  const depth = depths[0];
  if (depths.some(value => Math.abs(value - depth) > 0.01) || depth < 2 * TRIM_RETURN + 10)
    return { pieces: [], error: 'This front/rear prototype requires equal bottom-row depths of at least 80 mm.' };
  const height = BOTTOM_MEASURED_BODY_CLEARANCE - r.stackKeyHeight - BOTTOM_ROOF_MARGIN;
  const width = (KALLAX_REFERENCE.width - 1 - 0.2) / 2;
  const halves = Array.from({ length: 2 }, (_, index) => {
    const x = 0.5 + index * (width + 0.2);
    const connectorXs = Array.from({ length: columns }, (_, column) => layout.sideGap + (column + 0.5) * r.cellWidth - x)
      .filter(localX => localX >= 0 && localX <= width);
    return { index, x, width, height, connectorXs };
  });
  if (halves.reduce((sum, piece) => sum + piece.connectorXs.length, 0) !== columns
    || halves.some(piece => !piece.connectorXs.length || piece.connectorXs.some(x => x < 16 || x > width - 16)))
    return { pieces: [], error: 'A bottom connector is too close to the central seam.' };
  return { error: '', pieces: (['front', 'rear'] as const).flatMap(position => halves.map(piece => ({
    ...piece, position, y: position === 'front' ? 0 : depth - TRIM_RETURN
  }))) };
}

export function assembleShelfBottomSupport(piece: ShelfBottomSupport) {
  if (piece.height < 5 || !Number.isFinite(piece.height) || piece.width < 60 || !piece.connectorXs.length)
    throw new Error('Insufficient height/material for the horizontal extraction port.');
  const block = (x: number, y: number, z: number, w: number, d: number, h: number) =>
    jscad.primitives.cuboid({ size: [w, d, h], center: [x + w / 2, y + d / 2, z + h / 2] });
  const start = piece.position === 'front' ? 10 : 0;
  const rail = jscad.transforms.translate([0, TRIM_RETURN, 0], jscad.transforms.rotateX(Math.PI / 2,
    jscad.extrusions.extrudeLinear({ height: TRIM_RETURN - start }, jointProfile())));
  const body = jscad.booleans.union(block(0, 0, 0, piece.width, TRIM_RETURN, piece.height),
    ...piece.connectorXs.map(x => jscad.transforms.translate([x, 0, piece.height], rail)));
  if (piece.position === 'front') return jscad.booleans.subtract(body,
    block(piece.width / 2 - BOTTOM_PORT_WIDTH / 2, -0.1, BOTTOM_PORT_WALL,
      BOTTOM_PORT_WIDTH, TRIM_RETURN + 0.2, piece.height - 2 * BOTTOM_PORT_WALL));
  // Rear rails have no longitudinal stop. Thin removable tape retains the rear
  // support during withdrawal; recess it to preserve the same 5 mm support plane.
  return jscad.booleans.subtract(body, ...[8, piece.width - 24].map(x => block(x, 10, piece.height - 0.2, 16, 15, 0.3)));
}

/** Rails start on the bed, front/rear support planes remain exactly equal. */
export function createShelfBottomSupport(piece: ShelfBottomSupport) {
  return jscad.transforms.translate([0, 0, TRIM_RETURN], jscad.transforms.rotateX(-Math.PI / 2, assembleShelfBottomSupport(piece)));
}

/** Dedicated 2.8 mm blade, widened to 9 mm. Shift 8 mm to engage behind the port. */
export function assembleShelfBottomHook(piece: ShelfBottomSupport, shift = 0, pull = 0) {
  return jscad.transforms.translate([piece.width / 2 - BOTTOM_PORT_WIDTH / 2 + 29 + shift, -77 - pull, (piece.height - BOTTOM_KEY_THICKNESS) / 2],
    jscad.transforms.rotateZ(Math.PI / 2, createShelfBottomKey()));
}
