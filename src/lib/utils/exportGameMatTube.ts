import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { Project } from '$lib/types/project';
import type { ShelfManufacturingSettings } from '$lib/models/shelfManufacturing';
import { gameMatTubePrintPose, layoutGameMatTubePrint, planGameMatTube, type GameMatTube } from '$lib/models/gameMatTube';
import { buildShelfPlatesExport } from './exportShelfProject';

/** Use the cached tube solids and the same plate layout as Print bed. Bed-local
 * coordinates are shifted from a centred preview to the slicer's positive X/Y. */
export function planGameMatTubeExport(params: GameMatTube, parts: Geom3[], labelText?: Geom3) {
  const plan = planGameMatTube(params);
  if (parts.length !== plan.parts.length) throw new Error('Generate all current tube sections and accessories before exporting.');
  if (params.version === 4 && plan.label && params.labelText?.trim() && params.labelTextMode === 'inlay' && !labelText)
    throw new Error('Generate the two-colour label text before exporting.');
  const settings: ShelfManufacturingSettings = {
    bedWidth: params.bedWidth, bedDepth: params.bedDepth, buildHeight: params.buildHeight,
    margin: params.margin, split: false, jointClearance: 0.15,
    bambuBrimWidth: Math.max(0, Math.min(5, params.margin - 0.2))
  };
  const plates = layoutGameMatTubePrint(params).map((placements, index) => ({
    name: `Game Mat Tube - Plate ${index + 1}`,
    pieces: placements.flatMap(placement => {
      const pose = gameMatTubePrintPose(placement.index, plan.count, plan.parts[placement.index].height);
      const geometry = jscad.transforms.translate([
        params.bedWidth / 2 + placement.x, params.bedDepth / 2 + placement.y, pose.z
      ], jscad.transforms.rotateZ(placement.rotationZ, jscad.transforms.rotateX(pose.rotationX, parts[placement.index])));
      const [low, high] = jscad.measurements.measureBoundingBox(geometry);
      if ([...low, ...high].some(n => !Number.isFinite(n)) ||
        low[0] < params.margin - 1e-6 || low[1] < params.margin - 1e-6 || low[2] < -1e-6 ||
        high[0] > params.bedWidth - params.margin + 1e-6 || high[1] > params.bedDepth - params.margin + 1e-6 ||
        high[2] > params.buildHeight + 1e-6) throw new Error(`Section ${placement.index + 1} exceeds the configured print volume.`);
      const label = placement.index === plan.count;
      const groupKey = label && labelText ? 'tube-label' : undefined;
      const body = { name: `${placement.index + 1} - ${plan.parts[placement.index].name}`, geometry, meshPrepared: true, groupKey, extruder: label ? 1 : undefined };
      if (!groupKey || !labelText) return [body];
      const text = jscad.transforms.translate([params.bedWidth / 2 + placement.x, params.bedDepth / 2 + placement.y, pose.z],
        jscad.transforms.rotateZ(placement.rotationZ, jscad.transforms.rotateX(pose.rotationX, labelText)));
      return [body, { name: `${placement.index + 1} - Label text`, geometry: text, meshPrepared: true, groupKey, extruder: 2 }];
    })
  }));
  return { plates, warnings: [], settings };
}

export async function buildGameMatTubeExport(params: GameMatTube, parts: Geom3[], project: Project, labelText?: Geom3) {
  if (project.projectType !== 'game-mat-tube' || (Object.keys(params) as (keyof GameMatTube)[]).some(key => project.gameMatTube?.[key] !== params[key]))
    throw new Error('The saved tube snapshot does not match the generated geometry. Generate it again.');
  const { settings, ...plan } = planGameMatTubeExport(params, parts, labelText);
  // No shell/drawer classification: the shared writer uses official Extra Draft,
  // neutral machine/filament settings and welded, separate mesh objects.
  return buildShelfPlatesExport(plan, settings, project.name, project);
}
