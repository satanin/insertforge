import { defaultParams } from '$lib/models/counterTray';
import { describe, expect, it } from 'vitest';
import { splitCounterStacks } from './counterStackHeight';

const shapes = [{ id: 'token', name: 'Token', baseShape: 'circle' as const, width: 20, length: 20, thickness: 2 }];
const params = {
  ...defaultParams,
  floorThickness: 2,
  rimHeight: 1,
  topLoadedStacks: [['token', 20, 'Health'] as [string, number, string]],
  edgeLoadedStacks: []
};

describe('counter stack height', () => {
  it('uses the smallest number of balanced stacks, preserving labels and total quantity', () => {
    const result = splitCounterStacks(params, shapes, 27);
    expect(result.params.topLoadedStacks).toEqual([
      ['token', 10, 'Health'],
      ['token', 10, 'Health']
    ]);
    expect(params.topLoadedStacks).toHaveLength(1);
    expect(splitCounterStacks(result.params, shapes, 27).splitCount).toBe(0);
  });
  it('supports more than two stacks and accounts for floor and rim', () => {
    const result = splitCounterStacks(params, shapes, 17);
    expect(result.params.topLoadedStacks.map((s) => s[1])).toEqual([7, 7, 6]);
    expect(result.params.topLoadedStacks.reduce((sum, s) => sum + s[1], 0)).toBe(20);
    expect(splitCounterStacks({ ...params, topLoadedStacks: [['token', 7]] }, shapes, 17).splitCount).toBe(0);
  });
  it('rejects a token that cannot fit on its own and edge-loaded tokens that are too tall', () => {
    expect(() => splitCounterStacks(params, shapes, 4)).toThrow('One token');
    expect(() =>
      splitCounterStacks(
        { ...params, topLoadedStacks: [], edgeLoadedStacks: [['token', 20, 'lengthwise']] },
        shapes,
        17
      )
    ).toThrow('Edge-loaded');
  });
});
