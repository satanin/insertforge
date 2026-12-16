import { defaultGameMatTube, parseGameMatTube, planGameMatTube, type GameMatTube } from './gameMatTube';
import { recoveredGameMatTubeDefaults } from './gameMatTubeOriginal';

/** Preserve saved values; only the recovered frame/snap options are new. */
export function upgradeGameMatTubeToV4(input: GameMatTube): GameMatTube {
  const previous = input.version === 1 ? upgradeGameMatTubeToV3(input) : parseGameMatTube(input);
  const next = parseGameMatTube({ ...recoveredGameMatTubeDefaults, ...previous,
    version: 4, sourceRevision: recoveredGameMatTubeDefaults.sourceRevision });
  const before = planGameMatTube(previous), after = planGameMatTube(next);
  for (const key of ['bore', 'outerDiameter', 'length', 'overlap', 'count', 'height'] as const) {
    if (Math.abs(before[key] - after[key]) > 1e-6) throw new Error('The saved dimensions cannot be preserved within v4 limits. The document has not been changed.');
  }
  return next;
}

/** Explicit design transition, never used while loading a saved document.
 * V1 describes mat size plus clearances; v3 describes bore and assembled size.
 * Preserve those effective dimensions and the male overlap, not just numbers
 * whose meaning changed. The new thread/pattern/label profiles remain v3's. */
export function upgradeGameMatTubeToV3(input: GameMatTube): GameMatTube {
  if (input.version === 4) throw new Error('Keep the v4 document with its matching generator. Downgrading is not supported.');
  const previous = parseGameMatTube(input), before = planGameMatTube(previous);
  const next = parseGameMatTube({ ...defaultGameMatTube, ...previous, version: 3,
    sourceRevision: defaultGameMatTube.sourceRevision,
    matDiameter: before.bore, matLength: before.length,
    diameterClearance: 0, lengthClearance: 0,
    threadLength: previous.version === 1 ? before.overlap + 5 : previous.threadLength
  });
  const after = planGameMatTube(next);
  for (const key of ['bore', 'outerDiameter', 'length', 'overlap', 'count', 'height'] as const) {
    if (Math.abs(before[key] - after[key]) > 1e-6) throw new Error('The current dimensions or section layout cannot be preserved within the v3 limits. The draft has not been changed.');
  }
  return next;
}
