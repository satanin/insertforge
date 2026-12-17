import jscad from '@jscad/modeling';
import { parseGameMatTube, type GameMatTube } from './gameMatTube';
import { planOriginalGameMatTube } from './gameMatTubeOriginal';
import { originalTubeJscadPart, printableTubeLabelParts } from './gameMatTubeJscad';
import { booleanJscadTube, clipJscadTube, TubePatternCache } from './gameMatTube/jscadBoolean';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';

export function planTubeFitSample(source: GameMatTube) {
  if (source.version !== 4) throw new Error('This label fit sample requires an explicit v4 project.');
  const params = parseGameMatTube({ ...source, labelEnabled: true, labelText: 'AB', labelTextHeight: Math.max(6, source.labelTextHeight ?? 4), labelTextDepth: Math.max(0.4, source.labelTextDepth ?? 0.3), labelAutoLength: true, labelTextMode: 'inlay' });
  const plan = planOriginalGameMatTube(params), label = plan.label!;
  const engagement = Math.min(15, plan.overlap), ringHeight = engagement + 2;
  const frameWidth = Math.max(2.8, params.labelRailBite! + label.clearance + 1.8);
  const opening = Math.max(0.6, label.channelWidth - 2 * Math.max(0.2, params.labelRailBite!));
  const radius = plan.outerDiameter / 2;
  const halfWidth = (opening + 2 * frameWidth) / (2 * radius) * (radius + params.labelFrameDepth! + 0.02) + 1.5;
  if (halfWidth >= plan.bore / 2) throw new Error('This source needs a wider-backed label coupon; do not reduce the original wall.');
  const innerX = Math.sqrt((plan.bore / 2) ** 2 - halfWidth ** 2) - 0.5;
  const capHeight = plan.parts[plan.count - 1].height;
  const hostBottom = Math.max(0, label.z0 - frameWidth - 1);
  if (capHeight < ringHeight || hostBottom < ringHeight) throw new Error('The sample regions overlap; keep the original interface and use a longer source tube.');
  return { params, plan, engagement, ringHeight, hostBottom, halfWidth, innerX, capHeight };
}

function onBed(geometry: Geom3) {
  const centered = jscad.transforms.center({ axes: [true, true, false] }, geometry);
  const [low] = jscad.measurements.measureBoundingBox(centered);
  return jscad.transforms.translate([0, 0, -low[2]], centered);
}

export async function createTubeFitSample(source: GameMatTube) {
  const sample = planTubeFitSample(source), { params, plan, engagement, ringHeight, halfWidth, innerX, capHeight, hostBottom } = sample;
  const radius = plan.outerDiameter / 2, limit = radius + params.labelFrameDepth! + 1;
  // The male interface has no external pattern. Keep its exact original tip,
  // with an original shoulder moved below the cropped thread as a small grip.
  const base = await originalTubeJscadPart({ ...params, surfacePattern: false }, 0);
  const baseHeight = plan.parts[0].height, shoulderZ = baseHeight - plan.overlap;
  const tipBottom = baseHeight - engagement;
  const tip = await clipJscadTube(base, [-limit, -limit, tipBottom], [limit, limit, baseHeight + 0.01]);
  const shoulder = await clipJscadTube(base, [-limit, -limit, shoulderZ - 2], [limit, limit, shoulderZ + 0.1]);
  const male = onBed(await booleanJscadTube([
    jscad.transforms.translate([0, 0, 2 - tipBottom], tip),
    jscad.transforms.translate([0, 0, 2 - shoulderZ], shoulder)
  ], []));
  const cache = new TubePatternCache();
  let cap: Geom3;
  try { cap = await originalTubeJscadPart(params, plan.count - 1, undefined, cache); }
  finally { cache.clear(); }
  const female = onBed(jscad.transforms.rotateX(Math.PI, await clipJscadTube(cap,
    [-limit, -limit, -0.01], [limit, limit, ringHeight])));
  const host = onBed(jscad.transforms.rotateX(Math.PI, await clipJscadTube(cap,
    [innerX, -halfWidth, hostBottom], [limit, halfWidth, capHeight + 0.01])));
  const label = await printableTubeLabelParts(params);
  if (!label.text) throw new Error('Missing two-colour sample text.');
  const colour = jscad.colors.hexToRgb(params.labelColor ?? '#f0e2ba');
  for (const solid of [male, female, host]) solid.color = colour;
  return { ...sample, source: parseGameMatTube(source), pieces: [
    { name: 'Male thread - 1.5 turns', geometry: male },
    { name: 'Female thread - entry', geometry: female },
    { name: 'Curved label slot and snap', geometry: host },
    { name: 'AB label', geometry: label.body, text: label.text }
  ] };
}
