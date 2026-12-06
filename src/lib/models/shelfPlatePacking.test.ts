// @vitest-environment node
import { describe, expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { packShelfPrintPieces } from './shelfPlatePacking';
import { defaultShelfManufacturing } from './shelfManufacturing';

function piece(name: string, width: number, depth: number, parallel = true) {
  const size: [number, number, number] = [width, depth, 15];
  return { name, size, parallelAxis: parallel ? width > depth ? 0 : 1 : undefined, geometry: jscad.primitives.cuboid({
    size, center: [width / 2, depth / 2, 7.5]
  }) };
}

describe('parallel drawer packing', () => {
  it('centres parallel shells and two rows of keys together on the plate', () => {
    const settings = { ...defaultShelfManufacturing, bedWidth: 256, bedDepth: 256, margin: 3 };
    const packed = packShelfPrintPieces([
      { ...piece('front shell', 85, 114), parallelAxis: 1, key: false },
      { ...piece('rear shell', 85, 114), parallelAxis: 1, key: false },
      ...Array.from({ length: 8 }, (_, index) => ({ ...piece(`key ${index}`, 32, 14, false), key: true }))
    ], settings);
    const min = [0, 1].map(axis => Math.min(...packed.map(piece => piece.bounds[0][axis])));
    const max = [0, 1].map(axis => Math.max(...packed.map(piece => piece.bounds[1][axis])));
    expect((min[0] + max[0]) / 2).toBeCloseTo(128);
    expect((min[1] + max[1]) / 2).toBeCloseTo(128);
    expect(packed.every(piece => piece.plateIndex === 0)).toBe(true);
    const keys = packed.filter(piece => piece.key);
    const shells = packed.filter(piece => !piece.key);
    expect(new Set(keys.map(piece => piece.bounds[0][1])).size).toBe(2);
    expect(Math.max(...keys.map(piece => piece.bounds[1][1])) + 6).toBeCloseTo(shells[0].bounds[0][1]);
    expect(shells[0].bounds[0][1]).toBeCloseTo(shells[1].bounds[0][1]);
    expect(shells[0].size).toEqual(shells[1].size);
  });

  it('aligns the long axes while preserving margins, gaps and bed contact', () => {
    const settings = { ...defaultShelfManufacturing, bedWidth: 250, bedDepth: 250 };
    const packed = packShelfPrintPieces([
      piece('rear', 70, 200), piece('front', 145, 85), piece('keys', 20, 32, false)
    ], settings);
    const drawers = packed.filter(piece => piece.parallelAxis !== undefined);
    expect(new Set(packed.map(piece => piece.plateIndex)).size).toBe(1);
    expect(drawers[0].size[0] > drawers[0].size[1]).toBe(drawers[1].size[0] > drawers[1].size[1]);
    for (const piece of packed) {
      expect(piece.bounds[0][0]).toBeGreaterThanOrEqual(settings.margin);
      expect(piece.bounds[0][1]).toBeGreaterThanOrEqual(settings.margin);
      expect(piece.bounds[1][0]).toBeLessThanOrEqual(settings.bedWidth - settings.margin);
      expect(piece.bounds[1][1]).toBeLessThanOrEqual(settings.bedDepth - settings.margin);
      expect(piece.bounds[0][2]).toBeCloseTo(0);
      expect(piece.size[2]).toBe(15);
    }
    for (let i = 0; i < packed.length; i++) for (const other of packed.slice(i + 1)) {
      const current = packed[i];
      expect(Math.max(
        other.bounds[0][0] - current.bounds[1][0], current.bounds[0][0] - other.bounds[1][0],
        other.bounds[0][1] - current.bounds[1][1], current.bounds[0][1] - other.bounds[1][1]
      )).toBeGreaterThanOrEqual(6 - 1e-6);
    }
  });

  it('keeps perpendicular pieces when parallel placement would need another plate', () => {
    const settings = { ...defaultShelfManufacturing, bedWidth: 246, bedDepth: 146, margin: 0 };
    const packed = packShelfPrintPieces([piece('first', 160, 80), piece('second', 140, 80)], settings);
    expect(new Set(packed.map(piece => piece.plateIndex)).size).toBe(1);
    expect(packed[0].size[0] > packed[0].size[1]).not.toBe(packed[1].size[0] > packed[1].size[1]);
  });

  it('aligns the declared drawer axes when section lengths fall on either side of their width', () => {
    const settings = { ...defaultShelfManufacturing, bedWidth: 320, bedDepth: 250 };
    const packed = packShelfPrintPieces([
      { ...piece('rear', 145, 180), parallelAxis: 1 },
      { ...piece('front', 145, 85), parallelAxis: 1 }
    ], settings);
    expect(new Set(packed.map(piece => piece.plateIndex)).size).toBe(1);
    expect(packed[0].size[0] === 145).toBe(packed[1].size[0] === 145);
  });
});
