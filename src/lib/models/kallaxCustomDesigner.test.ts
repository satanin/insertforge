import { configureRegion, splitRegion, usefulRect } from '$lib/layout/partition';
import { describe, expect, it } from 'vitest';
import {
  childLevel,
  createCustomDesigner,
  enterInterior,
  parseCustomDesigner,
  removeInterior,
  replaceLevelLayout,
  resizeCustomDesigner
} from './kallaxCustomDesigner';
import { KALLAX_REFERENCE } from './shelfReference';

describe('Custom Designer shell document', () => {
  it('creates both nested views without changing version 1 until entering an interior', () => {
    const original = createCustomDesigner();
    expect(original.version).toBe(1);
    let data = enterInterior(original, null, 'shell-1', 'drawers');
    expect(data.version).toBe(2);
    const drawers = data.interiors!.levels[0];
    expect(drawers.layout.width).toBeCloseTo(327.8);
    data = enterInterior(data, drawers.id, drawers.layout.regions[0].id, 'compartments');
    const compartments = data.interiors!.levels[1];
    expect(compartments.layout.width).toBeCloseTo(322.8);
    expect(compartments.layout.height).toBeCloseTo(381.4);
    expect(parseCustomDesigner(JSON.parse(JSON.stringify(data)))).toEqual(data);
    expect(enterInterior(data, null, 'shell-1', 'unused')).toBe(data);
    expect(original.interiors).toBeUndefined();
  });
  it('reserves shared shelves and dividers only once, with separate drawer floors', () => {
    let data = enterInterior(createCustomDesigner(), null, 'shell-1', 'drawers');
    const drawers = data.interiors!.levels[0];
    const split = splitRegion(drawers.layout, {
      regionId: drawers.layout.regions[0].id,
      axis: 'y',
      gap: 0,
      firstId: 'upper',
      secondId: 'lower',
      separatorId: 's'
    });
    if (!split.ok) throw new Error('Split failed');
    data = replaceLevelLayout(data, 'drawers', split.layout);
    for (const region of data.interiors!.levels[0].layout.regions)
      expect(usefulRect(region).height).toBeCloseTo(159.1, 10);
    data = enterInterior(data, 'drawers', 'upper', 'compartments');
    const comp = data.interiors!.levels[1];
    const divided = splitRegion(comp.layout, {
      regionId: comp.layout.regions[0].id,
      axis: 'x',
      gap: 0,
      firstId: 'left',
      secondId: 'right',
      separatorId: 's'
    });
    if (!divided.ok) throw new Error('Split failed');
    data = replaceLevelLayout(data, comp.id, divided.layout);
    expect(data.interiors!.levels[1].layout.regions.reduce((sum, r) => sum + usefulRect(r).width, 0)).toBeCloseTo(
      comp.layout.width - 2
    );
  });
  it('rejects parent edits that violate descendant locks and requires explicit removal before replacing a parent', () => {
    let data = enterInterior(createCustomDesigner(), null, 'shell-1', 'drawers');
    const drawer = data.interiors!.levels[0].layout.regions[0];
    data = enterInterior(data, 'drawers', drawer.id, 'compartments');
    const comp = data.interiors!.levels[1];
    const locked = configureRegion(comp.layout, comp.layout.regions[0].id, {
      constraints: { lockedUsefulWidth: comp.layout.width }
    });
    if (!locked.ok) throw new Error('Lock failed');
    data = replaceLevelLayout(data, 'compartments', locked.layout);
    expect(() => resizeCustomDesigner(data, 400, 335)).toThrow('locked');
    const split = splitRegion(data.layout, {
      regionId: 'shell-1',
      axis: 'x',
      gap: 0,
      firstId: 'a',
      secondId: 'b',
      separatorId: 's'
    });
    if (!split.ok) throw new Error('Split failed');
    expect(() => replaceLevelLayout(data, null, split.layout)).toThrow('interior');
    const removed = removeInterior(data, 'drawers');
    expect(removed.interiors!.levels).toEqual([]);
    expect(replaceLevelLayout(removed, null, split.layout).layout.regions).toHaveLength(2);
    expect(childLevel(data, null, 'shell-1')?.id).toBe('drawers');
  });
  it('rejects orphan/cyclic/duplicate levels and forged nested dimensions or reserves', () => {
    const data = enterInterior(createCustomDesigner(), null, 'shell-1', 'drawers');
    for (const change of [
      { parentRegionId: 'missing' },
      { parentLevelId: 'drawers' },
      { kind: 'compartments' },
      { openIds: ['missing'] }
    ]) {
      const bad = structuredClone(data);
      Object.assign(bad.interiors!.levels[0], change);
      expect(() => parseCustomDesigner(bad)).toThrow();
    }
    const duplicate = structuredClone(data);
    duplicate.interiors!.levels.push(duplicate.interiors!.levels[0]);
    expect(() => parseCustomDesigner(duplicate)).toThrow();
    const invalid = structuredClone(data);
    invalid.interiors!.levels[0].layout.regions[0].insets.left = 0;
    expect(() => parseCustomDesigner(invalid)).toThrow('reserves');
  });
  it('uses the existing opening reference with independent walls and no printer assumptions', () => {
    const data = createCustomDesigner();
    expect([data.layout.width, data.layout.height, data.depth]).toEqual([
      KALLAX_REFERENCE.width,
      KALLAX_REFERENCE.height,
      KALLAX_REFERENCE.depth
    ]);
    expect(usefulRect(data.layout.regions[0]).width).toBeCloseTo(data.layout.width - 7.2);
    expect(parseCustomDesigner(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });
  it('preserves useful locks and rejects proportional resize or wall edits that violate them', () => {
    const data = createCustomDesigner();
    const lock = configureRegion(data.layout, 'shell-1', {
      constraints: { lockedUsefulWidth: usefulRect(data.layout.regions[0]).width }
    });
    if (!lock.ok) throw new Error('Lock failed');
    data.layout = lock.layout;
    expect(() => resizeCustomDesigner(data, 400, 335)).toThrow('locked');
    expect(resizeCustomDesigner(data, 335, 400).layout.height).toBe(400);
    const wallChanged = {
      ...data,
      wallThickness: 4,
      layout: {
        ...data.layout,
        regions: data.layout.regions.map((r) => ({ ...r, insets: { left: 4, right: 4, top: 4, bottom: 4 } }))
      }
    };
    expect(() => parseCustomDesigner(wallChanged)).toThrow('locked');
  });
  it('scales positions explicitly while keeping physical walls unchanged', () => {
    const data = createCustomDesigner();
    const split = splitRegion(data.layout, {
      regionId: 'shell-1',
      axis: 'x',
      gap: 0,
      firstId: 'a',
      secondId: 'b',
      separatorId: 's'
    });
    if (!split.ok) throw new Error('Split failed');
    data.layout = split.layout;
    const resized = resizeCustomDesigner(data, 400, 300);
    expect(resized.layout.regions.map((r) => r.rect.width)).toEqual([200, 200]);
    expect(resized.layout.regions[1].rect.x).toBe(200);
    expect(usefulRect(resized.layout.regions[0]).width).toBeCloseTo(192.8);
    expect(data.layout.width).toBe(335);
  });
  it('rejects malformed, unsupported, oversized, overlapping or out-of-bounds imports', () => {
    const base = createCustomDesigner();
    for (const bad of [
      null,
      [],
      {},
      { ...base, version: 2 },
      { ...base, depth: NaN },
      { ...base, depth: -1 },
      { ...base, wallThickness: 0 },
      { ...base, layout: { ...base.layout, width: 10001 } },
      { ...base, layout: { ...base.layout, regions: [] } },
      { ...base, layout: { ...base.layout, regions: Array(501).fill(base.layout.regions[0]) } },
      {
        ...base,
        layout: { ...base.layout, regions: [...base.layout.regions, { ...base.layout.regions[0], id: 'other' }] }
      },
      {
        ...base,
        layout: { ...base.layout, regions: [{ ...base.layout.regions[0], constraints: { lockedUsefulWidth: '80' } }] }
      },
      {
        ...base,
        layout: {
          ...base.layout,
          regions: [{ ...base.layout.regions[0], rect: { x: 1, y: 0, width: 335, height: 335 } }]
        }
      },
      {
        ...base,
        layout: { ...base.layout, separators: [{ id: 's', axis: 'x', rect: { x: 0, y: 0, width: 1, height: 335 } }] }
      }
    ])
      expect(() => parseCustomDesigner(bad)).toThrow();
  });
});
