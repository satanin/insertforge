// @vitest-environment node
import { expect, it } from 'vitest';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import { buildShelfManufacturingExport, buildShelfModuleExport } from './exportShelfModule';
import { importProjectFromJson } from './storage';
import { getProjectCardSizes } from './projectCards';
import reference from '../../../static/projects/kallax-4x3-vertical-v1.json?raw';

async function checkProcess(blob: Blob, drawer: boolean) {
  const reader = new ZipReader(new BlobReader(blob));
  try {
    const entries = await reader.getEntries();
    const read = async (name: string) => {
      const entry = entries.find(entry => entry.filename === name);
      if (!entry || entry.directory) throw new Error(`Missing ${name}`);
      return entry.getData!(new TextWriter());
    };
    const process = JSON.parse(await read('Metadata/project_settings.config'));
    expect(process.print_settings_id).toBe(drawer ? 'Insertforge Kallax Drawer v0.1' : 'Insertforge Kallax Shell v0.1');
    expect(process.wall_loops).toBe('2');
    expect(process.top_surface_speed).toEqual([drawer ? '150' : '200']);
    expect(process.sparse_infill_pattern).toBe('zig-zag');
    expect(process.top_shell_layers).toBe(drawer ? '3' : '2');
    expect(process.enable_support).toBe(drawer ? '1' : '0');
    if (drawer) {
      expect(process.support_type).toBe('tree(auto)');
      expect(process.support_on_build_plate_only).toBe('1');
    }
    const embedded = JSON.parse(await read('Metadata/process_settings_1.config'));
    expect(embedded.print_settings_id).toBe(process.print_settings_id);
    expect(embedded.wall_loops).toBe(process.wall_loops);
    expect(embedded.top_surface_speed).toEqual(process.top_surface_speed);
    expect(embedded.enable_support).toBe(process.enable_support);
    if (drawer) {
      expect(embedded.support_type).toBe('tree(auto)');
      expect(embedded.support_on_build_plate_only).toBe('1');
    }
    expect(embedded.machine_start_gcode).toBeUndefined();
    expect(embedded.inherits).toBe('0.28mm Extra Draft @BBL X1C');
    expect(process.inherits_group[0]).toBe(embedded.inherits);
    expect(process.different_settings_to_system[0].split(';')).toContain('wall_loops');
    expect(await read('Metadata/model_settings.config')).toContain('<model_instance>');
    const modelSettings = await read('Metadata/model_settings.config');
    const model = await read('3D/3dmodel.model');
    for (const match of modelSettings.matchAll(/key="(?:name|plater_name)" value="([^"]*)"/g)) {
      expect(match[1]).not.toMatch(/[<>:/\\|?*]|&(?:lt|gt|amp|quot|apos);/);
    }
    for (const match of model.matchAll(/<object\b[^>]*\bname="([^"]*)"/g)) {
      expect(match[1]).not.toMatch(/[<>:/\\|?*]|&(?:lt|gt|amp|quot|apos);/);
    }
    expect(model).toContain('<mesh>');
  } finally { await reader.close(); }
}

it.each(['set-shell', 'set-drawer', 'shell-1', 'drawer-2'])('includes the shell process and plate metadata in %s', async (part) => {
  const project = importProjectFromJson(reference);
  const module = project.shelfModules!.find(module => module.type === 'card-drawer')!;
  const result = await buildShelfManufacturingExport(module, getProjectCardSizes(project), part, '3mf');
  await checkProcess(result.blob, part.includes('drawer'));
}, 20000);

it.each(['shell', 'drawer'] as const)('includes the same process in an unsplit %s', async (part) => {
  const project = importProjectFromJson(reference);
  const module = project.shelfModules!.find(module => module.type === 'card-drawer')!;
  if (module.type !== 'card-drawer') throw new Error('Expected drawer');
  module.params.depth = 80;
  module.params.manufacturing = { ...module.params.manufacturing!, split: false };
  const result = await buildShelfModuleExport(module, getProjectCardSizes(project), part, '3mf');
  await checkProcess(result.blob, part === 'drawer');
}, 20000);
