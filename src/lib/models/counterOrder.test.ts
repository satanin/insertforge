import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import { getCounterTrayDimensions } from './box';
import { createCounterTray, defaultParams, getCounterPositions, type CounterTrayParams } from './counterTray';

const shapes = [
  { id: 'small', name: 'Small', baseShape: 'circle' as const, width: 15, length: 15, thickness: 2 },
  { id: 'large', name: 'Large', baseShape: 'circle' as const, width: 23, length: 23, thickness: 2 }
];
const params: CounterTrayParams = {
  ...defaultParams,
  topStackOrder: 'list',
  topLoadedStacks: [
    ['small', 3, 'A1'],
    ['large', 4, 'A2'],
    ['small', 5, 'B1'],
    ['large', 6, 'B2']
  ],
  edgeLoadedStacks: [],
  trayDepthOverride: 30,
  outerCornerRadius: 0
};
const readOrder = (p: CounterTrayParams) =>
  getCounterPositions(p, shapes)
    .sort((a, b) => (a.rowAssignment === 'back' ? 1 : 0) - (b.rowAssignment === 'back' ? 1 : 0) || a.x - b.x)
    .map((s) => s.label);

describe('counter stack ordering', () => {
  it('creates new trays in list order and preserves related mixed-size groups in one row', () => {
    expect(defaultParams.topStackOrder).toBe('list');
    expect(readOrder(params)).toEqual(['A1', 'A2', 'B1', 'B2']);
    expect(getCounterPositions(params, shapes).every((s) => s.rowAssignment === 'front')).toBe(true);
    expect(readOrder({ ...params, topLoadedStacks: [...params.topLoadedStacks].reverse() })).toEqual([
      'B2',
      'B1',
      'A2',
      'A1'
    ]);
  });
  it('preserves consecutive order across two rows without alternating the list', () => {
    const twoRows = { ...params, trayDepthOverride: 80 };
    const positions = getCounterPositions(twoRows, shapes);
    expect(new Set(positions.map((s) => s.rowAssignment)).size).toBe(2);
    expect(readOrder(twoRows)).toEqual(['A1', 'A2', 'B1', 'B2']);
  });
  it('optimises by size explicitly and preserves the historical mode for saved trays without the setting', () => {
    expect(readOrder({ ...params, topStackOrder: 'size' })).toEqual(['A2', 'B2', 'A1', 'B1']);
    expect(getCounterPositions({ ...params, topStackOrder: undefined }, shapes)).toEqual(
      getCounterPositions({ ...params, topStackOrder: 'size' }, shapes)
    );
  });
  it('keeps exported cavities aligned with preview positions in both modes', () => {
    for (const topStackOrder of ['list', 'size'] as const) {
      const p = { ...params, topStackOrder };
      const body = createCounterTray(p, shapes, undefined, undefined, undefined, false);
      const [min, max] = jscad.measurements.measureBoundingBox(body);
      expect(max[0] - min[0]).toBeCloseTo(getCounterTrayDimensions(p, shapes).width);
      for (const s of getCounterPositions(p, shapes)) {
        const probe = jscad.primitives.cuboid({ size: [1, 1, 1], center: [s.x, s.y, s.z + 1] });
        expect(Math.abs(jscad.measurements.measureVolume(jscad.booleans.intersect(body, probe)))).toBeLessThan(1e-5);
      }
    }
  });
});
