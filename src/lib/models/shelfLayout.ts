import type { CardSize } from '$lib/types/project';
import { mixedShelfDrawerRowParams, resolveShelfDrawer, upperShelfDrawerParams, DEFAULT_SHELF_DRAWER_COLOR, DEFAULT_SHELF_SHELL_COLOR, type ShelfModule } from './shelfStorage';
import { KALLAX_MODULAR_TESTED_OPENING_HEIGHT, KALLAX_REFERENCE } from './shelfReference';
import { MIN_TRIM_WIDTH, OPEN_BACK_RIGHT_TRIM_WIDTH } from './shelfTrim';

/** Pack compatible modules left to right, starting at the bottom of the opening. */
export function layoutShelfOpening(modules: ShelfModule[], cards: CardSize[]) {
  const drawers = modules.filter(module => module.type === 'card-drawer');
  const fittedHeight = drawers[0]?.params.extraCavityHeight !== undefined;
  const openingHeight = fittedHeight ? KALLAX_MODULAR_TESTED_OPENING_HEIGHT : KALLAX_REFERENCE.height;
  const reference = drawers[0] && resolveShelfDrawer(drawers[0].params, cards);
  type DrawerFace = { color: string; drawerColor: string; labelWindow: boolean; labelWindows: number; wideHandle: boolean;
    front?: { top: number; height: number } };
  const placed: { id: string; name: string; column: number; row: number; x: number; y: number; width: number; height: number; shellColor: string; columns: number; rows: number; drawerUnits: number; faces: DrawerFace[] }[] = [];
  const unplaced: { id: string; name: string; reason: string }[] = [];
  const margin = 1.5;
  type CellRect = { x: number; y: number; width: number; height: number };
  const occupied: CellRect[] = [];
  if (!reference?.valid || !reference.stacking) {
    return { placed, unplaced: modules.map(module => ({ id: module.id, name: module.name, reason: 'Needs a valid stacking drawer reference.' })), openingHeight, fittedHeight, columns: 0, sideGap: 0, rightSideGap: 0, trims: [] };
  }
  // The new profile centres the complete width, including the right male.
  const fitOuterEnvelope = drawers[0].params.extraCavityWidth !== undefined;
  const reservedWidth = fitOuterEnvelope ? 1 + reference.stackKeyHeight : 2 * (margin + reference.stackKeyHeight);
  const columns = Math.max(0, Math.floor((KALLAX_REFERENCE.width - reservedWidth + 1e-6) / reference.cellWidth));
  const bottomGap = fittedHeight ? 0 : margin;
  const topGap = fittedHeight ? 0.6 : margin;
  const rows = Math.max(0, Math.floor((openingHeight - bottomGap - topGap - reference.stackKeyHeight + 1e-6) / reference.cellHeight));
  // Keep cells stable when adding/removing drawers. Older profiles centre the
  // bodies to keep both of their printed trims the same width.
  const freeWidth = KALLAX_REFERENCE.width - columns * reference.cellWidth;
  const sideGap = (freeWidth - (fitOuterEnvelope ? reference.stackKeyHeight : 0)) / 2;
  const rightSideGap = freeWidth - sideGap;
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
      labelWindow: r.labelWindow, labelWindows: r.labelWindows, wideHandle: r.wideHandle,
      ...(r.compactPair ? { front: { top: r.bodyHeight - r.drawerZ - r.drawerHeight, height: r.drawerHeight } } : {}) };
    let faces = [face];
    if (r.mixedRows) {
      let index = 0;
      faces = ([0, 1] as const).flatMap(row => {
        const params = mixedShelfDrawerRowParams(module.params, row);
        const tiers = r.mixedRows![row] ? ['lower', 'upper'] as const : ['lower'] as const;
        return tiers.map(tier => {
          const drawer = resolveShelfDrawer(params, cards, tier);
          const top = r.bodyHeight - r.drawerZ - r.drawerZOffsets[index++] - drawer.drawerHeight;
          return { color: params.handleColor ?? '#df9756', drawerColor: params.drawerColor ?? DEFAULT_SHELF_DRAWER_COLOR,
            labelWindow: drawer.labelWindow, labelWindows: drawer.labelWindows, wideHandle: drawer.wideHandle,
            front: { top, height: drawer.drawerHeight } };
        });
      }).reverse();
    } else if (r.drawerUnits > 1) {
      const params = upperShelfDrawerParams(module.params);
      const upper = resolveShelfDrawer(params, cards, 'upper');
      const upperFace = { color: params.handleColor ?? '#df9756', drawerColor: params.drawerColor ?? DEFAULT_SHELF_DRAWER_COLOR,
        labelWindow: upper.labelWindow, labelWindows: upper.labelWindows, wideHandle: upper.wideHandle };
      faces = r.drawerZOffsets.map((offset, tier) => {
        const isUpper = tier % 2 === 1;
        if (!r.compactPair) return isUpper ? upperFace : face;
        const height = isUpper ? upper.drawerHeight : r.drawerHeight;
        return { ...(isUpper ? upperFace : face), front: { top: r.bodyHeight - r.drawerZ - offset - height, height } };
      }).reverse();
    }
    placed.push({ id: module.id, name: module.name, column: position.x, row: position.y, x: sideGap + position.x * reference.cellWidth,
      y: openingHeight - bottomGap - (position.y + r.rows) * reference.cellHeight,
      width: r.bodyWidth, height: r.bodyHeight, columns: r.columns, rows: r.rows,
      shellColor: module.params.shellColor ?? DEFAULT_SHELF_SHELL_COLOR,
      drawerUnits: r.drawerUnits, faces });
  }
  const usedRows = Math.max(0, ...placed.map(module => module.row + module.rows));
  const height = usedRows * reference.cellHeight + reference.stackKeyHeight;
  // Equal visible widths; the right socket masks its connector within the trim.
  const rightEdgeFilled = Array.from({ length: usedRows }, (_, row) => occupied.some(cell =>
    cell.x + cell.width === columns && cell.y <= row && row < cell.y + cell.height)).every(Boolean);
  const trims = usedRows && columns && !fitOuterEnvelope && sideGap - 0.5 >= MIN_TRIM_WIDTH ? [
    { side: 'left', x: 0.5, y: openingHeight - bottomGap - height, width: sideGap - 0.5, height },
    { side: 'right', x: sideGap + columns * reference.cellWidth, y: openingHeight - bottomGap - height, width: sideGap - 0.5, height }
  ] : fitOuterEnvelope && usedRows && rightEdgeFilled ? [
    { side: 'right', x: sideGap + columns * reference.cellWidth, y: openingHeight - bottomGap - height,
      width: OPEN_BACK_RIGHT_TRIM_WIDTH, height }
  ] : [];
  return { placed, unplaced, openingHeight, fittedHeight, columns, sideGap, rightSideGap, trims };
}
