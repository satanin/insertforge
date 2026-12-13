import type { KallaxCustomDesigner } from '$lib/models/kallaxCustomDesigner';
import { createCustomManufacturing } from '$lib/models/kallaxCustomManufacturing';
import { shelfPrintBed, type ShelfManufacturingSettings } from '$lib/models/shelfManufacturing';
import { buildCustomManufacturingExport } from '$lib/utils/exportKallaxCustom';
import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';
import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
let cached: { document: KallaxCustomDesigner; model: ReturnType<typeof createCustomManufacturing> } | null = null;
self.onmessage = async ({ data: message }) => {
  if (message.type === 'export') {
    try {
      if (!cached) throw new Error('Prepare manufacturing before exporting.');
      const result = await buildCustomManufacturingExport(
        cached.document,
        cached.model,
        message.request,
        message.project
      );
      const buffer = await result.blob.arrayBuffer();
      self.postMessage({ type: 'export-result', filename: result.filename, buffer }, { transfer: [buffer] });
    } catch (error) {
      self.postMessage({ type: 'export-result', error: error instanceof Error ? error.message : 'Unable to export.' });
    }
    return;
  }
  try {
    cached = null;
    const data = message.document as KallaxCustomDesigner;
    const result = createCustomManufacturing(data);
    cached = { document: data, model: result };
    const serialise = (geometry: Geom3, color: number[]) => {
      const mesh = jscadToBufferGeometry(geometry),
        count = mesh.getAttribute('position').count;
      const colors = mesh.getAttribute('color')?.array ?? new Float32Array(count * 3);
      if (!mesh.hasAttribute('color'))
        for (let i = 0; i < colors.length; i += 3) (colors as Float32Array).set(color, i);
      const output = {
        position: mesh.getAttribute('position').array,
        normal: mesh.getAttribute('normal').array,
        color: colors
      };
      mesh.dispose();
      return output;
    };
    const meshes: {
      id: string;
      kind: string;
      plateIndex: number;
      position: unknown;
      normal: unknown;
      color: unknown;
    }[] = result.pieces.map((p) => ({
      id: p.id,
      kind: p.kind,
      plateIndex: p.plateIndex,
      ...serialise(
        p.geometry,
        !p.fits
          ? [0.9, 0.25, 0.2]
          : p.kind === 'key' || p.kind === 'divider'
            ? [0.3, 0.8, 0.4]
            : p.kind === 'shell'
              ? [0.42, 0.63, 0.78]
              : [0.94, 0.66, 0.33]
      )
    }));
    if (data.manufacturing) {
      const settings: ShelfManufacturingSettings = { ...data.manufacturing, split: true, jointClearance: 0.15 };
      const bed = shelfPrintBed(settings);
      for (let index = 0; index < result.plates; index++)
        meshes.push({
          id: `bed-${index}`,
          kind: 'bed',
          plateIndex: index,
          ...serialise(jscad.transforms.translate([index * (settings.bedWidth + 20), 0, 0], bed), [0.7, 0.7, 0.7])
        });
    }
    const allBounds = result.pieces.map((p) => jscad.measurements.measureBoundingBox(p.geometry));
    self.postMessage({
      meshes,
      pieces: result.pieces.map(({ geometry, useGeometry, ...p }) => p),
      sources: result.sources,
      warnings: result.warnings,
      plates: result.plates,
      width: Math.max(1, ...allBounds.map((b) => b[1][0])),
      depth: Math.max(1, ...allBounds.map((b) => b[1][1]))
    });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Unable to prepare manufacturing.' });
  }
};
