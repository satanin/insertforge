import type { ShelfDrawerModule, ShelfModule } from './shelfStorage';

const generatedBase = /^(?:(?:(?:Double|Triple)\s+)?Card\s+Drawer(?:\s+\d+)?|Double\s+drawer\s+2[×x]1(?:\s+\d+)?|(?:Card\s+)?Drawer\s+[1-3]\s*[×x]\s*[12]\s*·\s*\d+)(?:\s*(?:·\s*)?(?:left|right))*$/i;

export const SHELF_DRAWER_COLUMNS = [1, 2, 3] as const;
export const SHELF_DRAWER_ROWS = [1, 2] as const;

export function shelfDrawerFootprint(columns: number, rows = 1): string {
  return `${columns} × ${rows}`;
}

export function isAutomaticShelfDrawerName(module: ShelfDrawerModule): boolean {
  if (module.nameMode) return module.nameMode === 'auto';
  // Only recognise complete names emitted by older versions. A compound with
  // even one custom segment is retained, rather than guessing the user's intent.
  return module.name.split('+').every(part => generatedBase.test(part.trim()));
}

export function shelfDrawerBaseName(columns: number, ordinal: number, rows = 1): string {
  return `Drawer ${shelfDrawerFootprint(columns, rows)} · ${ordinal}`;
}

/** Custom drawers occupy an ordinal, but their names are never rewritten. */
export function renumberShelfDrawerNames(modules: ShelfModule[], orderedIds: string[]): boolean {
  const drawers = modules.filter((module): module is ShelfDrawerModule => module.type === 'card-drawer');
  const order = new Map(orderedIds.map((id, index) => [id, index]));
  const sorted = [...drawers].sort((a, b) => (order.get(a.id) ?? orderedIds.length) - (order.get(b.id) ?? orderedIds.length));
  let changed = false;
  sorted.forEach((module, index) => {
    const mode = isAutomaticShelfDrawerName(module) ? 'auto' : 'custom';
    const name = mode === 'auto' ? shelfDrawerBaseName(module.params.columns ?? 1, index + 1, module.params.rows) : module.name;
    if (module.nameMode !== mode || module.name !== name) changed = true;
    module.nameMode = mode;
    module.name = name;
  });
  return changed;
}

export function mergedShelfDrawerName(left: ShelfDrawerModule, right: ShelfDrawerModule): { name: string; nameMode: 'auto' | 'custom' } {
  const names = [left, right].filter(module => !isAutomaticShelfDrawerName(module)).map(module => module.name);
  return names.length ? { name: [...new Set(names)].join(' + '), nameMode: 'custom' }
    : { name: shelfDrawerBaseName(2, 1), nameMode: 'auto' };
}
