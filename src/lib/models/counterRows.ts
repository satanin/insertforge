import type { CounterTrayParams } from './counterTray';

export function orderCounterTopStacks(
  params: CounterTrayParams,
  width: (id: string) => number,
  depth: (id: string) => number
) {
  const entries = (params.topLoadedStacks ?? []).map((stack, originalIndex) => ({ stack, originalIndex }));
  return params.topStackOrder === 'list'
    ? entries
    : entries.sort((a, b) => width(b.stack[0]) * depth(b.stack[0]) - width(a.stack[0]) * depth(a.stack[0]));
}

type Row = 'front' | 'back';
interface RowState {
  frontX: number;
  backX: number;
  frontDepth: number;
  backDepth: number;
}

/** Preserve historical two-row packing in Auto; consider single rows inside a fixed depth. */
export function chooseCounterTopRows(
  params: CounterTrayParams,
  items: { width: number; depth: number }[],
  initial: RowState
): Row[] {
  const gap = params.innerWallThickness ?? params.wallThickness;
  const limit = (params.trayDepthOverride ?? 0) > 0 ? params.trayDepthOverride! : Infinity;
  const widthLimit = params.trayWidthOverride || Infinity;
  const depth = (s: RowState) => params.wallThickness * 2 + s.frontDepth + (s.backDepth > 0 ? gap + s.backDepth : 0);
  const append = (s: RowState, item: (typeof items)[number], row: Row): RowState =>
    row === 'front'
      ? { ...s, frontX: s.frontX + item.width + gap, frontDepth: Math.max(s.frontDepth, item.depth) }
      : { ...s, backX: s.backX + item.width + gap, backDepth: Math.max(s.backDepth, item.depth) };
  const plan = (mode: 'legacy' | 'constrained' | Row | number) => {
    let state = { ...initial };
    const rows: Row[] = [];
    for (const [index, item] of items.entries()) {
      let row: Row =
        typeof mode === 'number'
          ? index < mode
            ? 'front'
            : 'back'
          : mode === 'front' || mode === 'back'
            ? mode
            : state.frontX <= state.backX
              ? 'front'
              : 'back';
      if (mode === 'constrained') {
        const other = row === 'front' ? 'back' : 'front';
        const fits = (r: Row) => {
          const next = append(state, item, r);
          return depth(next) <= limit + 1e-6 && Math.max(next.frontX, next.backX) <= widthLimit + 1e-6;
        };
        if (!fits(row) && fits(other)) row = other;
      }
      rows.push(row);
      state = append(state, item, row);
    }
    return { rows, width: Math.max(state.frontX, state.backX), depth: depth(state) };
  };
  const legacy = plan('legacy');
  if (Number.isInteger(params.topRowSplit) && params.topRowSplit! >= 0 && params.topRowSplit! <= items.length)
    return plan(params.topRowSplit!).rows;
  const listOrder = params.topStackOrder === 'list';
  if (!listOrder && !Number.isFinite(limit)) return legacy.rows;
  // Consecutive runs preserve list order when read front row then back row, left to right.
  const candidates = listOrder
    ? [plan(items.length), ...Array.from({ length: items.length }, (_, cut) => plan(cut))]
    : [legacy, plan('constrained'), plan('front'), plan('back')];
  const depthFits = candidates.filter((p) => p.depth <= limit + 1e-6);
  const fits = depthFits.filter((p) => p.width <= widthLimit + 1e-6);
  const pool = fits.length ? fits : depthFits.length ? depthFits : candidates;
  return [...pool].sort((a, b) => (depthFits.length ? a.width - b.width : a.depth - b.depth || a.width - b.width))[0]
    .rows;
}
