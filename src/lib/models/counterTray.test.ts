import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';

import { getCounterTrayDimensions } from './box';
import { createCounterTray, defaultParams, getCounterPositions, type EdgeLoadedStackDef } from './counterTray';

describe('rounded token pockets', () => {
  it('preserves the token envelope and adds rounded corner material instead of shrinking the pocket', () => {
    const shape = {
      id: 'capsule',
      name: 'Capsule',
      baseShape: 'roundedRectangle' as const,
      width: 16,
      length: 32,
      thickness: 2
    };
    const params = {
      ...defaultParams,
      topLoadedStacks: [[shape.id, 5] as [string, number]],
      edgeLoadedStacks: [],
      cutoutRatio: 0,
      cutoutMax: 0,
      outerCornerRadius: 0
    };
    const capsule = createCounterTray(params, [shape], undefined, undefined, undefined, false);
    const rectangle = createCounterTray(
      params,
      [{ ...shape, baseShape: 'rectangle' }],
      undefined,
      undefined,
      undefined,
      false
    );
    const [stack] = getCounterPositions(params, [shape]);
    expect([stack.width, stack.length].sort((a, b) => a - b)).toEqual([16, 32]);
    expect(stack.customBaseShape).toBe('roundedRectangle');
    expect(jscad.measurements.measureBoundingBox(capsule)).toEqual(jscad.measurements.measureBoundingBox(rectangle));
    expect(jscad.measurements.measureVolume(capsule)).toBeGreaterThan(jscad.measurements.measureVolume(rectangle));
    const token = jscad.extrusions.extrudeLinear(
      { height: 9 },
      jscad.primitives.roundedRectangle({ size: [stack.width, stack.length], roundRadius: 7.99999, segments: 64 })
    );
    const placed = jscad.transforms.translate([stack.x, stack.y, stack.z + 0.1], token);
    expect(Math.abs(jscad.measurements.measureVolume(jscad.booleans.intersect(capsule, placed)))).toBeLessThan(0.001);
  });

  it('carries the radius into previews for both loading orientations and handles zero radius', () => {
    const shape = {
      id: 'rounded',
      name: 'Rounded',
      baseShape: 'roundedRectangle' as const,
      width: 20,
      length: 30,
      thickness: 2,
      cornerRadius: 3
    };
    const params = {
      ...defaultParams,
      topLoadedStacks: [],
      edgeLoadedStacks: [
        [shape.id, 4, 'lengthwise'],
        [shape.id, 4, 'crosswise']
      ] as EdgeLoadedStackDef[]
    };
    expect(getCounterPositions(params, [shape]).map((stack) => stack.cornerRadius)).toEqual([3, 3]);
    const flat = {
      ...params,
      edgeLoadedStacks: [],
      topLoadedStacks: [[shape.id, 4] as [string, number]],
      clearance: 0
    };
    const body = createCounterTray(flat, [{ ...shape, cornerRadius: 0 }], undefined, undefined, undefined, false);
    expect(jscad.measurements.measureVolume(body)).toBeGreaterThan(0);
  });
});

const counterShapes = [
  {
    id: 'shape-square',
    name: 'Square',
    baseShape: 'square' as const,
    width: 20,
    length: 20,
    thickness: 2
  }
];

describe('counter tray defaults', () => {
  it('uses a 1mm rim by default', () => {
    expect(defaultParams.rimHeight).toBe(1);
  });

  it('applies edge-loaded thickness clearance once for the full stack in preview positions', () => {
    const params = {
      ...defaultParams,
      topLoadedStacks: [],
      edgeLoadedStacks: [['shape-square', 5, 'lengthwise'] as EdgeLoadedStackDef]
    };

    const [stack] = getCounterPositions(params, counterShapes);

    expect(stack.slotWidth).toBeCloseTo(10.6, 5);
  });

  it('keeps counter tray dimensions aligned with the shared edge-loaded span rule', () => {
    const singleTokenParams = {
      ...defaultParams,
      topLoadedStacks: [],
      edgeLoadedStacks: [['shape-square', 1, 'lengthwise'] as EdgeLoadedStackDef]
    };
    const fiveTokenParams = {
      ...defaultParams,
      topLoadedStacks: [],
      edgeLoadedStacks: [['shape-square', 5, 'lengthwise'] as EdgeLoadedStackDef]
    };

    const singleTokenDimensions = getCounterTrayDimensions(singleTokenParams, counterShapes);
    const fiveTokenDimensions = getCounterTrayDimensions(fiveTokenParams, counterShapes);

    expect(fiveTokenDimensions.width - singleTokenDimensions.width).toBeCloseTo(8, 5);
  });
});
