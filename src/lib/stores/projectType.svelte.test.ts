import { describe, expect, it } from 'vitest';
import { addShelfModule, addShelfFrame, updateShelfFrame, syncShelfFrames, selectShelfModule, removeShelfModule, updateShelfModule, updateShelfPrintVolume, restoreShelfDrawerSystem, createNewProject, getProject, importProject, initProject, resetProject, switchWorkspace } from './project.svelte';
import { exportProjectToJson, importProjectFromJson } from '$lib/utils/storage';
import { getProjectCardSizes } from '$lib/utils/projectCards';
import { createShelfManufacturing, shelfManufacturingSets } from '$lib/models/shelfManufacturing';
import { resolveShelfDrawer } from '$lib/models/shelfStorage';
import referenceProject from '../../../static/projects/kallax-4x3-vertical-v1.json?raw';
import { populateKallaxOpening, convertShelfDrawers, shelfMergeCandidates, shelfMergeNeighbours, canAddShelfModule, applyShelfProjectOptions, setShelfDrawerCustomSetting, setShelfExportProcess, resetShelfDefaults, canMergeShelfDrawerAbove, mergeShelfDrawerAbove } from './project.svelte';
import { layoutShelfOpening } from '$lib/models/shelfLayout';
import { createShelfOpeningBuilder, type OpeningFaceRange } from '$lib/models/shelfOpeningGeometry';
import jscad from '@jscad/modeling';
import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';

