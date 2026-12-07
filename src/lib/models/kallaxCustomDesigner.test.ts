import { configureRegion, splitRegion, usefulRect } from '$lib/layout/partition';
import { describe, expect, it } from 'vitest';
import { createCustomDesigner, parseCustomDesigner, resizeCustomDesigner } from './kallaxCustomDesigner';
import { KALLAX_REFERENCE } from './shelfReference';

describe('Custom Designer shell document', () => {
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
