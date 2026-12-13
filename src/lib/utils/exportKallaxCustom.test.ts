// @vitest-environment node
import processes from '$lib/data/bambuKallaxCustomProcesses.json';
import { createCustomDesigner, resizeCustomDesigner, setCustomPrintVolume } from '$lib/models/kallaxCustomDesigner';
import { createCustomManufacturing } from '$lib/models/kallaxCustomManufacturing';
import jscad from '@jscad/modeling';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildCustomManufacturingExport } from './exportKallaxCustom';
import { importProjectFromJson } from './storage';

const data = setCustomPrintVolume(resizeCustomDesigner(createCustomDesigner(), 160, 117), {
  bedWidth: 256,
  bedDepth: 256,
  buildHeight: 250,
  margin: 5
});
let model: ReturnType<typeof createCustomManufacturing>;
beforeAll(() => {
  model = createCustomManufacturing(data);
});
async function archive(blob: Blob) {
  const reader = new ZipReader(new BlobReader(blob));
  try {
    const result: Record<string, string> = {};
    for (const entry of await reader.getEntries())
      if (!entry.directory) result[entry.filename] = await entry.getData!(new TextWriter());
    return result;
  } finally {
    await reader.close();
  }
}
function bounds(vertices: number[][]) {
  return [
    [0, 1, 2].map((axis) => Math.min(...vertices.map((p) => p[axis]))),
    [0, 1, 2].map((axis) => Math.max(...vertices.map((p) => p[axis])))
  ];
}
describe('Custom manufacturing export', () => {
  it('uses the project name in filenames and embeds the exact editable manufacturing snapshot', async () => {
    const project = importProjectFromJson(
      JSON.stringify({
        name: 'Dados & Fichas',
        projectType: 'kallax-custom',
        customDesigner: createCustomDesigner(),
        layers: [],
        counterShapes: [],
        cardSizes: []
      })
    );
    const stl = await buildCustomManufacturingExport(
      data,
      model,
      { format: 'stl', pieceId: model.pieces[0].id },
      project
    );
    expect(stl.filename).toMatch(/^dados-fichas-.*\.stl$/);
    const result = await buildCustomManufacturingExport(data, model, { format: '3mf' }, project);
    expect(result.filename).toBe('dados-fichas-all-plates.3mf');
    const files = await archive(result.blob),
      snapshot = JSON.parse(files['Metadata/insertforge-project.json']);
    expect(snapshot.name).toBe('Dados & Fichas');
    expect(snapshot.customDesigner).toEqual(data);
    expect(importProjectFromJson(files['Metadata/insertforge-project.json']).customDesigner).toEqual(data);
    expect(JSON.parse(files['Metadata/project_settings.config']).print_settings_id).toBe(
      'Insertforge Kallax Custom Designer v0.1'
    );
    expect(files['Metadata/model_settings.config']).toContain('Dados &amp; Fichas - Plate');
    expect(project.customDesigner).not.toEqual(data);
  });
  it('exports the exact oriented STL at the origin without bed or neighbouring parts', async () => {
    const piece = model.pieces.find((p) => p.kind === 'drawer')!;
    const before = JSON.stringify(data);
    const result = await buildCustomManufacturingExport(data, model, { format: 'stl', pieceId: piece.id });
    const bytes = await result.blob.arrayBuffer(),
      view = new DataView(bytes);
    const count = view.getUint32(80, true);
    expect(bytes.byteLength).toBe(84 + count * 50);
    const vertices: number[][] = [];
    for (let i = 0; i < count; i++)
      for (let j = 0; j < 3; j++)
        vertices.push([0, 1, 2].map((axis) => view.getFloat32(84 + i * 50 + 12 + j * 12 + axis * 4, true)));
    const box = bounds(vertices);
    for (let axis = 0; axis < 3; axis++) {
      expect(box[0][axis]).toBeCloseTo(0, 4);
      // JSCAD serializers generalize with scale-dependent snapping before writing triangles.
      expect(Math.abs(box[1][axis] - piece.size[axis])).toBeLessThan(0.001);
    }
    expect(result.filename).toMatch(/drawer.*\.stl$/);
    expect(JSON.stringify(data)).toBe(before);
  });
  it('exports every section/key once, with welded meshes, plate assignments and matching per-object profiles', async () => {
    const result = await buildCustomManufacturingExport(data, model, { format: '3mf' });
    const files = await archive(result.blob),
      xml = files['3D/3dmodel.model'];
    const objects = [...xml.matchAll(/<object\b[^>]*>([\s\S]*?)<\/object>/g)];
    expect(objects).toHaveLength(model.pieces.length);
    const config = files['Metadata/model_settings.config'];
    expect([...config.matchAll(/<plate>/g)]).toHaveLength(model.plates);
    expect([...config.matchAll(/<model_instance>/g)]).toHaveLength(model.pieces.length);
    const columns = Math.ceil(Math.sqrt(model.plates));
    const orderedPieces = [...model.pieces].sort((a, b) => a.plateIndex - b.plateIndex);
    for (const [i, object] of objects.entries()) {
      const piece = orderedPieces[i];
      const vertices = [...object[1].matchAll(/<vertex\s+x="([^"]+)"\s+y="([^"]+)"\s+z="([^"]+)"/g)].map((m) =>
        m.slice(1).map(Number)
      );
      expect(vertices.length).toBeGreaterThan(0);
      expect(new Set(vertices.map((p) => p.join(','))).size).toBe(vertices.length);
      const box = bounds(vertices),
        expected = jscad.measurements.measureBoundingBox(piece.geometry);
      const offset = [
        (piece.plateIndex % columns) * 256 * 1.2 - piece.plateIndex * 276,
        -Math.floor(piece.plateIndex / columns) * 256 * 1.2,
        0
      ];
      for (let side = 0; side < 2; side++)
        for (let axis = 0; axis < 3; axis++)
          expect(Math.abs(box[side][axis] - expected[side][axis] - offset[axis])).toBeLessThan(0.001);
      const source =
        piece.kind === 'key' ? model.pieces.find((p) => p.sourceId === piece.sourceId && p.kind !== 'key')! : piece;
      const objectConfig = config.match(new RegExp(`<object id="${i + 1}">([\\s\\S]*?)<\\/object>`))![1];
      expect(objectConfig).toContain(
        `key="bottom_shell_layers" value="${processes[source.kind as 'shell' | 'drawer'].settings.bottom_shell_layers}"`
      );
      for (const [key, value] of Object.entries(processes[source.kind as 'shell' | 'drawer'].settings)) {
        if (key.startsWith('brim_')) continue;
        expect(objectConfig).toContain(`key="${key}" value="${Array.isArray(value) ? value[0] : value}"`);
      }
    }
    const settings = JSON.parse(files['Metadata/project_settings.config']);
    expect(settings.print_settings_id).toBe('Insertforge Kallax Custom Designer v0.1');
    expect(settings.sparse_infill_density).toBe('5%');
    expect(JSON.parse(files['Metadata/process_settings_1.config']).name).toBe(settings.print_settings_id);
    expect(settings.printable_area).toEqual(['0x0', '256x0', '256x256', '0x256']);
    expect(settings.printable_height).toBe('250');
    expect(Number(settings.brim_width)).toBeLessThanOrEqual(4.8);
    expect(files['Metadata/process_settings_1.config']).toBeTruthy();
  });
  it.each(['shell', 'drawer'] as const)(
    'embeds the independently versioned Custom Designer process on %s-only plates',
    async (kind) => {
      const sourceKind = (piece: (typeof model.pieces)[number]) =>
        piece.kind === 'key'
          ? model.pieces.find((p) => p.sourceId === piece.sourceId && p.kind !== 'key')!.kind
          : piece.kind;
      const index = Array.from({ length: model.plates }, (_, i) => i).find((i) => {
        const pieces = model.pieces.filter((p) => p.plateIndex === i);
        return pieces.length && pieces.every((p) => sourceKind(p) === kind);
      });
      expect(index).toBeDefined();
      const result = await buildCustomManufacturingExport(data, model, { format: '3mf', plateIndex: index! });
      const files = await archive(result.blob);
      const config = JSON.parse(files['Metadata/project_settings.config']);
      const embedded = JSON.parse(files['Metadata/process_settings_1.config']);
      expect(config.print_settings_id).toBe(processes[kind].name);
      expect(embedded.name).toBe(processes[kind].name);
      for (const [key, value] of Object.entries(processes[kind].settings)) {
        if (key.startsWith('brim_')) continue;
        expect(config[key]).toEqual(value);
        expect(embedded[key]).toEqual(value);
      }
      expect(embedded.machine_start_gcode).toBeUndefined();
    }
  );
  it('exports one selected plate in its local coordinates with only its sections and keys', async () => {
    const index = model.plates - 1;
    const result = await buildCustomManufacturingExport(data, model, { format: '3mf', plateIndex: index });
    const files = await archive(result.blob);
    expect([...files['3D/3dmodel.model'].matchAll(/<object\b/g)]).toHaveLength(
      model.pieces.filter((p) => p.plateIndex === index).length
    );
    expect([...files['Metadata/model_settings.config'].matchAll(/<plate>/g)]).toHaveLength(1);
    expect(result.filename).toBe(`kallax-custom-designer-plate-${index + 1}.3mf`);
    const points = [...files['3D/3dmodel.model'].matchAll(/<vertex\s+x="([^"]+)"\s+y="([^"]+)"\s+z="([^"]+)"/g)].map(
      (m) => m.slice(1).map(Number)
    );
    const box = bounds(points);
    expect(box[0][0]).toBeGreaterThanOrEqual(5 - 1e-5);
    expect(box[0][1]).toBeGreaterThanOrEqual(5 - 1e-5);
    expect(box[1][0]).toBeLessThanOrEqual(251 + 1e-5);
    expect(box[1][1]).toBeLessThanOrEqual(251 + 1e-5);
  });
  it('rejects missing pieces/plates, unspecified printers for plates and oversized targets', async () => {
    await expect(buildCustomManufacturingExport(data, model, { format: 'stl', pieceId: 'missing' })).rejects.toThrow(
      'available'
    );
    await expect(buildCustomManufacturingExport(data, model, { format: '3mf', plateIndex: 999 })).rejects.toThrow(
      'available'
    );
    const raw = createCustomDesigner(),
      complete = createCustomManufacturing(raw);
    await expect(buildCustomManufacturingExport(raw, complete, { format: '3mf' })).rejects.toThrow('print volume');
    expect(
      (await buildCustomManufacturingExport(raw, complete, { format: 'stl', pieceId: complete.pieces[0].id })).blob.size
    ).toBeGreaterThan(84);
    const oversized = { ...model, pieces: model.pieces.map((p) => ({ ...p, fits: false })) };
    await expect(buildCustomManufacturingExport(data, oversized, { format: '3mf' })).rejects.toThrow('outside');
    await expect(
      buildCustomManufacturingExport(data, oversized, { format: 'stl', pieceId: model.pieces[0].id })
    ).rejects.toThrow('exceeds');
  });
});
