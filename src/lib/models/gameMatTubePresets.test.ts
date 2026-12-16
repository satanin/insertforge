import { expect, it } from 'vitest';
import { TUBE_SYSTEM_PRESETS } from './gameMatTubeSystemPresets';
import { applyTubePreset, parseTubePreset, parseTubePresets, tubeMatchesPreset, tubePresetDesign } from './gameMatTubePresets';
import { defaultGameMatTube, planGameMatTube } from './gameMatTube';
import { planOriginalGameMatTube } from './gameMatTubeOriginal';

const referencePreset = TUBE_SYSTEM_PRESETS.find(preset => preset.id === 'deep-rock-galactic-official-playmat')!;

it('loads the measured reference while keeping the printer and original document', () => {
  const preset = referencePreset;
  expect(preset.name).toContain('Deep Rock Galactic');
  const current = { ...defaultGameMatTube, bedWidth: 230, bedDepth: 240, buildHeight: 180, margin: 3 };
  const copy = structuredClone(current), next = applyTubePreset(preset, current);
  expect(next).toMatchObject({ version: 4, matDiameter: 62, matLength: 610, wall: 4,
    bedWidth: 230, bedDepth: 240, buildHeight: 180, margin: 3, labelText: 'Deep Rock Galactic', labelTextMode: 'inlay' });
  expect(planGameMatTube(next).count).toBe(4);
  expect(current).toEqual(copy);
  expect(tubeMatchesPreset(next, preset)).toBe(true);
  expect(tubeMatchesPreset({ ...next, matLength: 600 }, preset)).toBe(false);
  expect(tubeMatchesPreset({ ...next, buildHeight: 240 }, preset)).toBe(true);
});

it('rejects a preset that cannot fit the current printer without resizing', () => {
  const current = { ...defaultGameMatTube, bedWidth: 120, bedDepth: 120 };
  const copy = structuredClone(current);
  expect(() => applyTubePreset(referencePreset, current)).toThrow(/label.*bed/i);
  expect(current).toEqual(copy);
});

it('validates catalogs and exports complete design values without printer data', () => {
  const preset = referencePreset;
  expect(parseTubePreset(JSON.parse(JSON.stringify(preset)))).toEqual(preset);
  expect(tubePresetDesign(applyTubePreset(preset, defaultGameMatTube))).toEqual(preset.tube);
  expect(preset.tube).not.toHaveProperty('bedWidth');
  expect(preset.tube).not.toHaveProperty('buildHeight');
  expect(() => parseTubePresets([preset, preset])).toThrow(/unique/);
  expect(() => parseTubePreset({ ...preset, id: '../invalid' })).toThrow(/ID/);
  expect(() => parseTubePreset({ ...preset, tube: { ...preset.tube, version: 3 } })).toThrow();
  expect(() => parseTubePreset({ ...preset, tube: { ...preset.tube, wall: 0.1 } })).toThrow(/wall/);
});

it.each(['castles-of-burgundy-special-edition-playmat', 'harakiri-blades-of-honor-playmat'])('fits the supplied 420 × Ø60 mm mat with explicit allowances: %s', id => {
  const preset = TUBE_SYSTEM_PRESETS.find(preset => preset.id === id)!;
  expect(preset).toBeDefined();
  const params = applyTubePreset(preset, defaultGameMatTube), plan = planOriginalGameMatTube(params);
  expect(plan.bore - 60).toBe(2);
  expect(plan.usefulLength - 420).toBeCloseTo(4.1, 7);
  expect(plan.length).toBe(431.4);
  expect(plan.count).toBe(2);
  expect(plan.height).toBeCloseTo(233.2, 7);
  expect(params).toMatchObject({ version: 4, labelAutoLength: true, labelTextMode: 'inlay' });
  expect(plan.label!.slotLength).toBeLessThanOrEqual(150);
  expect(preset.reference).toContain('420 mm length × 60 mm rolled diameter');
});
