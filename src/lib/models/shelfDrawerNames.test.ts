import { expect, it } from 'vitest';
import { isAutomaticShelfDrawerName, renumberShelfDrawerNames } from './shelfDrawerNames';
import { defaultShelfDrawerParams, type ShelfDrawerModule } from './shelfStorage';

const drawer = (name: string, nameMode?: 'auto' | 'custom'): ShelfDrawerModule => ({ id: name, name, nameMode, type: 'card-drawer', params: { ...defaultShelfDrawerParams } });

it('recognises only complete legacy generated names and preserves custom segments', () => {
  for (const name of ['Card Drawer 2', 'Double Card Drawer', 'Double drawer 2×1 3', 'Card Drawer 3×2 · 4', 'Drawer 1 × 2 · 5', 'Card Drawer 2 + Card Drawer 3 · right + Card Drawer 4'])
    expect(isAutomaticShelfDrawerName(drawer(name))).toBe(true);
  for (const name of ['Cartas Magic', 'Card Drawer 2 + Magic', 'Magic + Pokémon', 'Card Drawer 2 for Magic'])
    expect(isAutomaticShelfDrawerName(drawer(name))).toBe(false);
  expect(isAutomaticShelfDrawerName(drawer('Card Drawer 99', 'custom'))).toBe(false);
});

it('cleans legacy history in cell order, excluding frames and retaining customised names', () => {
  const first = drawer('Card Drawer 2 + Card Drawer 3 · right + Card Drawer 4');
  first.params.columns = 2;
  const custom = drawer('Cartas Magic');
  const last = drawer('Card Drawer 12');
  const modules = [last, custom, first];
  expect(renumberShelfDrawerNames(modules, [first.id, custom.id, last.id])).toBe(true);
  expect(first.name).toBe('Drawer 2 × 1 · 1');
  expect(custom.name).toBe('Cartas Magic');
  expect(last.name).toBe('Drawer 1 × 1 · 3');
  expect(renumberShelfDrawerNames(modules, [first.id, custom.id, last.id])).toBe(false);
});
