import { splitRegion } from '$lib/layout/partition';
import { describe, expect, it } from 'vitest';
import { resolveCustomBasic3d } from './kallaxCustomBasic3d';
import {
  createCustomDesigner,
  enterInterior,
  parseCustomDesigner,
  replaceLevelLayout,
  setCustomPrintVolume,
  setIndividualOption,
  setShellEmpty
} from './kallaxCustomDesigner';
import { resolveCustomDovetails } from './kallaxCustomDovetails';
import { createCustomManufacturing } from './kallaxCustomManufacturing';

describe('empty shell regions', () => {
  it('preserves layouts, settings, positions and printer setup for lossless restoration', () => {
    let data = enterInterior(createCustomDesigner(), null, 'shell-1', 'drawers');
    data = setIndividualOption(data, null, 'shell-1', 'wallThickness', 4);
    data = setCustomPrintVolume(data, { bedWidth: 256, bedDepth: 256, buildHeight: 250, margin: 5 });
    const before = JSON.stringify(data);
    const empty = setShellEmpty(data, 'shell-1', true);
    expect(empty.version).toBe(5);
    expect(empty.layout).toEqual(data.layout);
    expect(empty.interiors).toEqual(data.interiors);
    expect(empty.overrides).toEqual(data.overrides);
    expect(empty.manufacturing).toEqual(data.manufacturing);
    expect(resolveCustomBasic3d(empty)).toEqual([]);
    expect(resolveCustomDovetails(empty).contacts).toEqual([]);
    expect(createCustomManufacturing(empty).pieces).toEqual([]);
    const restored = setShellEmpty(parseCustomDesigner(JSON.parse(JSON.stringify(empty))), 'shell-1', false);
    expect(resolveCustomBasic3d(restored)).toEqual(resolveCustomBasic3d(data));
    expect(setCustomPrintVolume(empty, empty.manufacturing).version).toBe(5);
    expect(setIndividualOption(empty, null, 'shell-1', 'wallThickness', 4).emptyShellIds).toEqual(['shell-1']);
    expect(JSON.stringify(data)).toBe(before);
  });
  it('removes all contacts to a missing middle shell and reports disconnected surviving groups', () => {
    let data = createCustomDesigner();
    for (const [regionId, firstId, secondId] of [
      ['shell-1', 'left', 'rest'],
      ['rest', 'middle', 'right']
    ]) {
      const split = splitRegion(data.layout, {
        regionId,
        axis: 'x',
        gap: 0,
        firstId,
        secondId,
        separatorId: `${regionId}-cut`
      });
      if (!split.ok) throw new Error('Bad fixture');
      data = replaceLevelLayout(data, null, split.layout);
    }
    data = setShellEmpty(data, 'middle', true);
    const plan = resolveCustomDovetails(data);
    expect(plan.contacts).toEqual([]);
    expect(plan.connectionGroups).toHaveLength(2);
    expect(plan.warnings.join(' ')).toContain('2 separate shell groups');
    expect(
      resolveCustomBasic3d(data)
        .filter((p) => p.kind === 'shell')
        .map((p) => p.id)
    ).toEqual(['left', 'right']);
    const manufacturing = createCustomManufacturing(data);
    expect(manufacturing.pieces.some((p) => p.ownerShellId === 'middle')).toBe(false);
    expect(manufacturing.pieces.filter((p) => p.kind === 'shell')).toHaveLength(2);
  });
  it('rejects unknown, duplicate and legacy empty IDs and prevents editing an absent shell', () => {
    const data = setShellEmpty(createCustomDesigner(), 'shell-1', true);
    for (const patch of [{ emptyShellIds: ['missing'] }, { emptyShellIds: ['shell-1', 'shell-1'] }, { version: 4 }])
      expect(() => parseCustomDesigner({ ...data, ...patch })).toThrow();
    expect(() => setShellEmpty(data, 'missing', true)).toThrow();
    expect(() => enterInterior(data, null, 'shell-1', 'drawers')).toThrow('Restore');
  });
});