describe('project types', () => {
  it('enables divider slots for new and reset drawers while preserving saved opt-outs', () => {
    createNewProject('shelf-storage', 'Divider slots', true);
    const first = getProject().shelfModules![0];
    expect(first.params).toMatchObject({ slottedDividerSlots: true });
    updateShelfModule(first.id, { slottedDividerSlots: false });
    expect(addShelfModule(2)?.params).toMatchObject({ slottedDividerSlots: true });
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(getProject().shelfModules!.find(module => module.id === first.id)?.params).toMatchObject({ slottedDividerSlots: false });
    expect(resetShelfDefaults(first.id)).toBe('');
    expect(getProject().shelfModules!.find(module => module.id === first.id)?.params).toMatchObject({ slottedDividerSlots: true });
  });
  it('merges a double with both drawers directly above only when the full width is compatible', () => {
    createNewProject('shelf-storage', 'Vertical merge', true);
    const [left, right] = getProject().shelfModules!;
    expect(convertShelfDrawers(left.id, right.id)).toBe(true);
    const cards = getProjectCardSizes(getProject());
    const layout = () => layoutShelfOpening(getProject().shelfModules!, cards);
    const before = layout().placed;
    const above = before.filter(item => item.row === 1 && item.column < 2);
    expect(above).toHaveLength(2);
    updateShelfModule(above[0].id, { depth: 250 });
    expect(canMergeShelfDrawerAbove(left.id)).toBe(false);
    expect(mergeShelfDrawerAbove(left.id)).toBe(false);
    updateShelfModule(above[0].id, { depth: 380 });
    expect(canMergeShelfDrawerAbove(left.id)).toBe(true);
    expect(mergeShelfDrawerAbove(left.id)).toBe(true);
    const after = layout();
    expect(after.unplaced).toEqual([]);
    expect(after.placed.find(item => item.id === left.id)).toMatchObject({ column: 0, row: 0, columns: 2, rows: 2, drawerUnits: 2 });
    for (const item of above) expect(after.placed.some(placed => placed.id === item.id)).toBe(false);
    for (const { id, column, row, width, height } of before.filter(item => item.id !== left.id && !above.includes(item)))
      expect(after.placed.find(placed => placed.id === id)).toMatchObject({ column, row, width, height });
  });

  it('applies the project shell-back option to current, reset and new modules', () => {
    createNewProject('shelf-storage', 'Shell backs', true);
    const first = getProject().shelfModules![0];
    expect(applyShelfProjectOptions({ openShellBack: true }).error).toBe('');
    expect(getProject().shelfModules!.every(module => module.type === 'card-drawer' && module.params.openShellBack)).toBe(true);
    updateShelfModule(first.id, { openShellBack: false });
    expect(resetShelfDefaults(first.id)).toBe('');
    expect(getProject().shelfModules![0]).toMatchObject({ params: { openShellBack: true } });
    removeShelfModule(first.id);
    expect(addShelfModule(1, true)?.params.openShellBack).toBe(true);
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(getProject().shelfOptions?.openShellBack).toBe(true);
    expect(applyShelfProjectOptions({ openShellBack: false }).error).toBe('');
    expect(getProject().shelfModules!.every(module => module.type === 'card-drawer' && module.params.openShellBack === false)).toBe(true);
  });

  it('can merge a reset single-row drawer with a neighbour that omits its default row count', () => {
    createNewProject('shelf-storage', 'Reset drawer', true);
    const [first, neighbour] = getProject().shelfModules!;
    expect(updateShelfPrintVolume({ buildHeight: 245 })).toBe('');
    expect(resetShelfDefaults(first.id)).toBe('');
    expect(getProject().shelfPrintVolume?.buildHeight).toBe(245);
    expect(getProject().shelfModules![0].params).toMatchObject({ manufacturing: { buildHeight: 245 } });
    expect(shelfMergeCandidates(first.id)).toContainEqual(expect.objectContaining({ id: neighbour.id }));

    // Older resets stored the explicit row count in their JSON.
    updateShelfModule(first.id, { rows: 1 });
    expect(shelfMergeCandidates(first.id)).toContainEqual(expect.objectContaining({ id: neighbour.id }));
    expect(convertShelfDrawers(first.id, neighbour.id)).toBe(true);
  });

  it('resumes each workspace after a switch and reload, including changes awaiting autosave', () => {
    createNewProject('insert', 'Box draft');
    createNewProject('shelf-storage', 'Shelf draft');
    const drawer = addShelfModule(1, true)!;
    expect(updateShelfModule(drawer.id, {}, 'Cards for Magic')).toBe('');

    switchWorkspace('insert');
    initProject();
    expect(getProject().name).toBe('Box draft');
    expect(getProject().projectType).toBe('insert');

    switchWorkspace('shelf-storage');
    initProject();
    expect(getProject().name).toBe('Shelf draft');
    expect(getProject().shelfModules?.[0]?.name).toBe('Cards for Magic');
  });

  it.each([1, 2, 3] as const)('adds and reloads a %i×2 drawer beside standard modules without overlapping cells', columns => {
    createNewProject('shelf-storage', 'Tall drawers', false);
    const tall = addShelfModule(columns, true, 2)!;
    expect(tall.params.manufacturing).toMatchObject({ bedWidth: 256, bedDepth: 256, buildHeight: 256, margin: 5 });
    for (let count = 0; count < 12 - columns * 2; count++) expect(addShelfModule(1, true)).toBeDefined();
    expect(canAddShelfModule(1)).toBe(false);
    const project = getProject();
    const cards = getProjectCardSizes(project);
    const layout = layoutShelfOpening(project.shelfModules!, cards);
    expect(layout.unplaced).toEqual([]);
    const cells = layout.placed.flatMap(item => Array.from({ length: item.rows * item.columns }, (_, offset) =>
      `${item.column + offset % item.columns},${item.row + Math.floor(offset / item.columns)}`));
    expect(cells).toHaveLength(12);
    expect(new Set(cells).size).toBe(12);
    expect(shelfMergeCandidates(tall.id)).toEqual([]);
    expect(convertShelfDrawers(tall.id)).toBe(false);
    importProject(importProjectFromJson(exportProjectToJson(project)));
    expect(layoutShelfOpening(getProject().shelfModules!, cards).placed).toEqual(layout.placed);
  });
  it('merges double plus single into an open triple, shares the smaller print margin, persists and splits in place', () => {
    createNewProject('shelf-storage', 'Triple', true);
    const project = getProject();
    const cards = getProjectCardSizes(project);
    const before = layoutShelfOpening(project.shelfModules!, cards);
    expect(before.sideGap).toBeCloseTo(0.5);
    expect(before.rightSideGap).toBeCloseTo(2.9);
    expect(before.columns).toBe(4);
    expect(before.trims).toMatchObject([{ side: 'right', width: 2.4 }]);
    const double = before.placed.find(item => item.columns === 2)!;
    const neighbour = shelfMergeCandidates(double.id)[0];
    expect(neighbour).toBeDefined();
    expect(convertShelfDrawers(double.id, neighbour.id)).toBe(true);
    const triple = project.shelfModules!.find(module => module.id === double.id)!;
    if (triple.type !== 'card-drawer') throw new Error('Expected triple drawer');
    expect(resolveShelfDrawer(triple.params, cards).width).toBeCloseTo(251.1);
    expect(shelfManufacturingSets(createShelfManufacturing(triple.params, cards)).every(set => set.fits)).toBe(true);
    expect(triple.name).toMatch(/^Drawer 3 × 1 · /);
    expect(triple.params).toMatchObject({ columns: 3, centerDivider: false, wideHandle: true, bottomTracks: false,
      manufacturing: { margin: 2, jointStyle: 'seated-keys' } });
    for (const module of project.shelfModules!) if (module.type === 'card-drawer') expect(module.params.manufacturing?.margin).toBe(2);
    const layout = layoutShelfOpening(project.shelfModules!, cards);
    expect(layout.unplaced).toEqual([]);
    const tripleCell = layout.placed.find(item => item.id === double.id)!;
    expect(tripleCell.columns).toBe(3);
    expect(shelfMergeCandidates(double.id)).toEqual([]);
    importProject(importProjectFromJson(exportProjectToJson(project)));
    expect(getProject().shelfModules!.find(module => module.id === double.id)?.params.columns).toBe(3);
    expect(convertShelfDrawers(double.id)).toBe(true);
    const after = layoutShelfOpening(getProject().shelfModules!, cards);
    expect(after.unplaced).toEqual([]);
    expect(after.placed.filter(item => item.row === tripleCell.row && item.column >= tripleCell.column && item.column < tripleCell.column + 3).map(item => item.columns)).toEqual([1, 1, 1]);
    expect(after.placed).toHaveLength(12);
    for (const module of [...getProject().shelfModules!]) removeShelfModule(module.id);
    const added = addShelfModule(3, true)!;
    expect(added.params.columns).toBe(3);
    expect(layoutShelfOpening(getProject().shelfModules!, cards).placed).toHaveLength(1);
  });
  it('applies global colours, permits module overrides, retains defaults through length edits and keeps trims outside drawer params', () => {
    createNewProject('shelf-storage', 'Colours', true);
    const project = getProject();
    const drawers = project.shelfModules!;
    const first = drawers[0];
    if (first.type !== 'card-drawer') throw new Error('Expected drawer');
    const original = resolveShelfDrawer(first.params, getProjectCardSizes(project));
    const colours = { shellColor: '#102030', drawerColor: '#22cc66', handleColor: '#ff4455', trimColor: '#bb8844' };
    expect(applyShelfProjectOptions(colours).error).toBe('');
    for (const module of drawers) {
      expect(module.params).toMatchObject({ shellColor: colours.shellColor, drawerColor: colours.drawerColor, handleColor: colours.handleColor });
      expect(module.params).not.toHaveProperty('trimColor');
    }
    expect(resolveShelfDrawer(first.params, getProjectCardSizes(project))).toEqual(original);
    const beforeTrim = JSON.stringify(project.shelfModules);
    expect(applyShelfProjectOptions({ trimColor: '#334455' }).error).toBe('');
    expect(JSON.stringify(project.shelfModules)).toBe(beforeTrim);
    updateShelfModule(first.id, { drawerColor: '#ffffff' });
    expect(project.shelfModules![1].params).toMatchObject({ drawerColor: '#22cc66' });
    expect(applyShelfProjectOptions({ depth: 300 }).error).toBe('');
    expect(project.shelfOptions).toMatchObject({ ...colours, depth: 300, trimColor: '#334455' });
    selectShelfModule(first.id);
    const added = addShelfModule()!;
    expect(added.params).toMatchObject({ shellColor: '#102030', drawerColor: '#22cc66', handleColor: '#ff4455' });
    expect(added.params).not.toHaveProperty('trimColor');
    importProject(importProjectFromJson(exportProjectToJson(project)));
    expect(getProject().shelfOptions).toMatchObject({ ...colours, trimColor: '#334455' });
  });
  it('renumbers automatic drawers after joining 3 and 4 while preserving a customised drawer 12', () => {
    createNewProject('shelf-storage', 'Names', true);
    const double = getProject().shelfModules!.at(-1)!;
    expect(convertShelfDrawers(double.id)).toBe(true);
    const modules = getProject().shelfModules!;
    expect(modules.map(module => module.name)).toEqual(Array.from({ length: 12 }, (_, index) => `Drawer 1 × 1 · ${index + 1}`));
    const fifthId = modules[4].id, customId = modules[11].id;
    updateShelfModule(customId, {}, 'Cartas Magic');
    expect(convertShelfDrawers(modules[2].id, modules[3].id)).toBe(true);
    expect(getProject().shelfModules!.map(module => module.name)).toEqual([
      'Drawer 1 × 1 · 1', 'Drawer 1 × 1 · 2', 'Drawer 2 × 1 · 3',
      ...Array.from({ length: 7 }, (_, index) => `Drawer 1 × 1 · ${index + 4}`), 'Cartas Magic'
    ]);
    expect(getProject().shelfModules!.find(module => module.id === fifthId)?.name).toBe('Drawer 1 × 1 · 4');
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(getProject().shelfModules!.find(module => module.id === customId)).toMatchObject({ name: 'Cartas Magic', nameMode: 'custom' });
    removeShelfModule(getProject().shelfModules![0].id);
    expect(getProject().shelfModules![0].name).toBe('Drawer 1 × 1 · 1');
    expect(getProject().shelfModules!.find(module => module.id === customId)?.name).toBe('Cartas Magic');
  });

  it('preserves manual names, including base-like names, and combines two customised names only once', () => {
    createNewProject('shelf-storage', 'Custom names', true);
    const [first, second, third] = getProject().shelfModules!;
    updateShelfModule(first.id, {}, 'Magic');
    updateShelfModule(second.id, {}, 'Pokémon');
    updateShelfModule(third.id, {}, 'Card Drawer 99');
    expect(convertShelfDrawers(second.id, first.id)).toBe(true);
    expect(getProject().shelfModules!.find(module => module.id === second.id)).toMatchObject({ name: 'Magic + Pokémon', nameMode: 'custom' });
    expect(convertShelfDrawers(second.id)).toBe(true);
    expect(getProject().shelfModules!.filter(module => module.name === 'Magic + Pokémon')).toHaveLength(2);
    expect(getProject().shelfModules!.find(module => module.id === third.id)?.name).toBe('Card Drawer 99');
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(getProject().shelfModules!.find(module => module.id === third.id)?.name).toBe('Card Drawer 99');
  });
  it('preserves opening placement through content changes, rejects oversized cards atomically and persists the envelope', () => {
    createNewProject('shelf-storage', 'Content sizing', true);
    const project = getProject();
    const modules = project.shelfModules!;
    const baseline = layoutShelfOpening(modules, getProjectCardSizes(project));
    project.cardSizes.push({ id: 'content-mini', name: 'Mini', width: 44, length: 66, thickness: 0.3 },
      { id: 'content-large', name: 'Oversized', width: 110, length: 150, thickness: 0.3 });
    for (const module of [modules[0], modules[modules.length - 1]]) {
      if (module.type !== 'card-drawer') throw new Error('Expected drawer');
      const original = module.params.cardSizeId;
      const previousMerges = shelfMergeCandidates(module.id);
      expect(updateShelfModule(module.id, { cardSizeId: 'content-mini', handleColor: module.params.handleColor })).toBe('');
      expect(layoutShelfOpening(modules, getProjectCardSizes(project)).placed).toEqual(baseline.placed);
      const snapshot = JSON.stringify(module.params);
      expect(updateShelfModule(module.id, { cardSizeId: 'content-large' })).toContain('this drawer allows');
      expect(JSON.stringify(module.params)).toBe(snapshot);
      expect(updateShelfModule(module.id, { cardSizeId: original })).toBe('');
      expect(shelfMergeCandidates(module.id)).toEqual(previousMerges);
    }
    const restored = importProjectFromJson(exportProjectToJson(project));
    expect(restored.shelfModules).toEqual(project.shelfModules);
    expect(layoutShelfOpening(restored.shelfModules!, getProjectCardSizes(restored)).placed).toEqual(baseline.placed);
  });

  it('repairs a legacy smaller-card edit using the peer system without changing the card choice', () => {
    createNewProject('shelf-storage', 'Repair', true);
    const project = getProject();
    project.cardSizes.push({ id: 'legacy-mini', name: 'Mini', width: 44, length: 66, thickness: 0.3 });
    const module = project.shelfModules!.at(-1)!;
    if (module.type !== 'card-drawer') throw new Error('Expected drawer');
    module.params.cardSizeId = 'legacy-mini'; // Simulate an edit saved by the old UI.
    expect(layoutShelfOpening(project.shelfModules!, getProjectCardSizes(project)).unplaced.some(item => item.id === module.id)).toBe(true);
    expect(restoreShelfDrawerSystem(module.id)).toBe('');
    expect(module.params.cardSizeId).toBe('legacy-mini');
    expect(layoutShelfOpening(project.shelfModules!, getProjectCardSizes(project)).unplaced).toHaveLength(0);
  });
  it('persists the plate process at project level without changing modules or merge candidates', () => {
    createNewProject('shelf-storage', 'KALLAX', true);
    const id = getProject().shelfModules![1].id;
    const modules = JSON.stringify(getProject().shelfModules);
    const candidates = shelfMergeCandidates(id);
    setShelfExportProcess('draft');
    expect(JSON.stringify(getProject().shelfModules)).toBe(modules);
    expect(shelfMergeCandidates(id)).toEqual(candidates);
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(getProject().shelfExportProcess).toBe('draft');
  });
  it('centres shell bodies for equal trims while reserving right connector clearance', () => {
    importProject(importProjectFromJson(referenceProject));
    const source = getProject().shelfModules![0];
    if (source.type !== 'card-drawer') throw new Error('Expected drawer');
    const modules = Array.from({ length: 12 }, (_, index) => ({
      ...source, id: `legacy-trim-${index}`, placement: undefined
    }));
    const cards = getProjectCardSizes(getProject());
    const layout = layoutShelfOpening(modules, cards);
    const first = modules.find(module => module.type === 'card-drawer')!;
    if (first.type !== 'card-drawer') throw new Error('Expected drawer');
    const r = resolveShelfDrawer(first.params, cards);
    const left = Math.min(...layout.placed.map(module => module.x));
    const right = Math.max(...layout.placed.map(module => module.x + module.width));
    expect(left).toBeCloseTo(335 - right);
    expect(layout.sideGap).toBeCloseTo(left);
    expect(layout.trims).toHaveLength(2);
    expect(layout.trims[0].width).toBeCloseTo(layout.trims[1].width);
    expect(layout.trims[0].width).toBeCloseTo(6.6);
    expect(right + r.stackKeyHeight).toBeLessThanOrEqual(333.5);
    expect(layout.trims[0].x).toBe(0.5);
    expect(layout.trims[1].x + layout.trims[1].width).toBeCloseTo(334.5);
    const before = exportProjectToJson(getProject());
    const build = createShelfOpeningBuilder();
    const originalRanges: OpeningFaceRange[] = [], trimRanges: OpeningFaceRange[] = [];
    build(modules, cards, originalRanges);
    build(modules, cards, trimRanges, 'front', true);
    expect(trimRanges.map(range => range.id)).toEqual(originalRanges.map(range => range.id));
    expect(trimRanges[0].start).toBeGreaterThan(originalRanges[0].start);
    expect(trimRanges.map(range => range.end - range.start)).toEqual(originalRanges.map(range => range.end - range.start));
    expect(exportProjectToJson(getProject())).toBe(before);
  });
  it('moves the full assembly in rear view while keeping different drawer fronts aligned', () => {
    createNewProject('shelf-storage', 'KALLAX', true);
    applyShelfProjectOptions({ depth: 250 });
    const modules = getProject().shelfModules!;
    updateShelfModule(modules[1].id, { depth: 180 });
    const before = exportProjectToJson(getProject());
    const build = createShelfOpeningBuilder();
    const bounds = (alignment: 'front' | 'rear') => {
      const ranges: OpeningFaceRange[] = [];
      const geometry = jscadToBufferGeometry(build(modules, getProjectCardSizes(getProject()), ranges, alignment));
      const positions = geometry.getAttribute('position');
      const result = ranges.slice(0, 2).map(range => {
        let min = Infinity, max = -Infinity;
        for (let vertex = range.start * 3; vertex < range.end * 3; vertex++) {
          min = Math.min(min, positions.getY(vertex));
          max = Math.max(max, positions.getY(vertex));
        }
        return { min, max };
      });
      geometry.dispose();
      return result;
    };
    const front = bounds('front'), rear = bounds('rear');
    expect(rear[0].max).toBeCloseTo(388.5);
    expect(rear[0].min - front[0].min).toBeCloseTo(138.5);
    expect(rear[1].min - front[1].min).toBeCloseTo(138.5);
    expect(rear[1].min).toBeCloseTo(rear[0].min);
    expect(rear[0].max - rear[1].max).toBeCloseTo(70);
    expect(exportProjectToJson(getProject())).toBe(before);
  });
  it('applies each project option to all drawers, preserves other custom options and saves defaults for new drawers', () => {
    createNewProject('shelf-storage', 'KALLAX', true);
    addShelfFrame();
    const frame = getProject().shelfModules!.find(module => module.type === 'open-frame')!;
    const frameBefore = JSON.stringify(frame);
    const first = getProject().shelfModules!.find(module => module.type === 'card-drawer')!;
    setShelfDrawerCustomSetting(first.id, 'depth', true);
    updateShelfModule(first.id, { depth: 180 });
    expect(applyShelfProjectOptions({ labelWindow: false })).toEqual({ error: '', count: 11 });
    expect(first.params.depth).toBe(180);
    expect(first.type === 'card-drawer' && first.customSettings?.depth).toBe(true);
    for (const module of getProject().shelfModules!.filter(module => module.type === 'card-drawer')) expect(module.params.labelWindow).toBe(false);
    expect(applyShelfProjectOptions({ depth: 250 })).toEqual({ error: '', count: 11 });
    for (const module of getProject().shelfModules!.filter(module => module.type === 'card-drawer')) {
      expect(module.params.depth).toBe(250);
      expect(module.params.labelWindow).toBe(false);
      expect(module.customSettings?.depth).toBe(false);
    }
    expect(JSON.stringify(frame)).toBe(frameBefore);
    const before = exportProjectToJson(getProject());
    expect(applyShelfProjectOptions({ depth: NaN }).error).not.toBe('');
    expect(applyShelfProjectOptions({ depth: 20 }).error).not.toBe('');
    expect(exportProjectToJson(getProject())).toBe(before);
    importProject(importProjectFromJson(before));
    expect(getProject().shelfOptions).toEqual({ depth: 250, labelWindow: false });
    const single = addShelfModule()!, double = addShelfModule(2)!;
    expect(single.params).toMatchObject({ depth: 250, labelWindow: false });
    expect(double.params).toMatchObject({ depth: 250, labelWindow: false, columns: 2 });
    setShelfDrawerCustomSetting(single.id, 'depth', true);
    updateShelfModule(single.id, { depth: 190 });
    setShelfDrawerCustomSetting(single.id, 'depth', false);
    expect(single.params.depth).toBe(250);
  });
  it('blocks additions to a full opening without mutating selection and re-enables each size only when it fits', () => {
    createNewProject('shelf-storage', 'KALLAX', true);
    expect(canAddShelfModule(1)).toBe(false);
    expect(canAddShelfModule(2)).toBe(false);
    const before = exportProjectToJson(getProject());
    expect(addShelfModule(1, true)).toBeUndefined();
    expect(addShelfModule(2, true)).toBeUndefined();
    expect(exportProjectToJson(getProject())).toBe(before);
    const ids = getProject().shelfModules!.slice(0, 2).map(module => module.id);
    removeShelfModule(ids[0]);
    expect(canAddShelfModule(1)).toBe(true);
    expect(canAddShelfModule(2)).toBe(false);
    removeShelfModule(ids[1]);
    expect(canAddShelfModule(2)).toBe(true);
    expect(addShelfModule(2, true)).toBeDefined();
    expect(canAddShelfModule(1)).toBe(false);
    expect(layoutShelfOpening(getProject().shelfModules!, getProjectCardSizes(getProject())).unplaced).toEqual([]);
  });
  it('compares effective merge settings and explains real differences with an adjacent drawer', () => {
    createNewProject('shelf-storage', 'KALLAX', true);
    const first = getProject().shelfModules![0], second = getProject().shelfModules![1];
    if (first.type !== 'card-drawer' || second.type !== 'card-drawer') throw new Error('Expected drawers');
    updateShelfModule(first.id, { labelWindow: undefined });
    updateShelfModule(second.id, { labelWindow: true, manufacturing: Object.fromEntries(Object.entries(second.params.manufacturing!).reverse()) as typeof second.params.manufacturing });
    expect(shelfMergeCandidates(first.id).map(item => item.id)).toContain(second.id);
    updateShelfModule(first.id, { labelWindow: false });
    expect(shelfMergeCandidates(first.id)).toEqual([]);
    expect(shelfMergeNeighbours(first.id)[0].differences).toContain('Identification window: Off / On');
    updateShelfModule(first.id, { labelWindow: true });
    updateShelfModule(second.id, { depth: 200 });
    expect(shelfMergeNeighbours(first.id)[0].differences).toContain('Exterior depth: 380 / 200');
    expect(convertShelfDrawers(first.id, second.id)).toBe(false);
  });
  it('keeps a double in its original cells when splitting above an earlier empty cell', () => {
    createNewProject('shelf-storage', 'KALLAX', true);
    removeShelfModule(getProject().shelfModules![0].id);
    const cards = getProjectCardSizes(getProject());
    const before = layoutShelfOpening(getProject().shelfModules!, cards).placed;
    const double = before.find(item => item.columns === 2)!;
    expect(convertShelfDrawers(double.id)).toBe(true);
    const after = layoutShelfOpening(getProject().shelfModules!, cards);
    expect(after.unplaced).toEqual([]);
    expect(after.placed.find(item => item.id === double.id)).toMatchObject({ column: double.column, row: double.row });
    expect(after.placed.find(item => !before.some(old => old.id === item.id))).toMatchObject({ column: double.column + 1, row: double.row });
    for (const item of before.filter(item => item.id !== double.id)) {
      expect(after.placed.find(module => module.id === item.id)).toMatchObject({ column: item.column, row: item.row });
    }
  });
  it('splits and merges adjacent drawers without moving other cells and persists placements', () => {
    createNewProject('shelf-storage', 'KALLAX', true);
    const cards = getProjectCardSizes(getProject());
    const before = layoutShelfOpening(getProject().shelfModules!, cards).placed;
    const double = getProject().shelfModules!.find(module => module.type === 'card-drawer' && module.params.columns === 2)!;
    expect(convertShelfDrawers(double.id)).toBe(true);
    expect(getProject().shelfModules).toHaveLength(12);
    const candidate = shelfMergeCandidates(double.id).find(item => !before.some(old => old.id === item.id))!;
    expect(candidate).toBeDefined();
    const afterSplit = layoutShelfOpening(getProject().shelfModules!, cards);
    expect(afterSplit.unplaced).toEqual([]);
    for (const old of before.filter(item => item.id !== double.id)) {
      expect(afterSplit.placed.find(item => item.id === old.id)).toMatchObject({ x: old.x, y: old.y });
    }
    expect(convertShelfDrawers(double.id, candidate.id)).toBe(true);
    expect(getProject().shelfModules).toHaveLength(11);
    expect(getProject().selectedShelfModuleId).toBe(double.id);
    const result = layoutShelfOpening(getProject().shelfModules!, cards);
    for (const old of before) expect(result.placed.find(item => item.id === old.id)).toMatchObject({ x: old.x, y: old.y, width: old.width });
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(layoutShelfOpening(getProject().shelfModules!, cards).placed).toEqual(result.placed);
    const first = getProject().shelfModules![0];
    const neighbours = shelfMergeCandidates(first.id);
    expect(neighbours.length).toBe(1);
    updateShelfModule(neighbours[0].id, { depth: 200 });
    expect(shelfMergeCandidates(first.id)).toEqual([]);
    const unchanged = exportProjectToJson(getProject());
    expect(convertShelfDrawers(first.id, neighbours[0].id)).toBe(false);
    expect(convertShelfDrawers(first.id, getProject().shelfModules![4].id)).toBe(false);
    expect(exportProjectToJson(getProject())).toBe(unchanged);
  });
  it('updates both opening views when a drawer identification window changes', () => {
    createNewProject('shelf-storage', 'KALLAX', true);
    const module = getProject().shelfModules![0];
    const cards = getProjectCardSizes(getProject());
    const build = createShelfOpeningBuilder();
    const ranges: OpeningFaceRange[] = [];
    const open = build(getProject().shelfModules!, cards, ranges);
    expect(ranges.map(range => range.id)).toEqual(getProject().shelfModules!.map(module => module.id));
    expect(ranges.every((range, index) => range.end > range.start && (index === 0 || ranges[index - 1].end === range.start))).toBe(true);
    const triangles = jscad.geometries.geom3.toPolygons(open).reduce((count, polygon) => count + Math.max(0, polygon.vertices.length - 2), 0);
    expect(ranges[ranges.length - 1].end).toBe(triangles);
    expect(ranges[0].start).toBeGreaterThan(0); // Furniture has no drawer ID.
    expect(new Set(jscad.geometries.geom3.toPolygons(open).map(polygon => JSON.stringify(polygon.color))).size).toBeGreaterThan(2);
    updateShelfModule(module.id, { labelWindow: false });
    expect(layoutShelfOpening(getProject().shelfModules!, cards).placed[0].faces[0].labelWindow).toBe(false);
    const closed = build(getProject().shelfModules!, cards);
    // Closed fronts are thinner than the label pocket walls, so compare change, not direction.
    expect(Math.abs(jscad.measurements.measureVolume(closed) - jscad.measurements.measureVolume(open))).toBeGreaterThan(1);
    expect(jscad.measurements.measureBoundingBox(closed)).toEqual(jscad.measurements.measureBoundingBox(open));
    updateShelfModule(module.id, { labelWindow: true });
    expect(jscad.measurements.measureVolume(build(getProject().shelfModules!, cards))).toBeCloseTo(jscad.measurements.measureVolume(open), 5);
  });
  it('creates eleven real drawers filling twelve KALLAX cells and preserves them through JSON', () => {
    createNewProject('shelf-storage', 'KALLAX', true);
    const modules = getProject().shelfModules!;
    expect(modules).toHaveLength(11);
    expect(modules.filter(module => module.type === 'card-drawer' && module.params.columns === 2)).toHaveLength(1);
    let layout = layoutShelfOpening(modules, getProjectCardSizes(getProject()));
    expect(layout.unplaced).toEqual([]);
    expect(layout.placed).toHaveLength(11);
    for (const a of layout.placed) {
      expect(a.x + a.width).toBeLessThanOrEqual(335);
      expect(a.y).toBeGreaterThanOrEqual(0);
      for (const b of layout.placed.filter(item => item.id !== a.id)) {
        expect(a.x >= b.x + b.width - 0.01 || b.x >= a.x + a.width - 0.01 || a.y >= b.y + b.height - 0.01 || b.y >= a.y + a.height - 0.01).toBe(true);
      }
    }
    populateKallaxOpening();
    expect(getProject().shelfModules).toHaveLength(11);
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    layout = layoutShelfOpening(getProject().shelfModules!, getProjectCardSizes(getProject()));
    expect(layout.placed).toHaveLength(11);
    addShelfModule();
    expect(layoutShelfOpening(getProject().shelfModules!, getProjectCardSizes(getProject())).unplaced).toHaveLength(1);
    removeShelfModule(getProject().selectedShelfModuleId!);
    updateShelfModule(getProject().shelfModules![0].id, { headroom: 25 });
    expect(layoutShelfOpening(getProject().shelfModules!, getProjectCardSizes(getProject())).unplaced.length).toBeGreaterThan(0);
  });
  it('creates a double module while keeping frame references on the single-cell pitch', () => {
    importProject(importProjectFromJson(referenceProject));
    const single = getProject().shelfModules!.find(module => module.type === 'card-drawer')!;
    if (single.type !== 'card-drawer') throw new Error('Expected drawer');
    selectShelfModule(single.id);
    const double = addShelfModule(2)!;
    const project = getProject();
    const cards = getProjectCardSizes(project);
    const r = resolveShelfDrawer(double.params, cards);
    expect(double.params.columns).toBe(2);
    expect(double.params.centerDivider).toBe(true);
    expect(double.params).toMatchObject({ wideHandle: true, labelWindows: 2, labelWindow: true });
    expect(r.bodyWidth).toBeCloseTo(2 * resolveShelfDrawer(single.params, cards).bodyWidth);
    addShelfFrame();
    const frameId = getProject().selectedShelfModuleId!;
    const frame = getProject().shelfModules!.find(module => module.id === frameId)!;
    if (frame.type !== 'open-frame') throw new Error('Expected frame');
    expect(frame.params.pitchWidth).toBeCloseTo(r.cellWidth);
    syncShelfFrames(double.id, frame.id);
    expect(frame.params.pitchWidth).toBeCloseTo(r.cellWidth);
    selectShelfModule(double.id);
    expect(addShelfModule()!.params.columns).toBe(1);
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    const restored = getProject().shelfModules!.find(module => module.id === double.id)!;
    expect(restored.params).toMatchObject({ columns: 2, centerDivider: true, depth: 380 });
  });
  it('loads both printable 380 mm reference drawers on the same pitch as the open frame', () => {
    importProject(importProjectFromJson(referenceProject));
    const project = getProject();
    const cards = getProjectCardSizes(project);
    const modules = project.shelfModules ?? [];
    const frame = modules.find(module => module.type === 'open-frame')!;
    const drawers = modules.filter(module => module.type === 'card-drawer');
    expect(drawers.map(drawer => drawer.params.manufacturing?.jointStyle)).toEqual(['lap-keys', 'divider-dovetail']);
    for (const drawer of drawers) {
      const model = createShelfManufacturing(drawer.params, cards);
      expect(model.resolved.depth).toBe(380);
      expect(model.resolved.bodyWidth).toBeCloseTo(frame.params.pitchWidth);
      expect(model.resolved.bodyHeight).toBeCloseTo(frame.params.pitchHeight);
      expect(model.items.filter(item => item.part !== 'sample').every(item => item.fits)).toBe(true);
    }
  });
  it('shares and persists the print volume while retaining drawer split settings and frame snapshots', () => {
    createNewProject('shelf-storage');
    const drawer = addShelfModule()!;
    const other = addShelfModule()!;
    addShelfFrame();
    const before = structuredClone($state.snapshot(getProject().shelfModules!.find(m => m.type === 'open-frame')!.params));
    const volume = { bedWidth: 250, bedDepth: 220, buildHeight: 240, margin: 4 };
    expect(updateShelfPrintVolume(volume)).toBe('');
    expect(updateShelfPrintVolume({ bedDepth: 20 })).toContain('Bed depth');
    updateShelfModule(drawer.id, { manufacturing: { ...volume, split: true, jointClearance: 0.15 } });
    selectShelfModule(drawer.id);
    selectShelfModule(other.id);
    const third = addShelfModule()!;
    expect(third.params.manufacturing).toMatchObject(volume);
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(getProject().shelfPrintVolume).toEqual(volume);
    for (const module of getProject().shelfModules!) {
      if (module.type === 'card-drawer') {
        expect(module.params.manufacturing).toMatchObject({ ...volume, split: module.id === drawer.id });
      }
    }
    expect(getProject().shelfModules!.find(m => m.type === 'open-frame')!.params).toEqual(before);
  });
  it('migrates the first legacy drawer volume regardless of the saved selection', () => {
    const legacy = JSON.parse(referenceProject);
    const [first, second] = legacy.shelfModules.filter((module: { type: string }) => module.type === 'card-drawer');
    first.params.manufacturing.bedWidth = 256;
    second.params.manufacturing.bedWidth = 200;
    legacy.selectedShelfModuleId = second.id;
    importProject(legacy);
    expect(getProject().shelfPrintVolume?.bedWidth).toBe(256);
    expect(getProject().shelfModules?.find(module => module.id === second.id)?.params).toMatchObject({
      manufacturing: { bedWidth: 256, jointStyle: second.params.manufacturing.jointStyle }
    });
  });
  it('explicitly updates all frame snapshots to the trial unit without losing structure or selection', () => {
    createNewProject('shelf-storage');
    const drawer = addShelfModule()!;
    addShelfFrame();
    const first = getProject().selectedShelfModuleId!;
    updateShelfFrame(first, { columns: 3, rows: 1, wall: 10 }, 'Wide frame');
    addShelfFrame();
    const second = getProject().selectedShelfModuleId!;
    updateShelfModule(drawer.id, { shellThickness: 3.6, roofThickness: 3.6, socketWebThickness: 1,
      drawerFloor: 2, bottomTracks: false, headroom: 1, depth: 180, handleClearance: 0.12, handleRetention: true });
    expect(syncShelfFrames('missing')).toBe(0);
    expect(syncShelfFrames(drawer.id)).toBe(2);
    const frames = getProject().shelfModules!.filter(m => m.type === 'open-frame');
    for (const frame of frames) {
      expect(frame.params.pitchWidth).toBeCloseTo(80.2);
      expect(frame.params.pitchHeight).toBeCloseTo(109.55);
      expect(frame.params.depth).toBe(180);
    }
    expect(frames.find(m => m.id === first)).toMatchObject({ name: 'Wide frame', params: { columns: 3, rows: 1, wall: 10 } });
    expect(getProject().selectedShelfModuleId).toBe(second);
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(getProject().shelfModules?.find(m => m.id === second)?.params.depth).toBe(180);
    updateShelfModule(drawer.id, { depth: 250 });
    expect(syncShelfFrames(drawer.id, first)).toBe(1);
    expect(getProject().shelfModules?.find(m => m.id === first)?.params.depth).toBe(250);
    expect(getProject().shelfModules?.find(m => m.id === second)?.params.depth).toBe(180);
  });
  it('removes modules with a valid surviving selection and persists an empty list', () => {
    createNewProject('shelf-storage');
    const first = addShelfModule()!;
    addShelfFrame();
    const frameId = getProject().selectedShelfModuleId!;
    removeShelfModule(first.id);
    expect(getProject().selectedShelfModuleId).toBe(frameId);
    const next = addShelfModule()!;
    removeShelfModule(next.id);
    expect(getProject().selectedShelfModuleId).toBe(frameId);
    removeShelfModule(frameId);
    expect(getProject().selectedShelfModuleId).toBeNull();
    removeShelfModule('missing');
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(getProject().shelfModules).toEqual([]);
  });
  it('persists a frame with an independent compatibility snapshot', () => {
    createNewProject('shelf-storage');
    const drawer = addShelfModule()!;
    addShelfFrame();
    const frame = getProject().shelfModules?.find(m => m.type === 'open-frame');
    expect(frame?.type).toBe('open-frame');
    if (frame?.type !== 'open-frame') throw new Error('Missing frame');
    const snapshot = { ...frame.params };
    updateShelfModule(drawer.id, { headroom: 20, depth: 300 });
    expect(frame.params).toEqual(snapshot);
    updateShelfFrame(frame.id, { columns: 3 }, 'Wide opening');
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    const saved = getProject().shelfModules?.find(m => m.id === frame.id);
    expect(saved).toMatchObject({ type: 'open-frame', name: 'Wide opening', params: { ...snapshot, columns: 3 } });
    selectShelfModule(drawer.id);
    expect(getProject().selectedShelfModuleId).toBe(drawer.id);
  });
  it('persists shelf modules and selection outside layers without changing inserts', () => {
    createNewProject();
    expect(addShelfModule()).toBeUndefined();
    createNewProject('shelf-storage');
    const first = addShelfModule()!;
    updateShelfModule(first.id, { depth: 180, labelWindow: true, labelWidth: 63, labelHeight: 88, handleColor: '#123456' }, 'Magic');
    const second = addShelfModule()!;
    expect(second.id).not.toBe(first.id);
    expect(second.params).toEqual({ ...getProject().shelfModules?.[0].params, depth: 380 });
    updateShelfModule(second.id, { depth: 250 });
    expect(getProject().shelfModules?.[0].params.depth).toBe(180);
    importProject(importProjectFromJson(exportProjectToJson(getProject())));
    expect(getProject().layers).toEqual([]);
    expect(getProject().shelfModules?.[0].name).toBe('Magic');
    expect(getProject().shelfModules?.[0].params.depth).toBe(180);
    expect(getProject().shelfModules?.[0].params).toMatchObject({ labelWindow: true, labelWidth: 63, labelHeight: 88, handleColor: '#123456' });
    expect(getProject().selectedShelfModuleId).toBe(second.id);
  });
  it('creates an insert by default with a real initial layer', () => {
    createNewProject();
    expect(getProject().projectType).toBe('insert');
    expect(getProject().layers).toHaveLength(1);
    expect(getProject().selectedLayerId).toBe(getProject().layers[0].id);
  });

  it('creates shelf storage without synthetic layers and saves it immediately', () => {
    createNewProject('shelf-storage', '  Magic collection  ');
    expect(getProject().name).toBe('Magic collection');
    expect(getProject().layers).toEqual([]);
    expect(getProject().selectedLayerId).toBeNull();
    expect(getProject().globalSettings).toBeUndefined();
    resetProject();
    initProject();
    expect(getProject().projectType).toBe('shelf-storage');
    expect(getProject().name).toBe('Magic collection');
    expect(getProject().layers).toEqual([]);
  });

  it('preserves shelf type and catalog through JSON export and import', () => {
    createNewProject('shelf-storage');
    const saved = exportProjectToJson(getProject());
    const cards = JSON.parse(saved).cardSizes;
    createNewProject();
    importProject(importProjectFromJson(saved));
    expect(getProject().projectType).toBe('shelf-storage');
    expect(getProject().layers).toEqual([]);
    expect(getProject().cardSizes).toEqual(cards);
  });

  it('loads files without a type as inserts without losing their layers', () => {
    resetProject();
    const legacy = JSON.parse(exportProjectToJson(getProject()));
    delete legacy.projectType;
    const restored = importProjectFromJson(JSON.stringify(legacy));
    expect(restored.projectType).toBe('insert');
    expect(restored.layers.map(layer => layer.id)).toEqual(legacy.layers.map((layer: { id: string }) => layer.id));
  });
});
