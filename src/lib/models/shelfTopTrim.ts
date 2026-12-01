import jscad from '@jscad/modeling';
import type { CardSize } from '$lib/types/project';
import { resolveShelfDrawer, shelfSocketProfile, type ShelfModule } from './shelfStorage';
import { layoutShelfOpening } from './shelfLayout';
import { KALLAX_REFERENCE } from './shelfReference';
import { TRIM_RETURN } from './shelfTrim';

export interface ShelfTopTrim {
  index: number; x: number; z: number; width: number; height: number; connectorXs: number[];
  openBack?: boolean;
}
// Physical test left ~3 mm above V1. User requests +2 mm, without moving sockets.
// This is a prototype fit correction, not a change to the nominal KALLAX opening.
export const TOP_TRIM_FIT_CORRECTION = 2;

/** Two equal covers spanning the opening and both corners, using roof rails. */
export function planShelfTopTrims(modules: ShelfModule[], cards: CardSize[]): { pieces: ShelfTopTrim[]; error: string } {
  const layout = layoutShelfOpening(modules, cards);
  const reference = modules.find(module => module.type === 'card-drawer');
  if (reference?.type !== 'card-drawer' || !layout.placed.length) return { pieces: [], error: 'Add stacking drawers first.' };
  const r = resolveShelfDrawer(reference.params, cards);
  const { columns } = layout;
  const topRow = Math.max(...layout.placed.map(piece => piece.row + piece.rows));
  const occupied = layout.placed.filter(piece => piece.row + piece.rows === topRow).reduce((sum, piece) => sum + piece.columns, 0);
  if (occupied !== columns) return { pieces: [], error: 'Fill the upper row before adding top trims.' };
  const z = (layout.fittedHeight ? 0 : 1.5) + topRow * r.cellHeight;
  const height = layout.fittedHeight ? r.stackKeyHeight : KALLAX_REFERENCE.height - 0.5 - z + TOP_TRIM_FIT_CORRECTION;
  if (!layout.fittedHeight && height < 4) return { pieces: [], error: 'Less than 4 mm available above shells: insufficient backing for the roof dovetail.' };
  const seam = 0.2;
  const count = 2;
  const width = (KALLAX_REFERENCE.width - 1 - seam) / count;
  const pieces = Array.from({ length: count }, (_, index) => {
    const x = 0.5 + index * (width + seam);
    const connectorXs = Array.from({ length: columns }, (_, column) => layout.sideGap + (column + 0.5) * r.cellWidth - x)
      .filter(localX => localX >= 0 && localX <= width);
    return { index, x, z, width, height, connectorXs, ...(layout.fittedHeight ? { openBack: true } : {}) };
  });
  if (pieces.reduce((sum, piece) => sum + piece.connectorXs.length, 0) !== columns
    || pieces.some(piece => !piece.connectorXs.length || piece.connectorXs.some(x => x < 16 || x > width - 16)))
    return { pieces: [], error: 'A roof connector is too close to the central seam for this two-piece layout.' };
  return { error: '', pieces };
}

export function assembleShelfTopTrim(piece: ShelfTopTrim) {
  if (piece.height < (piece.openBack ? 2.4 : 4) || !Number.isFinite(piece.height) || piece.width < 35 || !Number.isFinite(piece.width)
    || !piece.connectorXs.length || piece.connectorXs.some(x => !Number.isFinite(x) || x < 16 || x > piece.width - 16))
    throw new Error('Invalid top trim or insufficient material around its socket.');
  const body = jscad.primitives.cuboid({ size: [piece.width, TRIM_RETURN, piece.height], center: [piece.width / 2, TRIM_RETURN / 2, piece.height / 2] });
  const sockets = piece.connectorXs.map(x => jscad.transforms.translate([x, TRIM_RETURN + 0.1, 0],
    jscad.transforms.rotateX(Math.PI / 2, jscad.extrusions.extrudeLinear({ height: TRIM_RETURN + 0.1 - 9.8 }, shelfSocketProfile()))));
  return jscad.booleans.subtract(body, ...sockets);
}

/** Closed front on bed, socket opens upwards; same principle as right trim. */
export function createShelfTopTrim(piece: ShelfTopTrim) {
  return jscad.transforms.translate([0, piece.height, 0], jscad.transforms.rotateX(Math.PI / 2, assembleShelfTopTrim(piece)));
}
