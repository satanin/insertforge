// @vitest-environment node
import { beforeAll, expect, it } from 'vitest';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import jscad from '@jscad/modeling';
import { originalGameMatTubeDefaults, recoveredGameMatTubeDefaults, planOriginalGameMatTube } from './gameMatTubeOriginal';
import { parseGameMatTube, layoutGameMatTubePrint } from './gameMatTube';
import { originalTubeJscadPart, originalLabelJscad } from './gameMatTubeJscad';
import { originalStlGeometry, renderOriginalTubeModule } from './gameMatTubeOpenScad';
import { compareTubeSurfaces } from './gameMatTube/surfaceComparison';

let wasm: Uint8Array<ArrayBuffer>;
beforeAll(async () => {
  const require = createRequire(import.meta.url);
  wasm = new Uint8Array(await readFile(join(dirname(require.resolve('@lofcz/openscad-wasm/package.json')), 'openscad.wasm')));
});
const initOptions = { instantiateWasm(imports: WebAssembly.Imports, receive: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void) {
  WebAssembly.instantiate(wasm, imports).then(result => receive(result.instance, result.module)); return {};
} };

it.each([
  { name: 'printed-base', index: 0 },
  { name: 'printed-middle', index: 1 },
  { name: 'printed-cap', index: 2 },
  { name: 'frame-without-pattern', index: 2, surfacePattern: false },
  { name: 'no-snap', index: 2, labelSnapEnabled: false },
  { name: 'thin-wall', index: 0, wall: 2.5, labelEnabled: false, surfacePattern: false }
])('matches recovered source in both directions: $name', async test => {
  const { name, index, ...changes } = test;
  const p = { ...recoveredGameMatTubeDefaults, matLength: 610, matDiameter: 62, ...changes };
  const native = await originalTubeJscadPart(p, index);
  const { bytes } = await renderOriginalTubeModule(p, `part_by_index(${index})`, initOptions);
  const reference = originalStlGeometry(bytes);
  const distance = compareTubeSurfaces(native, reference, 5000);
  await writeFile(`/tmp/insertforge-recovered-${name}.json`, JSON.stringify({ distance,
    nativeBounds: jscad.measurements.measureBoundingBox(native), referenceBounds: jscad.measurements.measureBoundingBox(reference),
    deltaVolume: jscad.measurements.measureVolume(native) - jscad.measurements.measureVolume(reference) }, null, 2));
  if (name.startsWith('printed-')) await writeFile(`/tmp/insertforge-recovered-${name}.stl`, bytes);
  expect(distance.aToB.max).toBeLessThan(0.00005);
  expect(distance.bToA.max).toBeLessThan(0.00005);
}, 300000);

it.each([true, false])('matches recovered label with snap %s', async labelSnapEnabled => {
  const p = { ...recoveredGameMatTubeDefaults, labelSnapEnabled };
  const native = originalLabelJscad(p, false);
  const { bytes } = await renderOriginalTubeModule(p, 'content_label_tag()', initOptions);
  const distance = compareTubeSurfaces(native, originalStlGeometry(bytes));
  expect(distance.aToB.max).toBeLessThan(0.00005);
  expect(distance.bToA.max).toBeLessThan(0.00005);
});

it('reserves the frame footprint and rejects a bed that cannot contain it', () => {
  const p = { ...recoveredGameMatTubeDefaults, matDiameter: 116, labelLength: 80, bedWidth: 128, bedDepth: 128 };
  expect(() => planOriginalGameMatTube(p)).toThrow(/reinforcement/);
});

it('round trips the revision and keeps the existing thread interface above 2.75 mm', () => {
  expect(parseGameMatTube(JSON.parse(JSON.stringify(recoveredGameMatTubeDefaults)))).toEqual(recoveredGameMatTubeDefaults);
  for (const wall of [2.75, 4, 4.25, 5.5, 6]) {
    const old = planOriginalGameMatTube({ ...originalGameMatTubeDefaults, wall });
    const next = planOriginalGameMatTube({ ...recoveredGameMatTubeDefaults, wall });
    expect(next.majorRadius).toBe(old.majorRadius);
    expect(next.femaleWall).toBe(old.femaleWall);
    expect(next.overlap).toBe(old.overlap);
  }
  const p = { ...recoveredGameMatTubeDefaults, matLength: 900, labelLength: 100, bedWidth: 120, bedDepth: 120 };
  const plan = planOriginalGameMatTube(p), plates = layoutGameMatTubePrint(p);
  expect(plates.length).toBeGreaterThan(1);
  for (const plate of plates) for (const part of plate.filter(part => part.index < plan.count)) {
    expect(Math.abs(part.x) + plan.printDiameter / 2).toBeLessThanOrEqual(p.bedWidth / 2 - p.margin);
    expect(Math.abs(part.y) + plan.printDiameter / 2).toBeLessThanOrEqual(p.bedDepth / 2 - p.margin);
  }
});

it('allows small unlabelled tubes and retains the nominal thread at wall 4', () => {
  const p = { ...recoveredGameMatTubeDefaults, matLength: 70, labelEnabled: false };
  expect(planOriginalGameMatTube(p).count).toBe(2);
  expect(planOriginalGameMatTube(p).coreWall).toBeGreaterThan(1);
});
