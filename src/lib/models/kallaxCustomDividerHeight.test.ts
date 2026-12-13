import { splitRegion } from '$lib/layout/partition';
import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import { createCustomBasicPart, resolveCustomBasic3d } from './kallaxCustomBasic3d';
import {
  compartmentUsefulHeight,
  createCustomDesigner,
  enterInterior,
  parseCustomDesigner,
  replaceLevelLayout,
  resizeCustomDesigner,
  setCompartmentDividerHeight,
  setCustomPrintVolume,
  setDrawerFrontMode,
  setShellEmpty
} from './kallaxCustomDesigner';
import { createCustomManufacturing } from './kallaxCustomManufacturing';
function fixture(width = 100, height = 80) {
  let data = enterInterior(resizeCustomDesigner(createCustomDesigner(), width, height), null, 'shell-1', 'drawers');
  data = enterInterior(data, 'drawers', 'drawers-region', 'cells');
  const level = data.interiors!.levels.find((l) => l.id === 'cells')!;
  const split = splitRegion(level.layout, {
    regionId: 'cells-region',
    axis: 'x',
    gap: 0,
    firstId: 'left',
    secondId: 'right',
    separatorId: 'cut'
  });
  if (!split.ok) throw new Error('Bad fixture');
  return replaceLevelLayout(data, 'cells', split.layout);
}
const volume = (g: Parameters<typeof jscad.measurements.measureVolume>[0]) =>
  Math.abs(jscad.measurements.measureVolume(g));
const drawer = (data: ReturnType<typeof fixture>) => resolveCustomBasic3d(data).find((p) => p.kind === 'drawer')!;
describe('fixed divider height', () => {
  it('lowers only the internal divider, leaving the body, floor, walls and 2D compartments intact', () => {
    const data = fixture(),
      before = JSON.stringify(data),
      next = setCompartmentDividerHeight(data, 'cells', 20);
    const original = drawer(data),
      part = drawer(next);
    expect(part.outer).toEqual(original.outer);
    expect(part.cavities).toEqual(original.cavities);
    expect(next.interiors!.levels.find((l) => l.id === 'cells')!.layout).toEqual(
      data.interiors!.levels.find((l) => l.id === 'cells')!.layout
    );
    const full = createCustomBasicPart(original),
      short = createCustomBasicPart(part),
      c = part.cavities[0];
    const x = c.x + c.width + 1,
      y = c.y + c.depth / 2;
    const probe = (x: number, z: number) => jscad.primitives.cuboid({ size: [0.5, 2, 0.5], center: [x, y, z] });
    expect(volume(jscad.booleans.intersect(short, probe(x, c.z + 10)))).toBeCloseTo(0.5, 5);
    expect(volume(jscad.booleans.intersect(short, probe(x, c.z + 21)))).toBeLessThan(1e-5);
    expect(volume(jscad.booleans.intersect(full, probe(x, c.z + 21)))).toBeCloseTo(0.5, 5);
    expect(volume(jscad.booleans.intersect(short, probe(part.outer.x + 1, c.z + 21)))).toBeCloseTo(0.5, 5);
    expect(volume(jscad.booleans.subtract(short, full))).toBeLessThan(1e-5);
    expect(volume(full)).toBeGreaterThan(volume(short));
    expect(JSON.stringify(data)).toBe(before);
    expect(volume(createCustomBasicPart(drawer(setCompartmentDividerHeight(next, 'cells'))))).toBeCloseTo(
      volume(full),
      5
    );
  });
  it('keeps millimetres fixed on parent expansion and rejects shrinking below them', () => {
    const data = setCompartmentDividerHeight(fixture(), 'cells', 30);
    expect(resizeCustomDesigner(data, 100, 120).interiors!.levels.find((l) => l.id === 'cells')!.dividerHeight).toBe(
      30
    );
    expect(() => resizeCustomDesigner(data, 100, 25)).toThrow('Divider height');
    const full = setCompartmentDividerHeight(data, 'cells');
    expect(compartmentUsefulHeight(resizeCustomDesigner(full, 100, 120), 'cells')).toBeGreaterThan(
      compartmentUsefulHeight(full, 'cells')
    );
  });
  it('roundtrips v7 and retains height through front, print and shell-presence changes', () => {
    const data = setCompartmentDividerHeight(fixture(), 'cells', 20);
    expect(data.version).toBe(7);
    expect(parseCustomDesigner(JSON.parse(JSON.stringify(data)))).toEqual(data);
    for (const edited of [
      setDrawerFrontMode(data, 'finger-opening'),
      setCustomPrintVolume(data),
      setShellEmpty(data, 'shell-1', true)
    ]) {
      expect(edited.version).toBe(7);
      expect(edited.interiors!.levels.find((l) => l.id === 'cells')!.dividerHeight).toBe(20);
    }
    expect(() => parseCustomDesigner({ ...data, version: 6 })).toThrow('version 7');
  });
  it('rejects invalid values and non-compartment targets without mutating the document', () => {
    const data = fixture(),
      before = JSON.stringify(data),
      max = compartmentUsefulHeight(data, 'cells');
    for (const height of [-1, 0, 1.99, max + 1, NaN, Infinity])
      expect(() => setCompartmentDividerHeight(data, 'cells', height)).toThrow();
    expect(() => setCompartmentDividerHeight(data, 'drawers', 20)).toThrow('compartment');
    expect(() => setCompartmentDividerHeight(data, 'missing', 20)).toThrow();
    expect(JSON.stringify(data)).toBe(before);
  });
  it('uses the shortened solid for manufacturing with supported section keys', () => {
    const data = setCustomPrintVolume(setCompartmentDividerHeight(fixture(335, 335), 'cells', 20), {
      bedWidth: 256,
      bedDepth: 256,
      buildHeight: 250,
      margin: 5
    });
    const result = createCustomManufacturing(data);
    expect(
      result.pieces.every((p) => p.fits),
      JSON.stringify(result.warnings)
    ).toBe(true);
    expect(
      result.sources.every((s) => !s.warning),
      JSON.stringify(result.sources)
    ).toBe(true);
  });
});
