// @vitest-environment node
import { describe, expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { planShelfBottomSupports, assembleShelfBottomSupport, createShelfBottomSupport, assembleShelfBottomHook, createShelfBottomKey, BOTTOM_KEY_SHIFT } from './shelfBottomSupport';
import { createShelfDrawerParts, defaultShelfDrawerParams, type ShelfDrawerModule } from './shelfStorage';
import { defaultShelfManufacturing } from './shelfManufacturing';
import { buildShelfBottomSupportExport } from '$lib/utils/exportShelfTrim';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import type { CardSize } from '$lib/types/project';
const cards: CardSize[] = [{ id: 'standard', name: 'Standard', width: 63, length: 88, thickness: 0.3 }];
const params = { ...defaultShelfDrawerParams, shellThickness: 3.6, roofThickness: 3.6, socketWebThickness: 1, bottomTracks: false, headroom: 1 };
const modules: ShelfDrawerModule[] = Array.from({ length: 12 }, (_, i) => ({ id: `bottom-${i}`, type: 'card-drawer', name: `Drawer ${i}`, params: { ...params } }));

describe('bottom front and rear supports', () => {
  it('levels the front and rear at 5 mm and preserves the measured roof margin', () => {
    const plan = planShelfBottomSupports(modules, cards);
    expect(plan.error).toBe(''); expect(plan.pieces).toHaveLength(4);
    for (const piece of plan.pieces) {
      expect(piece.height).toBeCloseTo(5);
      expect(8 - 2.4 - piece.height).toBeCloseTo(0.6);
      expect(piece.width).toBeCloseTo(166.9);
      expect(piece.connectorXs).toHaveLength(2);
      const bounds = jscad.measurements.measureBoundingBox(createShelfBottomSupport(piece));
      bounds[0].forEach(value => expect(value).toBeCloseTo(0));
      bounds[1].forEach((value, i) => expect(value).toBeCloseTo([166.9, 7.4, 35][i]));
    }
    expect(plan.pieces.filter(piece => piece.position === 'front').map(piece => piece.y)).toEqual([0, 0]);
    expect(plan.pieces.filter(piece => piece.position === 'rear').map(piece => piece.y)).toEqual([345, 345]);
  });
  it('mates both front and rear supports to the existing bottom sockets', () => {
    const { shell, resolved: r } = createShelfDrawerParts(params, cards);
    const pair = jscad.booleans.union(shell, jscad.transforms.translate([r.cellWidth, 0, 0], shell));
    const raised = jscad.transforms.translate([0, 0, 5], pair);
    const supports = planShelfBottomSupports(modules, cards).pieces;
    const overlap = (index: number, offset: number) => {
      const piece = supports[index];
      return Math.abs(jscad.measurements.measureVolume(jscad.booleans.intersect(raised,
        jscad.transforms.translate([r.cellWidth / 2 - piece.connectorXs[0], piece.y + offset, 0], assembleShelfBottomSupport(piece)))));
    };
    for (const offset of [0, 20, 60]) expect(overlap(0, offset)).toBeLessThan(1e-5);
    expect(overlap(0, -1)).toBeGreaterThan(0.1);
    expect(overlap(2, 0)).toBeLessThan(1e-5);
  });
  it('uses the thinner widened bottom key without floor collision and bears behind the support', () => {
    const piece = planShelfBottomSupports(modules, cards).pieces[0];
    const body = assembleShelfBottomSupport(piece);
    const overlap = (shift: number, pull: number) => Math.abs(jscad.measurements.measureVolume(jscad.booleans.intersect(body, assembleShelfBottomHook(piece, shift, pull))));
    for (const pull of [60, 40, 5, 0]) expect(overlap(0, pull)).toBeLessThan(1e-5);
    for (const shift of [0, 3, BOTTOM_KEY_SHIFT]) expect(overlap(shift, 0)).toBeLessThan(1e-5);
    expect(overlap(BOTTOM_KEY_SHIFT, 5)).toBeLessThan(1e-5);
    expect(overlap(BOTTOM_KEY_SHIFT, 6)).toBeGreaterThan(1);
    expect(jscad.measurements.measureBoundingBox(assembleShelfBottomHook(piece))[0][2]).toBeCloseTo(1.1);
  });
  it('keeps continuous 0.9 mm bottom and top walls across the extraction port', () => {
    const piece = planShelfBottomSupports(modules, cards).pieces[0];
    const body = assembleShelfBottomSupport(piece);
    const slice = (z: number) => jscad.primitives.cuboid({ size: [19, 35, 0.8], center: [piece.width / 2, 17.5, z] });
    for (const z of [0.45, 4.55]) {
      expect(jscad.measurements.measureVolume(jscad.booleans.intersect(body, slice(z)))).toBeCloseTo(19 * 35 * 0.8);
    }
    const bladeSlice = jscad.primitives.cuboid({ size: [0.2, 9, 2.8], center: [80, 23.5, 1.4] });
    expect(jscad.measurements.measureVolume(jscad.booleans.intersect(createShelfBottomKey(), bladeSlice))).toBeGreaterThanOrEqual(4 * 6 * 0.2);
  });
  it('exports four supports and the existing key to one plate', async () => {
    const result = await buildShelfBottomSupportExport(planShelfBottomSupports(modules, cards).pieces, defaultShelfManufacturing);
    const reader = new ZipReader(new BlobReader(result.blob));
    try {
      const entry = (await reader.getEntries()).find(entry => entry.filename === 'Metadata/model_settings.config');
      if (!entry || entry.directory) throw new Error('Missing plate metadata');
      const xml = await entry.getData!(new TextWriter());
      expect(xml.match(/<plate>/g)).toHaveLength(1); expect(xml.match(/<model_instance>/g)).toHaveLength(5);
      expect(xml).toContain('Bottom rear 2'); expect(xml).toContain('horizontal key port');
    } finally { await reader.close(); }
  });
});
