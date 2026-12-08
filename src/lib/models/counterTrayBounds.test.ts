import type { CounterTray, Layer } from '$lib/types/project';
import { assertCounterTrayBounds, getCounterRequiredDimensions } from '$lib/utils/counterTrayBounds';
import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import { getCounterTrayDimensions } from './box';
import { createCounterTray, defaultParams, getCounterPositions } from './counterTray';
import { arrangeLayerContents } from './layer';

const shapes = [{ id: 'token', name: 'Token', baseShape: 'circle' as const, width: 20, length: 20, thickness: 2 }];
const params = {
  ...defaultParams,
  cutoutRatio: 0,
  cutoutMax: 0,
  outerCornerRadius: 0,
  clearance: 0,
  topLoadedStacks: [['token', 5] as [string, number]],
  edgeLoadedStacks: [],
  trayWidthOverride: 100,
  trayDepthOverride: 90,
  trayHeightOverride: 30
};

describe('fixed Counter Tray dimensions', () => {
  it('uses the exact exterior in dimensions, geometry and previews, overriding layer height and spacers', () => {
    expect(getCounterTrayDimensions(params, shapes)).toEqual({ width: 100, depth: 90, height: 30 });
    const body = createCounterTray(params, shapes, undefined, 80, 10, false);
    const [min, max] = jscad.measurements.measureBoundingBox(body);
    expect(max.map((n, i) => n - min[i])).toEqual([100, 90, 30]);
    const [token] = getCounterPositions(params, shapes, 80, 10);
    expect(token.z + token.count * token.thickness + params.rimHeight).toBeCloseTo(30);
  });
  it('validates the useful space without shrinking tokens, walls or clearance', () => {
    expect(getCounterRequiredDimensions(params, shapes).height).toBe(13);
    expect(() => assertCounterTrayBounds({ ...params, trayDepthOverride: 20 }, shapes)).toThrow('Depth');
    expect(() => assertCounterTrayBounds({ ...params, trayHeightOverride: 10 }, shapes)).toThrow('Height');
    expect(() => createCounterTray({ ...params, trayDepthOverride: 20 }, shapes)).toThrow('fixed exterior');
  });
  it('keeps the back row next to the rear access when the depth grows', () => {
    const positions = getCounterPositions(
      {
        ...params,
        topLoadedStacks: [
          ['token', 5],
          ['token', 5]
        ]
      },
      shapes
    );
    expect(positions.some((p) => p.y > 60)).toBe(true);
    for (const p of positions) expect(p.y + p.length / 2).toBeLessThanOrEqual(88);
  });
  it('keeps a fixed-height tray below a taller neighbour', () => {
    const fixed: CounterTray = { id: 'fixed', type: 'counter', name: 'Fixed', color: '#000', params };
    const tall: CounterTray = { ...fixed, id: 'tall', params: { ...params, trayHeightOverride: 60 } };
    const layer: Layer = {
      id: 'layer',
      name: 'Layer',
      boxes: [],
      boards: [],
      layeredBoxes: [],
      looseTrays: [fixed, tall]
    };
    const layout = arrangeLayerContents(layer, {
      gameContainerWidth: 250,
      gameContainerDepth: 250,
      counterShapes: shapes,
      cardSizes: []
    });
    expect(layout.looseTrays.find((t) => t.tray.id === 'fixed')!.dimensions.height).toBe(30);
  });
  it('allows an empty fixed-size tray after all its content was moved out', () => {
    const empty = { ...params, topLoadedStacks: [] };
    expect(
      jscad.measurements.measureVolume(createCounterTray(empty, shapes, undefined, undefined, undefined, false))
    ).toBeGreaterThan(0);
  });
});
