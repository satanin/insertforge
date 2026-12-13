import { splitRegion } from '$lib/layout/partition';
import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import { createCustomBasicPart, resolveCustomBasic3d } from './kallaxCustomBasic3d';
import {
  createCustomDesigner,
  deleteShell,
  effectiveDrawerFrontMode,
  enterInterior,
  inheritIndividualOptions,
  parseCustomDesigner,
  removeInterior,
  replaceLevelLayout,
  resizeCustomDesigner,
  setCompartmentDividerMode,
  setCompatibleDrawerFrontMode,
  setCustomPrintVolume,
  setDrawerFrontMode,
  setShellEmpty
} from './kallaxCustomDesigner';
import { createCustomManufacturing } from './kallaxCustomManufacturing';
const volume = (g: Parameters<typeof jscad.measurements.measureVolume>[0]) =>
  Math.abs(jscad.measurements.measureVolume(g));
function fixture() {
  return { ...resizeCustomDesigner(createCustomDesigner(), 100, 80), depth: 80 };
}
function drawer(data = fixture()) {
  return resolveCustomBasic3d(data).find((p) => p.kind === 'drawer')!;
}
describe('integrated drawer fronts', () => {
  it('opens the upper edge for fingers while retaining side corners, lower front and the original envelope', () => {
    const data = setDrawerFrontMode(fixture(), 'top-notch');
    expect(data.version).toBe(9);
    const withDrawers = enterInterior(data, null, 'shell-1', 'notch-drawers');
    const withCompartments = enterInterior(withDrawers, 'notch-drawers', 'notch-drawers-region', 'notch-cells');
    expect(setCompartmentDividerMode(withCompartments, 'notch-cells', 'removable').version).toBe(9);
    expect(() => parseCustomDesigner({ ...data, version: 8 })).toThrow('version 9');
    expect(parseCustomDesigner(JSON.parse(JSON.stringify(data)))).toEqual(data);
    const part = drawer(data),
      plain = drawer(fixture()),
      body = createCustomBasicPart(part);
    expect(part.outer).toEqual(plain.outer);
    expect(part.cavities).toEqual(plain.cavities);
    const b = part.outer,
      cx = b.x + b.width / 2,
      top = b.z + b.height;
    const probe = (x: number, z: number) =>
      volume(
        jscad.booleans.intersect(
          body,
          jscad.primitives.cuboid({ size: [1, 1, 1], center: [cx + x, b.y + part.front!.wall / 2, top + z] })
        )
      );
    expect(probe(0, -1)).toBeLessThan(1e-5);
    expect(probe(0, -13)).toBeLessThan(1e-5);
    expect(probe(0, -16)).toBeCloseTo(1, 5);
    expect(probe(25, -1)).toBeCloseTo(1, 5);
    expect(jscad.measurements.measureBoundingBox(body)).toEqual(
      jscad.measurements.measureBoundingBox(createCustomBasicPart(plain))
    );
  });
  it('applies a default atomically with plain exceptions for small implicit drawers and preserves custom choices', () => {
    let data = resizeCustomDesigner(createCustomDesigner(), 200, 100);
    const split = splitRegion(data.layout, {
      regionId: 'shell-1',
      axis: 'x',
      gap: 0,
      ratio: 0.25,
      firstId: 'small',
      secondId: 'large',
      separatorId: 'cut'
    });
    if (!split.ok) throw new Error('Bad fixture');
    data = replaceLevelLayout(data, null, split.layout);
    const before = JSON.stringify(data);
    const result = setCompatibleDrawerFrontMode(data, 'finger-opening');
    expect(JSON.stringify(data)).toBe(before);
    expect(result.skipped).toEqual(['Shell 1 · Drawer 1']);
    expect(result.designer.drawerFronts!.defaultMode).toBe('finger-opening');
    expect(result.designer.drawerFronts!.overrides).toHaveLength(1);
    expect(result.designer.drawerFronts!.overrides[0].mode).toBe('plain');
    expect(result.designer.interiors!.levels).toHaveLength(1);
    expect(parseCustomDesigner(JSON.parse(JSON.stringify(result.designer)))).toEqual(result.designer);
    expect(resolveCustomBasic3d(result.designer).filter((p) => p.kind === 'drawer')).toHaveLength(2);
    const repeated = setCompatibleDrawerFrontMode(result.designer, 'integrated-pull');
    expect(repeated.designer.drawerFronts!.overrides).toEqual(result.designer.drawerFronts!.overrides);
  });
  it('removes front exceptions owned by a deleted shell without affecting surviving drawers', () => {
    let data = createCustomDesigner();
    const split = splitRegion(data.layout, {
      regionId: 'shell-1',
      axis: 'x',
      gap: 0,
      firstId: 'left',
      secondId: 'right',
      separatorId: 'cut'
    });
    if (!split.ok) throw new Error('Bad fixture');
    data = enterInterior(replaceLevelLayout(data, null, split.layout), null, 'left', 'drawers');
    data = setDrawerFrontMode(data, 'integrated-pull', { levelId: 'drawers', regionId: 'drawers-region' });
    const next = deleteShell(data, 'left');
    expect(next.drawerFronts!.overrides).toEqual([]);
    expect(resolveCustomBasic3d(next).find((p) => p.kind === 'drawer')!.front).toBeUndefined();
  });
  it.each(['integrated-pull', 'finger-opening'] as const)(
    'supports the complete 335 mm layout with %s and configured cuts',
    (mode) => {
      const data = setCustomPrintVolume(setDrawerFrontMode(createCustomDesigner(), mode), {
        bedWidth: 256,
        bedDepth: 256,
        buildHeight: 250,
        margin: 5
      });
      const model = createCustomManufacturing(data);
      expect(
        model.pieces.every((p) => p.fits),
        JSON.stringify(model.warnings)
      ).toBe(true);
      expect(
        model.sources.every((s) => !s.warning),
        JSON.stringify(model.sources)
      ).toBe(true);
    }
  );
  it('keeps historical drawers identical until an explicit front choice', () => {
    const data = fixture(),
      before = JSON.stringify(data);
    const plain = setDrawerFrontMode(data, 'plain');
    expect(plain.version).toBe(6);
    expect(volume(createCustomBasicPart(drawer(plain)))).toBeCloseTo(volume(createCustomBasicPart(drawer(data))), 6);
    expect(JSON.stringify(data)).toBe(before);
  });
  it('adds a continuous external pull without changing the content, support face or shell', () => {
    const original = fixture(),
      data = setDrawerFrontMode(original, 'integrated-pull');
    const plain = drawer(original),
      part = drawer(data);
    expect(part.outer).toEqual(plain.outer);
    expect(part.cavities).toEqual(plain.cavities);
    const body = createCustomBasicPart(part),
      originalBody = createCustomBasicPart(plain);
    const [low, high] = jscad.measurements.measureBoundingBox(body);
    expect(low[1]).toBeCloseTo(part.outer.y - 12, 6);
    expect(low[2]).toBeCloseTo(part.outer.z, 6);
    expect(high[2]).toBeCloseTo(part.outer.z + part.outer.height, 6);
    expect(volume(jscad.booleans.subtract(originalBody, body))).toBeLessThan(1e-5);
    expect(volume(body)).toBeGreaterThan(volume(originalBody));
    const cx = part.outer.x + part.outer.width / 2,
      cz = part.outer.z + part.outer.height / 2;
    const probeVolume = (x: number, y: number, z: number) =>
      volume(
        jscad.booleans.intersect(
          body,
          jscad.primitives.cuboid({ size: [1, 1, 1], center: [cx + x, part.outer.y + y, cz + z] })
        )
      );
    // The finger enters from above; the outer lip, side cheeks and floor stay solid.
    expect(probeVolume(0, -6, 5)).toBeLessThan(1e-5);
    expect(probeVolume(0, -6, 9)).toBeLessThan(1e-5);
    expect(probeVolume(0, -11, 5)).toBeCloseTo(1, 5);
    expect(probeVolume(16, -6, 5)).toBeCloseTo(1, 5);
    expect(probeVolume(0, -6, 1)).toBeCloseTo(1, 5);
    expect(probeVolume(18, -6, 5)).toBeLessThan(1e-5);
    for (const cavity of part.cavities) {
      const probe = jscad.primitives.cuboid({
        size: [cavity.width, cavity.depth, cavity.height],
        center: [cavity.x + cavity.width / 2, cavity.y + cavity.depth / 2, cavity.z + cavity.height / 2]
      });
      expect(volume(jscad.booleans.intersect(body, probe))).toBeLessThan(1e-5);
    }
    const a = resolveCustomBasic3d(original).find((p) => p.kind === 'shell')!,
      b = resolveCustomBasic3d(data).find((p) => p.kind === 'shell')!;
    expect(b).toEqual(a);
  });
  it('cuts a through finger opening while keeping the upper bridge, floor and side attachments', () => {
    const part = drawer(setDrawerFrontMode(fixture(), 'finger-opening'));
    const body = createCustomBasicPart(part),
      b = part.outer;
    const probe = (z: number) => jscad.primitives.cuboid({ size: [2, 1, 2], center: [b.x + b.width / 2, b.y + 1, z] });
    expect(volume(jscad.booleans.intersect(body, probe(b.z + b.height / 2)))).toBeLessThan(1e-5);
    expect(volume(jscad.booleans.intersect(body, probe(b.z + b.height - 2)))).toBeCloseTo(4, 5);
    expect(volume(body)).toBeLessThan(volume(createCustomBasicPart(drawer(fixture()))));
    expect(part.cavities).toEqual(drawer(fixture()).cavities);
  });
  it('persists defaults/overrides through split, rejects mixed merges and cleans removed interiors', () => {
    let data = enterInterior(setDrawerFrontMode(fixture(), 'finger-opening'), null, 'shell-1', 'drawers');
    data = setDrawerFrontMode(data, 'integrated-pull', { levelId: 'drawers', regionId: 'drawers-region' });
    const level = data.interiors!.levels[0];
    const split = splitRegion(level.layout, {
      regionId: 'drawers-region',
      axis: 'y',
      gap: 0,
      firstId: 'upper',
      secondId: 'lower',
      separatorId: 'cut'
    });
    if (!split.ok) throw new Error('Bad fixture');
    data = replaceLevelLayout(
      inheritIndividualOptions(data, 'drawers', ['drawers-region'], ['upper', 'lower']),
      'drawers',
      split.layout
    );
    expect(effectiveDrawerFrontMode(data, 'drawers', 'upper')).toBe('integrated-pull');
    expect(effectiveDrawerFrontMode(data, 'drawers', 'lower')).toBe('integrated-pull');
    data = setDrawerFrontMode(data, undefined, { levelId: 'drawers', regionId: 'lower' });
    expect(effectiveDrawerFrontMode(data, 'drawers', 'lower')).toBe('finger-opening');
    expect(() => inheritIndividualOptions(data, 'drawers', ['upper', 'lower'], ['merged'])).toThrow(
      'Match drawer fronts'
    );
    expect(parseCustomDesigner(JSON.parse(JSON.stringify(data)))).toEqual(data);
    expect(removeInterior(data, 'drawers').drawerFronts!.overrides).toEqual([]);
    expect(setShellEmpty(data, 'shell-1', true).version).toBe(6);
    expect(setCustomPrintVolume(data).drawerFronts).toEqual(data.drawerFronts);
  });
  it('rejects undersized fronts, thin walls and malformed/legacy settings without changing the project', () => {
    const small = resizeCustomDesigner(createCustomDesigner(), 50, 25),
      before = JSON.stringify(small);
    expect(() => setDrawerFrontMode(small, 'finger-opening')).toThrow('at least 58');
    expect(JSON.stringify(small)).toBe(before);
    const data = setDrawerFrontMode(fixture(), 'integrated-pull');
    expect(() => resizeCustomDesigner(data, 50, 25)).toThrow('at least');
    expect(() => parseCustomDesigner({ ...data, version: 5 })).toThrow('version 6');
    expect(() => parseCustomDesigner({ ...data, drawerFronts: { defaultMode: 'invalid', overrides: [] } })).toThrow();
    expect(() =>
      parseCustomDesigner({
        ...data,
        drawerFronts: { defaultMode: 'plain', overrides: [{ levelId: 'missing', regionId: 'missing', mode: 'plain' }] }
      })
    ).toThrow('missing drawer');
    expect(() =>
      parseCustomDesigner({
        ...data,
        interiors: { ...data.interiors!, options: { ...data.interiors!.options, drawerWall: 1 } }
      })
    ).toThrow('walls 2');
  });
  it('retains the pull when calculating manufacturing cuts and printer bounds', () => {
    const data = setCustomPrintVolume(
      setDrawerFrontMode(resizeCustomDesigner(createCustomDesigner(), 160, 117), 'integrated-pull'),
      { bedWidth: 256, bedDepth: 256, buildHeight: 250, margin: 5 }
    );
    const model = createCustomManufacturing(data);
    expect(
      model.pieces.every((p) => p.fits),
      JSON.stringify(model.warnings)
    ).toBe(true);
    expect(
      model.sources.every((s) => !s.warning),
      JSON.stringify(model.sources)
    ).toBe(true);
    const geometry = model.pieces.filter((p) => p.kind === 'drawer').map((p) => p.useGeometry);
    expect(Math.min(...geometry.map((g) => jscad.measurements.measureBoundingBox(g)[0][1]))).toBeCloseTo(-11.5, 4);
  });
});
