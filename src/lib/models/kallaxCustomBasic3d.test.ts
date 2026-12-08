import { splitRegion, usefulRect } from '$lib/layout/partition';
import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import { createCustomBasicPart, resolveCustomBasic3d } from './kallaxCustomBasic3d';
import {
  createCustomDesigner,
  enterInterior,
  reflowInteriors,
  replaceLevelLayout,
  setIndividualOption
} from './kallaxCustomDesigner';

const volume = jscad.measurements.measureVolume;
function divided(axis: 'x' | 'y') {
  let data = enterInterior(createCustomDesigner(), null, 'shell-1', 'drawers');
  const level = data.interiors!.levels[0];
  const result = splitRegion(level.layout, {
    regionId: level.layout.regions[0].id,
    axis,
    gap: 0,
    firstId: 'a',
    secondId: 'b',
    separatorId: 's'
  });
  if (!result.ok) throw new Error('Invalid fixture');
  return replaceLevelLayout(data, 'drawers', result.layout);
}
describe('basic Custom Designer use geometry', () => {
  it('creates a default drawer and complete shell back without changing v1', () => {
    const data = createCustomDesigner(),
      before = JSON.stringify(data);
    const parts = resolveCustomBasic3d(data);
    expect(parts.map((p) => p.kind)).toEqual(['shell', 'drawer']);
    expect(parts[0].cavities[0].depth).toBeCloseTo(data.depth - data.wallThickness);
    const shell = createCustomBasicPart(parts[0]);
    const inner = usefulRect(data.layout.regions[0]);
    expect(volume(shell)).toBeCloseTo(
      data.layout.width * data.layout.height * data.depth -
        inner.width * inner.height * (data.depth - data.wallThickness),
      4
    );
    expect(JSON.stringify(data)).toBe(before);
    const edited = enterInterior(data, null, 'shell-1', 'explicit');
    const shapes = (parts: ReturnType<typeof resolveCustomBasic3d>) =>
      parts.map(({ kind, outer, cavities }) => ({ kind, outer, cavities }));
    expect(shapes(resolveCustomBasic3d(edited))).toEqual(shapes(parts));
  });
  it.each(['x', 'y'] as const)('preserves useful space, clearances and full-depth support on %s splits', (axis) => {
    let data = divided(axis);
    data = setIndividualOption(data, 'drawers', 'a', 'drawerWall', 3);
    data = setIndividualOption(data, 'drawers', 'a', 'drawerFloor', 2.5);
    const parts = resolveCustomBasic3d(data),
      shell = parts[0];
    expect(parts).toHaveLength(3);
    const shellGeometry = createCustomBasicPart(shell);
    for (const [index, drawer] of parts.slice(1).entries()) {
      const region = data.interiors!.levels[0].layout.regions[index];
      const useful = usefulRect(region),
        cavity = drawer.cavities[0];
      expect(cavity.width).toBeCloseTo(useful.width);
      expect(cavity.height).toBeCloseTo(useful.height);
      expect(cavity.z).toBeCloseTo(data.layout.height - data.wallThickness - useful.y - useful.height);
      expect(drawer.outer.z - shell.cavities[index].z).toBeCloseTo(data.interiors!.options.clearance);
      expect(volume(createCustomBasicPart(drawer))).toBeCloseTo(
        drawer.outer.width * drawer.outer.depth * drawer.outer.height - cavity.width * cavity.depth * cavity.height,
        4
      );
      expect(cavity.depth).toBeCloseTo(data.depth - data.wallThickness - 1 - 2 * (index ? 2 : 3));
      expect(volume(jscad.booleans.intersect(shellGeometry, createCustomBasicPart(drawer)))).toBeCloseTo(0, 5);
    }
    expect(
      volume(jscad.booleans.intersect(createCustomBasicPart(parts[1]), createCustomBasicPart(parts[2])))
    ).toBeCloseTo(0, 5);
    const [a, b] = shell.cavities;
    expect(axis === 'x' ? b.x - a.x - a.width : a.z - b.z - b.height).toBeCloseTo(
      data.interiors!.options.shelfThickness
    );
  });
  it('keeps an open space empty and omits compartment solids in the basic stage', () => {
    let data = divided('x');
    data = enterInterior(data, 'drawers', 'a', 'compartments');
    data.interiors!.levels[0].openIds = ['b'];
    data = reflowInteriors(data);
    const parts = resolveCustomBasic3d(data);
    expect(parts.map((p) => p.kind)).toEqual(['shell', 'drawer']);
    const plan = data.interiors!.levels.find((l) => l.kind === 'compartments')!.layout;
    expect(parts[1].cavities[0].width).toBeCloseTo(plan.width);
    expect(parts[1].cavities[0].depth).toBeCloseTo(plan.height);
  });
  it('keeps neighbouring shells independent and uses each shell wall override', () => {
    let data = createCustomDesigner();
    const split = splitRegion(data.layout, {
      regionId: 'shell-1',
      axis: 'x',
      gap: 0,
      firstId: 'left',
      secondId: 'right',
      separatorId: 's'
    });
    if (!split.ok) throw new Error('Invalid fixture');
    data = replaceLevelLayout(data, null, split.layout);
    data = setIndividualOption(data, null, 'left', 'wallThickness', 5);
    const parts = resolveCustomBasic3d(data);
    expect(parts.filter((p) => p.kind === 'drawer')).toHaveLength(2);
    const [left, right] = parts.filter((p) => p.kind === 'shell');
    expect(left.cavities[0].x - left.outer.x).toBeCloseTo(5);
    expect(right.cavities[0].x - right.outer.x).toBeCloseTo(data.wallThickness);
    expect(left.cavities[0].depth).toBeCloseTo(data.depth - 5);
    expect(left.outer.x + left.outer.width).toBeCloseTo(right.outer.x);
    expect(volume(jscad.booleans.intersect(createCustomBasicPart(left), createCustomBasicPart(right)))).toBeCloseTo(
      0,
      5
    );
  });
  it('rejects unusable depth instead of silently resizing or building invalid solids', () => {
    const data = divided('x');
    expect(() => resolveCustomBasic3d({ ...data, depth: 4 })).toThrow('positive useful space');
    expect(() => resolveCustomBasic3d({ ...createCustomDesigner(), depth: 1 })).toThrow('complete back wall');
  });
});
