import { expect, it } from 'vitest';
import { defaultGameMatTube, prototypeGameMatTubeDefaults, planGameMatTube } from './gameMatTube';
import { upgradeGameMatTubeToV3, upgradeGameMatTubeToV4 } from './gameMatTubeMigration';

it('preserves effective v1 dimensions, overlap, sections and existing options', () => {
  const before = { ...prototypeGameMatTubeDefaults, matDiameter: 66.5, matLength: 430, wall: 4.5, surfacePattern: true, labelEnabled: true };
  const next = upgradeGameMatTubeToV3(before);
  expect(next).toMatchObject({ version: 3, matDiameter: 68.5, matLength: 441.4, diameterClearance: 0, lengthClearance: 0,
    wall: 4.5, endWall: 3.7, threadLength: 40, surfacePattern: true, patternDepth: 0.2, patternLanes: 16,
    labelEnabled: true, labelWidth: 12, labelLength: 120, labelThickness: 0.8, labelClearance: 0.25 });
  const a = planGameMatTube(before), b = planGameMatTube(next);
  for (const key of ['bore', 'outerDiameter', 'length', 'overlap', 'count', 'height'] as const) expect(b[key]).toBeCloseTo(a[key], 7);
  expect(before.version).toBe(1);
});

it('preserves v2 parameters when changing the generator', () => {
  const before = { ...defaultGameMatTube, version: 2 as const, matLength: 650, wall: 5.5, surfacePattern: true };
  expect(upgradeGameMatTubeToV3(before)).toEqual({ ...before, version: 3 });
});

it('rejects incompatible original limits without resizing or mutating the draft', () => {
  const before = { ...prototypeGameMatTubeDefaults, threadLength: 50 };
  const copy = structuredClone(before);
  expect(() => upgradeGameMatTubeToV3(before)).toThrow(/threadLength/);
  expect(before).toEqual(copy);
});

it('preserves all saved options and dimensions on explicit v3 to v4 transition', () => {
  const before = { ...defaultGameMatTube, matDiameter: 67, matLength: 441.4, wall: 4.25,
    surfacePattern: true, labelWidth: 12, endBevel: 3 };
  const copy = structuredClone(before), next = upgradeGameMatTubeToV4(before);
  for (const [key, value] of Object.entries(before)) {
    if (key !== 'version' && key !== 'sourceRevision') expect(next[key as keyof typeof next]).toEqual(value);
  }
  expect(next).toMatchObject({ version: 4, labelSnapEnabled: true, labelFrameDepth: 0.8, labelFrameBevel: 2.5 });
  expect(before).toEqual(copy);
  expect(() => upgradeGameMatTubeToV4({ ...before, wall: 10 })).toThrow(/wall/);
});
