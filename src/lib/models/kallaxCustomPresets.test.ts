import { describe, expect, it } from 'vitest';
import { createCustomDesigner, setDrawerFrontMode } from './kallaxCustomDesigner';
import { addCustomPreset, decodeCustomPresets, encodeCustomPresets } from './kallaxCustomPresets';
describe('personal Custom Designer presets', () => {
  it('stores an independent complete snapshot and roundtrips the library without modifying the project', () => {
    const designer = setDrawerFrontMode(createCustomDesigner(), 'top-notch');
    const before = JSON.stringify(designer);
    const presets = addCustomPreset([], 'first', '  My drawers  ', designer);
    expect(presets[0].name).toBe('My drawers');
    expect(presets[0].designer).toEqual(designer);
    expect(presets[0].designer).not.toBe(designer);
    expect(decodeCustomPresets(encodeCustomPresets(presets))).toEqual(presets);
    presets[0].designer.depth = 100;
    expect(JSON.stringify(designer)).toBe(before);
  });
  it('rejects duplicate names, invalid snapshots and incompatible libraries', () => {
    const designer = createCustomDesigner();
    const presets = addCustomPreset([], 'first', 'My drawers', designer);
    expect(() => addCustomPreset(presets, 'second', 'MY DRAWERS', designer)).toThrow('unique');
    expect(() => addCustomPreset([], 'first', '', designer)).toThrow('name');
    expect(() =>
      decodeCustomPresets(JSON.stringify({ version: 1, presets: [{ id: 'one', name: 'Broken', designer: {} }] }))
    ).toThrow();
    expect(() => decodeCustomPresets('{broken')).toThrow();
    expect(() => decodeCustomPresets('{"version":2,"presets":[]}')).toThrow();
    expect(decodeCustomPresets(null)).toEqual([]);
  });
});
