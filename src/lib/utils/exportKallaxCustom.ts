import customProcesses from '$lib/data/bambuKallaxCustomProcesses.json';
import type { KallaxCustomDesigner } from '$lib/models/kallaxCustomDesigner';
import { KALLAX_CUSTOM_WORKSPACE_NAME } from '$lib/models/kallaxCustomDesigner';
import type { createCustomManufacturing } from '$lib/models/kallaxCustomManufacturing';
import type { Project } from '$lib/types/project';
import jscad from '@jscad/modeling';
import stl from '@jscad/stl-serializer';
import { sanitizeExportName } from './exportNames';
import { buildShelfPlatesExport } from './exportShelfProject';
import { prepareShelfMesh } from './prepareShelfMesh';

export type CustomExportRequest = { format: 'stl'; pieceId: string } | { format: '3mf'; plateIndex?: number };
type Manufacturing = ReturnType<typeof createCustomManufacturing>;

/** Use the cached manufacturing solids, never regenerate cuts or change the support face during export. */
export async function buildCustomManufacturingExport(
  data: KallaxCustomDesigner,
  model: Manufacturing,
  request: CustomExportRequest,
  sourceProject?: Project
) {
  if (sourceProject && sourceProject.projectType !== 'kallax-custom')
    throw new Error('Choose a Custom Designer project.');
  const projectName = sourceProject?.name.trim() || KALLAX_CUSTOM_WORKSPACE_NAME;
  const basename = sanitizeExportName(projectName);
  const project = sourceProject ? { ...sourceProject, customDesigner: data } : undefined;
  if (request.format === 'stl') {
    const piece = model.pieces.find((p) => p.id === request.pieceId);
    if (!piece) throw new Error('Select an available manufacturing piece.');
    if (!piece.fits) throw new Error('This piece exceeds the configured print volume.');
    const [low] = jscad.measurements.measureBoundingBox(piece.geometry);
    // Drop display/plate translation only; retain the exact print orientation.
    const geometry = prepareShelfMesh(jscad.transforms.translate([-low[0], -low[1], -low[2]], piece.geometry));
    return {
      filename: `${basename}-${sanitizeExportName(piece.name)}.stl`,
      blob: new Blob(stl.serialize({ binary: true }, geometry))
    };
  }
  const settings = data.manufacturing;
  if (!settings || !model.configured) throw new Error('Apply your print volume before exporting plates.');
  const index = request.plateIndex;
  if (index !== undefined && (!Number.isInteger(index) || index < 0 || index >= model.plates))
    throw new Error('Select an available print plate.');
  const indices = index === undefined ? Array.from({ length: model.plates }, (_, i) => i) : [index];
  if (!indices.length) throw new Error('There are no manufacturing pieces to export.');
  if (indices.length > 36) throw new Error('This export exceeds 36 plates. Export individual plates instead.');
  const plates = indices.map((plateIndex) => {
    const pieces = model.pieces.filter((p) => p.plateIndex === plateIndex);
    if (!pieces.length) throw new Error('The selected plate has no pieces.');
    if (pieces.some((p) => !p.fits))
      throw new Error(`Plate ${plateIndex + 1} contains pieces outside the print volume.`);
    return {
      name: `${projectName} - Plate ${plateIndex + 1}`,
      pieces: pieces.map((piece) => {
        const source =
          piece.kind === 'key' ? model.pieces.find((p) => p.sourceId === piece.sourceId && p.kind !== 'key') : piece;
        if (!source || (source.kind !== 'shell' && source.kind !== 'drawer' && source.kind !== 'divider'))
          throw new Error('Missing section key owner.');
        return {
          name: piece.name,
          part: source.kind,
          geometry: jscad.transforms.translate([-plateIndex * (settings.bedWidth + 20), 0, 0], piece.geometry)
        };
      })
    };
  });
  const result = await buildShelfPlatesExport(
    { plates, warnings: model.warnings },
    { ...settings, split: true, jointClearance: 0.15, bambuBrimWidth: Math.max(0, Math.min(5, settings.margin - 0.2)) },
    projectName,
    project,
    { ...customProcesses, base: customProcesses.shell }
  );
  return {
    ...result,
    filename: index === undefined ? `${basename}-all-plates.3mf` : `${basename}-plate-${index + 1}.3mf`
  };
}
