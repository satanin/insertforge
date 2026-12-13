import { splitRegion } from '$lib/layout/partition';
import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import { createCustomBasicPart, resolveCustomBasic3d } from './kallaxCustomBasic3d';
import {
  createCustomDesigner,
  enterInterior,
  parseCustomDesigner,
  reflowInteriors,
  replaceLevelLayout,
  resizeCustomDesigner,
  setCompartmentDividerHeight,
  setCompartmentDividerMode,
  setCustomPrintVolume,
  setDrawerFrontMode,
  type KallaxCustomDesigner
} from './kallaxCustomDesigner';
import { createCustomManufacturing } from './kallaxCustomManufacturing';
import { planRemovableDividers } from './kallaxCustomRemovablePlan';

const volume = (g: Parameters<typeof jscad.measurements.measureVolume>[0]) =>
  Math.abs(jscad.measurements.measureVolume(g));
function split(data: KallaxCustomDesigner, id: string, axis: 'x' | 'y', a: string, b: string, ratio = 0.5) {
  const level = data.interiors!.levels.find((l) => l.id === 'cells')!;
  const result = splitRegion(level.layout, {
    regionId: id,
    axis,
    ratio,
    gap: 0,
    firstId: a,
    secondId: b,
    separatorId: `${id}-cut`
  });
  if (!result.ok) throw new Error('Bad fixture');
  return replaceLevelLayout(data, 'cells', result.layout);
}
function fixture(kind: 'single' | 'T' | 'cross' | 'staggered' = 'single') {
  let data = enterInterior(
    { ...resizeCustomDesigner(createCustomDesigner(), 120, 90), depth: 110 },
    null,
    'shell-1',
    'drawers'
  );
  data = enterInterior(data, 'drawers', 'drawers-region', 'cells');
  data = split(data, 'cells-region', 'x', 'left', 'right');
  if (kind !== 'single') data = split(data, 'left', 'y', 'left-top', 'left-bottom', kind === 'staggered' ? 0.4 : 0.5);
  if (kind === 'cross' || kind === 'staggered')
    data = split(data, 'right', 'y', 'right-top', 'right-bottom', kind === 'staggered' ? 0.6 : 0.5);
  return setCompartmentDividerHeight(data, 'cells', 20);
}
describe('removable compartment dividers', () => {
  it('keeps floor/front backing and opens wall grooves above short inserts for vertical access', () => {
    const parts=resolveCustomBasic3d(setCompartmentDividerMode(fixture(),'cells','removable'));
    const drawer=parts.find((p) => p.kind==='drawer')!, panel=parts.find((p) => p.kind==='divider')!;
    const body=createCustomBasicPart(drawer), c=drawer.cavities[0];
    const x=panel.outer.x+panel.outer.width/2, y=c.y+c.depth/2;
    const probe=(y:number,z:number) => jscad.primitives.cuboid({size:[.2,.2,.2],center:[x,y,z]});
    expect(volume(jscad.booleans.intersect(body,probe(y,c.z-1.1)))).toBeCloseTo(.008,6);
    expect(volume(jscad.booleans.intersect(body,probe(y,c.z-.4)))).toBeLessThan(1e-5);
    expect(volume(jscad.booleans.intersect(body,probe(drawer.outer.y+.6,c.z+30)))).toBeCloseTo(.008,6);
    expect(volume(jscad.booleans.intersect(body,probe(c.y-.4,c.z+30)))).toBeLessThan(1e-5);
  });
  it('rejects adjacent parallel channels that would leave a thin wall strip', () => {
    const data=split(fixture(),'right','x','narrow','rest',.04);
    expect(() => setCompartmentDividerMode(data,'cells','removable')).toThrow('Parallel divider slots');
  });
  it.each([
    ['single', 1],
    ['T', 2],
    ['cross', 2],
    ['staggered', 3]
  ] as const)('builds %s strips without consuming useful cells or colliding', (kind, count) => {
    const original = fixture(kind),
      before = JSON.stringify(original),
      data = setCompartmentDividerMode(original, 'cells', 'removable');
    const parts = resolveCustomBasic3d(data),
      panels = parts.filter((p) => p.kind === 'divider');
    expect(panels).toHaveLength(count);
    expect(data.interiors!.levels.find((l) => l.id === 'cells')!.layout).toEqual(
      original.interiors!.levels.find((l) => l.id === 'cells')!.layout
    );
    const body = createCustomBasicPart(parts.find((p) => p.kind === 'drawer')!);
    const old = resolveCustomBasic3d(original).find((p) => p.kind === 'drawer')!;
    const assembled = panels.map(createCustomBasicPart);
    for (const [i, g] of assembled.entries()) {
      expect(volume(jscad.booleans.intersect(body, g))).toBeLessThan(1e-4);
      for (const other of assembled.slice(i + 1)) expect(volume(jscad.booleans.intersect(g, other))).toBeLessThan(1e-4);
      for (const c of old.cavities) {
        const probe = jscad.primitives.cuboid({
          size: [c.width, c.depth, c.height],
          center: [c.x + c.width / 2, c.y + c.depth / 2, c.z + c.height / 2]
        });
        expect(volume(jscad.booleans.intersect(g, probe))).toBeLessThan(1e-4);
      }
    }
    expect(JSON.stringify(original)).toBe(before);
    expect(
      volume(
        createCustomBasicPart(
          resolveCustomBasic3d(setCompartmentDividerMode(data, 'cells', 'fixed')).find((p) => p.kind === 'drawer')!
        )
      )
    ).toBeCloseTo(volume(createCustomBasicPart(old)), 4);
  });
  it.each(['T', 'cross', 'staggered'] as const)(
    'permits top insertion in the stated order for %s with short inserts and full-height walls',
    (kind) => {
      const parts = resolveCustomBasic3d(setCompartmentDividerMode(fixture(kind), 'cells', 'removable'));
      const body = createCustomBasicPart(parts.find((p) => p.kind === 'drawer')!);
      const installed: (typeof body)[] = [];
      for (const panel of parts.filter((p) => p.kind === 'divider')) {
        const shape = createCustomBasicPart(panel);
        for (const lift of [100, 70, 50, 30, 15, 7, 2, 0]) {
          const moved = jscad.transforms.translate([0, 0, lift], shape);
          expect(volume(jscad.booleans.intersect(moved, body)), `${kind} panel/body at ${lift}`).toBeLessThan(1e-4);
          for (const previous of installed)
            expect(volume(jscad.booleans.intersect(moved, previous)), `${kind} panel/panel at ${lift}`).toBeLessThan(
              1e-4
            );
        }
        installed.push(shape);
      }
    }
  );
  it('requires sufficient backing/thickness/height and rejects incompatible finger openings', () => {
    const original = fixture(),
      before = JSON.stringify(original);
    expect(() =>
      setCompartmentDividerMode(setCompartmentDividerHeight(original, 'cells', 2), 'cells', 'removable')
    ).toThrow('height 6');
    expect(() =>
      setCompartmentDividerMode(setDrawerFrontMode(original, 'finger-opening'), 'cells', 'removable')
    ).toThrow('finger opening');
    const data = setCompartmentDividerMode(original, 'cells', 'removable');
    expect(() => parseCustomDesigner({ ...data, version: 7 })).toThrow('version 8');
    expect(() =>
      reflowInteriors({
        ...data,
        interiors: { ...data.interiors!, options: { ...data.interiors!.options, drawerFloor: 1.6 } }
      })
    ).toThrow('walls/floor 2');
    expect(JSON.stringify(original)).toBe(before);
    expect(parseCustomDesigner(JSON.parse(JSON.stringify(data)))).toEqual(data);
    expect(setDrawerFrontMode(data, 'integrated-pull').version).toBe(8);
    expect(setCompartmentDividerHeight(data, 'cells', 15).version).toBe(8);
  });
  it('rejects short strips rather than leaving weak slots', () => {
    let data = fixture();
    const level = data.interiors!.levels.find((l) => l.id === 'cells')!;
    const layout = { ...level.layout, regions: level.layout.regions.map((r) => ({ ...r })) };
    expect(planRemovableDividers(layout, 2)).toHaveLength(1);
    data = split(data, 'left', 'y', 'short-a', 'short-b', 0.02);
    expect(() => setCompartmentDividerMode(data, 'cells', 'removable')).toThrow();
  });
  it('packs separate inserts flat and keeps the original use geometry', () => {
    const data = setCustomPrintVolume(setCompartmentDividerMode(fixture('cross'), 'cells', 'removable'), {
      bedWidth: 256,
      bedDepth: 256,
      buildHeight: 250,
      margin: 5
    });
    const model = createCustomManufacturing(data),
      inserts = model.pieces.filter((p) => p.kind === 'divider');
    expect(inserts).toHaveLength(2);
    expect(model.pieces.every((p) => p.fits)).toBe(true);
    for (const piece of inserts) {
      expect(piece.size[2]).toBeCloseTo(1.6, 5);
      expect(jscad.measurements.measureBoundingBox(piece.geometry)[0][2]).toBeCloseTo(0, 5);
      expect(
        jscad.measurements.measureBoundingBox(piece.useGeometry)[1][2] -
          jscad.measurements.measureBoundingBox(piece.useGeometry)[0][2]
      ).toBeGreaterThan(20);
    }
  });
  it('keeps long inserts whole and warns rather than splitting thin panels unsafely', () => {
    let data = setCompartmentDividerMode(fixture(), 'cells', 'removable');
    data = reflowInteriors({ ...data, depth: 390 });
    const model = createCustomManufacturing(
      setCustomPrintVolume(data, { bedWidth: 256, bedDepth: 256, buildHeight: 250, margin: 5 })
    );
    expect(model.pieces.filter((p) => p.kind === 'divider')).toHaveLength(1);
    expect(model.pieces.find((p) => p.kind === 'divider')!.fits).toBe(false);
    expect(model.warnings.join(' ')).toContain('segmentation is not available');
  });
});
