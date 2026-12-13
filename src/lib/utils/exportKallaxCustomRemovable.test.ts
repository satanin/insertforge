// @vitest-environment node
import native from '$lib/data/bambu3mfProcesses.json';
import profiles from '$lib/data/bambuKallaxCustomProcesses.json';
import { splitRegion } from '$lib/layout/partition';
import {
  createCustomDesigner,
  enterInterior,
  replaceLevelLayout,
  resizeCustomDesigner,
  setCompartmentDividerHeight,
  setCompartmentDividerMode,
  setCustomPrintVolume
} from '$lib/models/kallaxCustomDesigner';
import { createCustomManufacturing } from '$lib/models/kallaxCustomManufacturing';
import jscad from '@jscad/modeling';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import { expect, it } from 'vitest';
import { buildCustomManufacturingExport } from './exportKallaxCustom';
import { buildShelfPlatesExport } from './exportShelfProject';
async function files(blob: Blob) {
  const zip = new ZipReader(new BlobReader(blob));
  try {
    const output: Record<string, string> = {};
    for (const e of await zip.getEntries()) if (!e.directory) output[e.filename] = await e.getData!(new TextWriter());
    return output;
  } finally {
    await zip.close();
  }
}
it('exports separate removable inserts with Extra Draft per object and as a named native process on insert-only plates', async () => {
  let data = enterInterior(
    { ...resizeCustomDesigner(createCustomDesigner(), 120, 90), depth: 110 },
    null,
    'shell-1',
    'drawers'
  );
  data = enterInterior(data, 'drawers', 'drawers-region', 'cells');
  const level = data.interiors!.levels.find((l) => l.id === 'cells')!;
  const split = splitRegion(level.layout, {
    regionId: 'cells-region',
    axis: 'x',
    gap: 0,
    firstId: 'left',
    secondId: 'right',
    separatorId: 'cut'
  });
  if (!split.ok) throw new Error('Bad fixture');
  data = setCustomPrintVolume(
    setCompartmentDividerMode(
      setCompartmentDividerHeight(replaceLevelLayout(data, 'cells', split.layout), 'cells', 20),
      'cells',
      'removable'
    ),
    { bedWidth: 256, bedDepth: 256, buildHeight: 250, margin: 5 }
  );
  const model = createCustomManufacturing(data);
  const result = await buildCustomManufacturingExport(data, model, { format: '3mf' });
  const output = await files(result.blob),
    config = output['Metadata/model_settings.config'];
  const ordered = [...model.pieces].sort((a, b) => a.plateIndex - b.plateIndex);
  const insertIndex = ordered.findIndex((p) => p.kind === 'divider');
  expect(insertIndex).toBeGreaterThanOrEqual(0);
  const object = config.match(new RegExp(`<object id="${insertIndex + 1}">([\\s\\S]*?)<\\/object>`))![1];
  expect(object).toContain(
    `key="sparse_infill_density" value="${native.profiles.draft.settings.sparse_infill_density}"`
  );
  expect(object).toContain(`key="top_shell_layers" value="${native.profiles.draft.settings.top_shell_layers}"`);
  expect([...output['3D/3dmodel.model'].matchAll(/<object\b/g)]).toHaveLength(model.pieces.length);
  const insert = ordered[insertIndex];
  const only = await buildShelfPlatesExport(
    {
      plates: [
        {
          name: 'Insert only',
          pieces: [
            {
              name: insert.name,
              geometry: jscad.transforms.translate(
                [-insert.plateIndex * (data.manufacturing!.bedWidth + 20), 0, 0],
                insert.geometry
              ),
              part: 'divider'
            }
          ]
        }
      ],
      warnings: []
    },
    { ...data.manufacturing!, split: true, jointClearance: 0.15 },
    'Insert only',
    undefined,
    { ...profiles, base: profiles.shell }
  );
  const onlyFiles = await files(only.blob);
  expect(JSON.parse(onlyFiles['Metadata/project_settings.config']).print_settings_id).toBe(
    'InsertForge · Bambu 0.28 Extra Draft'
  );
  expect(JSON.parse(onlyFiles['Metadata/process_settings_1.config']).sparse_infill_density).toBe(
    native.profiles.draft.settings.sparse_infill_density
  );
  const stl = await buildCustomManufacturingExport(data, model, { format: 'stl', pieceId: insert.id });
  expect(stl.filename).toContain('removable-divider');
  expect(stl.blob.size).toBeGreaterThan(84);
});
