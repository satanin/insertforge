// @vitest-environment node
import { expect, it, vi } from 'vitest';
import jscad from '@jscad/modeling';
import * as manufacturing from '$lib/models/shelfManufacturing';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import { importProjectFromJson } from './storage';
import { buildShelfProjectExport, planShelfProjectPlates } from './exportShelfProject';
import { defaultShelfManufacturing } from '$lib/models/shelfManufacturing';
import reference from '../../../static/projects/kallax-4x3-vertical-v1.json?raw';
import { buildShelfTrimExport } from './exportShelfTrim';

function fullOpening() {
  const project = importProjectFromJson(reference);
  const source = project.shelfModules!.find(module => module.type === 'card-drawer' && module.params.manufacturing?.jointStyle === 'divider-dovetail');
  if (source?.type !== 'card-drawer') throw new Error('Expected dovetail reference');
  project.shelfModules = Array.from({ length: 11 }, (_, index) => ({ ...structuredClone(source), id: `repeat-${index}`, name: `Drawer ${index + 1}`,
    params: { ...structuredClone(source.params), columns: index === 10 ? 2 as const : 1 as const, centerDivider: index === 10, wideHandle: index === 10 } }));
  return project;
}

it('exports the widest double-height drawer with plates named for its footprint', async () => {
  const project = fullOpening();
  const source = project.shelfModules![0];
  if (source.type !== 'card-drawer') throw new Error('Expected drawer');
  const settings = { ...defaultShelfManufacturing, bedWidth: 256, bedDepth: 256, buildHeight: 256,
    split: true, jointStyle: 'lap-keys' as const };
  project.shelfModules = [{ ...source, params: { ...source.params, columns: 3, rows: 2,
    centerDivider: false, wideHandle: true, manufacturing: settings } }];
  const result = await buildShelfProjectExport(project, settings);
  expect(result.warnings).toEqual([]);
  const reader = new ZipReader(new BlobReader(result.blob));
  try {
    const config = (await reader.getEntries()).find(entry => entry.filename === 'Metadata/model_settings.config');
    if (!config || config.directory) throw new Error('Missing plate metadata');
    expect(await config.getData!(new TextWriter())).toContain('3 × 2 Shell');
  } finally { await reader.close(); }
}, 15000);

it('packs a triple with all connectors inside a 250 mm bed and labels its unique plates correctly', () => {
  const project = fullOpening();
  const source = project.shelfModules![0];
  if (source.type !== 'card-drawer') throw new Error('Expected drawer');
  const settings = { ...defaultShelfManufacturing, split: true, margin: 3, jointStyle: 'lap-keys' as const, bambuBrimWidth: 2.8 };
  project.shelfModules = [{ ...source, name: 'Triple Card Drawer 1', params: { ...source.params,
    columns: 3, centerDivider: false, wideHandle: true, labelWindows: 1, manufacturing: settings } }];
  const plan = planShelfProjectPlates(project, settings);
  expect(plan.warnings).toEqual([]);
  expect(plan.plates.some(plate => plate.name.includes('3 × 1 Shell'))).toBe(true);
  for (const plate of plan.plates) for (const piece of plate.pieces) {
    const box = jscad.measurements.measureBoundingBox(piece.geometry);
    expect(box[0][0]).toBeGreaterThanOrEqual(3 - 1e-5);
    expect(box[0][1]).toBeGreaterThanOrEqual(3 - 1e-5);
    expect(box[1][0]).toBeLessThanOrEqual(247 + 1e-5);
    expect(box[1][1]).toBeLessThanOrEqual(247 + 1e-5);
    expect(box[1][2]).toBeLessThanOrEqual(250 + 1e-5);
  }
});

