// @vitest-environment node
import { describe, expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { createShelfManufacturing, createSlottedShelfDividers, defaultShelfManufacturing, resolveShelfManufacturing, shelfCornerSamplePlate, shelfDividerRearReplacement, shelfManufacturingSets, shelfClosedFrontSample, shelfPrintBed } from './shelfManufacturing';
import { createShelfDrawerParts, createShelfPreview, defaultShelfDrawerParams, mixedShelfDrawerRowParams, shelfDividerSideClearance, type ShelfPreviewCote } from './shelfStorage';
import { buildShelfManufacturingExport, buildShelfModuleExport, buildShelfCornerSampleExport } from '$lib/utils/exportShelfModule';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import { prepareShelfMesh } from '$lib/utils/prepareShelfMesh';
import { shelfCardSpans } from './shelfManufacturing';

const cards = [{ id: 'standard', name: 'Standard', width: 66, length: 91, thickness: 0.3 }];
const params = { ...defaultShelfDrawerParams, depth: 390, shellThickness: 3.6, roofThickness: 3.6,
  socketWebThickness: 1, drawerFloor: 2, bottomTracks: false, headroom: 1, handleClearance: 0.12, handleRetention: true,
  manufacturing: { ...defaultShelfManufacturing, split: true, jointStyle: 'keys' as const } };
const volume = jscad.measurements.measureVolume;
const bounds = jscad.measurements.measureBoundingBox;
// @jscad/modeling's declaration exposes a module where runtime exports a function.
const generalize = jscad.modifiers.generalize as unknown as (options: { snap: boolean; triangulate: boolean; simplify?: boolean }, geometry: Geom3) => Geom3;

describe('depth section manufacturing', () => {
  it('places real shell sections in parallel behind two centred rows of keys', () => {
    const model = createShelfManufacturing(params, cards);
    const set = shelfManufacturingSets(model).find(set => set.part === 'shell')!;
    const shells = set.pieces.filter(piece => !piece.key);
    const keys = set.pieces.filter(piece => piece.key);
    expect(shells).toHaveLength(2);
    expect(keys).toHaveLength(8);
    expect(shells[0].bounds[0][1]).toBeCloseTo(shells[1].bounds[0][1]);
    expect(new Set(keys.map(piece => piece.bounds[0][1].toFixed(3))).size).toBe(2);
    expect(Math.max(...keys.map(piece => piece.bounds[1][1])) + 6).toBeCloseTo(shells[0].bounds[0][1], 3);
    const allMin = Math.min(...set.pieces.map(piece => piece.bounds[0][0]));
    const allMax = Math.max(...set.pieces.map(piece => piece.bounds[1][0]));
    expect((allMin + allMax) / 2).toBeCloseTo(model.settings.bedWidth / 2, 3);
  });

  it('renders a gridded bed below print Z without putting it into export pieces', () => {
    const bed = shelfPrintBed(defaultShelfManufacturing);
    expect(bounds(bed)[1][2]).toBeLessThan(0);
    const colours = new Set(jscad.geometries.geom3.toPolygons(bed).map(polygon => polygon.color?.join(',')));
    expect(colours.has('0.18,0.21,0.25,1')).toBe(true);
    expect(colours.has('0.35,0.39,0.44,1')).toBe(true);
    const model = createShelfManufacturing({ ...params, depth: 80 }, cards);
    const set = shelfManufacturingSets(model).find(set => set.part === 'shell')!;
    expect(bounds(set.geometry)[0][2]).toBeLessThan(0);
    expect(set.pieces.every(piece => piece.bounds[0][2] >= 0)).toBe(true);
    expect(jscad.geometries.geom3.toPolygons(set.geometry).some(polygon => polygon.color?.join(',') === '0.18,0.21,0.25,1')).toBe(true);
  });
  it('joins floor-down drawer sections with the existing seated keys and full-thickness floor edges', () => {
    const config = {
      ...params, slottedDividerSlots: true,
      manufacturing: { ...params.manufacturing, jointStyle: 'seated-keys' as const }
    };
    const model = createShelfManufacturing(config, cards);
    const lap = createShelfManufacturing({
      ...config, manufacturing: { ...config.manufacturing, jointStyle: 'lap-keys' }
    }, cards);
    expect(model.valid).toBe(true);
    expect(model.floorKeys).toBe(true);
    expect(model.hybrid).toBe(false);
    expect(model.drawerCuts).toEqual(lap.drawerCuts);
    expect(model.resolved).toEqual(lap.resolved);
    expect(model.items.filter(item => item.part === 'shell')).toEqual(lap.items.filter(item => item.part === 'shell'));
    expect(model.items.filter(item => item.part === 'key')).toEqual(lap.items.filter(item => item.part === 'key'));
    expect(model.assembly.filter(item => item.owner === 'drawer' && item.part === 'key')).toHaveLength(6);
    const drawers = model.items.filter(item => item.part === 'drawer');
    const seam = model.drawerCuts[0];
    expect(bounds(drawers[0].geometry)[1][1]).toBeCloseTo(seam - 0.075);
    expect(bounds(drawers[1].geometry)[0][1]).toBeCloseTo(seam + 0.075);
    for (const drawer of drawers) {
      expect(drawer.fits).toBe(true);
      expect(drawer.size[2]).toBeCloseTo(drawer.assembledSize[2]);
      expect(bounds(drawer.printGeometry)[0][2]).toBeCloseTo(0);
    }
    const x = model.resolved.drawerWidth / 2;
    for (const [section, y] of [[0, seam - 1], [1, seam + 1]] as const) {
      const probe = jscad.primitives.cuboid({
        size: [0.2, 0.2, config.drawerFloor - 0.2],
        center: [x, y, config.drawerFloor / 2]
      });
      expect(volume(jscad.booleans.intersect(drawers[section].geometry, probe))).toBeCloseTo(volume(probe), 5);
    }
    expect(shelfManufacturingSets(model).find(set => set.part === 'drawer')?.fits).toBe(true);
  }, 15000);

  it.each([2, 3] as const)('uses two Keys only floor keys per cell in a %i-wide drawer', columns => {
    const config = { ...params, columns, drawerWall: 2.7, extraCavityWidth: 1.3, centerDivider: false,
      manufacturing: { ...params.manufacturing, jointStyle: 'seated-keys' as const, bedWidth: 256, bedDepth: 256, margin: 2 } };
    const model = createShelfManufacturing(config, cards);
    const keys = model.assembly.filter(item => item.owner === 'drawer' && item.part === 'key');
    const floorKeys = keys.filter(item => bounds(item.geometry)[1][2] < config.drawerFloor);
    expect(floorKeys).toHaveLength(columns * 2);
    expect(keys).toHaveLength(columns * 2 + 4);
    const set = shelfManufacturingSets(model).find(set => set.part === 'drawer');
    expect(set?.fits).toBe(true);
    expect(set?.pieces.filter(piece => piece.key)).toHaveLength(keys.length);
  }, 15000);

  it('prints slotted Lap and Keys rear sections floor down in previews and export sets', () => {
    const config = {
      ...params, slottedDividerSlots: true,
      manufacturing: { ...params.manufacturing, jointStyle: 'lap-keys' as const }
    };
    const model = createShelfManufacturing(config, cards);
    const previous = createShelfManufacturing({ ...config, slottedDividerSlots: false }, cards);
    expect(model.drawerCuts).toEqual(previous.drawerCuts);
    expect(model.rearDrawerFloorDown).toBe(true);
    const rear = model.items.find(item => item.id === 'drawer-2')!;
    const previousRear = previous.items.find(item => item.id === 'drawer-2')!;
    expect(rear.fits).toBe(true);
    expect(bounds(rear.printGeometry)[0][2]).toBeCloseTo(0);
    expect(rear.size[2]).toBeCloseTo(rear.assembledSize[2]);
    expect(previousRear.size[2]).toBeCloseTo(previousRear.assembledSize[1]);
    const set = shelfManufacturingSets(model).find(set => set.part === 'drawer')!;
    const exportedRear = set.pieces.find(piece => piece.name === rear.name)!;
    expect(exportedRear.bounds[1][2] - exportedRear.bounds[0][2]).toBeCloseTo(rear.assembledSize[2]);
    expect(volume(rear.printGeometry)).toBeCloseTo(volume(rear.geometry), 5);
  }, 15000);

  it('prints the divider slots with zero dividers and preserves legacy count-based settings', () => {
    const enabled = createShelfManufacturing({ ...params, slottedDividerSlots: true, slottedCardDividers: 0 }, cards);
    expect(enabled.dividerSlots.length).toBeGreaterThan(0);
    expect(shelfManufacturingSets(enabled).some(set => set.part === 'divider')).toBe(false);
    expect(createShelfDrawerParts({ ...params, slottedDividerSlots: true }, cards).dividerSlots).toEqual(enabled.dividerSlots);
    expect(resolveShelfManufacturing({ ...params, slottedCardDividers: 1 }, cards).dividerSlots).toEqual(enabled.dividerSlots);
    const disabled = resolveShelfManufacturing({ ...params, slottedDividerSlots: false, slottedCardDividers: 2 }, cards);
    expect(disabled.dividerSlots).toEqual([]);
    expect(disabled.slottedDividerCount).toBe(0);
  });

  it('adds close divider positions beside the dovetail crosswall and exports fitting labelled plates', () => {
    const config = { ...params, rows: 2 as const, stackedDrawers: true, slottedCardDividers: 2, slottedDividerLabels: ['Magic'], looseCardDividers: 3,
      manufacturing: { ...params.manufacturing, jointStyle: 'divider-dovetail' as const } };
    const model = createShelfManufacturing(config, cards);
    expect(model.dividerSlots.length).toBeGreaterThan(2);
    expect(model.dividerSlots.every(y => model.drawerCuts.every(seam =>
      y + 3.6 <= seam - model.dividerDepth + 1e-8 || y - 3.6 >= seam + 2.465 - 1e-8))).toBe(true);
    expect(model.dividerSlots.some(y => model.drawerCuts.some(seam => Math.abs(seam - y) < 20))).toBe(true);
    expect(shelfCardSpans(model, config.cardClearance)).toHaveLength(2);
    const dividers = shelfManufacturingSets(model).find(set => set.part === 'divider');
    expect(dividers?.pieces).toHaveLength(10);
    expect(dividers?.pieces.filter(piece => piece.name.includes('Magic'))).toHaveLength(2);
    expect(dividers?.fits).toBe(true);
    const parts = createShelfDrawerParts(config, cards);
    const slot = model.dividerSlots[4];
    const plate = createSlottedShelfDividers(config, model)[0].geometry;
    const seam = model.drawerCuts[0];
    const nearestSlots = [
      model.dividerSlots.filter(y => y < seam).at(-1)!,
      model.dividerSlots.find(y => y > seam)!
    ];
    expect(nearestSlots[0]).toBeCloseTo(seam - model.dividerDepth - 3.6);
    expect(nearestSlots[1]).toBeCloseTo(seam + 2.465 + 3.6);
    expect(model.dividerSlots.slice(1).every((y, index) => y - model.dividerSlots[index] >= 5.2 - 1e-8)).toBe(true);
    for (const y of nearestSlots) {
      const installed = jscad.transforms.translate([parts.resolved.drawerWall + 0.2, y + 0.6, config.drawerFloor],
        jscad.transforms.rotateX(Math.PI / 2, plate));
      for (const section of model.assembly.filter(item => item.owner === 'drawer')) {
        expect(Math.abs(volume(jscad.booleans.intersect(section.geometry, installed)))).toBeLessThan(1e-5);
      }
    }
    const installed = jscad.transforms.translate([parts.resolved.drawerWall + 0.2, slot + 0.6, config.drawerFloor], jscad.transforms.rotateX(Math.PI / 2, plate));
    expect(Math.abs(volume(jscad.booleans.intersect(parts.drawer, installed)))).toBeLessThan(1e-5);
    expect(bounds(installed)[0][0]).toBeCloseTo(0.2);
    expect(bounds(installed)[1][0]).toBeCloseTo(parts.resolved.drawerWidth - 0.2);
    const wallProbe = (z: number) => jscad.primitives.cuboid({
      size: [parts.resolved.drawerWall, 1, 0.5], center: [parts.resolved.drawerWall / 2, slot, z]
    });
    expect(Math.abs(volume(jscad.booleans.intersect(parts.drawer, wallProbe(parts.resolved.sideHeight - 3))))).toBeLessThan(1e-5);
    expect(Math.abs(volume(jscad.booleans.intersect(parts.drawer, wallProbe(parts.resolved.sideHeight - 7))))).toBeLessThan(1e-5);
    expect(volume(jscad.booleans.intersect(parts.drawer, wallProbe(parts.resolved.sideHeight - 9)))).toBeCloseTo(parts.resolved.drawerWall / 2);
    const preview = createShelfPreview(config, cards, 70, true);
    expect(jscad.geometries.geom3.toPolygons(preview).some(polygon => polygon.color?.[0] === 0.94)).toBe(true);
  }, 15000);

  it.each(['lap-keys', 'seated-keys', 'divider-dovetail'] as const)('fits dividers next to the joint and rear wall with %s', (jointStyle) => {
    const config = {
      ...params, drawerWall: 2.7, extraCavityWidth: 1.3, slottedDividerSlots: true, slottedCardDividers: 1,
      manufacturing: { ...params.manufacturing, jointStyle }
    };
    const plan = createShelfManufacturing(config, cards);
    expect(plan.valid).toBe(true);
    expect(plan.drawerCuts).toHaveLength(1);
    const seam = plan.drawerCuts[0];
    if (jointStyle === 'lap-keys') {
      expect(plan.dividerSlots.some(y => y < seam && seam - y < 20)).toBe(true);
      expect(plan.dividerSlots.some(y => y > seam && y - seam < 20)).toBe(true);
    }
    const rearSlot = plan.dividerSlots.at(-1)!;
    expect(rearSlot).toBeCloseTo(plan.resolved.drawerDepth - plan.resolved.drawerWall - 3.6);
    expect(plan.dividerSlots.slice(1).every((y, index) => y - plan.dividerSlots[index] >= 5.2 - 1e-8)).toBe(true);
    const plate = createSlottedShelfDividers(config, plan)[0].geometry;
    const clearance = shelfDividerSideClearance(config);
    expect(clearance).toBe(jointStyle === 'divider-dovetail' ? 0.2 : 0.4);
    expect(bounds(plate)[1][0] - bounds(plate)[0][0]).toBeCloseTo(plan.resolved.drawerWidth - 2 * clearance);
    for (const y of [plan.dividerSlots.filter(y => y < seam).at(-1)!, plan.dividerSlots.find(y => y > seam)!, rearSlot]) {
      const installed = jscad.transforms.translate([plan.resolved.drawerWall + clearance, y + 0.6, config.drawerFloor],
        jscad.transforms.rotateX(Math.PI / 2, plate));
      for (const part of plan.assembly.filter(item => item.owner === 'drawer')) {
        expect(Math.abs(volume(jscad.booleans.intersect(part.geometry, installed)))).toBeLessThan(1e-5);
      }
    }
  }, 15000);

  it('opens the rear of each shared-shell floor and leaves the stops and print bounds', () => {
    const config = { ...params, rows: 2 as const, stackedDrawers: true };
    const closed = createShelfDrawerParts(config, cards);
    const open = createShelfDrawerParts({ ...config, openShellBack: true }, cards);
    const { bodyWidth, cellHeight, shellSkin } = open.resolved;
    expect(bounds(open.shell)).toEqual(bounds(closed.shell));
    expect(volume(open.shell)).toBeLessThan(volume(closed.shell));

    function materialAt(x: number, z: number) {
      const sample = jscad.primitives.cuboid({ size: [1, 1, 1], center: [x, config.depth - shellSkin / 2, z] });
      return Math.abs(volume(jscad.booleans.intersect(open.shell, sample)));
    }

    for (const z of [cellHeight / 2, cellHeight * 1.5]) {
      expect(materialAt(bodyWidth / 2, z)).toBeLessThan(1e-5);
      expect(materialAt(open.resolved.panelThickness + 3, z)).toBeCloseTo(1);
    }
    expect(materialAt(bodyWidth / 2, cellHeight + 1)).toBeCloseTo(1);
    const model = createShelfManufacturing({ ...config, openShellBack: true }, cards);
    expect(shelfManufacturingSets(model).every(set => set.fits)).toBe(true);
  });

  it('uses the joint wall default and a custom override inside the same fitted shell', () => {
    const basis = { ...params, drawerWall: 2.7, extraCavityWidth: 1.3 };
    const dovetail = { ...basis, manufacturing: { ...params.manufacturing, jointStyle: 'divider-dovetail' as const } };
    const lap = { ...basis, manufacturing: { ...params.manufacturing, jointStyle: 'lap-keys' as const } };
    const custom = { ...lap, drawerWallOverride: 3.2 };
    expect(resolveShelfManufacturing({ ...dovetail, drawerWallOverride: 1.6 }, cards).valid).toBe(true);
    expect(resolveShelfManufacturing({ ...lap, drawerWallOverride: 1.9 }, cards).errors).toContain(
      'Drawer wall thickness: choose a value between 2 and 6 mm.'
    );
    expect(resolveShelfManufacturing({ ...lap, drawerWallOverride: 2 }, cards).valid).toBe(true);
    const models = [dovetail, lap, custom].map(p => createShelfDrawerParts(p, cards));
    expect(models.map(model => model.resolved.drawerWall)).toEqual([2, 2.7, 3.2]);
    for (const model of models) {
      expect(model.resolved.cellWidth).toBeCloseTo(models[0].resolved.cellWidth);
      expect(bounds(model.shell)).toEqual(bounds(models[0].shell));
      expect(volume(model.shell)).toBeCloseTo(volume(models[0].shell));
    }
    expect(volume(models[1].drawer)).toBeGreaterThan(volume(models[0].drawer));
    expect(volume(models[2].drawer)).toBeGreaterThan(volume(models[1].drawer));
    const manufacturing = createShelfManufacturing(custom, cards);
    expect(manufacturing.drawerWall).toBe(3.2);
    expect(manufacturing.items.some(item => item.id === 'seated-key-3.200')).toBe(true);
  });

  it('moves the focused drawer and handle clear of the stack only after extraction', () => {
    const p = { ...params, rows: 2 as const, stackedDrawers: true };
    const measure = (extraction: number, focusDrawer?: number) => {
      const cotes: ShelfPreviewCote[] = [];
      createShelfPreview(p, cards, extraction, false, { focusDrawer, cotes });
      return cotes.map(({ bounds }) => bounds);
    };
    const [shell, lower, lowerHandle] = measure(70);
    const [focusedShell, focused, focusedHandle] = measure(70, 0);
    expect(focusedShell).toEqual(shell);
    expect(focused[0][0]).toBeGreaterThan(shell[1][0]);
    expect(focused[0][1]).toBeCloseTo(lower[0][1]);
    expect(focusedHandle[0][0] - lowerHandle[0][0]).toBeCloseTo(focused[0][0] - lower[0][0]);
    expect(measure(0, 0)).toEqual(measure(0));
    expect(measure(70, 1)[1][0][2]).toBeGreaterThan(focused[0][2]);
  });

  it.each([[true, false], [false, true]] as [boolean, boolean][])('fits one standard drawer and a split row (%s, %s)', (lowerLow, upperLow) => {
    const p = { ...params, depth: 380, columns: 3 as const, rows: 2 as const, stackedDrawers: true,
      lowDrawerRows: [lowerLow, upperLow] as [boolean, boolean], wideHandle: true,
      manufacturing: { ...params.manufacturing, bedWidth: 256, bedDepth: 256, buildHeight: 256, jointStyle: 'lap-keys' as const } };
    const parts = createShelfDrawerParts(p, cards);
    expect(parts.resolved.drawerUnits).toBe(3);
    let index = 0;
    for (const row of [0, 1] as const) {
      const config = mixedShelfDrawerRowParams(p, row);
      for (const tier of p.lowDrawerRows[row] ? ['lower', 'upper'] as const : ['lower'] as const) {
        const drawer = createShelfDrawerParts(config, cards, tier);
        const [x, y, z] = drawer.drawerOffset;
        const offset = parts.resolved.drawerZOffsets[index++];
        for (const travel of [0, 150]) {
          const translated = jscad.transforms.translate([x, y - travel, z + offset], drawer.drawer);
          expect(Math.abs(volume(jscad.booleans.intersect(parts.shell, translated)))).toBeLessThan(1e-5);
        }
      }
    }
    const sets = shelfManufacturingSets(createShelfManufacturing(p, cards));
    expect(sets.every(set => set.fits)).toBe(true);
    expect(sets.find(set => set.part === 'drawer')?.pieces.filter(piece => !piece.key)).toHaveLength(6);
    expect(sets.find(set => set.part === 'drawer')?.pieces.filter(piece => piece.key)).toHaveLength(18);
    expect(sets.find(set => set.part === 'handle')?.pieces).toHaveLength(3);
  });
  it.each([1, 2, 3] as const)('fits four low drawers in a %i×2 shell and packs four sets', columns => {
    const p = { ...params, depth: 380, columns, rows: 2 as const, stackedDrawers: true, lowDrawers: true,
      wideHandle: columns > 1, manufacturing: { ...params.manufacturing, jointStyle: 'lap-keys' as const,
        bedWidth: 256, bedDepth: 256, buildHeight: 256 } };
    const lower = createShelfDrawerParts(p, cards);
    const upper = createShelfDrawerParts(p, cards, 'upper');
    const standard = createShelfDrawerParts({ ...p, lowDrawers: false }, cards);
    expect(bounds(lower.shell)).toEqual(bounds(standard.shell));
    expect(lower.resolved.drawerZOffsets).toHaveLength(4);
    for (const [index, offset] of lower.resolved.drawerZOffsets.entries()) {
      const part = index % 2 ? upper : lower;
      const [x, y, z] = part.drawerOffset;
      for (const travel of [0, 150]) {
        const placed = jscad.transforms.translate([x, y - travel, z + offset], part.drawer);
        expect(Math.abs(volume(jscad.booleans.intersect(lower.shell, placed)))).toBeLessThan(1e-5);
      }
    }
    const sets = shelfManufacturingSets(createShelfManufacturing(p, cards));
    expect(sets.every(set => set.fits)).toBe(true);
    expect(sets.find(set => set.part === 'drawer')?.pieces.filter(piece => !piece.key)).toHaveLength(8);
    expect(sets.find(set => set.part === 'drawer')?.pieces.filter(piece => piece.key)).toHaveLength(24);
    expect(sets.find(set => set.part === 'handle')?.pieces).toHaveLength(4);
  });
  it.each([1, 2, 3] as const)('supports two low drawers on the %i×1 footprint and packs both at 380 mm', columns => {
    const p = { ...params, columns, depth: 380, stackedDrawers: true, wideHandle: columns > 1,
      manufacturing: { ...params.manufacturing, jointStyle: 'lap-keys' as const, bedWidth: 256, bedDepth: 256, buildHeight: 256 } };
    const parts = createShelfDrawerParts(p, cards);
    const upper = createShelfDrawerParts(p, cards, 'upper');
    const standard = createShelfDrawerParts({ ...p, stackedDrawers: false }, cards);
    expect(bounds(parts.shell)).toEqual(bounds(standard.shell));
    const r = parts.resolved;
    expect(r.drawerUnits).toBe(2);
    expect(upper.resolved.drawerHeight).toBeCloseTo(47.45);
    expect(r.sideHeight).toBeCloseTo(47.45);
    expect(r.drawerTierPitch - r.drawerHeight).toBeCloseTo(p.slidingClearance);
    expect(r.drawerHeight - upper.resolved.drawerHeight).toBeCloseTo(6.45);
    expect(r.labelWindow).toBe(false);
    for (const tier of [0, 1]) for (const travel of [0, 75, 200]) {
      const [x, y, z] = parts.drawerOffset;
      const current = tier ? upper : parts;
      const offset: [number, number, number] = [x, y - travel, z + tier * r.drawerTierPitch];
      const placed = jscad.transforms.translate(offset, current.drawer);
      expect(Math.abs(volume(jscad.booleans.intersect(parts.shell, placed)))).toBeLessThan(1e-5);
      const handle = jscad.transforms.translate(offset, current.handle);
      expect(Math.abs(volume(jscad.booleans.intersect(parts.shell, handle)))).toBeLessThan(1e-5);
      if (tier === 1) {
        const lowered = jscad.transforms.translate([0, 0, -0.1], placed);
        expect(volume(jscad.booleans.intersect(parts.guideLips, lowered))).toBeGreaterThan(1);
      }
    }
    const sets = shelfManufacturingSets(createShelfManufacturing(p, cards));
    expect(sets.every(set => set.fits)).toBe(true);
    expect(sets.find(set => set.part === 'drawer')?.pieces.filter(piece => !piece.key)).toHaveLength(4);
    expect(sets.find(set => set.part === 'drawer')?.items.some(item => item.name.startsWith('Upper'))).toBe(true);
    expect(sets.find(set => set.part === 'handle')?.pieces).toHaveLength(2);
  });
  it('exports separately configured tiers and clears guide lips for the full-height tier', () => {
    const p = { ...params, depth: 380, columns: 2 as const, rows: 2 as const, stackedDrawers: true,
      fullHeightWalls: true, centerDivider: false,
      manufacturing: { ...params.manufacturing, jointStyle: 'lap-keys' as const },
      upperDrawer: { fullHeightWalls: false, centerDivider: true, drawerColor: '#ff0000', handleColor: '#0000ff',
        labelWindow: false, jointStyle: 'divider-dovetail' as const } };
    const model = createShelfManufacturing(p, cards);
    const { shell, drawer, drawerOffset, resolved } = createShelfDrawerParts(p, cards);
    const upper = createShelfDrawerParts({ ...p, ...p.upperDrawer, rows: 1, upperDrawer: undefined }, cards);
    const upperOffset: [number, number, number] = [drawerOffset[0], drawerOffset[1], drawerOffset[2] + resolved.cellHeight];
    expect(Math.abs(volume(jscad.booleans.intersect(shell, jscad.transforms.translate(drawerOffset, drawer))))).toBeLessThan(1e-5);
    expect(Math.abs(volume(jscad.booleans.intersect(shell, jscad.transforms.translate(upperOffset, upper.drawer))))).toBeLessThan(1e-5);
    const sets = shelfManufacturingSets(model);
    expect(sets.every(set => set.fits)).toBe(true);
    const drawers = sets.find(set => set.part === 'drawer')!;
    expect(drawers.pieces.filter(piece => piece.name.startsWith('Upper') && !piece.key)).toHaveLength(2);
    expect(drawers.pieces.filter(piece => piece.name.startsWith('Lower') && !piece.key)).toHaveLength(2);
    expect(drawers.pieces.filter(piece => piece.key)).toHaveLength(6);
    expect(model.assembly.filter(piece => piece.upper && piece.owner === 'drawer' && piece.part === 'key')).toHaveLength(0);
    expect(drawers.items.find(item => item.name.startsWith('Upper'))?.geometry.color?.slice(0, 3)).toEqual([1, 0, 0]);
    expect(sets.find(set => set.part === 'handle')?.pieces).toHaveLength(2);
  });
  it('prints full-height drawer walls without guide lips in either tier of a shared shell', () => {
    const full = { ...params, depth: 380, columns: 3 as const, rows: 2 as const, stackedDrawers: true,
      fullHeightWalls: true, centerDivider: false, wideHandle: true,
      manufacturing: { ...params.manufacturing, bedWidth: 256, bedDepth: 256, buildHeight: 256, jointStyle: 'lap-keys' as const } };
    const parts = createShelfDrawerParts(full, cards);
    const standard = createShelfDrawerParts({ ...full, fullHeightWalls: undefined }, cards);
    expect(parts.resolved.sideHeight).toBe(parts.resolved.drawerHeight);
    expect(standard.resolved.sideHeight).toBeLessThan(standard.resolved.drawerHeight);
    expect(jscad.geometries.geom3.toPolygons(parts.guideLips)).toHaveLength(0);
    expect(bounds(parts.shell)).toEqual(bounds(standard.shell));
    const { drawerWidth, drawerDepth, drawerHeight, cellHeight } = parts.resolved;
    const wallProbes = [[1, drawerDepth / 2], [drawerWidth / 2, drawerDepth - 1]];
    for (const [x, y] of wallProbes) {
      const probe = jscad.primitives.cuboid({ size: [1, 1, 1], center: [x, y, drawerHeight - 1] });
      expect(volume(jscad.booleans.intersect(parts.drawer, probe))).toBeCloseTo(1);
    }
    const [x, y, z] = parts.drawerOffset;
    for (const tier of [0, 1]) for (const travel of [0, drawerDepth / 2]) {
      const drawer = jscad.transforms.translate([x, y - travel, z + tier * cellHeight], parts.drawer);
      expect(Math.abs(volume(jscad.booleans.intersect(parts.shell, drawer)))).toBeLessThan(1e-5);
    }
    expect(shelfManufacturingSets(createShelfManufacturing(full, cards)).every(set => set.fits)).toBe(true);
  });
  it.each([1, 2, 3] as const)('fits two independent drawers in a shared %i×2 shell and packs both sets of parts', columns => {
    const paired = { ...params, columns, rows: 2 as const, stackedDrawers: true,
      centerDivider: false, wideHandle: columns > 1,
      manufacturing: { ...params.manufacturing, bedWidth: 256, bedDepth: 256, buildHeight: 256, jointStyle: 'lap-keys' as const } };
    const parts = createShelfDrawerParts(paired, cards);
    const tall = createShelfDrawerParts({ ...paired, stackedDrawers: false }, cards);
    expect(bounds(parts.shell)).toEqual(bounds(tall.shell));
    expect(volume(parts.shell)).toBeGreaterThan(volume(tall.shell));
    for (const tier of [0, 1]) {
      const offset = [...parts.drawerOffset] as [number, number, number];
      offset[2] += tier * parts.resolved.cellHeight;
      const drawer = jscad.transforms.translate(offset, parts.drawer);
      expect(Math.abs(volume(jscad.booleans.intersect(parts.shell, drawer)))).toBeLessThan(1e-5);
    }
    const model = createShelfManufacturing(paired, cards);
    const sets = shelfManufacturingSets(model);
    expect(sets.every(set => set.fits)).toBe(true);
    expect(sets.find(set => set.part === 'drawer')?.pieces.filter(piece => !piece.key)).toHaveLength(4);
    expect(sets.find(set => set.part === 'drawer')?.pieces.filter(piece => piece.key)).toHaveLength(12);
    expect(sets.find(set => set.part === 'handle')?.pieces).toHaveLength(2);
  });
  it.each([1, 2, 3] as const)('fits the %i×2 shell, drawer and handle in 256 mm and mates with standard shells', columns => {
    const manufacturing = { ...params.manufacturing, bedWidth: 256, bedDepth: 256, buildHeight: 256,
      jointStyle: 'lap-keys' as const };
    const tall = { ...params, depth: 380, columns, rows: 2 as const, centerDivider: false, wideHandle: columns > 1, manufacturing };
    const model = createShelfManufacturing(tall, cards);
    const resolved = model.resolved;
    expect(resolved.height).toBeCloseTo(221.5);
    expect(resolved.width).toBeCloseTo(columns * 80.2 + 2.4);
    expect(model.shellCount).toBe(2);
    expect(model.drawerCount).toBe(2);
    expect(shelfManufacturingSets(model, true).every(set => set.fits)).toBe(true);
    const drawerSections = model.assembly.filter(piece => piece.part === 'drawer');
    expect(Math.abs(volume(jscad.booleans.intersect(...drawerSections.map(piece => piece.geometry))))).toBeLessThan(1e-5);
    const { shell } = createShelfDrawerParts(tall, cards);
    const standard = createShelfDrawerParts({ ...params, depth: 380 }, cards);
    for (const z of [0, resolved.cellHeight]) {
      for (const x of [-standard.resolved.bodyWidth, resolved.bodyWidth]) {
        const neighbour = jscad.transforms.translate([x, 0, z], standard.shell);
        expect(Math.abs(volume(jscad.booleans.intersect(shell, neighbour)))).toBeLessThan(1e-5);
      }
    }
  });
  it('divides a triple into two equal compartments without resizing its shell or overlapping the printed sections', () => {
    const p = { ...params, depth: 380, columns: 3 as const, centerDivider: true, interiorRows: 2 as const,
      labelWindows: 2 as const, wideHandle: true, manufacturing: { ...params.manufacturing, margin: 3 } };
    const parts = createShelfDrawerParts(p, cards);
    const open = createShelfDrawerParts({ ...p, centerDivider: false }, cards);
    expect(parts.resolved.compartments).toBe(2);
    expect(parts.resolved.cardRows).toBe(2);
    expect(parts.resolved.width).toBe(open.resolved.width);
    expect(jscad.geometries.geom3.toPolygons(parts.shell)).toEqual(jscad.geometries.geom3.toPolygons(open.shell));
    expect(parts.resolved.labelSlotXs).toHaveLength(2);
    expect(parts.resolved.labelSlotXs[0] + parts.resolved.labelSlotWidth / 2).toBeCloseTo(58.6);
    expect(parts.resolved.labelSlotXs[1] + parts.resolved.labelSlotWidth / 2).toBeCloseTo(173.8);
    const divider = jscad.primitives.cuboid({ size: [1, 10, 10], center: [parts.resolved.drawerWidth / 2, 80, 10] });
    expect(volume(jscad.booleans.intersect(parts.drawer, divider))).toBeCloseTo(100);
    for (const x of [parts.resolved.drawerWidth / 4, parts.resolved.drawerWidth * 3 / 4]) {
      const space = jscad.primitives.cuboid({ size: [40, 10, 10], center: [x, 80, 10] });
      expect(Math.abs(volume(jscad.booleans.intersect(parts.drawer, space)))).toBeLessThan(1e-5);
    }
    const rigidHandle = parts.retentionClip ? jscad.booleans.subtract(parts.handle, parts.retentionClip) : parts.handle;
    expect(Math.abs(volume(jscad.booleans.intersect(rigidHandle, parts.drawer)))).toBeLessThan(1e-5);
    for (const jointStyle of ['lap-keys', 'divider-dovetail'] as const) {
      const model = createShelfManufacturing({ ...p, manufacturing: { ...p.manufacturing, jointStyle } }, cards);
      expect(shelfManufacturingSets(model).every(set => set.fits)).toBe(true);
      const drawers = model.assembly.filter(piece => piece.part === 'drawer');
      expect(Math.abs(volume(jscad.booleans.intersect(...drawers.map(piece => piece.geometry))))).toBeLessThan(1e-5);
    }
  });
  it('prints a triple on a 250 mm bed with 3 mm margins and keeps its open cavity clear', () => {
    const tripleCards = cards;
    const p = { ...params, depth: 380, columns: 3 as const, centerDivider: false, wideHandle: true,
      manufacturing: { ...params.manufacturing, jointStyle: 'lap-keys' as const, margin: 3 } };
    const model = createShelfManufacturing(p, tripleCards);
    expect(model.resolved.width).toBeCloseTo(243);
    expect(model.resolved.drawerWidth).toBeCloseTo(232.4);
    expect(model.drawerCount).toBe(2);
    expect(resolveShelfManufacturing({ ...p, manufacturing: { ...p.manufacturing, margin: 5 } }, tripleCards).valid).toBe(false);
    const sets = shelfManufacturingSets(model, true);
    expect(sets.every(set => set.fits)).toBe(true);
    const drawers = model.assembly.filter(piece => piece.part === 'drawer');
    expect(drawers).toHaveLength(2);
    expect(Math.abs(volume(jscad.booleans.intersect(...drawers.map(piece => piece.geometry))))).toBeLessThan(1e-5);
    const cavity = jscad.primitives.cuboid({ size: [220, 340, 25], center: [116.2, 190, 18] });
    for (const drawer of drawers) expect(Math.abs(volume(jscad.booleans.intersect(drawer.geometry, cavity)))).toBeLessThan(1e-5);
    const divided = createShelfDrawerParts({ ...p, centerDivider: true, labelWindows: 3 }, tripleCards);
    expect(divided.resolved.labelSlotXs).toHaveLength(3);
    for (let index = 1; index < 3; index++) {
      const probe = jscad.primitives.cuboid({ size: [1, 10, 10], center: [index * (model.resolved.drawerWidth - p.drawerWall) / 3 + p.drawerWall / 2, 80, 10] });
      expect(volume(jscad.booleans.intersect(divided.drawer, probe))).toBeCloseTo(100);
    }
  });
  const hybridParams = { ...params, manufacturing: { ...params.manufacturing, jointStyle: 'lap-keys' as const } };
  it('prints both double drawer interiors with shared cell connections and twelve shell keys', () => {
    for (const [centerDivider, jointStyle] of [[true, 'divider-dovetail'], [false, 'lap-keys'], [false, 'divider-dovetail']] as const) {
      const p = { ...hybridParams, columns: 2 as const, centerDivider, manufacturing: {
        ...hybridParams.manufacturing, jointStyle,
        floorKeys: !centerDivider
      } };
      const model = createShelfManufacturing(p, cards);
      expect(model.assembly.filter(item => item.part === 'key' && item.owner === 'shell')).toHaveLength(12);
      const drawers = model.items.filter(item => item.part === 'drawer');
      expect(drawers).toHaveLength(2);
      expect(Math.abs(volume(jscad.booleans.intersect(drawers[0].geometry, drawers[1].geometry)))).toBeLessThan(1e-5);
      const parts = createShelfDrawerParts(p, cards);
      if (jointStyle === 'divider-dovetail') {
        expect(model.dividerDepth).toBe(7);
        const seam = model.drawerCuts[0], width = parts.resolved.drawerWidth;
        // Two independent male tongues, with solid front material between sockets.
        for (const fraction of [0.25, 0.75]) {
          const probe = jscad.primitives.cuboid({ size: [2, 1, 2],
            center: [width * fraction, seam - 3, 20] });
          expect(volume(jscad.booleans.intersect(probe, drawers[1].geometry))).toBeCloseTo(4, 5);
          expect(Math.abs(volume(jscad.booleans.intersect(probe, drawers[0].geometry)))).toBeLessThan(1e-5);
        }
      }
      const spans = shelfCardSpans(model, p.cardClearance);
      expect(spans).toHaveLength(jointStyle === 'divider-dovetail' ? 2 : 1);
      for (const [start, end] of spans) {
        const cardBlock = jscad.primitives.cuboid({ size: [parts.resolved.cardWidth, end - start, parts.resolved.cardHeight],
          center: [p.drawerWall + parts.resolved.cardWidth / 2, (start + end) / 2, p.drawerFloor + parts.resolved.cardHeight / 2] });
        for (const section of drawers)
          expect(Math.abs(volume(jscad.booleans.intersect(cardBlock, section.geometry)))).toBeLessThan(1e-5);
      }
      for (const item of model.items.filter(item => item.part !== 'sample')) {
        expect(item.fits, item.name).toBe(true);
        jscad.geometries.geom3.validate(generalize({ snap: true, triangulate: true }, prepareShelfMesh(item.printGeometry)));
      }
      const [x, y, z] = parts.drawerOffset;
      for (const drawer of drawers) for (const travel of [0, 50, 200])
        expect(Math.abs(volume(jscad.booleans.intersect(parts.shell,
          jscad.transforms.translate([x, y - travel, z], drawer.geometry))))).toBeLessThan(1e-5);
    }
  });
  it('cuts a short full-height closed front with the exact handle socket', () => {
    const p = { ...hybridParams, labelWindow: true };
    const sample = shelfClosedFrontSample(p, cards);
    const parts = createShelfDrawerParts({ ...p, labelWindow: false }, cards);
    expect(p.labelWindow).toBe(true);
    expect(sample.fits).toBe(true);
    for (const [axis, expected] of [parts.resolved.drawerWidth, 25, parts.resolved.drawerHeight].entries())
      expect(sample.size[axis]).toBeCloseTo(expected, 6);
    expect(Math.abs(volume(jscad.booleans.subtract(sample.geometry, parts.drawer)))).toBeLessThan(1e-6);
    expect(Math.abs(volume(jscad.booleans.intersect(sample.geometry, parts.handle)))).toBeLessThan(1e-6);
    const mesh = prepareShelfMesh(sample.printGeometry);
    jscad.geometries.geom3.validate(generalize({ snap: true, triangulate: true }, mesh));
    expect(volume(mesh)).toBeCloseTo(volume(sample.geometry), 4);
  });
  it('exports a shell set with both sections and eight separate joining keys', async () => {
    const model = createShelfManufacturing(hybridParams, cards);
    const set = shelfManufacturingSets(model)[0];
    expect(set.pieces).toHaveLength(10);
    expect(set.plates).toBe(1);
    for (let i = 0; i < set.pieces.length; i++) {
      const a = bounds(set.pieces[i].geometry);
      expect(a[0][2]).toBeCloseTo(0);
      expect(a[0][0]).toBeGreaterThanOrEqual(model.settings.margin - 1e-6);
      expect(a[1][0]).toBeLessThanOrEqual(model.settings.bedWidth - model.settings.margin + 1e-6);
      expect(a[1][1]).toBeLessThanOrEqual(model.settings.bedDepth - model.settings.margin + 1e-6);
      for (let j = 0; j < i; j++) {
        const b = bounds(set.pieces[j].geometry);
        expect(a[0][0] >= b[1][0] || b[0][0] >= a[1][0] ||
          a[0][1] >= b[1][1] || b[0][1] >= a[1][1]).toBe(true);
      }
    }
    const result = await buildShelfManufacturingExport({ id: 'set', name: 'Test', type: 'card-drawer', params: hybridParams }, cards, 'set-shell', '3mf');
    const reader = new ZipReader(new BlobReader(result.blob));
    const entries = await reader.getEntries();
    const entry = entries.find(entry => entry.filename === '3D/3dmodel.model');
    if (!entry || entry.directory) throw new Error('Missing model entry.');
    const xml = await entry.getData!(new TextWriter());
    expect(xml.match(/<object\s/g)).toHaveLength(10);
    await reader.close();
    expect(shelfManufacturingSets(model)[1].pieces).toHaveLength(8);
  });
  it('prints the divider joint flat without drawer keys and preserves the shell', () => {
    const model = createShelfManufacturing({ ...hybridParams, manufacturing: {
      ...hybridParams.manufacturing, jointStyle: 'divider-dovetail'
    } }, cards);
    const original = createShelfManufacturing(hybridParams, cards);
    const drawers = model.items.filter(item => item.part === 'drawer');
    expect(drawers).toHaveLength(2);
    expect(model.dividerDepth).toBe(7);
    for (const [distance, expected] of [[7.5, 0], [6.5, 1]]) {
      const probe = jscad.primitives.cuboid({ size: [1, 1, 1],
        center: [model.resolved.drawerWidth / 4, model.drawerCuts[0] - distance, 20] });
      expect(Math.abs(volume(jscad.booleans.intersect(probe, drawers[0].geometry)))).toBeCloseTo(expected, 5);
    }
    const replacement = shelfDividerRearReplacement({ ...hybridParams, manufacturing: {
      ...hybridParams.manufacturing, jointStyle: 'divider-dovetail'
    } }, cards);
    expect(replacement.fits).toBe(true);
    expect(replacement.size[1]).toBeCloseTo(drawers[1].size[1] - 10);
    jscad.geometries.geom3.validate(generalize({ snap: true, triangulate: true }, prepareShelfMesh(replacement.printGeometry)));
    const assembled = bounds(jscad.booleans.union(...drawers.map(item => item.geometry)));
    const whole = bounds(createShelfDrawerParts(hybridParams, cards).drawer);
    for (let axis = 0; axis < 3; axis++) {
      expect(assembled[0][axis]).toBeCloseTo(whole[0][axis], 5);
      expect(assembled[1][axis]).toBeCloseTo(whole[1][axis], 5);
    }
    expect(model.items.filter(item => item.part === 'shell')).toEqual(original.items.filter(item => item.part === 'shell'));
    expect(model.assembly.filter(item => item.part === 'key' && item.owner === 'drawer')).toHaveLength(0);
    expect(volume(jscad.booleans.intersect(drawers[0].geometry, drawers[1].geometry))).toBeCloseTo(0);
    // Check the actual split bodies inside the shell, including the divider
    // passing under the capture lips as the drawer closes.
    const shell = createShelfDrawerParts(hybridParams, cards).shell;
    const [x, y, z] = model.drawerOffset;
    for (const travel of [0, 5, 25, 75, 125, 175, 225, 275, 325, 375]) {
      for (const drawer of drawers) {
        const placed = jscad.transforms.translate([x, y - travel, z], drawer.geometry);
        expect(volume(jscad.booleans.intersect(shell, placed)), `${drawer.id} at ${travel} mm`).toBeCloseTo(0, 5);
      }
    }
    for (const drawer of drawers) {
      expect(drawer.fits).toBe(true);
      expect(bounds(drawer.printGeometry)[0][2]).toBeCloseTo(0);
      const mesh = prepareShelfMesh(drawer.printGeometry);
      jscad.geometries.geom3.validate(generalize({ snap: true, triangulate: true }, mesh));
    }
  });
  it('adds two flush floor keys in full-depth lanes while retaining the lap between them', () => {
    const p = { ...hybridParams, manufacturing: { ...hybridParams.manufacturing, floorKeys: false } };
    const model = createShelfManufacturing(p, cards), original = createShelfManufacturing(hybridParams, cards);
    expect(model.resolved).toEqual(original.resolved);
    const keys = model.assembly.filter(i => i.owner === 'drawer' && i.part === 'key');
    expect(keys).toHaveLength(6);
    const floorKeys = keys.filter(i => bounds(i.geometry)[1][2] < 2);
    expect(floorKeys).toHaveLength(2);
    const halves = model.assembly.filter(i => i.part === 'drawer');
    const material = jscad.booleans.union(...halves.map(i => i.geometry));
    expect(volume(jscad.booleans.intersect(halves[0].geometry, halves[1].geometry))).toBeCloseTo(0);
    for (const key of floorKeys) {
      const b = bounds(key.geometry);
      expect(b[0][2]).toBeCloseTo(0.1);
      expect(b[1][2]).toBeCloseTo(1.9);
      const seated = Math.abs(volume(jscad.booleans.intersect(material, key.geometry)));
      const pushed = Math.abs(volume(jscad.booleans.intersect(material, jscad.transforms.translate([0, 0, -0.6], key.geometry))));
      expect(pushed).toBeGreaterThan(seated + 1);
    }
    const seam = model.drawerCuts[0];
    // The broad head recess opens upward; material below it supports the stop
    // instead of forming a suspended ceiling when the front prints floor down.
    for (const x of [model.resolved.drawerWidth / 4, model.resolved.drawerWidth * 3 / 4]) {
      for (const [z, expected] of [[0.2, 0.001], [1.8, 0]] as const) {
        const probe = jscad.primitives.cuboid({ size: [0.1, 0.1, 0.1], center: [x + 6, seam - 9, z] });
        expect(volume(jscad.booleans.intersect(material, probe))).toBeCloseTo(expected, 7);
      }
    }
    for (const y of [seam - 0.5, seam + 0.5]) {
      const root = jscad.primitives.cuboid({ size: [0.1, 0.1, 0.1], center: [model.resolved.drawerWidth / 4 + 8.2, y, 1] });
      expect(volume(jscad.booleans.intersect(material, root))).toBeCloseTo(0.001, 7);
    }
    for (const item of model.items) {
      expect(item.fits, item.id).toBe(true);
      const mesh = prepareShelfMesh(item.printGeometry);
      jscad.geometries.geom3.validate(generalize({ snap: true, triangulate: true }, mesh));
      expect(Math.abs(volume(mesh) - volume(item.printGeometry))).toBeLessThan(1e-4);
    }
    expect(model.sampleWidth).toBe(42);
    expect(shelfCornerSamplePlate(model)).toHaveLength(4);
    expect(resolveShelfManufacturing({ ...p, drawerFloor: 1.7 }, cards).errors.join(' ')).toContain('at least 2 mm');
  });
  it('exports four separate test bodies when the corner includes an interior floor key', async () => {
    const p = { ...hybridParams, manufacturing: { ...hybridParams.manufacturing, floorKeys: true } };
    const result = await buildShelfCornerSampleExport({ id: 'floor', name: 'Test', type: 'card-drawer', params: p }, cards);
    expect(result.filename).toContain('floor-keys-4-parts');
    const reader = new ZipReader(new BlobReader(result.blob));
    try {
      const entry = (await reader.getEntries()).find(e => e.filename === '3D/3dmodel.model');
      if (!entry || entry.directory) throw new Error('Missing 3MF model');
      const xml = await entry.getData!(new TextWriter());
      expect(xml.match(/<object\s/g)).toHaveLength(4);
      expect(xml.match(/<item\s/g)).toHaveLength(4);
    } finally { await reader.close(); }
  });
  it('adds a printable floor lap without changing the assembled envelope, and generates small matching samples', () => {
    const model = createShelfManufacturing(hybridParams, cards), original = createShelfDrawerParts(hybridParams, cards);
    expect(model.hybrid).toBe(true); expect(model.lapWeb).toBeCloseTo(0.95);
    expect(model.resolved).toEqual(original.resolved);
    const pieces = model.assembly.filter(i => i.part === 'drawer');
    expect(pieces).toHaveLength(2);
    expect(Math.abs(volume(jscad.booleans.intersect(pieces[0].geometry, pieces[1].geometry)))).toBeLessThan(1e-5);
    const r = model.resolved, seam = model.drawerCuts[0];
    const probe = (z: number) => jscad.primitives.cuboid({ size: [1, 1, 0.04], center: [r.drawerWidth / 2, seam, z] });
    expect(volume(jscad.booleans.intersect(pieces[0].geometry, probe(0.4)))).toBeCloseTo(0.04);
    expect(volume(jscad.booleans.intersect(pieces[1].geometry, probe(0.4)))).toBeCloseTo(0);
    expect(volume(jscad.booleans.intersect(pieces[1].geometry, probe(1.3)))).toBeCloseTo(0.04);
    for (const part of pieces) expect(volume(jscad.booleans.intersect(part.geometry, probe(1)))).toBeCloseTo(0);
    for (const item of model.items) {
      expect(item.fits, item.id).toBe(true);
      const mesh = prepareShelfMesh(item.printGeometry);
      jscad.geometries.geom3.validate(generalize({ snap: true, triangulate: true }, mesh));
      expect(Math.abs(volume(mesh) - volume(item.printGeometry))).toBeLessThan(1e-4);
    }
    const rear = model.items.find(i => i.id === 'drawer-2')!;
    expect(rear.size[2]).toBeGreaterThan(200);
    expect(rear.size[1]).toBeLessThan(60);
    for (const id of ['sample-floor-A', 'sample-floor-B', 'sample-corner-A', 'sample-corner-B']) {
      const item = model.items.find(i => i.id === id)!;
      expect(Math.max(...item.size)).toBeLessThanOrEqual(42 + 1e-5);
    }
    const cornerA = model.items.find(i => i.id === 'sample-corner-A')!;
    const cornerB = model.items.find(i => i.id === 'sample-corner-B')!;
    expect(cornerA.size[2]).toBeCloseTo(30);
    expect(cornerB.size[1]).toBeCloseTo(30);
    expect(cornerB.size[2]).toBeCloseTo(29.925);
    const plate = shelfCornerSamplePlate(model);
    expect(plate).toHaveLength(4);
    for (let i = 0; i < plate.length; i++) {
      expect(bounds(plate[i])[0][2]).toBeCloseTo(0);
      for (let j = 0; j < i; j++) expect(volume(jscad.booleans.intersect(plate[i], plate[j]))).toBeCloseTo(0);
    }
  });
  it('stops every key against a solid shoulder on both outer wall orientations', () => {
    const model = createShelfManufacturing(hybridParams, cards);
    for (const key of model.assembly.filter(i => i.part === 'key')) {
      if (key.owner === 'drawer' && bounds(key.geometry)[1][2] < hybridParams.drawerFloor) continue;
      const material = jscad.booleans.union(...model.assembly.filter(i => i.part === key.owner).map(i => i.geometry));
      const b = bounds(key.geometry), axis = b[1][0] - b[0][0] < b[1][2] - b[0][2] ? 0 : 2;
      const extent = key.owner === 'shell' ? (axis === 0 ? model.resolved.bodyWidth : model.resolved.bodyHeight) : model.resolved.drawerWidth;
      const direction = (b[0][axis] + b[1][axis]) / 2 < extent / 2 ? 1 : -1;
      const motion: [number, number, number] = [0, 0, 0]; motion[axis] = direction;
      const seated = Math.abs(volume(jscad.booleans.intersect(material, key.geometry)));
      const pushed = Math.abs(volume(jscad.booleans.intersect(material, jscad.transforms.translate(motion, key.geometry))));
      expect(pushed).toBeGreaterThan(seated + 1);
    }
  });
  it('rejects thin floor laps and redistributes the rear section to respect build height', () => {
    expect(resolveShelfManufacturing({ ...hybridParams, drawerFloor: 1.2 }, cards).errors.join(' ')).toContain('1.7 mm');
    expect(resolveShelfManufacturing({ ...hybridParams, bottomTracks: true }, cards).valid).toBe(false);
    const lowerPrinter = createShelfManufacturing({ ...hybridParams,
      manufacturing: { ...hybridParams.manufacturing, buildHeight: 200 } }, cards);
    expect(lowerPrinter.items.every(i => i.fits)).toBe(true);
    expect(resolveShelfManufacturing({ ...hybridParams, depth: 900 }, cards).valid).toBe(false);
    const short = createShelfManufacturing({ ...hybridParams, depth: 100 }, cards);
    expect(short.drawerCount).toBe(1);
    expect(shelfCornerSamplePlate(short)).toHaveLength(4);
  });
  it('exports the small C+F test set with both keys as four separate 3MF bodies', async () => {
    const result = await buildShelfCornerSampleExport({ id: 'hybrid', name: 'Test', type: 'card-drawer', params: hybridParams }, cards);
    expect(result.filename).toContain('floor-2mm');
    const reader = new ZipReader(new BlobReader(result.blob));
    try {
      const entry = (await reader.getEntries()).find(e => e.filename === '3D/3dmodel.model');
      if (!entry || entry.directory) throw new Error('Missing 3MF model');
      const xml = await entry.getData!(new TextWriter());
      expect(xml.match(/<object\s/g)).toHaveLength(4);
      expect(xml.match(/<item\s/g)).toHaveLength(4);
    } finally { await reader.close(); }
  });
  it('fits a 390 mm unit into a 250 mm volume with unchanged assembled envelope and clear content space', () => {
    const original = createShelfDrawerParts(params, cards), model = createShelfManufacturing(params, cards);
    expect(model.shellCount).toBe(2); expect(model.drawerCount).toBe(2);
    expect(model.resolved).toEqual(original.resolved);
    expect(model.items.filter(i => i.part === 'key').map(i => i.quantity).sort()).toEqual([4, 8]);
    for (const item of model.items) {
      expect(item.fits, item.id).toBe(true);
      for (const coordinate of bounds(item.printGeometry)[0]) expect(coordinate).toBeCloseTo(0);
      expect(item.size[0]).toBeLessThanOrEqual(240.000001);
      expect(item.size[1]).toBeLessThanOrEqual(240.000001);
      expect(item.size[2]).toBeLessThanOrEqual(250.000001);
      expect(volume(item.geometry)).toBeGreaterThan(0);
      // Validate new joint geometry locally. The inherited front ramp contains
      // collinear CSG vertices; whole-part raw geom3.validate is not an export validator.
      const seam = item.part === 'drawer' ? model.drawerCuts[0] : model.shellCuts[0];
      const local = item.part === 'handle' ? null : item.part === 'key' || item.part === 'sample' ? item.geometry
        : jscad.booleans.intersect(item.geometry, jscad.primitives.cuboid({
          size: [200, 70, 200], center: [80, seam, 80] }));
      if (local) jscad.geometries.geom3.validate(generalize({ snap: true, triangulate: true }, local));
    }
    for (const part of ['shell', 'drawer'] as const) {
      const sections = model.assembly.filter(i => i.owner === part);
      const [min, max] = bounds(original[part]);
      for (const item of sections) {
        const b = bounds(item.geometry);
        for (let axis = 0; axis < 3; axis++) {
          expect(b[0][axis]).toBeGreaterThanOrEqual(min[axis] - 1e-6);
          expect(b[1][axis]).toBeLessThanOrEqual(max[axis] + 1e-6);
        }
      }
      const pieces = sections.filter(i => i.part !== 'key');
      expect(volume(jscad.booleans.intersect(pieces[0].geometry, pieces[1].geometry))).toBeCloseTo(0);
    }
    // The floor and content cross-section stay intact; only side-wall pockets are cut in the drawer.
    const r = model.resolved;
    const content = jscad.primitives.cuboid({ size: [r.drawerWidth - 2 * params.drawerWall - 0.2,
      r.drawerDepth - r.frontReserve - params.drawerWall - 0.2, r.sideHeight - params.drawerFloor],
      center: [r.drawerWidth / 2, (r.frontReserve + r.drawerDepth - params.drawerWall) / 2,
        (r.sideHeight + params.drawerFloor) / 2 + 0.01] });
    for (const item of model.assembly.filter(i => i.owner === 'drawer'))
      expect(Math.abs(volume(jscad.booleans.intersect(content, item.geometry)))).toBeLessThan(1e-5);
    expect(Math.abs(model.shellCuts[0] - model.drawerCuts[0] - params.slidingClearance)).toBeGreaterThan(20);
  });
  it('uses build height for rear-down shells and rotates drawer footprints on rectangular beds', () => {
    const model = createShelfManufacturing({ ...params, manufacturing: { ...params.manufacturing,
      bedWidth: 250, bedDepth: 100, buildHeight: 150 } }, cards);
    expect(model.shellCount).toBe(3);
    expect(model.drawerCount).toBe(2);
    expect(model.items.every(i => i.fits)).toBe(true);
    const drawer = model.items.find(i => i.id === 'drawer-1')!;
    expect(drawer.size[0]).toBeGreaterThan(drawer.size[1]);
  });
  it('rejects cross-section failures and weak walls instead of changing module width or height', () => {
    expect(resolveShelfManufacturing({ ...params, manufacturing: { ...params.manufacturing, bedWidth: 70 } }, cards)
      .errors.join(' ')).toContain('cross-section');
    expect(resolveShelfManufacturing({ ...params, drawerWall: 1.2 }, cards).errors.join(' ')).toContain('side walls at least 2 mm');
    expect(resolveShelfManufacturing({ ...params, manufacturing: { ...params.manufacturing, bedDepth: NaN } }, cards).valid).toBe(false);
    expect(() => createShelfManufacturing({ ...params, manufacturing: { ...params.manufacturing, buildHeight: 40 } }, cards)).toThrow();
  });
  it('preserves unsplit geometry and reports an oversized whole shell', () => {
    const model = createShelfManufacturing({ ...params, manufacturing: { ...params.manufacturing, split: false } }, cards);
    expect(model.items).toHaveLength(3);
    expect(model.items.find(i => i.id === 'shell')?.fits).toBe(false);
    expect(volume(model.items.find(i => i.id === 'shell')!.geometry))
      .toBeCloseTo(volume(createShelfDrawerParts(params, cards).shell));
  });
  it('exports one section or key at Z=0 and prevents accidental whole-part export', async () => {
    const module = { id: 'split', name: 'Long drawer', type: 'card-drawer' as const, params };
    await expect(buildShelfModuleExport(module, cards, 'shell', 'stl')).rejects.toThrow('numbered sections');
    for (const id of ['shell-1', 'drawer-2', 'key-2.000']) {
      const result = await buildShelfManufacturingExport(module, cards, id, '3mf');
      const reader = new ZipReader(new BlobReader(result.blob));
      try {
        const entry = (await reader.getEntries()).find(e => e.filename === '3D/3dmodel.model');
        if (!entry || entry.directory) throw new Error('Missing 3MF mesh');
        const xml = await entry.getData!(new TextWriter());
        expect(xml.match(/<object\s/g)).toHaveLength(1);
        const z = [...xml.matchAll(/<vertex\s+[^>]*z="([^"]+)"/g)].map(m => Number(m[1]));
        expect(Math.min(...z)).toBeCloseTo(0);
      } finally { await reader.close(); }
    }
    await expect(buildShelfManufacturingExport(module, cards, 'missing', 'stl')).rejects.toThrow();
  });
});
