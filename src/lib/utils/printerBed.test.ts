import { describe, expect, it } from 'vitest';
import { assertPrinterBed } from './printerBed';
const settings = { gameContainerWidth: 300, gameContainerDepth: 300, gameContainerHeight: null,
  printerBedWidth: 100, printerBedDepth: 60, printerBedMargin: 2 };

describe('project printer bed', () => {
  it('accepts a flat quarter turn and reserves margin on every side', () => {
    expect(() => assertPrinterBed({ width: 56, depth: 96 }, settings)).not.toThrow();
    expect(() => assertPrinterBed({ width: 57, depth: 96 }, settings)).toThrow('Split content');
  });
  it('keeps historical projects unconstrained until both dimensions are configured', () => {
    expect(() => assertPrinterBed({ width: 500, depth: 500 })).not.toThrow();
    expect(() => assertPrinterBed({ width: 500, depth: 500 }, { ...settings, printerBedDepth: null })).not.toThrow();
  });
  it('rejects unusable margins', () => {
    expect(() => assertPrinterBed({ width: 10, depth: 10 }, { ...settings, printerBedMargin: 30 })).toThrow('no usable');
  });
});
