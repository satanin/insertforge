import { describe, expect, it } from 'vitest';
import { moveRegionBoundary, regionBoundaries, setRegionUsefulSize } from './boundaries';
import stackedTJunction from './fixtures/stacked-t-junction.json';
import {
  configureRegion,
  createPartition,
  splitRegion,
  usefulRect,
  validatePartition,
  type LayoutResult,
  type Partition
} from './partition';

function value(result: LayoutResult): Partition {
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.layout;
}
const root = () => value(createPartition(100, 100, 'r', { left: 2, right: 2, top: 2, bottom: 2 }));
const split = (layout: Partition, id: string, axis: 'x' | 'y', ratio = 0.5) =>
  value(
    splitRegion(layout, {
      regionId: id,
      axis,
      gap: 0,
      ratio,
      firstId: `${id}a`,
      secondId: `${id}b`,
      separatorId: `${id}s`,
      first: { constraints: { minUsefulWidth: 1, minUsefulHeight: 1 } },
      second: { constraints: { minUsefulWidth: 1, minUsefulHeight: 1 } }
    })
  );
const region = (layout: Partition, id: string) => layout.regions.find((r) => r.id === id)!;

describe('region boundaries and exact useful sizes', () => {
  it.each([-20, 20])('moves the six-region middle wall by %i mm without involving the bottom pair', (delta) => {
    const layout: Partition = stackedTJunction;
    const boundary = regionBoundaries(layout).find((b) => b.axis === 'x' && b.afterIds.includes('middle-right'))!;
    expect([boundary.minDelta, boundary.maxDelta]).toEqual([-159.3, 159.3]);
    const next = value(moveRegionBoundary(layout, boundary.id, delta));
    expect(region(next, 'middle-right').rect.x).toBe(167.5 + delta);
    for (const id of ['top', 'bottom-left', 'bottom-right']) expect(region(next, id)).toEqual(region(layout, id));
    expect(validatePartition(next)).toEqual([]);
  });
  it('moves a two-region boundary in either axis, keeping walls, IDs and outer dimensions', () => {
    for (const axis of ['x', 'y'] as const) {
      const layout = split(root(), 'r', axis),
        boundary = regionBoundaries(layout)[0];
      const next = value(moveRegionBoundary(layout, boundary.id, 12.35));
      const length = axis === 'x' ? 'width' : 'height';
      expect(region(next, 'ra').rect[length]).toBeCloseTo(62.35);
      expect(region(next, 'rb').rect[length]).toBeCloseTo(37.65);
      expect(region(next, 'rb').rect[axis]).toBeCloseTo(62.35);
      expect(next.width).toBe(100);
      expect(next.height).toBe(100);
      expect(region(next, 'ra').insets).toEqual(region(layout, 'ra').insets);
      expect(regionBoundaries(next)[0].id).toBe(boundary.id);
      expect(validatePartition(next)).toEqual([]);
      expect(region(layout, 'ra').rect[length]).toBe(50);
    }
  });
  it('counts reserves once when applying a precise inner measurement from either side', () => {
    const layout = split(root(), 'r', 'x');
    const next = value(setRegionUsefulSize(layout, 'ra', 'x', 30.125));
    expect(usefulRect(region(next, 'ra')).width).toBeCloseTo(30.125, 10);
    expect(region(next, 'ra').rect.width).toBeCloseTo(34.125, 10);
    const fromRight = value(setRegionUsefulSize(next, 'rb', 'x', 25.75));
    expect(usefulRect(region(fromRight, 'rb')).width).toBeCloseTo(25.75, 10);
    expect(region(fromRight, 'rb').rect.x + region(fromRight, 'rb').rect.width).toBe(100);
  });
  it('moves an entire side across a T junction, including both neighbours', () => {
    const layout = split(split(root(), 'r', 'x'), 'rb', 'y');
    const boundary = regionBoundaries(layout).find((b) => b.axis === 'x')!;
    expect(boundary.beforeIds).toEqual(['ra']);
    expect(boundary.afterIds).toEqual(['rba', 'rbb']);
    const next = value(moveRegionBoundary(layout, boundary.id, 10));
    expect(region(next, 'ra').rect.width).toBe(60);
    for (const id of ['rba', 'rbb']) expect(region(next, id).rect).toMatchObject({ x: 60, width: 40 });
    expect(validatePartition(next)).toEqual([]);
  });
  it('keeps cuts in separate branches independent at a four-way junction', () => {
    const layout = split(split(split(root(), 'r', 'x'), 'ra', 'y'), 'rb', 'y');
    const verticals = regionBoundaries(layout).filter((b) => b.axis === 'x');
    expect(verticals).toHaveLength(2);
    const next = value(moveRegionBoundary(layout, verticals[0].id, 10));
    expect(region(next, 'raa').rect.width).toBe(60);
    expect(region(next, 'rba').rect.width).toBe(40);
    expect(region(next, 'rab')).toEqual(region(layout, 'rab'));
    expect(region(next, 'rbb')).toEqual(region(layout, 'rbb'));
    expect(validatePartition(next)).toEqual([]);
  });
  it('clamps gestures to useful minima but rejects impossible exact measurements', () => {
    const layout = split(root(), 'r', 'x'),
      boundary = regionBoundaries(layout)[0];
    expect(boundary.minDelta).toBe(-45);
    expect(boundary.maxDelta).toBe(45);
    const next = value(moveRegionBoundary(layout, boundary.id, 1000, true));
    expect(usefulRect(region(next, 'rb')).width).toBe(1);
    expect(moveRegionBoundary(layout, boundary.id, 1000).ok).toBe(false);
    expect(setRegionUsefulSize(layout, 'ra', 'x', 1000).ok).toBe(false);
    expect(setRegionUsefulSize(layout, 'ra', 'x', 0.5).ok).toBe(false);
    expect(region(layout, 'ra').rect.width).toBe(50);
  });
  it('honours locks on either side while allowing perpendicular dimensions to change', () => {
    const base = split(root(), 'r', 'x');
    const locked = value(configureRegion(base, 'rb', { constraints: { lockedUsefulWidth: 46 } }));
    const boundary = regionBoundaries(locked)[0];
    expect([boundary.minDelta, boundary.maxDelta]).toEqual([0, 0]);
    expect(value(moveRegionBoundary(locked, boundary.id, 20, true))).toBe(locked);
    expect(setRegionUsefulSize(locked, 'ra', 'x', 60).ok).toBe(false);
    const perpendicular = value(configureRegion(base, 'rb', { constraints: { lockedUsefulHeight: 96 } }));
    expect(moveRegionBoundary(perpendicular, boundary.id, 10).ok).toBe(true);
    expect(usefulRect(region(value(moveRegionBoundary(perpendicular, boundary.id, 10)), 'rb')).height).toBe(96);
  });
  it('finds the other internal edge when the preferred neighbour is locked', () => {
    let layout = value(createPartition(300, 100, 'r'));
    layout = split(layout, 'r', 'x', 1 / 3);
    layout = split(layout, 'rb', 'x');
    layout = value(
      configureRegion(layout, 'rbb', { constraints: { lockedUsefulWidth: usefulRect(region(layout, 'rbb')).width } })
    );
    const next = value(setRegionUsefulSize(layout, 'rba', 'x', 120));
    expect(usefulRect(region(next, 'rba')).width).toBe(120);
    expect(region(next, 'rba').rect.x).toBe(80);
    expect(region(next, 'rbb')).toEqual(region(layout, 'rbb'));
  });
  it('does not move the opening, change the input or accept missing/nonfinite requests', () => {
    const layout = split(root(), 'r', 'x'),
      snapshot = JSON.stringify(layout);
    for (const target of [NaN, Infinity, -1, 0]) expect(setRegionUsefulSize(layout, 'ra', 'x', target).ok).toBe(false);
    expect(setRegionUsefulSize(root(), 'r', 'x', 20).ok).toBe(false);
    expect(setRegionUsefulSize(layout, 'missing', 'x', 20).ok).toBe(false);
    expect(moveRegionBoundary(layout, 'missing', 1).ok).toBe(false);
    expect(moveRegionBoundary(layout, regionBoundaries(layout)[0].id, NaN).ok).toBe(false);
    expect(value(setRegionUsefulSize(layout, 'ra', 'x', 46))).toBe(layout);
    expect(JSON.stringify(layout)).toBe(snapshot);
  });
  it('does not accumulate rounding across repeated exact edits and keeps fractional coverage', () => {
    let layout = split(root(), 'r', 'x');
    for (let i = 0; i < 100; i++) {
      layout = value(setRegionUsefulSize(layout, 'ra', 'x', i % 2 ? 31 / 3 : 35.12345));
      expect(validatePartition(layout)).toEqual([]);
      expect(region(layout, 'ra').rect.width + region(layout, 'rb').rect.width).toBeCloseTo(100, 10);
    }
    expect(usefulRect(region(layout, 'ra')).width).toBeCloseTo(31 / 3, 10);
  });
  it('resizes a non-slicing pinwheel without introducing gaps or overlaps', () => {
    let layout: Partition = {
      width: 100,
      height: 100,
      separators: [],
      regions: [
        { id: 'top', rect: { x: 0, y: 0, width: 70, height: 30 } },
        { id: 'right', rect: { x: 70, y: 0, width: 30, height: 70 } },
        { id: 'bottom', rect: { x: 30, y: 70, width: 70, height: 30 } },
        { id: 'left', rect: { x: 0, y: 30, width: 30, height: 70 } },
        { id: 'centre', rect: { x: 30, y: 30, width: 40, height: 40 } }
      ].map((r) => ({
        ...r,
        insets: { left: 2, right: 2, top: 2, bottom: 2 },
        constraints: { minUsefulWidth: 1, minUsefulHeight: 1 }
      }))
    };
    for (let i = 0; i < 80; i++) {
      const handles = regionBoundaries(layout);
      const boundary = handles[i % handles.length];
      layout = value(moveRegionBoundary(layout, boundary.id, i % 2 ? -0.12345 : 0.45678, true));
      expect(validatePartition(layout)).toEqual([]);
    }
    expect(layout.regions).toHaveLength(5);
  });
});
