// @vitest-environment node
import { describe, expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { createShelfTrim, assembleShelfTrim, planShelfTrimSections, assembleShelfTrimHook, createShelfTrimHook, trimExtractionSlot, HOOK_LOWER, HOOK_REAR_CLEARANCE } from './shelfTrim';
import { buildShelfTrimExport, buildShelfTrimSetExport } from '$lib/utils/exportShelfTrim';
import { defaultShelfManufacturing } from './shelfManufacturing';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import { createShelfDrawerParts, defaultShelfDrawerParams } from './shelfStorage';

describe('prototype shelf trims', () => {
  it('covers the narrow right frontage and clears the existing dovetail behind it', () => {
    const cards = [{ id: 'standard', name: 'Standard', width: 66, length: 91, thickness: 0.3 }];
    const { shell, resolved } = createShelfDrawerParts(defaultShelfDrawerParams, cards);
    const assembled = assembleShelfTrim(2.4, resolved.cellHeight, 'right');
    const placed = jscad.transforms.translate([resolved.bodyWidth, 0, 0], assembled);
    expect(Math.abs(jscad.measurements.measureVolume(jscad.booleans.intersect(shell, placed)))).toBeLessThan(1e-5);
    expect(jscad.measurements.measureBoundingBox(placed)[1][0]).toBeCloseTo(resolved.width);
    const front = jscad.primitives.cuboid({ size: [2.4, 1, resolved.cellHeight], center: [1.2, 0.5, resolved.cellHeight / 2] });
    expect(jscad.measurements.measureVolume(jscad.booleans.intersect(front, assembled))).toBeCloseTo(2.4 * resolved.cellHeight);
  });

  it('adds material at the loaded hook root and rounds its outer tip corners', () => {
    const hook = createShelfTrimHook();
    const probe = (x: number, y: number) => jscad.primitives.cuboid({ size: [0.1, 0.1, 4], center: [x, y, 2] });
    expect(jscad.measurements.measureVolume(jscad.booleans.intersect(hook, probe(116.5, 18.5)))).toBeCloseTo(0.04);
    expect(Math.abs(jscad.measurements.measureVolume(jscad.booleans.intersect(hook, probe(124.9, 24.9))))).toBeLessThan(1e-5);
  });
  it('grows the female socket upwards and starts the male rail at the bed', () => {
    const slice = (side: 'left' | 'right', height: number, x = 0, width = 6.6) => {
      const region = jscad.primitives.cuboid({ size: [width, 40, 0.2], center: [x + width / 2, 20, height] });
      return jscad.measurements.measureVolume(jscad.booleans.intersect(createShelfTrim(6.6, 40, side), region));
    };
    expect(slice('right', 1)).toBeCloseTo(6.6 * 40 * 0.2);
    expect(slice('right', 11)).toBeLessThan(slice('right', 1));
    expect(slice('left', 1, 6.61, 2.38)).toBeGreaterThan(1);
    expect(Math.abs(slice('left', 30, 6.61, 2.38))).toBeLessThan(1e-5);
  });
  it('exports six equal-height sections and the hook as seven objects on one 250 mm plate', async () => {
    const result = await buildShelfTrimSetExport([{ side: 'left', width: 6.6, height: 331.05 }, { side: 'right', width: 6.6, height: 331.05 }], 109.55, defaultShelfManufacturing);
    const reader = new ZipReader(new BlobReader(result.blob));
    try {
      const entries = await reader.getEntries();
      const read = async (name: string) => {
        const entry = entries.find(entry => entry.filename === name);
        if (!entry || entry.directory) throw new Error('Missing 3MF resource');
        return entry.getData!(new TextWriter());
      };
      const config = await read('Metadata/model_settings.config');
      expect(config.match(/<plate>/g)).toHaveLength(1);
      expect(config.match(/<model_instance>/g)).toHaveLength(7);
      expect(config.match(/109.55 mm/g)).toHaveLength(6);
      expect(config).toContain('24 mm opening');
      const model = await read('3D/3dmodel.model');
      expect(model.match(/<object\s/g)).toHaveLength(7);
      for (const vertex of model.matchAll(/<vertex\s+x="([^"]+)"\s+y="([^"]+)"\s+z="([^"]+)"/g)) {
        // Mesh preparation rounds tessellated coordinates below 0.001 mm.
        expect(Number(vertex[1])).toBeGreaterThanOrEqual(5 - 0.001);
        expect(Number(vertex[2])).toBeGreaterThanOrEqual(5 - 0.001);
        expect(Number(vertex[1])).toBeLessThanOrEqual(245 + 0.001);
        expect(Number(vertex[2])).toBeLessThanOrEqual(245 + 0.001);
      }
    } finally { await reader.close(); }
  });
  it('matches each floor height on both sides without extending the top section', () => {
    const sections = planShelfTrimSections(331.05, 109.55);
    expect(sections).toHaveLength(3);
    expect(sections.map(section => section.extraction)).toEqual([false, true, false]);
    sections.forEach(section => expect(section.length).toBeCloseTo(109.55));
    expect(sections.reduce((sum, section) => sum + section.length, 0)).toBeCloseTo(328.65);
  });
  it('passes through the full trim and transfers pull to the rear face with length clearance', () => {
    const trim = assembleShelfTrim(6.6, 109.55, 'left', 109.55, true);
    const overlap = (lower: number, pull: number) => Math.abs(jscad.measurements.measureVolume(
      jscad.booleans.intersect(trim, assembleShelfTrimHook(6.6, 109.55, lower, pull))));
    for (const pull of [60, 40, 8, 4, 0]) expect(overlap(0, pull)).toBeLessThan(1e-5);
    for (const lower of [0, 3, HOOK_LOWER]) expect(overlap(lower, 0)).toBeLessThan(1e-5);
    expect(overlap(HOOK_LOWER, HOOK_REAR_CLEARANCE)).toBeLessThan(1e-5);
    expect(overlap(HOOK_LOWER, HOOK_REAR_CLEARANCE + 1)).toBeGreaterThan(1);
    const slot = trimExtractionSlot(6.6, 109.55);
    const passage = jscad.primitives.cuboid({ size: [4.3, 35, 15.9], center: [3.3, 17.5, slot.z + 8] });
    expect(Math.abs(jscad.measurements.measureVolume(jscad.booleans.intersect(trim, passage)))).toBeLessThan(1e-5);
    const behindSlot = jscad.primitives.cuboid({ size: [4, 10, 4], center: [3.3, 8, slot.z - 3] });
    expect(jscad.measurements.measureVolume(jscad.booleans.intersect(trim, behindSlot))).toBeCloseTo(160);
    const hook = createShelfTrimHook();
    jscad.measurements.measureBoundingBox(hook)[0].forEach(value => expect(value).toBeCloseTo(0));
    expect(jscad.measurements.measureVolume(hook)).toBeGreaterThan(100);
    jscad.measurements.measureBoundingBox(hook)[1].forEach((value, i) => expect(value).toBeCloseTo([125, 38, 8][i]));
    const finger = jscad.primitives.cylinder({ radius: 11.9, height: 8, center: [19, 19, 4], segments: 64 });
    expect(Math.abs(jscad.measurements.measureVolume(jscad.booleans.intersect(hook, finger)))).toBeLessThan(1e-5);
    expect(() => assembleShelfTrim(6.6, 109.55, 'right', 109.55, true)).toThrow();
  });
  it('prints each side on its supported end with unchanged fitted geometry', () => {
    for (const [side, width] of [['left', 6.6], ['right', 6.6]] as const) {
      const print = createShelfTrim(width, 40, side);
      const bounds = jscad.measurements.measureBoundingBox(print);
      bounds[0].forEach(value => expect(value).toBeCloseTo(0));
      bounds[1].forEach((value, i) => expect(value).toBeCloseTo([width + (side === 'left' ? 2.4 : 0), 40, 35][i]));
      expect(jscad.measurements.measureVolume(print)).toBeGreaterThan(100);
      const assembled = jscad.measurements.measureBoundingBox(assembleShelfTrim(width, 40, side));
      assembled[0].forEach((value, i) => expect(value).toBeCloseTo([0, 0, 0][i]));
      assembled[1].forEach((value, i) => expect(value).toBeCloseTo([width + (side === 'left' ? 2.4 : 0), 35, 40][i]));
    }
    expect(() => createShelfTrim(1, 30, 'left')).toThrow();
    expect(() => createShelfTrim(5.4, NaN, 'left')).toThrow();
  });
  it('mates to unmodified shells along the insertion path and stops at the shell front', () => {
    const { shell, resolved: r } = createShelfDrawerParts(defaultShelfDrawerParams,
      [{ id: 'standard', name: 'Standard', width: 63, length: 88, thickness: 0.3 }]);
    const overlap = (side: 'left' | 'right', offset: number) => {
      const trim = assembleShelfTrim(6.6, 40, side, r.bodyHeight);
      const moved = jscad.transforms.translate([side === 'left' ? -6.6 : r.bodyWidth, offset, r.bodyHeight / 2 - 20], trim);
      return Math.abs(jscad.measurements.measureVolume(jscad.booleans.intersect(shell, moved)));
    };
    for (const offset of [0, 20, 60]) expect(overlap('left', offset)).toBeLessThan(1e-5);
    for (const offset of [0, -5, -20, -40]) expect(overlap('right', offset)).toBeLessThan(1e-5);
    expect(overlap('left', -1)).toBeGreaterThan(0.1);
    expect(overlap('right', 1)).toBeGreaterThan(0.1);
  });
  it('exports a welded 3MF sample with side and actual dimensions in the filename', async () => {
    const result = await buildShelfTrimExport(6.6, 40, 'right');
    expect(result.filename).toBe('kallax-trim-dovetail-v6-front-down-right-6.60x40.00mm.3mf');
    const reader = new ZipReader(new BlobReader(result.blob));
    try {
      const model = (await reader.getEntries()).find(entry => entry.filename === '3D/3dmodel.model')!;
      if (!model || model.directory) throw new Error('Expected a 3MF model file');
      const xml = await model.getData!(new TextWriter());
      expect(xml).toContain('unit="millimeter"');
      expect(xml).toContain('<triangle');
      const vertices = [...xml.matchAll(/<vertex\s+x="([^"]+)"\s+y="([^"]+)"\s+z="([^"]+)"/g)].map(match => match.slice(1).join(','));
      expect(vertices.length).toBeGreaterThan(0);
      expect(new Set(vertices).size).toBe(vertices.length);
    } finally { await reader.close(); }
  });
});