it('generates two designs once, packs five unique plates and accounts for every connector and repeat', () => {
  const project = fullOpening();
  const generate = vi.spyOn(manufacturing, 'createShelfManufacturing');
  try {
    const plan = planShelfProjectPlates(project, defaultShelfManufacturing);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(plan.warnings).toEqual([]);
    expect(plan.plates).toHaveLength(5);
    expect(plan.plates.map(plate => plate.quantity)).toEqual([10, 10, 1, 1, 1]);
    expect(plan.plates.reduce((sum, plate) => sum + plate.quantity!, 0)).toBe(23);
    expect(plan.plates.filter(plate => plate.part === 'shell').reduce((sum, plate) => sum + plate.quantity! * plate.pieces.length, 0)).toBe(114);
    for (const plate of plan.plates) {
      const bounds = plate.pieces.map(piece => jscad.measurements.measureBoundingBox(piece.geometry));
      for (const [min, max] of bounds) {
        expect(min[0]).toBeGreaterThanOrEqual(5 - 1e-6);
        expect(min[1]).toBeGreaterThanOrEqual(5 - 1e-6);
        expect(min[2]).toBeCloseTo(0, 6);
        expect(max[0]).toBeLessThanOrEqual(245 + 1e-6);
        expect(max[1]).toBeLessThanOrEqual(245 + 1e-6);
        expect(max[2]).toBeLessThanOrEqual(250 + 1e-6);
      }
      for (let i = 0; i < bounds.length; i++) for (let j = i + 1; j < bounds.length; j++) {
        const [a, b] = [bounds[i], bounds[j]];
        expect(Math.max(b[0][0] - a[1][0], a[0][0] - b[1][0], b[0][1] - a[1][1], a[0][1] - b[1][1])).toBeGreaterThanOrEqual(6 - 1e-6);
      }
    }
    const doubleShell = plan.plates.find(plate => plate.name.includes('2 × 1 Shell'))!;
    expect(doubleShell.pieces).toHaveLength(14); // Both sections and all twelve double-width connectors.
    const doubleModel = generate.mock.results[1].value as ReturnType<typeof manufacturing.createShelfManufacturing>;
    for (const piece of doubleShell.pieces) {
      const original = doubleModel.items.find(item => piece.name.includes(item.name));
      expect(original).toBeDefined();
      expect(jscad.measurements.measureVolume(piece.geometry)).toBeCloseTo(jscad.measurements.measureVolume(original!.printGeometry), 5);
    }
  } finally { generate.mockRestore(); }
});

it('shares identical shells across window variants while keeping distinct drawer geometry separate', () => {
  const project = fullOpening();
  const changed = project.shelfModules![0];
  if (changed.type !== 'card-drawer') throw new Error('Expected drawer');
  changed.params.labelWindow = false;
  const plan = planShelfProjectPlates(project, defaultShelfManufacturing);
  expect(plan.plates).toHaveLength(6);
  expect(plan.plates.find(plate => plate.name.includes('1 × 1 Shell'))?.quantity).toBe(10);
  expect(plan.plates.filter(plate => plate.part === 'drawer').map(plate => plate.quantity).sort()).toEqual([1, 1, 1, 9]);
});

it('includes explicit removable outer brim in accessory downloads, limited to the bed margin', async () => {
  for (const margin of [5, 3]) {
    const result = await buildShelfTrimExport(6.6, 40, 'left', 109.55, { ...defaultShelfManufacturing, margin });
    const reader = new ZipReader(new BlobReader(result.blob));
    try {
      const entry = (await reader.getEntries()).find(entry => entry.filename === 'Metadata/project_settings.config');
      if (!entry || entry.directory) throw new Error('Missing print configuration');
      const config = JSON.parse(await entry.getData!(new TextWriter()));
      expect(config.brim_type).toBe('outer_only');
      expect(Number(config.brim_width)).toBe(Math.min(4, margin - 0.2));
      expect(config.brim_object_gap).toBe('0.1');
    } finally { await reader.close(); }
  }
});

