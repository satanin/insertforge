import { describe, expect, it } from 'vitest';
import { moveRegionBoundary, regionBoundaries } from './boundaries';
import { alignmentDistance, alignmentSnapCandidates, boundaryAlignments, boundaryCenters } from './boundaryAlignment';
import { emptyInsets, validatePartition, type Partition } from './partition';

const grid = (upper = 50, lower = 50): Partition => ({
  width: 100,
  height: 100,
  separators: [],
  regions: [
    ['tl', 0, 0, upper, 50],
    ['tr', upper, 0, 100 - upper, 50],
    ['bl', 0, 50, lower, 50],
    ['br', lower, 50, 100 - lower, 50]
  ].map(([id, x, y, width, height]) => ({
    id: String(id),
    rect: { x: Number(x), y: Number(y), width: Number(width), height: Number(height) },
    insets: emptyInsets(),
    constraints: { minUsefulWidth: 1, minUsefulHeight: 1 }
  }))
});
const upperBoundary = (layout: Partition) => regionBoundaries(layout).find((b) => b.axis === 'x' && b.start === 0)!;

describe('continuing separator alignment and optional snap proposals', () => {
  it('finds the 50% position of a single split and offers it as a magnet target', () => {
    const layout: Partition = { width: 100, height: 50, separators: [], regions: grid(52).regions.slice(0, 2) };
    const boundary = upperBoundary(layout);
    expect(boundaryAlignments(regionBoundaries(layout))).toEqual([]);
    expect(boundaryCenters(layout)[0]).toMatchObject({ position: 50, delta: -2, centered: false });
    expect(alignmentSnapCandidates(layout, boundary.id, -0.5)).toEqual([-2]);
    const moved = moveRegionBoundary(layout, boundary.id, -2);
    if (!moved.ok) throw new Error('Expected a valid centering move');
    expect(boundaryCenters(moved.layout)[0].centered).toBe(true);
  });
  it('centers within the adjacent space, including horizontal and nested subdivisions', () => {
    const layout: Partition = {
      width: 200,
      height: 100,
      separators: [],
      regions: [
        { ...grid().regions[0], id: 'a', rect: { x: 0, y: 0, width: 50, height: 100 } },
        { ...grid().regions[0], id: 'b', rect: { x: 50, y: 0, width: 50, height: 100 } },
        { ...grid().regions[0], id: 'c', rect: { x: 100, y: 0, width: 100, height: 100 } }
      ]
    };
    expect(boundaryCenters(layout).find((c) => c.boundary.position === 50)).toMatchObject({
      position: 50,
      centered: true
    });
    layout.regions = layout.regions.map((r) => ({
      ...r,
      rect: { x: r.rect.y, y: r.rect.x, width: r.rect.height, height: r.rect.width }
    }));
    layout.width = 100;
    layout.height = 200;
    expect(boundaryCenters(layout).find((c) => c.boundary.position === 50)).toMatchObject({
      position: 50,
      centered: true,
      boundary: { axis: 'y' }
    });
  });
  it('does not claim equal halves for an L-shaped neighbourhood', () => {
    const layout: Partition = {
      width: 100,
      height: 100,
      separators: [],
      regions: [
        { ...grid().regions[0], id: 'a', rect: { x: 0, y: 0, width: 50, height: 100 } },
        { ...grid().regions[0], id: 'b', rect: { x: 50, y: 0, width: 25, height: 50 } },
        { ...grid().regions[0], id: 'c', rect: { x: 75, y: 0, width: 25, height: 50 } },
        { ...grid().regions[0], id: 'd', rect: { x: 50, y: 50, width: 50, height: 50 } }
      ]
    };
    expect(validatePartition(layout)).toEqual([]);
    expect(boundaryCenters(layout).some((c) => c.boundary.axis === 'x' && c.boundary.position === 50)).toBe(false);
  });
  it('distinguishes an exact crossing from a visually close 0.5 mm offset without changing data', () => {
    expect(
      boundaryAlignments(regionBoundaries(grid()))
        .filter((a) => a.aligned)
        .map((a) => a.axis)
        .sort()
    ).toEqual(['x', 'y']);
    const layout = grid(50.5),
      before = JSON.stringify(layout);
    const notices = boundaryAlignments(regionBoundaries(layout));
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ axis: 'x', delta: -0.5, aligned: false, junction: 50 });
    expect(JSON.stringify(layout)).toBe(before);
    expect(validatePartition(layout)).toEqual([]);
  });
  it('uses the same rules for horizontal continuations', () => {
    const layout = grid(52);
    layout.regions = layout.regions.map((r) => ({
      ...r,
      rect: { x: r.rect.y, y: r.rect.x, width: r.rect.height, height: r.rect.width }
    }));
    expect(boundaryAlignments(regionBoundaries(layout))[0]).toMatchObject({ axis: 'y', aligned: false, delta: -2 });
  });
  it('does not associate separated, overlapping or distant parallel segments', () => {
    const [a, b] = regionBoundaries(grid()).filter((b) => b.axis === 'x');
    expect(boundaryAlignments([a, { ...b, start: 60 }])).toEqual([]);
    expect(boundaryAlignments([a, { ...b, start: 40 }])).toEqual([]);
    expect(boundaryAlignments([a, { ...b, position: a.position + 5.01 }])).toEqual([]);
  });
  it('proposes an exact valid position inside 3 mm and leaves movements at or beyond the threshold alone', () => {
    const layout = grid(52),
      boundary = upperBoundary(layout);
    expect(alignmentSnapCandidates(layout, boundary.id, -0.5)).toEqual([-2]);
    expect(alignmentSnapCandidates(layout, boundary.id, 1)).toEqual([]);
    expect(alignmentSnapCandidates(layout, boundary.id, 2)).toEqual([]);
    const snapped = moveRegionBoundary(layout, boundary.id, -2);
    expect(snapped.ok).toBe(true);
    if (snapped.ok) expect(boundaryAlignments(regionBoundaries(snapped.layout)).every((a) => a.aligned)).toBe(true);
    expect(upperBoundary(layout).position).toBe(52);
  });
  it('never proposes a move that violates a size lock or minimum', () => {
    const locked = grid(52);
    locked.regions[0].constraints = { ...locked.regions[0].constraints, lockedUsefulWidth: 52 };
    expect(alignmentSnapCandidates(locked, upperBoundary(locked).id, -0.5)).toEqual([]);
    const limited = grid(52);
    limited.regions[0].constraints.minUsefulWidth = 51;
    expect(alignmentSnapCandidates(limited, upperBoundary(limited).id, -0.5)).toEqual([]);
  });
  it('never describes a real sub-hundredth offset as zero', () => {
    const notice = boundaryAlignments(regionBoundaries(grid(50.000002)))[0];
    expect(notice.aligned).toBe(false);
    expect(alignmentDistance(notice.delta)).toBe('<0.01 mm');
    expect(alignmentDistance(0.5)).toBe('0.50 mm');
  });
});
