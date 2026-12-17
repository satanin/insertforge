// @vitest-environment node
import { expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import { recoveredGameMatTubeDefaults, planOriginalGameMatTube } from './gameMatTubeOriginal';
import { parseGameMatTube } from './gameMatTube';
import { planTubeLabelText } from './gameMatTubeLabelText';
import { printableTubeLabel, printableTubeLabelParts } from './gameMatTubeJscad';
import { buildGameMatTubeExport, planGameMatTubeExport } from '$lib/utils/exportGameMatTube';
import type { Project } from '$lib/types/project';
import { prepareShelfMesh } from '$lib/utils/prepareShelfMesh';
import { serializePrepared3mf } from '$lib/utils/serializePrepared3mf';
import { group3mf } from '$lib/utils/group3mf';

it('keeps the original blank label and all mechanical bounds when engraving', async () => {
  const p = { ...recoveredGameMatTubeDefaults, labelText: 'Álvaro · Tapete', labelThickness: 0.8 };
  const label = planOriginalGameMatTube(p).label!, text = planTubeLabelText(p, label)!;
  expect(text.textHeight).toBeLessThan(text.availableWidth);
  expect(text.textLength).toBeLessThan(text.availableLength);
  const blank = await printableTubeLabel({ ...p, labelText: '' }), engraved = await printableTubeLabel(p);
  expect(jscad.measurements.measureBoundingBox(engraved)).toEqual(jscad.measurements.measureBoundingBox(blank));
  expect(jscad.measurements.measureVolume(engraved)).toBeLessThan(jscad.measurements.measureVolume(blank));
  const unchanged = await printableTubeLabel({ ...p, labelText: '   ' });
  expect(jscad.measurements.measureVolume(unchanged)).toBe(jscad.measurements.measureVolume(blank));
  expect(parseGameMatTube(p)).toEqual(p);

  const edges = new Map<string, number>();
  for (const polygon of jscad.geometries.geom3.toPolygons(engraved)) for (let i = 0; i < polygon.vertices.length; i++) {
    const key = [polygon.vertices[i].join(','), polygon.vertices[(i + 1) % polygon.vertices.length].join(',')].sort().join('|');
    edges.set(key, (edges.get(key) ?? 0) + 1);
  }
  expect([...edges.values()].every(count => count === 2)).toBe(true);
  const reader = new ZipReader(new BlobReader(await group3mf(await serializePrepared3mf([engraved]), [])));
  const entries = await reader.getEntries();
  const entry = entries.find(e => e.filename === '3D/3dmodel.model');
  if (!entry || entry.directory) throw new Error('Missing 3MF model');
  const xml = await entry.getData!(new TextWriter());
  expect([...xml.matchAll(/<mesh>/g)]).toHaveLength(1);
  expect([...xml.matchAll(/<triangle /g)].length).toBeGreaterThan(32);
  await reader.close();
});

it('rejects illegible overflow and excessive depth without changing the label', () => {
  const p = { ...recoveredGameMatTubeDefaults, labelThickness: 0.8 };
  expect(() => planOriginalGameMatTube({ ...p, labelText: 'W'.repeat(100) })).toThrow(/Shorten/);
  expect(() => planOriginalGameMatTube({ ...p, labelText: 'Game', labelTextDepth: 0.4 })).toThrow(/0.5 mm/);
  expect(() => planOriginalGameMatTube({ ...p, labelText: 'Game\nName' })).toThrow(/single line/);
  expect(() => parseGameMatTube({ ...p, labelText: 123 })).toThrow(/labelText/);
});

it('fits automatic length to text, preserving tube sizes and manual length', () => {
  const manual = { ...recoveredGameMatTubeDefaults, labelText: 'Game' };
  const before = planOriginalGameMatTube(manual), automatic = { ...manual, labelAutoLength: true };
  const plan = planOriginalGameMatTube(automatic), text = planTubeLabelText(automatic, plan.label!)!;
  expect(plan.label!.tagLength).toBeLessThan(before.label!.tagLength);
  expect(plan.label!.tagLength - text.textLength).toBeCloseTo(4.4, 3);
  expect(plan.label!.z0 + plan.label!.slotLength).toBe(before.label!.z0 + before.label!.slotLength);
  for (const key of ['bore', 'outerDiameter', 'length', 'overlap', 'majorRadius', 'height', 'count'] as const) expect(plan[key]).toBe(before[key]);
  expect(automatic.labelLength).toBe(manual.labelLength);
  expect(planOriginalGameMatTube({ ...automatic, labelAutoLength: false }).label).toEqual(before.label);
  expect(() => planOriginalGameMatTube({ ...automatic, labelText: 'W'.repeat(100) })).toThrow(/automatic label/);
});

it('exports a flush two-colour label as grouped bodies on the same plate', async () => {
  const p = { ...recoveredGameMatTubeDefaults, labelText: 'Álvaro', labelTextMode: 'inlay' as const,
    labelAutoLength: true, labelColor: '#112233', labelTextColor: '#abcdef', surfacePattern: false, bedWidth: 120, bedDepth: 120 };
  const plan = planOriginalGameMatTube(p), label = await printableTubeLabelParts(p);
  expect(label.text).toBeDefined();
  const blank = await printableTubeLabel({ ...p, labelText: '', labelAutoLength: false, labelLength: plan.label!.slotLength });
  const volume = (g: NonNullable<typeof label.text>) => jscad.measurements.measureVolume(g);
  expect(volume(label.body) + volume(label.text!)).toBeCloseTo(volume(blank), 5);
  const bounds = jscad.measurements.measureBoundingBox(label.text!);
  expect(bounds[0][2]).toBeCloseTo(0, 7); expect(bounds[1][2]).toBeCloseTo(p.labelTextDepth!, 7);
  // The actual engraved label, with lightweight tube stand-ins: test plate
  // assignments/materials without repeating the independently verified tube CSG.
  const parts = plan.parts.map(part => part.kind === 'label' ? label.body : prepareShelfMesh(jscad.primitives.cuboid({ size: [10, 10, part.height], center: [0, 0, part.height / 2] }), true));
  expect(() => planGameMatTubeExport(p, parts)).toThrow(/two-colour/);
  const project = { projectType: 'game-mat-tube', name: 'Two colour label', gameMatTube: p } as Project;
  const result = await buildGameMatTubeExport(p, parts, project, label.text);
  expect(result.plateCount).toBe(2);
  const reader = new ZipReader(new BlobReader(result.blob));
  const entries = await reader.getEntries();
  const read = async (name: string) => {
    const entry = entries.find(e => e.filename === name);
    if (!entry || entry.directory) throw new Error(`Missing ${name}`);
    return entry.getData!(new TextWriter());
  };
  const xml = await read('3D/3dmodel.model'), config = await read('Metadata/model_settings.config');
  expect([...xml.matchAll(/<mesh>/g)]).toHaveLength(plan.parts.length + 1);
  const bodyId = Number(xml.match(/<object id="(\d+)"[^>]* name="3 - Interchangeable label"/)?.[1]);
  const textId = Number(xml.match(/<object id="(\d+)"[^>]* name="3 - Label text"/)?.[1]);
  expect(bodyId).toBeGreaterThan(0); expect(textId).toBeGreaterThan(0);
  expect(xml.includes(`<components><component objectid="${bodyId}"/><component objectid="${textId}"/></components>`)).toBe(true);
  expect(xml.includes('#112233')).toBe(true); expect(xml.includes('#ABCDEF')).toBe(true);
  expect([...config.matchAll(/<model_instance>/g)]).toHaveLength(plan.parts.length);
  expect(config).toContain(`<part id="${textId}" subtype="normal_part">`);
  expect(config).toContain('key="extruder" value="2"');
  const settings = JSON.parse(await read('Metadata/project_settings.config'));
  expect(settings.filament_colour).toEqual(['#112233', '#ABCDEF']);
  expect(settings.filament_settings_id).toEqual(['Generic PLA', 'Generic PLA']);
  expect(settings.inherits_group).toHaveLength(4);
  expect(settings.different_settings_to_system).toHaveLength(4);
  expect(settings.flush_volumes_matrix).toEqual(['0', '280', '280', '0']);
  expect(settings.filament_map).toEqual(['1', '1']);
  expect(settings.filament_extruder_variant).toHaveLength(2);
  expect(settings.filament_self_index).toEqual(['1', '2']);
  expect(JSON.parse(await read('Metadata/insertforge-project.json'))).toEqual(project);
  expect(parseGameMatTube(p)).toEqual(p);
  await reader.close();
});
