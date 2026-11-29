// @vitest-environment node
import { describe, expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { planShelfTopTrims, assembleShelfTopTrim, createShelfTopTrim } from './shelfTopTrim';
import { createShelfDrawerParts, defaultShelfDrawerParams, type ShelfDrawerModule } from './shelfStorage';
import { defaultShelfManufacturing } from './shelfManufacturing';
import { buildShelfTopTrimExport } from '$lib/utils/exportShelfTrim';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import type { CardSize } from '$lib/types/project';

const cards: CardSize[] = [{ id: 'standard', name: 'Standard', width: 63, length: 88, thickness: 0.3 }];
const params = { ...defaultShelfDrawerParams, shellThickness: 3.6, roofThickness: 3.6, socketWebThickness: 1, bottomTracks: false, headroom: 1 };
const modules: ShelfDrawerModule[] = Array.from({ length: 12 }, (_, index) => ({ id: `top-${index}`, type: 'card-drawer', name: `Drawer ${index}`, params: { ...params } }));

describe('top finishing trims', () => {
  it('covers the upper gap and both corners with equal parts and explicit furniture/seam clearance', () => {
    const plan = planShelfTopTrims(modules, cards);
    expect(plan.error).toBe('');
    expect(plan.pieces).toHaveLength(2);
    for (const piece of plan.pieces) {
      expect(piece.width).toBeCloseTo(166.9);
      expect(piece.height).toBeCloseTo(6.35);
      expect(piece.connectorXs).toHaveLength(2);
      expect(piece.z + piece.height).toBeCloseTo(336.5); // Explicit physical-fit correction, not nominal furniture fit.
      const bounds = jscad.measurements.measureBoundingBox(createShelfTopTrim(piece));
      bounds[0].forEach(value => expect(value).toBeCloseTo(0));
      bounds[1].forEach((value, i) => expect(value).toBeCloseTo([166.9, 6.35, 35][i]));
    }
    expect(plan.pieces[0].x).toBe(0.5);
    expect(plan.pieces[1].x + plan.pieces[1].width).toBeCloseTo(334.5);
    expect(plan.pieces[1].x - plan.pieces[0].x - plan.pieces[0].width).toBeCloseTo(0.2);
    expect(planShelfTopTrims(modules.slice(0, 9), cards).pieces).toHaveLength(0);
  });
  it('mates to unmodified roof dovetails, allows front insertion and stops before passing the front', () => {
    const { shell, resolved: r } = createShelfDrawerParts(params, cards);
    const plan = planShelfTopTrims(modules, cards);
    const piece = plan.pieces[0];
    const pair = jscad.booleans.union(shell, jscad.transforms.translate([r.cellWidth, 0, 0], shell));
    const overlap = (offset: number) => Math.abs(jscad.measurements.measureVolume(jscad.booleans.intersect(pair,
      jscad.transforms.translate([r.cellWidth / 2 - piece.connectorXs[0], offset, r.bodyHeight], assembleShelfTopTrim(piece)))));
    for (const offset of [-40, -20, -5, 0]) expect(overlap(offset)).toBeLessThan(1e-5);
    expect(overlap(1)).toBeGreaterThan(0.1);
  });
  it('exports two top covers to one 250 mm plate with numbered part names', async () => {
    const result = await buildShelfTopTrimExport(planShelfTopTrims(modules, cards).pieces, defaultShelfManufacturing);
    const reader = new ZipReader(new BlobReader(result.blob));
    try {
      const entry = (await reader.getEntries()).find(entry => entry.filename === 'Metadata/model_settings.config');
      if (!entry || entry.directory) throw new Error('Missing plate metadata');
      const xml = await entry.getData!(new TextWriter());
      expect(xml.match(/<plate>/g)).toHaveLength(1);
      expect(xml.match(/<model_instance>/g)).toHaveLength(2);
      expect(xml).toContain('Top trim 2 of 2');
    } finally { await reader.close(); }
  });
});
