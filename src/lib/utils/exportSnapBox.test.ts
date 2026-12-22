// @vitest-environment node
import { expect, it } from 'vitest';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import { createCardStorageParts, snapCardStorageParams } from '$lib/models/cardStorageTray';
import { buildSnapBox3mf } from './exportSnapBox';


it('exports fine layers, colours and closed meshes with grouped text on Snap plates', async () => {
  const params = { ...snapCardStorageParams('american', 'Screaming Antelope'), sleeve: 'premium' as const,
    count: 78, lidTextColor: '#df4821' };
  const parts = createCardStorageParts(params, [{ id: 'american', name: 'US', length: 91, width: 59, thickness: 0.5 }], '#222222');
  const blob = await buildSnapBox3mf('Screaming Antelope', parts);

  const reader = new ZipReader(new BlobReader(blob));
  const entries = await reader.getEntries();
  async function read(name: string) {
    const path = name.endsWith('.model') ? name : 'Metadata/' + name + '.config';
    const file = entries.find(e => e.filename === path);
    if (!file || file.directory) throw Error(name);
    return file.getData(new TextWriter());
  }
  const config = JSON.parse(await read('project_settings'));
  expect(config.filament_colour).toEqual(['#222222', '#DF4821']);
  expect(config.initial_layer_print_height).toBe('0.2');
  const model = await read('model_settings');
  expect(model.match(/<plate>/g)).toHaveLength(2);
  expect(config.layer_height).toBe('0.16');
  expect(config.wall_loops).toBe('2');
  expect(config.wall_generator).toBe('arachne');
  expect(model).toContain('key="extruder" value="2"');
  const meshes = [...(await read('3D/3dmodel.model')).matchAll(/<mesh>([\s\S]*?)<\/mesh>/g)];
  expect(meshes).toHaveLength(3);
  for (const [, mesh] of meshes) {
    const edges = new Map<string, number>();
    for (const [, a, b, c] of mesh.matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)) {
      for (const [x, y] of [[a,b], [b,c], [c,a]]) {
        const key = x < y ? x + '-' + y : y + '-' + x;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    expect(new Set(edges.values())).toEqual(new Set([2]));
  }
  await reader.close();
}, 30000);
