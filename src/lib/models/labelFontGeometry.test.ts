// @vitest-environment node
import { expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { LABEL_FONTS, parseLabelFont } from './labelFontCatalog';
import { outlineLabelText, extrudeOutlineLabelText } from './labelFontGeometry';
import { createDividerTextGeometry, defaultCardStorageParams, resolveCardStorage } from './cardStorageTray';
import { parseGameMatTube } from './gameMatTube';
import { recoveredGameMatTubeDefaults, planOriginalGameMatTube } from './gameMatTubeOriginal';
import { measureTubeLabelText } from './gameMatTubeLabelText';
import { printableTubeLabelParts } from './gameMatTubeJscad';
import { applyTubePreset, parseTubePreset } from './gameMatTubePresets';

const volume = jscad.measurements.measureVolume;

it('preserves the original stroke geometry when no font was saved', () => {
  expect(parseLabelFont(undefined)).toBe('legacy');
  expect(parseGameMatTube(recoveredGameMatTubeDefaults).labelFont).toBeUndefined();
  expect(createDividerTextGeometry('SEÑOR', 1.2, 0.4)).toEqual(createDividerTextGeometry('SEÑOR', 1.2, 0.4, 'legacy'));
  const p = { ...recoveredGameMatTubeDefaults, labelText: 'SEÑOR' };
  expect(measureTubeLabelText(p)).toEqual(measureTubeLabelText({ ...p, labelFont: 'legacy' }));
  expect(() => parseLabelFont('missing')).toThrow(/Unsupported/);
  expect(() => parseGameMatTube({ ...p, labelFont: 'missing' })).toThrow(/Unsupported/);
});

it.each(LABEL_FONTS.filter(font => font.id !== 'legacy'))('builds $id outlines with holes, accents and case', font => {
  const outline = outlineLabelText('O', font.id, 4), solid = extrudeOutlineLabelText(outline, 0.3);
  expect(volume(solid)).toBeGreaterThan(0);
  expect(volume(solid)).toBeLessThan(volume(jscad.hulls.hull(solid)) * 0.9);
  expect(jscad.measurements.measureBoundingBox(solid)[1][1]).toBeCloseTo(4, 4);
  const accents = extrudeOutlineLabelText(outlineLabelText('ÁÉÑü', font.id, 4), 0.3);
  expect(volume(accents)).toBeGreaterThan(0);
  expect(outlineLabelText('Game', font.id, 4).width).not.toBe(outlineLabelText('GAME', font.id, 4).width);
  expect(() => outlineLabelText('Game 🐉', font.id, 4)).toThrow(/does not support/);
  const divider = createDividerTextGeometry('O', 1.2, 0.4, font.id)!;
  expect(jscad.measurements.measureBoundingBox(divider)[1][2]).toBeCloseTo(0.4, 6);
});

it.each(LABEL_FONTS.filter(font => font.id !== 'legacy'))('fits and fills a tube label with $id without changing its mechanical bounds', async font => {
  const p = { ...recoveredGameMatTubeDefaults, labelText: 'Álvaro', labelFont: font.id,
    labelAutoLength: true, labelTextMode: 'inlay' as const };
  const plan = planOriginalGameMatTube(p), layout = measureTubeLabelText(p)!;
  expect(plan.label!.tagLength - layout.textLength).toBeCloseTo(4.4, 3);
  const parts = await printableTubeLabelParts(p);
  const blank = await printableTubeLabelParts({ ...p, labelText: '', labelAutoLength: false, labelLength: plan.label!.slotLength });
  expect(parts.text).toBeDefined();
  expect(volume(parts.body) + volume(parts.text!)).toBeCloseTo(volume(blank.body), 4);
  expect(jscad.measurements.measureBoundingBox(parts.body)).toEqual(jscad.measurements.measureBoundingBox(blank.body));
  const preset = parseTubePreset({ id: 'font-test', name: 'Font test', reference: 'Test', tube: p });
  expect(applyTubePreset(preset, recoveredGameMatTubeDefaults).labelFont).toBe(font.id);
  expect(parseGameMatTube(JSON.parse(JSON.stringify(p)))).toEqual(p);
});

it('reports unsupported divider glyphs and fonts before generation', () => {
  const cards = [{ id: 'standard', name: 'Standard', width: 63, length: 88, thickness: 0.3 }];
  const params = { ...defaultCardStorageParams, dividers: [{ id: 'one', label: '🐉', tab: 'left' as const, font: 'anton' as const }] };
  expect(resolveCardStorage(params, cards).errors.join(' ')).toMatch(/Divider 1.*does not support/);
});
