// @vitest-environment node
import { expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import { recoveredGameMatTubeDefaults } from './gameMatTubeOriginal';
import { createTubeFitSample, planTubeFitSample } from './gameMatTubeFitSample';
import { clipJscadTube } from './gameMatTube/jscadBoolean';
import { exportTubeFitSample } from '$lib/utils/exportTubeFitSample';
import { serializePreparedStl } from '$lib/utils/serializePreparedStl';

it('shortens only the label and sample engagement without changing the source interface', () => {
  const source = { ...recoveredGameMatTubeDefaults, labelText: 'A long game title', labelFont: 'anton' as const };
  const before = JSON.stringify(source), sample = planTubeFitSample(source);
  expect(JSON.stringify(source)).toBe(before);
  for (const key of ['matDiameter', 'wall', 'threadLength', 'threadClearance', 'labelWidth', 'labelThickness', 'labelClearance', 'labelFont'] as const)
    expect(sample.params[key]).toBe(source[key]);
  expect(sample.params.labelText).toBe('AB');
  expect(sample.params.labelTextMode).toBe('inlay');
  expect(sample.engagement).toBe(15);
  expect(sample.params.labelTextHeight).toBe(6);
  expect(sample.params.labelTextDepth).toBe(0.4);
  expect(sample.plan.label!.tagLength).toBeLessThan(12);
});

it('clips exact closed meshes at finite sample planes without scaling', async () => {
  const cube = jscad.primitives.cuboid({ size: [10, 10, 10] });
  const cut = await clipJscadTube(cube, [-2, -3, 0], [3, 2, 4]);
  expect(jscad.measurements.measureVolume(cut)).toBeCloseTo(100, 8);
  expect(jscad.measurements.measureBoundingBox(cut)).toEqual([[-2, -3, 0], [3, 2, 4]]);
});

it.skipIf(!process.env.TUBE_FIT_SOURCE)('generates, verifies and writes a physical fit sample from the requested project', async () => {
  const project = JSON.parse(await readFile(process.env.TUBE_FIT_SOURCE!, 'utf8'));
  const sample = await createTubeFitSample(project.gameMatTube);
  for (const piece of sample.pieces) for (const geometry of [piece.geometry, ...(piece.text ? [piece.text] : [])]) {
    expect(jscad.measurements.measureVolume(geometry)).toBeGreaterThan(0);
    const edges = new Map<string, number>();
    for (const polygon of jscad.geometries.geom3.toPolygons(geometry)) for (let i = 0; i < polygon.vertices.length; i++) {
      const key = [polygon.vertices[i].join(','), polygon.vertices[(i + 1) % polygon.vertices.length].join(',')].sort().join('|');
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    expect([...edges.values()].every(count => count === 2), piece.name).toBe(true);
  }
  const result = await exportTubeFitSample(sample);
  const reader = new ZipReader(new BlobReader(result.blob));
  try {
    const entries = await reader.getEntries();
    expect(entries.some(entry => entry.filename === 'Metadata/insertforge-project.json')).toBe(false);
    const entry = entries.find(entry => entry.filename === '3D/3dmodel.model')!;
    if (entry.directory) throw new Error('Missing model data.');
    const xml = await entry.getData!(new TextWriter());
    expect([...xml.matchAll(/<mesh>/g)]).toHaveLength(5);
    expect(xml).toContain('<components>');
    const settings = entries.find(entry => entry.filename === 'Metadata/model_settings.config')!;
    if (settings.directory) throw new Error('Missing material settings.');
    expect(await settings.getData!(new TextWriter())).toContain('key="extruder" value="2"');
    const configEntry = entries.find(entry => entry.filename === 'Metadata/project_settings.config')!;
    if (configEntry.directory) throw new Error('Missing project settings.');
    const config = JSON.parse(await configEntry.getData!(new TextWriter()));
    expect(config.inherits_group).toHaveLength(4);
    expect(config.different_settings_to_system).toHaveLength(4);
  } finally { await reader.close(); }
  const output = process.env.TUBE_FIT_OUTPUT!;
  await mkdir(output, { recursive: true });
  await writeFile(join(output, 'InsertForge-tube-fit-test.3mf'), Buffer.from(await result.blob.arrayBuffer()));
  await writeFile(join(output, 'sample-info.json'), JSON.stringify(result.metadata, null, 2));
  await writeFile(join(output, 'reference-project.json'), JSON.stringify(project, null, 2));
  const preview = [];
  for (const [index, piece] of sample.pieces.entries()) {
    await writeFile(join(output, `${index + 1}-${index === 3 ? 'AB-label-engraved' : ['male-ring', 'female-ring', 'label-slot'][index]}.stl`), Buffer.from(serializePreparedStl(piece.geometry)));
    if (piece.text) await writeFile(join(output, '4-AB-text.stl'), Buffer.from(serializePreparedStl(piece.text)));
    preview.push({ name: piece.name, polygons: jscad.geometries.geom3.toPolygons(piece.geometry).map(p => p.vertices), text: piece.text ? jscad.geometries.geom3.toPolygons(piece.text).map(p => p.vertices) : undefined });
  }
  await writeFile(join(output, 'preview-meshes.json'), JSON.stringify(preview));
  console.log('FIT SAMPLE', JSON.stringify(result.metadata));
}, 180000);
