// @vitest-environment node
import { beforeAll, expect, it } from 'vitest';
import { readFile, writeFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import jscad from '@jscad/modeling';
import { originalGameMatTubeDefaults, planOriginalGameMatTube } from './gameMatTubeOriginal';
import { originalLabelJscad, originalScrewThread, originalTubeJscadPart, originalTwistedGroove } from './gameMatTubeJscad';
import { prepareShelfMesh } from '$lib/utils/prepareShelfMesh';
import { originalStlGeometry, renderOriginalTubeModule } from './gameMatTubeOpenScad';
import { compareTubeSurfaces } from './gameMatTube/surfaceComparison';
import reference from './gameMatTube/original/reference-fixtures.json';

let wasm: Uint8Array<ArrayBuffer>;
beforeAll(async () => {
  const require = createRequire(import.meta.url);
  wasm = new Uint8Array(await readFile(join(dirname(require.resolve('@lofcz/openscad-wasm/package.json')), 'openscad.wasm')));
});
const initOptions = { instantiateWasm(imports: WebAssembly.Imports, receive: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void) {
  WebAssembly.instantiate(wasm, imports).then(result => receive(result.instance, result.module)); return {};
} };

it.each([
  { radius: 12.65, depth: 0.8, width: 0.75, twist: 10 },
  { radius: 36.4, depth: 0.8, width: 1.15, twist: -10 },
  { radius: 100.6, depth: 1.6, width: 3, twist: 35 }
])('preserves the source groove subdivision and diagonal at parameter limits: %j', async ({ radius, depth, width, twist }) => {
  const { bytes } = await renderOriginalTubeModule(originalGameMatTubeDefaults,
    `linear_extrude(height=1, twist=${twist}, slices=1) translate([${radius},0]) square([${depth},${width}], center=true)`, initOptions);
  const native = originalTwistedGroove(radius, depth, width, 1, twist * Math.PI / 180, 1);
  const distance = compareTubeSurfaces(native, originalStlGeometry(bytes));
  expect(distance.aToB.max).toBeLessThan(0.00005);
  expect(distance.bToA.max).toBeLessThan(0.00005);
});
function badEdges(geometry: Awaited<ReturnType<typeof originalTubeJscadPart>>) {
  const edges = new Map<string, number>();
  for (const poly of jscad.geometries.geom3.toPolygons(geometry)) for (let i = 0; i < poly.vertices.length; i++) {
    const key = (v: number[]) => v.map(n => Math.round(n * 1e7)).join(',');
    const a = key(poly.vertices[i]), b = key(poly.vertices[(i + 1) % poly.vertices.length]);
    const edge = [a, b].sort().join('|');
    edges.set(edge, (edges.get(edge) ?? 0) + 1);
  }
  return [...edges.values()].filter(count => count !== 2).length;
}
it.each(reference)('compares JSCAD against the original surface in both directions: $name', async fixture => {
  const p = { ...originalGameMatTubeDefaults,
    ...(fixture.name.startsWith('triple-') ? { matLength: 650 } : {}),
    ...(fixture.name === 'pattern-base' ? { surfacePattern: true } : {}),
    ...(fixture.name === 'label-off-cap' ? { labelEnabled: false } : {}) };
  const index = fixture.name === 'triple-middle' ? 1 : fixture.name === 'triple-cap' ? 2 : fixture.name.endsWith('cap') ? 1 : 0;
  const label = fixture.name === 'default-label';
  const start = performance.now();
  const stage = (message: string) => writeFileSync(`/tmp/insertforge-jscad-${fixture.name}-progress.json`, JSON.stringify({ message, elapsedMs: performance.now() - start }));
  const raw = label ? prepareShelfMesh(originalLabelJscad(p, false), true) : await originalTubeJscadPart(p, index, stage);
  stage(`Preparing ${jscad.geometries.geom3.toPolygons(raw).length} faces`);
  const native = raw;
  stage('Rendering reference');
  const elapsedMs = performance.now() - start;
  const { bytes } = await renderOriginalTubeModule(p, fixture.module, initOptions);
  const original = originalStlGeometry(bytes);
  stage('Comparing surfaces');
  const distance = compareTubeSurfaces(native, original, 4000);
  const volume = jscad.measurements.measureVolume(native), deltaVolume = volume - fixture.volume;
  const item = { name: fixture.name, elapsedMs, volume, deltaVolume, distance };
  await writeFile(`/tmp/insertforge-jscad-${fixture.name}.json`, JSON.stringify(item, null, 2));
  expect(badEdges(native), 'Every export edge has exactly two incident triangles').toBe(0);
  expect(Math.abs(deltaVolume)).toBeLessThan(Math.max(0.01, fixture.volume * 0.0001));
  const tolerance = 0.00005;
  expect(distance.aToB.max).toBeLessThan(tolerance);
  expect(distance.bToA.max).toBeLessThan(tolerance);
  const bounds = jscad.measurements.measureBoundingBox(native);
  for (let side = 0; side < 2; side++) for (let axis = 0; axis < 3; axis++) expect(bounds[side][axis]).toBeCloseTo(fixture.bounds[side][axis], 4);
}, 300000);

it.each([
  { matDiameter: 20, wall: 2.75, threadLength: 20, threadClearance: 0 },
  { matDiameter: 65, wall: 4, threadLength: 40, threadClearance: 0.6 },
  { matDiameter: 150, wall: 5.5, threadLength: 50, threadClearance: 2 },
  { matDiameter: 65, wall: 20, threadLength: 20, threadClearance: 0 }
])('preserves both mating thread surfaces at original parameter limits: %j', async changes => {
  const p = { ...originalGameMatTubeDefaults, ...changes };
  const plan = planOriginalGameMatTube(p);
  for (const female of [false, true]) {
    const height = female ? p.threadLength + 0.02 : plan.overlap - 0.5;
    const diameter = plan.majorRadius * 2 + (female ? p.threadClearance : 0);
    const native = originalScrewThread(diameter, height, female ? 0.8 : 0);
    const module = female ? 'internal_thread_cut(connector_major_d, thread_length, thread_pitch, thread_depth, thread_clearance)'
      : 'external_thread_solid(connector_major_d, male_thread_length + thread_union_overlap - thread_shoulder_blend_h, thread_pitch, thread_depth)';
    const { bytes } = await renderOriginalTubeModule(p, module, initOptions);
    const original = originalStlGeometry(bytes);
    const distance = compareTubeSurfaces(native, original, 3000);
    expect(distance.aToB.max).toBeLessThan(0.00005);
    expect(distance.bToA.max).toBeLessThan(0.00005);
  }
}, 120000);

it.each([
  { wall: 5.5, matLength: 200, labelLength: 300, labelThickness: 2, labelClearance: 0.5, labelSnapHeight: 1, labelSnapWidthFactor: 1 },
  { matDiameter: 20, matLength: 200, labelWidth: 18, labelClearance: 0, labelFaceRecess: 0 },
  { matLength: 200, surfacePattern: true },
  { matLength: 650, equalizeHeights: true }
])('preserves coupled cap/label/pattern rules and assembled height: %j', async changes => {
  const p = { ...originalGameMatTubeDefaults, ...changes }, plan = planOriginalGameMatTube(p);
  const native = await originalTubeJscadPart(p, plan.count - 1);
  const { bytes } = await renderOriginalTubeModule(p, `part_by_index(${plan.count - 1})`, initOptions);
  const original = originalStlGeometry(bytes), distance = compareTubeSurfaces(native, original, 4000);
  expect(badEdges(native)).toBe(0);
  expect(distance.aToB.max).toBeLessThan(0.00005);
  expect(distance.bToA.max).toBeLessThan(0.00005);
  expect(Math.abs(jscad.measurements.measureVolume(native) - jscad.measurements.measureVolume(original))).toBeLessThan(0.1);
}, 120000);