it('exports every module on named Bambu plates with eight keys per split shell', async () => {
  const project = importProjectFromJson(reference);
  const settings = { ...defaultShelfManufacturing, split: true };
  const plan = planShelfProjectPlates(project, settings);
  expect(plan.plates).toHaveLength(4);
  const shells = plan.plates.filter(plate => plate.part === 'shell');
  expect(shells).toHaveLength(1);
  expect(shells[0].quantity).toBe(2);
  for (const plate of shells) expect(plate.pieces).toHaveLength(10);
  expect(plan.warnings).toHaveLength(1); // The reference frame is taller than the build volume.
  const result = await buildShelfProjectExport(project, settings);
  const reader = new ZipReader(new BlobReader(result.blob));
  try {
    const entries = await reader.getEntries();
    async function read(name: string) {
      const entry = entries.find(entry => entry.filename === name);
      if (!entry || entry.directory) throw new Error(`Missing ${name}`);
      return entry.getData!(new TextWriter());
    }
    const model = await read('3D/3dmodel.model');
    const config = await read('Metadata/model_settings.config');
    const count = plan.plates.reduce((sum, plate) => sum + plate.pieces.length, 0);
    expect(model.match(/<object\s/g)).toHaveLength(count);
    expect(config.match(/<plate>/g)).toHaveLength(4);
    expect(config).toContain('x2 · 1 × 1 Shell');
    expect(config.match(/<model_instance>/g)).toHaveLength(count);
    const ids = [...model.matchAll(/<object\s[^>]*?\bid="(\d+)"/g)].map(match => match[1]);
    for (const id of [...config.matchAll(/key="object_id" value="(\d+)"/g)].map(match => match[1]))
      expect(ids).toContain(id);
    expect(JSON.parse(await read('Metadata/insertforge-project.json'))).toEqual(project);
    const print = JSON.parse(await read('Metadata/project_settings.config'));
    expect(print.default_acceleration).toEqual(['10000']);
    expect(print.outer_wall_speed).toEqual(['200']);
    expect(print.inner_wall_speed).toEqual(['200']);
    expect(print.print_settings_id).toContain('Extra Draft');
    expect(config).toContain('<metadata key="top_surface_speed" value="200"/>');
    expect(config).toContain('<metadata key="top_surface_speed" value="150"/>');
    expect(config).toContain('<metadata key="sparse_infill_density" value="5%"/>');
    expect(print.layer_height).toBe('0.28');
    expect(print.printable_area).toEqual(['0x0', '250x0', '250x250', '0x250']);
  } finally { await reader.close(); }
});

it('uses extra plates on smaller beds instead of overlapping shell sections and keys', () => {
  const project = importProjectFromJson(reference);
  project.shelfModules = project.shelfModules?.filter(module => module.type === 'card-drawer').slice(0, 1);
  const settings = { ...defaultShelfManufacturing, split: true, bedWidth: 125, bedDepth: 125 };
  const drawer = project.shelfModules![0];
  if (drawer.type !== 'card-drawer') throw new Error('Expected drawer');
  drawer.params.manufacturing = { ...drawer.params.manufacturing!, jointStyle: 'keys' };
  drawer.params.depth = 400;
  const plan = planShelfProjectPlates(project, settings);
  const shellPlates = plan.plates.filter(plate => plate.part === 'shell');
  expect(shellPlates.length).toBeGreaterThan(1);
  expect(shellPlates.reduce((sum, plate) => sum + plate.pieces.length, 0)).toBe(10);
});

it('exports Extra Draft even when the project retains an old Standard preference', async () => {
  const project = importProjectFromJson(reference);
  project.shelfExportProcess = 'standard';
  project.shelfModules = project.shelfModules?.filter(module => module.type === 'card-drawer').slice(0, 1);
  const drawer = project.shelfModules![0];
  if (drawer.type !== 'card-drawer') throw new Error('Expected drawer');
  drawer.params.depth = 80;
  drawer.params.manufacturing = { ...defaultShelfManufacturing, split: false };
  const result = await buildShelfProjectExport(project, defaultShelfManufacturing);
  const reader = new ZipReader(new BlobReader(result.blob));
  try {
    const entry = (await reader.getEntries()).find(entry => entry.filename === 'Metadata/project_settings.config');
    if (!entry || entry.directory) throw new Error('Missing print settings');
    const config = JSON.parse(await entry.getData!(new TextWriter()));
    expect(config.layer_height).toBe('0.28');
    expect(config.print_settings_id).toContain('Extra Draft');
  } finally { await reader.close(); }
});
