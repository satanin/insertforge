import type { CardSize } from '$lib/types/project';
import { resolveShelfDrawer, upperShelfDrawerParams, DEFAULT_SHELF_DRAWER_COLOR, DEFAULT_SHELF_SHELL_COLOR, type ShelfModule } from './shelfStorage';
import { KALLAX_REFERENCE } from './shelfReference';

/** Pack compatible modules left to right, starting at the bottom of the opening. */
export function layoutShelfOpening(modules: ShelfModule[], cards: CardSize[]) {
  const drawers = modules.filter(module => module.type === 'card-drawer');
  const reference = drawers[0] && resolveShelfDrawer(drawers[0].params, cards);
  type DrawerFace = { color: string; drawerColor: string; labelWindow: boolean; labelWindows: number; wideHandle: boolean };
  const placed: { id: string; name: string; column: number; row: number; x: number; y: number; width: number; height: number; shellColor: string; columns: number; rows: number; drawerUnits: number; faces: DrawerFace[] }[] = [];
  const unplaced: { id: string; name: string; reason: string }[] = [];
  const margin = 1.5;
  type CellRect = { x: number; y: number; width: number; height: number };
  const occupied: CellRect[] = [];
  if (!reference?.valid || !reference.stacking) {
    return { placed, unplaced: modules.map(module => ({ id: module.id, name: module.name, reason: 'Needs a valid stacking drawer reference.' })), sideGap: 0, trims: [] };
  }
  // Body centring must still leave the fitting margin beyond the right male.
  const columns = Math.max(0, Math.floor((KALLAX_REFERENCE.width - 2 * (margin + reference.stackKeyHeight)) / reference.cellWidth));
  const rows = Math.max(0, Math.floor((KALLAX_REFERENCE.height - 2 * margin - reference.stackKeyHeight) / reference.cellHeight));
  // Centre shell bodies so the visible side trims have equal widths. The right
  // connector fits inside that side's trim; capacity still reserves its envelope.
  // Keep cells
  // stable when adding/removing drawers, rather than centring each partial row.
  const sideGap = (KALLAX_REFERENCE.width - columns * reference.cellWidth) / 2;
  // Reserve saved cells first so adding a module cannot displace converted drawers.
  const ordered = [...modules].sort((a, b) => Number(b.type === 'card-drawer' && !!b.placement) - Number(a.type === 'card-drawer' && !!a.placement));
  for (const module of ordered) {
    if (module.type !== 'card-drawer') {
      unplaced.push({ id: module.id, name: module.name, reason: 'Open frames are shown in the module view.' });
      continue;
    }
    const r = resolveShelfDrawer(module.params, cards);
    if (!r.valid || !r.stacking || Math.abs(r.cellWidth - reference.cellWidth) > 0.01 || Math.abs(r.cellHeight - reference.cellHeight) > 0.01) {
      unplaced.push({ id: module.id, name: module.name, reason: 'Different or invalid cell pitch. Review system settings.' });
      continue;
    }
    let position: CellRect | undefined;
    const fits = (x: number, y: number) => Number.isInteger(x) && Number.isInteger(y)
      && x >= 0 && y >= 0 && x + r.columns <= columns && y + r.rows <= rows
      && !occupied.some(cell => x < cell.x + cell.width && x + r.columns > cell.x
        && y < cell.y + cell.height && y + r.rows > cell.y);
    if (module.placement) {
      const { column: x, row: y } = module.placement;
      if (fits(x, y)) {
        position = { x, y, width: r.columns, height: r.rows };
      } else {
        unplaced.push({ id: module.id, name: module.name, reason: 'Saved cells overlap or exceed this opening.' });
        continue;
      }
    }
    for (let y = 0; y <= rows - r.rows && !position; y++) {
      for (let x = 0; x <= columns - r.columns; x++) {
        if (fits(x, y)) {
          position = { x, y, width: r.columns, height: r.rows };
          break;
        }
      }
    }
    if (!position) {
      unplaced.push({ id: module.id, name: module.name, reason: 'No space left in this opening.' });
      continue;
    }
    occupied.push(position);
    const face: DrawerFace = { color: module.params.handleColor ?? '#df9756', drawerColor: module.params.drawerColor ?? DEFAULT_SHELF_DRAWER_COLOR,
      labelWindow: r.labelWindow, labelWindows: r.labelWindows, wideHandle: r.wideHandle };
    const faces = [face];
    if (r.drawerUnits === 2) {
      const params = upperShelfDrawerParams(module.params);
      const upper = resolveShelfDrawer(params, cards);
      faces.unshift({ color: params.handleColor ?? '#df9756', drawerColor: params.drawerColor ?? DEFAULT_SHELF_DRAWER_COLOR,
        labelWindow: upper.labelWindow, labelWindows: upper.labelWindows, wideHandle: upper.wideHandle });
    }
    placed.push({ id: module.id, name: module.name, column: position.x, row: position.y, x: sideGap + position.x * reference.cellWidth,
      y: KALLAX_REFERENCE.height - margin - (position.y + r.rows) * reference.cellHeight,
      width: r.bodyWidth, height: r.bodyHeight, columns: r.columns, rows: r.rows,
      shellColor: module.params.shellColor ?? DEFAULT_SHELF_SHELL_COLOR,
      drawerUnits: r.drawerUnits, faces });
  }
  const usedRows = Math.max(0, ...placed.map(module => module.row + module.rows));
  const height = usedRows * reference.cellHeight + reference.stackKeyHeight;
  // Equal visible widths; the right socket masks its connector within the trim.
  const trims = usedRows && columns && sideGap > 0.5 ? [
    { side: 'left', x: 0.5, y: KALLAX_REFERENCE.height - margin - height, width: sideGap - 0.5, height },
    { side: 'right', x: sideGap + columns * reference.cellWidth, y: KALLAX_REFERENCE.height - margin - height, width: sideGap - 0.5, height }
  ] : [];
  return { placed, unplaced, sideGap, trims };
}
