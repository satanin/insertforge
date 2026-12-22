import { analyzeGeom3Topology } from '$lib/utils/geom3Topology';
import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import {
  createCardStorageParts,
  getCardStoragePositions,
  resolveCardStorage,
  snapCardStorageParams
} from './cardStorageTray';
import { LABEL_FONTS } from './labelFontCatalog';
import { createSnapBox, type SnapBoxDimensions } from './snapCardBox';

// JSCAD's declarations wrap this CommonJS function in a module namespace.
const generalize = jscad.modifiers.generalize as unknown as typeof jscad.modifiers.generalize.generalize;
const { measureBoundingBox, measureVolume } = jscad.measurements;
const stash: SnapBoxDimensions = {
  width: 99,
  depth: 55,
  height: 66,
  floor: 2,
  magnetDepth: 1,
  pocketDiameter: 10.1,
  jointClearance: 0.2
};
const cards = [{ id: 'std', width: 60, length: 91, thickness: 0.47, name: 'Test' }];
const params = snapCardStorageParams('std', 'Stash');

describe('Snap Card Box', () => {
  it('recreates the Stash envelope with seated catches, no solid overlap and two flat print poses', () => {
    const [base, lid] = createSnapBox(stash);
    for (const part of [base, lid]) {
      const [a, b] = measureBoundingBox(part.geometry);
      a.forEach((value) => expect(value).toBeCloseTo(0));
      b.forEach((value, i) => expect(value).toBeCloseTo([99, 55, 36][i]));
    }
    const [a, b] = measureBoundingBox(lid.assembled);
    expect(a[2]).toBeCloseTo(30);
    expect(b[2]).toBeCloseTo(66);
    expect(measureVolume(jscad.booleans.intersect(base.assembled, lid.assembled))).toBeCloseTo(0);
  });

  it.each(LABEL_FONTS.slice(1))('conforms exported faces for $id', ({ id }) => {
    for (const lidText of ['Stash', 'Snap Card Box 2', 'Acción', 'White Lion']) {
      const parts = createCardStorageParts({ ...params, lidText, snapBox: { ...params.snapBox!, font: id } }, cards);
      for (const part of parts) {
        for (const geometry of [part.geometry, part.text, part.singleColor]) {
          if (!geometry) continue;
          const mesh = generalize({ snap: true, triangulate: true }, geometry);
          expect(analyzeGeom3Topology(mesh)).toEqual({ nakedEdges: 0, nonManifoldEdges: 0 });
        }
      }
    }
  });
  it.each([1, 2] as const)('leaves 1 mm behind the %i mm pocket', (magnetDepth) => {
    const lid = createSnapBox({ ...stash, magnetDepth })[1].geometry;
    const probe = jscad.primitives.cuboid({ size: [4, 4, 6], center: [49.5, 27.5, 2] });
    expect(measureVolume(jscad.booleans.intersect(lid, probe))).toBeCloseTo(16);
  });

  it('fits a stack without tilting or sacrificing clearance, and puts the inlay on the bed', () => {
    expect(resolveCardStorage(params, cards)).toMatchObject({
      valid: true,
      height: 66,
      width: 99,
      depth: 55,
      capacity: 100
    });
    expect(getCardStoragePositions(params, cards)[0]).toMatchObject({ count: 100, z: 2, cardDividerTiltAngle: 0 });
    const [, lid] = createCardStorageParts(params, cards);
    expect(measureBoundingBox(lid.text!)[0][2]).toBeCloseTo(0);
    expect(measureBoundingBox(lid.text!)[1][2]).toBeCloseTo(0.36);
    expect(measureBoundingBox(lid.assembledText!)[1][2]).toBeCloseTo(66);
    expect(createCardStorageParts({ ...params, lidTextMode: 'emboss' }, cards)[1].text).toBeUndefined();
  });

  it('blocks invalid heights, joint settings and insufficient room for catches', () => {
    for (const p of [
      { ...params, maxHeight: 65 },
      { ...params, count: 2 },
      { ...params, snapBox: { ...params.snapBox!, jointClearance: 0.7 } }
    ]) {
      expect(resolveCardStorage(p, cards).valid).toBe(false);
      expect(() => createCardStorageParts(p, cards)).toThrow();
    }
  });
});
