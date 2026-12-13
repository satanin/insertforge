import { splitRegion } from '$lib/layout/partition';
import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import { createCustomBasicPart, resolveCustomBasic3d } from './kallaxCustomBasic3d';
import {
  createCustomDesigner,
  replaceLevelLayout,
  setIndividualOption,
  type KallaxCustomDesigner
} from './kallaxCustomDesigner';
import { createCustomKeyedPreview, createRearKey, resolveCustomKeys } from './kallaxCustomKeys';
import { seatedKey } from './shelfManufacturing';
const volume = jscad.measurements.measureVolume,
  bounds = jscad.measurements.measureBoundingBox;
function split(
  data: KallaxCustomDesigner,
  regionId: string,
  axis: 'x' | 'y',
  firstId: string,
  secondId: string,
  ratio = 0.5
) {
  const result = splitRegion(data.layout, {
    regionId,
    axis,
    gap: 0,
    firstId,
    secondId,
    separatorId: `${regionId}-seam`,
    ratio
  });
  if (!result.ok) throw new Error('Invalid fixture');
  return replaceLevelLayout(data, null, result.layout);
}
const pair = () => split(createCustomDesigner(), 'shell-1', 'x', 'left', 'right');
describe('rear Keys prototype', () => {
  it('keeps seats on opposite sides of a narrow shell separate and reports reduced count', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'x', 'left', 'rest', 0.4);
    data = split(data, 'rest', 'x', 'middle', 'right', 20 / (335 * 0.6));
    const plan = resolveCustomKeys(data);
    expect(plan.sites).toHaveLength(3);
    expect(plan.warnings.some((w) => w.includes('overlapping seats'))).toBe(true);
    for (let i = 0; i < plan.sites.length; i++)
      for (let j = i + 1; j < plan.sites.length; j++) {
        expect(
          volume(jscad.booleans.intersect(createRearKey(plan.sites[i], true), createRearKey(plan.sites[j], true)))
        ).toBeCloseTo(0, 5);
      }
  });
  it('uses actual shared surfaces, including one large shell touching two smaller shells', () => {
    const data = split(pair(), 'right', 'y', 'top', 'bottom');
    const before = JSON.stringify(data),
      plan = resolveCustomKeys(data);
    expect(plan.warnings).toHaveLength(1);
    expect(plan.warnings[0]).toContain('overlapping seats');
    expect(plan.sites).toHaveLength(5);
    expect(new Set(plan.sites.map((s) => [...s.shellIds].sort().join('/')))).toEqual(
      new Set(['left/top', 'bottom/left', 'bottom/top'])
    );
    for (let i = 0; i < plan.sites.length; i++)
      for (let j = i + 1; j < plan.sites.length; j++) {
        expect(
          volume(jscad.booleans.intersect(createRearKey(plan.sites[i], true), createRearKey(plan.sites[j], true)))
        ).toBeCloseTo(0, 5);
      }
    expect(JSON.stringify(data)).toBe(before);
  });
  it('does not connect diagonal point contacts', () => {
    let data = split(pair(), 'left', 'y', 'tl', 'bl');
    data = split(data, 'right', 'y', 'tr', 'br');
    const pairs = resolveCustomKeys(data).sites.map((s) => s.shellIds);
    expect(pairs.some((ids) => ids.includes('tl') && ids.includes('br'))).toBe(false);
    expect(pairs.some((ids) => ids.includes('tr') && ids.includes('bl'))).toBe(false);
  });
  it('reports short contacts and thin walls without changing the model', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'y', 'short', 'long', 0.08);
    data = split(data, 'short', 'x', 'a', 'b');
    expect(resolveCustomKeys(data).warnings.some((w) => w.includes('Shell 1 / Shell 2'))).toBe(true);
    data = setIndividualOption(pair(), null, 'left', 'wallThickness', 2);
    const before = JSON.stringify(data),
      plan = resolveCustomKeys(data);
    expect(plan.sites).toHaveLength(0);
    expect(plan.warnings).toHaveLength(1);
    expect(JSON.stringify(data)).toBe(before);
  });
  it('reuses the existing seated profile at the thinner back, without changing drawers or envelopes', () => {
    const data = setIndividualOption(pair(), null, 'left', 'wallThickness', 5);
    const plan = resolveCustomKeys(data),
      preview = createCustomKeyedPreview(data);
    expect(plan.sites).toHaveLength(2);
    const shells = preview.parts.filter((p) => p.kind === 'shell'),
      drawers = preview.parts.filter((p) => p.kind === 'drawer');
    for (const site of plan.sites) {
      expect(site.thickness).toBeCloseTo(3.6);
      const key = createRearKey(site),
        box = bounds(key);
      expect(box[0][1]).toBeCloseTo(data.depth - site.thickness + 0.1);
      expect(box[1][1]).toBeCloseTo(data.depth - 0.1);
      expect(volume(key)).toBeCloseTo(volume(seatedKey(site.thickness, 0.15)), 5);
      for (const drawer of drawers) expect(volume(jscad.booleans.intersect(key, drawer.geometry))).toBeCloseTo(0, 5);
      // The rigid head must fit freely; the existing shaft crush tips are deliberately interfering.
      const headZone = jscad.primitives.cuboid({ size: [40, 0.8, 40], center: [site.x, data.depth - 0.5, site.z] });
      const head = jscad.booleans.intersect(key, headZone);
      for (const shell of shells) {
        expect(volume(jscad.booleans.intersect(head, shell.geometry))).toBeCloseTo(0, 5);
        expect(volume(jscad.booleans.intersect(key, shell.geometry))).toBeLessThan(volume(key) * 0.03);
      }
    }
    for (const original of resolveCustomBasic3d(data)) {
      const geometry = preview.parts.find((p) => p.id === original.id)!.geometry;
      expect(bounds(geometry)).toEqual(bounds(createCustomBasicPart(original)));
      if (original.kind === 'drawer') expect(volume(geometry)).toBeCloseTo(volume(createCustomBasicPart(original)), 5);
    }
  });
});
