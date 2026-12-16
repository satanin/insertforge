// @vitest-environment node
import { expect, it } from 'vitest';
import { readFile, writeFile } from 'node:fs/promises';
import jscad from '@jscad/modeling';
import { originalStlGeometry } from './gameMatTubeOpenScad';
import { compareTubeSurfaces } from './gameMatTube/surfaceComparison';

// Opt-in audit of the user's private, separately extracted 3MF meshes.
const directory = process.env.GAME_MAT_REFERENCE_DIR;
it.skipIf(!directory).each([
  { name: 'base', file: 'object_2-5', cap: false },
  { name: 'middle', file: 'object_3-1', cap: false },
  { name: 'cap', file: 'object_5-3', cap: true }
])('compares recovered SCAD to printed 3MF: $name', async ({ name, file, cap }) => {
  const vb = await readFile(`${directory}/${file}.vertices.bin`), tb = await readFile(`${directory}/${file}.triangles.bin`);
  const vertices = new DataView(vb.buffer, vb.byteOffset, vb.byteLength), indices = new DataView(tb.buffer, tb.byteOffset, tb.byteLength);
  const points = Array.from({ length: vb.byteLength / 24 }, (_, i) => {
    const x = vertices.getFloat64(i * 24, true), y = vertices.getFloat64(i * 24 + 8, true), z = vertices.getFloat64(i * 24 + 16, true);
    return cap ? [x + 0.409339905, -y, 113.333336 - z] : [x, y, z + 113.333336];
  });
  const polygons = Array.from({ length: tb.byteLength / 12 }, (_, i) => jscad.geometries.poly3.fromPoints(
    [0, 1, 2].map(j => points[indices.getUint32(i * 12 + j * 4, true)]) as [number, number, number][]));
  const printed = jscad.geometries.geom3.create(polygons);
  const source = originalStlGeometry(new Uint8Array(await readFile(`/tmp/insertforge-recovered-printed-${name}.stl`)));
  const distance = compareTubeSurfaces(source, printed, 8000);
  const result = { name, distance, deltaVolume: jscad.measurements.measureVolume(source) - jscad.measurements.measureVolume(printed),
    sourceBounds: jscad.measurements.measureBoundingBox(source), printedBounds: jscad.measurements.measureBoundingBox(printed) };
  await writeFile(`/tmp/insertforge-printed-comparison-${name}.json`, JSON.stringify(result, null, 2));
  // Independent slicer mesh/triangulation, not byte-identical source fixtures.
  // Sub-micron threshold; retain measured values in the audit report.
  expect(distance.aToB.max).toBeLessThan(0.001);
  expect(distance.bToA.max).toBeLessThan(0.001);
}, 180000);
