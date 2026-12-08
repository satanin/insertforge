import { availableQuantity, groupAssignments } from '$lib/utils/inventory';
import { exportProjectToJson, importProjectFromJson } from '$lib/utils/storage';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  addInventoryGroup,
  addLayeredBox,
  addLooseTray,
  deleteInventoryGroup,
  duplicateTray,
  getProject,
  importProject,
  resetProjectToBlank,
  setInventoryContent,
  updateInventoryGroup,
  updateGlobalSettings,
  updateTrayParams,
  moveCounterContentToNewTray,
  addLayer,
  updateLayeredBox
} from './project.svelte';

describe('project inventory', () => {
  beforeEach(resetProjectToBlank);
  it('moves only excess quantities when part of an inventory stack still fits', () => {
    updateGlobalSettings({ gameContainerHeight: 32 });
    const tray = addLooseTray(undefined, 'counter')!;
    const source = getProject().layers[0].looseTrays[0];
    if (source.type !== 'counter') throw new Error('Wrong tray');
    source.params = { ...source.params, cutoutRatio: 0, cutoutMax: 0, clearance: 0, topLoadedStacks: [], edgeLoadedStacks: [], trayWidthOverride: 30, trayDepthOverride: 30, trayHeightOverride: 15 };
    const group = addInventoryGroup('tokens');
    updateInventoryGroup(group.id, { name: 'Tokens', quantity: 20, baseShape: 'circle', width: 20, thickness: 2 });
    expect(moveCounterContentToNewTray(tray.id, undefined, [{ groupId: group.id, quantity: 20, revision: 0 }])).toBeNull();
    const trays = getProject().layers[0].looseTrays;
    expect(trays.find(t => t.id === tray.id)!.inventoryAssignments![0].quantity).toBe(6);
    expect(trays.find(t => t.id !== tray.id)!.inventoryAssignments![0].quantity).toBe(14);
    expect(availableQuantity(getProject(), group.id)).toBe(0);
    const destination = trays.find(t => t.id !== tray.id)!;
    if (destination.type !== 'counter') throw new Error('Wrong tray');
    expect(moveCounterContentToNewTray(destination.id, { ...destination.params, trayWidthOverride: 30, trayDepthOverride: 30, trayHeightOverride: 15 })).toBeNull();
    expect(getProject().layers[0].looseTrays).toHaveLength(3);
    expect(getProject().layers[0].looseTrays.flatMap(t => t.inventoryAssignments ?? []).reduce((sum, a) => sum + a.quantity, 0)).toBe(20);
    expect(availableQuantity(getProject(), group.id)).toBe(0);
  });
  it('keeps a rejected fixed-size inventory edit atomic and transfers only excess groups on request', () => {
    updateGlobalSettings({ gameContainerHeight: 32 });
    const tray = addLooseTray(undefined, 'counter')!;
    if (tray.type !== 'counter') throw new Error('Wrong tray');
    const a = addInventoryGroup('tokens');
    const b = addInventoryGroup('tokens');
    updateInventoryGroup(a.id, { name: 'Kept', quantity: 3, baseShape: 'circle', width: 20, thickness: 2 });
    updateInventoryGroup(b.id, { name: 'Moved', quantity: 20, baseShape: 'circle', width: 20, thickness: 2 });
    const layer = getProject().layers[0];
    const source = layer.looseTrays.find(t => t.id === tray.id)!;
    if (source.type !== 'counter') throw new Error('Wrong tray');
    source.params = { ...source.params, cutoutRatio: 0, cutoutMax: 0, clearance: 0, topLoadedStacks: [], edgeLoadedStacks: [], trayWidthOverride: 30, trayDepthOverride: 30, trayHeightOverride: 15 };
    const requested = [{ groupId: a.id, quantity: 3, revision: 0 }, { groupId: b.id, quantity: 20, revision: 0 }];
    const before = JSON.stringify(getProject());
    expect(setInventoryContent(tray.id, requested)).toBeTruthy();
    expect(JSON.stringify(getProject())).toBe(before);
    const rootBeforeMove = getProject();
    expect(moveCounterContentToNewTray(tray.id, undefined, requested)).toBeNull();
    expect(getProject()).toBe(rootBeforeMove);
    const saved = getProject().layers[0].looseTrays;
    expect(saved).toHaveLength(2);
    expect(saved.find(t => t.id === tray.id)!.inventoryAssignments).toMatchObject([{ groupId: a.id, quantity: 3 }]);
    expect(saved.find(t => t.id !== tray.id)!.inventoryAssignments).toMatchObject([{ groupId: b.id, quantity: 20 }]);
    expect(availableQuantity(getProject(), a.id)).toBe(0);
    expect(availableQuantity(getProject(), b.id)).toBe(0);
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    const restored = getProject().layers[0].looseTrays.find(t => t.id === tray.id)!;
    if (restored.type !== 'counter') throw new Error('Wrong tray');
    expect(restored.params).toMatchObject({ trayWidthOverride: 30, trayDepthOverride: 30, trayHeightOverride: 15 });
  });
  it('does not partially move content when there is no room for the second tray', () => {
    updateGlobalSettings({ gameContainerWidth: 35, gameContainerDepth: 35, gameContainerHeight: 32 });
    const tray = addLooseTray(undefined, 'counter')!;
    const source = getProject().layers[0].looseTrays[0];
    if (source.type !== 'counter') throw new Error('Wrong tray');
    const shape = getProject().counterShapes.find(s => s.baseShape === 'circle')!;
    source.params = { ...source.params, topLoadedStacks: [], edgeLoadedStacks: [], trayWidthOverride: 30, trayDepthOverride: 30, trayHeightOverride: 15 };
    const desired = { ...source.params, topLoadedStacks: [[shape.id, 100] as [string, number]] };
    const before = JSON.stringify(getProject());
    expect(moveCounterContentToNewTray(tray.id, desired)).toBeTruthy();
    expect(JSON.stringify(getProject())).toBe(before);
  });
  it('splits inventory stacks at the project height limit without duplicating assignments', () => {
    updateGlobalSettings({ gameContainerHeight: 27 });
    const group = addInventoryGroup('tokens');
    updateInventoryGroup(group.id, { name: 'Health', quantity: 20, baseShape: 'circle', width: 20, thickness: 2 });
    const tray = addLooseTray(undefined, 'counter')!;
    let notice = '';
    expect(setInventoryContent(tray.id, [{ groupId: group.id, quantity: 20, revision: 0 }], message => { notice = message; })).toBeNull();
    const saved = getProject().layers[0].looseTrays.find(t => t.id === tray.id)!;
    if (saved.type !== 'counter') throw new Error('Wrong tray');
    expect(saved.params.topLoadedStacks.map(s => s[1])).toEqual([10, 10]);
    expect(saved.inventoryAssignments).toHaveLength(1);
    expect(availableQuantity(getProject(), group.id)).toBe(0);
    expect(notice).toContain('balanced stacks');
    expect(setInventoryContent(tray.id, saved.inventoryAssignments!)).toBeNull();
    expect(saved.params.topLoadedStacks.map(s => s[1])).toEqual([10, 10]);
  });
  it('leaves automatic-height projects unchanged and splits manual edits under an explicit limit', () => {
    const tray = addLooseTray(undefined, 'counter')!;
    if (tray.type !== 'counter') throw new Error('Wrong tray');
    const shape = getProject().counterShapes.find(s => s.baseShape === 'circle')!;
    const params = { ...tray.params, topLoadedStacks: [[shape.id, 30] as [string, number]], edgeLoadedStacks: [] };
    const saved = () => getProject().layers[0].looseTrays.find(t => t.id === tray.id) as typeof tray;
    expect(updateTrayParams(tray.id, params)).toBeNull();
    expect(saved().params.topLoadedStacks).toHaveLength(1);
    updateGlobalSettings({ gameContainerHeight: 25 });
    expect(updateTrayParams(tray.id, params)).toBeNull();
    expect(saved().params.topLoadedStacks.length).toBeGreaterThan(1);
    expect(saved().params.topLoadedStacks.reduce((sum, s) => sum + s[1], 0)).toBe(30);
  });
  it('reserves the height of other layers and the boards underneath the tray', () => {
    updateGlobalSettings({ gameContainerHeight: 50 });
    const first = getProject().layers[0];
    first.boards.push({ id: 'lower-board', name: 'Board', width: 100, depth: 100, height: 20, color: '#000' });
    const upper = addLayer();
    getProject().layers.find(l => l.id === upper.id)!.boards.push({ id: 'upper-board', name: 'Board', width: 100, depth: 100, height: 10, color: '#000' });
    const tray = addLooseTray(upper.id, 'counter')!;
    const group = addInventoryGroup('tokens');
    updateInventoryGroup(group.id, { name: 'Tokens', quantity: 20, baseShape: 'circle', width: 20, thickness: 2 });
    expect(setInventoryContent(tray.id, [{ groupId: group.id, quantity: 20, revision: 0 }])).toBeNull();
    const saved = getProject().layers.find(l => l.id === upper.id)!.looseTrays.find(t => t.id === tray.id)!;
    if (saved.type !== 'counter') throw new Error('Wrong tray');
    // 50 - 20 (other layer) - 10 (board) - 2 (floor) - 1 (rim): eight tokens per stack.
    expect(saved.params.topLoadedStacks.map(s => s[1])).toEqual([7, 7, 6]);
  });
  it('rejects an impossible footprint atomically instead of consuming inventory or changing the tray', () => {
    updateGlobalSettings({ gameContainerHeight: 10, gameContainerWidth: 25, gameContainerDepth: 25 });
    const group = addInventoryGroup('tokens');
    updateInventoryGroup(group.id, { name: 'Large stack', quantity: 100, baseShape: 'circle', width: 20, thickness: 2 });
    const tray = addLooseTray(undefined, 'counter')!;
    const before = JSON.stringify(getProject());
    expect(setInventoryContent(tray.id, [{ groupId: group.id, quantity: 100, revision: 0 }])).toContain('width/depth');
    expect(JSON.stringify(getProject())).toBe(before);
    expect(availableQuantity(getProject(), group.id)).toBe(100);
  });
  it('persists rounded token profiles and keeps the applied radius as a snapshot', () => {
    const group = addInventoryGroup('tokens');
    updateInventoryGroup(group.id, { name: 'Flames', quantity: 10, baseShape: 'roundedRectangle', width: 21.4, depth: 31.7, thickness: 2, cornerRadius: 8 });
    const tray = addLooseTray(undefined, 'counter')!;
    expect(setInventoryContent(tray.id, [{ groupId: group.id, quantity: 10, revision: 0 }])).toBeNull();
    updateInventoryGroup(group.id, { cornerRadius: 4 });
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    const restored = getProject().layers[0].looseTrays.find(t => t.id === tray.id)!;
    if (restored.type !== 'counter') throw new Error('Wrong tray');
    const shape = getProject().counterShapes.find(s => s.id === restored.params.topLoadedStacks[0][0]);
    expect(shape).toMatchObject({ baseShape: 'roundedRectangle', width: 21.4, length: 31.7, cornerRadius: 8 });
    expect(getProject().inventory!.find(g => g.id === group.id)?.cornerRadius).toBe(4);
  });
  it('keeps tiles distinct from tokens and applies their measurement snapshots', () => {
    const group = addInventoryGroup('tiles');
    updateInventoryGroup(group.id, { name: 'Map tiles', quantity: 12, width: 40, depth: 50, thickness: 3 });
    const tray = addLooseTray(undefined, 'tile')!;
    expect(setInventoryContent(tray.id, [{ groupId: group.id, quantity: 6, revision: 0 }])).toBeNull();
    expect(availableQuantity(getProject(), group.id)).toBe(6);
    updateInventoryGroup(group.id, { width: 45 });
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(getProject().inventory!.find(g => g.id === group.id)).toMatchObject({ kind: 'tiles', width: 45 });
    const restored = getProject().layers[0].looseTrays.find(t => t.id === tray.id)!;
    if (restored.type !== 'tile') throw new Error('Wrong tray');
    expect(getProject().counterShapes.find(s => s.id === restored.params.tileShapeId)).toMatchObject({ width: 40, length: 50, thickness: 3 });
  });
  it('keeps top/edge loading and edge orientation per group through save and reapply', () => {
    const top = tokens();
    const edge = addInventoryGroup('tokens', top.id);
    const tray = addLooseTray(undefined, 'counter')!;
    expect(
      setInventoryContent(tray.id, [
        { groupId: top.id, quantity: 5, revision: 0, loading: 'top' },
        { groupId: edge.id, quantity: 8, revision: 0, loading: 'edge', edgeOrientation: 'crosswise' }
      ])
    ).toBeNull();
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    const restored = getProject().layers[0].looseTrays.find((t) => t.id === tray.id)!;
    expect(setInventoryContent(tray.id, restored.inventoryAssignments!)).toBeNull();
    const applied = getProject().layers[0].looseTrays.find((t) => t.id === tray.id)!;
    if (applied.type !== 'counter') throw new Error('Wrong tray');
    expect(applied.params.topLoadedStacks).toHaveLength(1);
    expect(applied.params.topLoadedStacks[0][1]).toBe(5);
    expect(applied.params.edgeLoadedStacks).toHaveLength(1);
    expect(applied.params.edgeLoadedStacks[0].slice(1, 3)).toEqual([8, 'crosswise']);
  });
  const content = (id: string, quantity: number) => [{ groupId: id, quantity, revision: 0 }];
  function tokens() {
    const group = addInventoryGroup('tokens');
    updateInventoryGroup(group.id, { name: 'Health', quantity: 50, baseShape: 'square', width: 20, thickness: 2 });
    return getProject().inventory!.find((g) => g.id === group.id)!;
  }
  it('inherits the first card selection without changing previously entered groups', () => {
    const first = addInventoryGroup('cards');
    const size = getProject().cardSizes[2];
    updateInventoryGroup(first.id, {
      cardSizeId: size.id,
      sleeve: 'premium',
      width: size.width,
      depth: size.length,
      thickness: 0.8
    });
    const second = addInventoryGroup('cards');
    expect(second).toMatchObject({ cardSizeId: size.id, sleeve: 'premium', thickness: 0.8 });
    updateInventoryGroup(second.id, { sleeve: 'none', thickness: 0.3 });
    expect(addInventoryGroup('cards').sleeve).toBe('premium');
    expect(getProject().inventory![0].sleeve).toBe('premium');
  });
  it('splits quantities, names their pieces, rejects over-allocation and releases manual content', () => {
    const group = tokens();
    const a = addLooseTray(undefined, 'counter')!;
    const b = addLooseTray(undefined, 'counter')!;
    expect(setInventoryContent(a.id, content(group.id, 25))).toBeNull();
    expect(setInventoryContent(b.id, content(group.id, 26))).toContain('Not enough');
    expect(availableQuantity(getProject(), group.id)).toBe(25);
    expect(setInventoryContent(b.id, content(group.id, 25))).toBeNull();
    expect(groupAssignments(getProject(), group.id).map((a) => a.name)).toEqual(
      expect.arrayContaining([expect.stringContaining(a.name), expect.stringContaining(b.name)])
    );
    expect(updateInventoryGroup(group.id, { quantity: 49 })).toBeTruthy();
    expect(deleteInventoryGroup(group.id)).toBeTruthy();
    expect(setInventoryContent(a.id, [])).toBeNull();
    expect(availableQuantity(getProject(), group.id)).toBe(25);
  });
  it('keeps applied geometry as a snapshot until explicitly reapplied', () => {
    const group = tokens();
    const tray = addLooseTray(undefined, 'counter')!;
    expect(setInventoryContent(tray.id, content(group.id, 10))).toBeNull();
    const getTray = () => getProject().layers[0].looseTrays.find((t) => t.id === tray.id)!;
    const before = getTray();
    if (before.type !== 'counter') throw new Error('Wrong tray');
    const id = before.params.topLoadedStacks[0][0];
    expect(getProject().counterShapes.find((s) => s.id === id)?.width).toBe(20);
    updateInventoryGroup(group.id, { width: 22 });
    expect(getProject().counterShapes.find((s) => s.id === id)?.width).toBe(20);
    expect(setInventoryContent(tray.id, content(group.id, 10))).toBeNull();
    const after = getTray();
    if (after.type !== 'counter') throw new Error('Wrong tray');
    expect(getProject().counterShapes.find((s) => s.id === after.params.topLoadedStacks[0][0])?.width).toBe(22);
    expect(after.params.topLoadedStacks[0][1]).toBe(10);
    expect(duplicateTray(tray.id)?.inventoryAssignments).toBeUndefined();
  });
  it('round trips inventory, references and physical contents through JSON', () => {
    const group = tokens();
    const tray = addLooseTray(undefined, 'counter')!;
    setInventoryContent(tray.id, content(group.id, 12));
    const json = exportProjectToJson(getProject());
    importProject(importProjectFromJson(json));
    expect(getProject().inventory?.[0]).toMatchObject({ name: 'Health', quantity: 50, width: 20, depth: 20 });
    expect(availableQuantity(getProject(), group.id)).toBe(38);
    expect(groupAssignments(getProject(), group.id)[0].quantity).toBe(12);
  });
  it('rejects incomplete measurements and incompatible groups atomically', () => {
    const group = addInventoryGroup('dice');
    const cup = addLooseTray(undefined, 'cup')!;
    expect(setInventoryContent(cup.id, content(group.id, 1))).toContain('Complete');
    expect(getProject().layers[0].looseTrays[0].inventoryAssignments).toBeUndefined();
    updateInventoryGroup(group.id, { quantity: 20, width: 18 });
    expect(setInventoryContent(cup.id, content(group.id, 20))).toBeNull();
    const applied = getProject().layers[0].looseTrays[0];
    if (applied.type !== 'cup') throw new Error('Wrong tray');
    expect(applied.params.cupCavityHeight).toBe(20);
    expect(applied.params.trayWidth).toBeGreaterThan(18 * 5);
    const cards = addLooseTray(undefined, 'cardStorage')!;
    expect(setInventoryContent(cards.id, content(group.id, 1))).toContain('compatible');
  });
  it('does not silently combine different card sizes in one slot', () => {
    const a = addInventoryGroup('cards');
    const b = addInventoryGroup('cards');
    updateInventoryGroup(b.id, { width: 120 });
    const storage = addLooseTray(undefined, 'cardStorage')!;
    const requested = [...content(a.id, 1), ...content(b.id, 1)];
    expect(setInventoryContent(storage.id, requested)).toContain('identical');
    const divider = addLooseTray(undefined, 'cardDivider')!;
    expect(setInventoryContent(divider.id, requested)).toBeNull();
    const applied = getProject().layers[0].looseTrays.find((t) => t.id === divider.id)!;
    if (applied.type !== 'cardDivider') throw new Error('Wrong tray');
    expect(applied.params.stacks).toHaveLength(2);
  });
  it('uses inventory group names as Card Well stack labels and persists them', () => {
    const group = addInventoryGroup('cards');
    updateInventoryGroup(group.id, { name: 'Starting cards' });
    const tray = addLooseTray(undefined, 'cardWell')!;
    expect(setInventoryContent(tray.id, content(group.id, 1))).toBeNull();
    const restored = importProjectFromJson(exportProjectToJson(getProject()));
    const well = restored.layers[0].looseTrays.find((t) => t.id === tray.id)!;
    if (well.type !== 'cardWell') throw new Error('Wrong tray');
    expect(well.params.stacks[0].label).toBe('Starting cards');
  });
  it('rolls back assignments and generated definitions when a fixed layered box rejects content', () => {
    const group = tokens();
    const box = addLayeredBox(undefined, 'counter')!;
    const section = box.layers[0].sections[0];
    expect(setInventoryContent(section.id, content(group.id, 1))).toBeNull();
    const currentSection = () => getProject().layers[0].layeredBoxes[0].layers[0].sections[0];
    const saved = JSON.stringify(currentSection());
    const shapeCount = getProject().counterShapes.length;
    updateLayeredBox(box.id, { customWidth: 100, customDepth: 100 });
    updateInventoryGroup(group.id, { width: 500 });
    expect(setInventoryContent(section.id, content(group.id, 2))).toContain('does not fit');
    expect(JSON.stringify(currentSection())).toBe(saved);
    expect(getProject().counterShapes).toHaveLength(shapeCount);
    expect(availableQuantity(getProject(), group.id)).toBe(49);
  });
  it('rejects miniature counts that the generator would silently clamp', () => {
    const group = addInventoryGroup('miniatures');
    updateInventoryGroup(group.id, {
      name: 'Soldiers',
      quantity: 101,
      width: 32,
      depth: 32,
      height: 45,
      baseDiameter: 26,
      baseThickness: 3
    });
    const tray = addLooseTray(undefined, 'miniatureTray')!;
    expect(setInventoryContent(tray.id, content(group.id, 101))).toContain('100 miniatures');
    expect(availableQuantity(getProject(), group.id)).toBe(101);
    expect(setInventoryContent(tray.id, content(group.id, 10))).toBeNull();
  });
});
