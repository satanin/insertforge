// @vitest-environment node
import { expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js';
import type { Project } from '$lib/types/project';
import { prototypeGameMatTubeDefaults as defaultGameMatTube, layoutGameMatTubePrint, planGameMatTube } from '$lib/models/gameMatTube';
import { createGameMatTubeParts } from '$lib/models/gameMatTubeGeometry';
import { buildGameMatTubeExport, planGameMatTubeExport } from './exportGameMatTube';

it('exports cached sections on the exact preview plates with separate meshes, placement and Extra Draft', async () => {
  const params = { ...defaultGameMatTube, matLength: 900, bedWidth: 85 };
  const parts = createGameMatTubeParts(params), plan = planGameMatTube(params);
  const plates = layoutGameMatTubePrint(params);
  const exported = planGameMatTubeExport(params, parts);
  expect(exported.plates).toHaveLength(2);
  exported.plates.forEach((plate, index) => plate.pieces.forEach((piece, slot) => {
    const [low, high] = jscad.measurements.measureBoundingBox(piece.geometry);
    expect((low[0] + high[0]) / 2).toBeCloseTo(params.bedWidth / 2 + plates[index][slot].x);
    expect((low[1] + high[1]) / 2).toBeCloseTo(params.bedDepth / 2 + plates[index][slot].y);
    expect(low[2]).toBeCloseTo(0); expect(high[2]).toBeCloseTo(plan.height);
  }));
  const project = { projectType: 'game-mat-tube', name: 'My tube', gameMatTube: params } as Project;
  const result = await buildGameMatTubeExport(params, parts, project);
  expect(result.plateCount).toBe(2);
  const reader = new ZipReader(new BlobReader(result.blob));
  try {
    const entries = await reader.getEntries();
    const text = async (name: string) => {
      const entry = entries.find(entry => entry.filename === name);
      if (!entry || entry.directory) throw new Error(`Missing ${name}`);
      return entry.getData!(new TextWriter());
    };
    const config = await text('Metadata/model_settings.config');
    expect([...config.matchAll(/<plate>/g)]).toHaveLength(2);
    expect([...config.matchAll(/<model_instance>/g)]).toHaveLength(5);
    const model = await text('3D/3dmodel.model');
    expect([...model.matchAll(/<mesh>/g)]).toHaveLength(5);
    const meshes = [...model.matchAll(/<object\b[^>]*>[\s\S]*?<\/object>/g)];
    let objectIndex = 0;
    exported.plates.forEach((plate, plateIndex) => plate.pieces.forEach(piece => {
      const vertices = [...meshes[objectIndex++][0].matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"\/>/g)].map(match => match.slice(1).map(Number));
      const bounds = jscad.measurements.measureBoundingBox(piece.geometry);
      // Shared writer lays the two plate origins side by side for the slicer.
      for (let axis = 0; axis < 3; axis++) {
        const offset = axis === 0 ? plateIndex * params.bedWidth * 1.2 : 0;
        expect(vertices.reduce((low, v) => Math.min(low, v[axis]), Infinity)).toBeCloseTo(bounds[0][axis] + offset, 6);
        expect(vertices.reduce((high, v) => Math.max(high, v[axis]), -Infinity)).toBeCloseTo(bounds[1][axis] + offset, 6);
      }
    }));
    expect(model).not.toContain('Print bed');
    const settings = JSON.parse(await text('Metadata/project_settings.config'));
    expect(settings.print_settings_id).toContain('Extra Draft');
    expect(settings.printable_area).toEqual(['0x0', '85x0', '85x250', '0x250']);
    expect(Number(settings.brim_width)).toBeLessThanOrEqual(params.margin - 0.2);
    expect(JSON.parse(await text('Metadata/insertforge-project.json'))).toEqual(project);
  } finally { await reader.close(); }
  await expect(buildGameMatTubeExport(params, parts, { ...project, gameMatTube: { ...params, matLength: 430 } })).rejects.toThrow(/snapshot/);
  expect(() => planGameMatTubeExport(params, parts.slice(1))).toThrow(/all current/);
}, 90000);
