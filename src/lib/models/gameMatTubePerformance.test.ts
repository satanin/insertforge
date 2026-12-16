// @vitest-environment node
import { expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { originalLabelJscad, originalTubeJscadPart, printableTubeLabelParts } from './gameMatTubeJscad';
import { planOriginalGameMatTube } from './gameMatTubeOriginal';
import { parseGameMatTube } from './gameMatTube';
import preset from '$lib/presets/game-mat-tube/castles-of-burgundy-special-edition.json';
import { booleanJscadTube, TubePatternCache } from './gameMatTube/jscadBoolean';
import { compareTubeSurfaces } from './gameMatTube/surfaceComparison';
import { tubeLabelTextCutters } from './gameMatTubeLabelText';
import { prepareShelfMesh } from '$lib/utils/prepareShelfMesh';

it.skipIf(process.env.TUBE_PERFORMANCE !== '1')('profiles a patterned cap and label independently', async () => {
  const p = parseGameMatTube({ ...preset.tube, bedWidth: 250, bedDepth: 250, buildHeight: 240, margin: 2 });
  const index = planOriginalGameMatTube(p).count - 1;
  let start = performance.now();
  const cap = await originalTubeJscadPart(p, index, message => console.log('stage', message, performance.now() - start));
  console.log('patterned cap ms', performance.now() - start, 'polygons', cap.polygons.length);
  start = performance.now();
  await printableTubeLabelParts(p);
  console.log('label only ms', performance.now() - start);
  const cache = new TubePatternCache();
  try {
    start = performance.now();
    const cold = await originalTubeJscadPart(p, index, undefined, cache);
    console.log('cached pipeline cold cap ms', performance.now() - start);
    expect(jscad.measurements.measureVolume(cold)).toBeCloseTo(jscad.measurements.measureVolume(cap), 5);
    const distance = compareTubeSurfaces(cap, cold, 600);
    expect(distance.aToB.max).toBeLessThan(0.00005);
    expect(distance.bToA.max).toBeLessThan(0.00005);
    start = performance.now();
    const changed = { ...p, labelText: 'Álvaro' };
    const warm = await originalTubeJscadPart(changed, index, undefined, cache);
    console.log('changed automatic label warm cap ms', performance.now() - start);
    const reference = await originalTubeJscadPart(changed, index);
    const changedDistance = compareTubeSurfaces(reference, warm, 600);
    expect(changedDistance.aToB.max).toBeLessThan(0.00005);
    expect(changedDistance.bToA.max).toBeLessThan(0.00005);
    expect(jscad.measurements.measureVolume(warm)).toBeCloseTo(jscad.measurements.measureVolume(reference), 5);
  } finally { cache.clear(); }
}, 180000);

it('reuses the engraving outlines for inlay without changing either label surface', async () => {
  const p = parseGameMatTube({ ...preset.tube, bedWidth: 250, bedDepth: 250, buildHeight: 240, margin: 2 });
  const label = planOriginalGameMatTube(p).label!;
  let start = performance.now();
  const blank = prepareShelfMesh(originalLabelJscad(p), true);
  const body = await booleanJscadTube([blank], tubeLabelTextCutters(p, label).map(solid => prepareShelfMesh(solid, true)));
  const text = await booleanJscadTube(tubeLabelTextCutters(p, label, 0).map(solid => prepareShelfMesh(solid, true)), []);
  const before = performance.now() - start;
  start = performance.now();
  const optimized = await printableTubeLabelParts(p);
  console.log('label before/after ms', before, performance.now() - start);
  for (const [a, b] of [[body, optimized.body], [text, optimized.text!]]) {
    const distance = compareTubeSurfaces(a, b, 600);
    expect(distance.aToB.max).toBeLessThan(0.00005);
    expect(distance.bToA.max).toBeLessThan(0.00005);
    expect(jscad.measurements.measureVolume(a)).toBeCloseTo(jscad.measurements.measureVolume(b), 5);
  }
}, 30000);
