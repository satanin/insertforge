import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import {
  createCustomDesigner,
  enterInterior,
  parseCustomDesigner,
  resizeCustomDesigner,
  setCustomPrintVolume,
  setIndividualOption
} from './kallaxCustomDesigner';
import { createCustomManufacturing } from './kallaxCustomManufacturing';
describe('Custom Designer manufacturing', () => {
  it('retains the original parts and warns when the bed cannot support safe sections', () => {
    const data = setCustomPrintVolume(createCustomDesigner(), {
      bedWidth: 30,
      bedDepth: 30,
      buildHeight: 30,
      margin: 5
    });
    const result = createCustomManufacturing(data);
    expect(result.sources.every((source) => source.sections === 1 && source.keys === 0)).toBe(true);
    expect(result.pieces.some((piece) => !piece.fits)).toBe(true);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
  it('keeps unspecified printers unrestricted and does not migrate the document', () => {
    const data = createCustomDesigner(),
      before = JSON.stringify(data),
      result = createCustomManufacturing(data);
    expect(result.configured).toBe(false);
    expect(result.plates).toBe(0);
    expect(result.sources.every((s) => s.sections === 1 && s.keys === 0)).toBe(true);
    expect(JSON.stringify(data)).toBe(before);
  });
  it('splits the existing module-sized shell and drawer longitudinally with supported keys', () => {
    const data = setCustomPrintVolume(resizeCustomDesigner(createCustomDesigner(), 160, 117), {
      bedWidth: 256,
      bedDepth: 256,
      buildHeight: 250,
      margin: 5
    });
    const result = createCustomManufacturing(data);
    expect(
      result.sources.map((s) => s.sections),
      JSON.stringify(result.sources)
    ).toEqual([2, 2]);
    expect(
      result.pieces.every((p) => p.fits),
      JSON.stringify(result.warnings)
    ).toBe(true);
    expect(result.sources.every((s) => s.keys > 0)).toBe(true);
    expect(result.pieces.every((p) => jscad.measurements.measureBoundingBox(p.geometry)[0][2] >= -1e-5)).toBe(true);
  });
  it('cuts a full-size free shell and drawer across all required axes', () => {
    const data = setCustomPrintVolume(createCustomDesigner(), {
      bedWidth: 256,
      bedDepth: 256,
      buildHeight: 250,
      margin: 5
    });
    const before = JSON.stringify(data),
      result = createCustomManufacturing(data);
    expect(
      result.sources.every((s) => s.sections > 1 && !s.warning),
      JSON.stringify(result.sources)
    ).toBe(true);
    expect(
      result.pieces.every((p) => p.fits),
      JSON.stringify(result.warnings)
    ).toBe(true);
    expect(JSON.stringify(data)).toBe(before);
    for (const piece of result.pieces) {
      expect(piece.size[2]).toBeLessThanOrEqual(250 + 1e-5);
    }
  });
  it('keeps small parts whole and groups plate placement without changing support face', () => {
    const data = setCustomPrintVolume(
      { ...resizeCustomDesigner(createCustomDesigner(), 80, 100), depth: 80 },
      { bedWidth: 256, bedDepth: 256, buildHeight: 250, margin: 5 }
    );
    const result = createCustomManufacturing(data);
    expect(result.sources.every((s) => s.sections === 1 && s.keys === 0)).toBe(true);
    expect(result.plates).toBeGreaterThan(0);
    for (const piece of result.pieces) {
      const [low, high] = jscad.measurements.measureBoundingBox(piece.geometry);
      const offset = piece.plateIndex * 276;
      expect(low[0] - offset).toBeGreaterThanOrEqual(5 - 1e-5);
      expect(high[0] - offset).toBeLessThanOrEqual(251 + 1e-5);
      expect(low[1]).toBeGreaterThanOrEqual(5 - 1e-5);
      expect(high[1]).toBeLessThanOrEqual(251 + 1e-5);
      expect(low[2]).toBeCloseTo(0, 5);
    }
  });
  it('roundtrips optional print setup and keeps v4 through interior and override edits', () => {
    const original = createCustomDesigner(),
      volume = { bedWidth: 256, bedDepth: 250, buildHeight: 240, margin: 3 };
    let data = setCustomPrintVolume(original, volume);
    expect(data.version).toBe(4);
    expect(parseCustomDesigner(JSON.parse(JSON.stringify(data))).manufacturing).toEqual(volume);
    data = enterInterior(data, null, 'shell-1', 'drawers');
    data = setIndividualOption(data, null, 'shell-1', 'wallThickness', 4);
    expect(data.version).toBe(4);
    expect(data.manufacturing).toEqual(volume);
    expect(setCustomPrintVolume(data).manufacturing).toBeUndefined();
    expect(original.version).toBe(1);
    expect(() => setCustomPrintVolume(original, { ...volume, margin: 200 })).toThrow();
    expect(() => parseCustomDesigner({ ...original, manufacturing: volume })).toThrow('version 4');
  });
});
