import { describe, expect, it } from 'vitest';
import {
  configureRegion,
  createPartition,
  emptyInsets,
  mergeRegions,
  splitRegion,
  usefulRect,
  validatePartition,
  type LayoutResult,
  type Partition,
  type Region
} from './partition';

function value(result: LayoutResult): Partition {
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.layout;
}
function split(layout: Partition, regionId: string, axis: 'x' | 'y', gap = 2, ratio = 0.5) {
  return value(
    splitRegion(layout, {
      regionId,
      axis,
      gap,
      ratio,
      firstId: `${regionId}a`,
      secondId: `${regionId}b`,
      separatorId: `${regionId}s`
    })
  );
}
function region(layout: Partition, id: string): Region {
  const found = layout.regions.find((r) => r.id === id);
  if (!found) throw new Error(`Missing ${id}`);
  return found;
}
const merged = (layout: Partition, ids: string[], id: string) =>
  value(mergeRegions(layout, ids, { id, insets: emptyInsets() }));

describe('generic rectangle partition', () => {
  it('distinguishes outer and useful dimensions with asymmetric wall reserves', () => {
    const layout = value(createPartition(100, 80, 'root', { left: 2, right: 3, top: 4, bottom: 5 }));
    expect(usefulRect(region(layout, 'root'))).toEqual({ x: 2, y: 4, width: 95, height: 71 });
    expect(validatePartition(layout)).toEqual([]);
  });

  it('splits recursively at 50%, counts each separator once, and leaves other branches unchanged', () => {
    const root = value(createPartition(100, 80, 'r'));
    const columns = split(root, 'r', 'x');
    const rows = split(columns, 'ra', 'y', 4);
    expect(region(rows, 'raa').rect).toEqual({ x: 0, y: 0, width: 49, height: 38 });
    expect(region(rows, 'rab').rect).toEqual({ x: 0, y: 42, width: 49, height: 38 });
    expect(region(rows, 'rb')).toEqual(region(columns, 'rb'));
    expect(rows.separators.map((s) => s.rect)).toEqual([
      { x: 49, y: 0, width: 2, height: 80 },
      { x: 0, y: 38, width: 49, height: 4 }
    ]);
    expect(root.regions).toHaveLength(1);
    expect(validatePartition(rows)).toEqual([]);
  });

  it('supports asymmetric divisions beyond the old 15–85% limits and zero gap', () => {
    const layout = split(value(createPartition(100, 80, 'r')), 'r', 'x', 0, 0.1);
    expect(region(layout, 'ra').rect.width).toBe(10);
    expect(region(layout, 'rb').rect.width).toBe(90);
    expect(layout.separators).toEqual([]);
  });

  it('rejects invalid numbers, undersized useful regions and duplicate IDs atomically', () => {
    for (const width of [NaN, Infinity, -1, 0]) expect(createPartition(width, 10, 'r').ok).toBe(false);
    expect(createPartition(10, 10, '').ok).toBe(false);
    expect(createPartition(10, 10, 'r', { ...emptyInsets(), left: 10 }).ok).toBe(false);
    const layout = value(createPartition(100, 80, 'r'));
    const snapshot = JSON.stringify(layout);
    for (const gap of [-1, NaN, 100, 101]) {
      expect(
        splitRegion(layout, { regionId: 'r', axis: 'x', gap, firstId: 'a', secondId: 'b', separatorId: 's' }).ok
      ).toBe(false);
    }
    for (const ratio of [0, 1, NaN, Infinity]) {
      expect(
        splitRegion(layout, { regionId: 'r', axis: 'x', gap: 2, ratio, firstId: 'a', secondId: 'b', separatorId: 's' })
          .ok
      ).toBe(false);
    }
    expect(
      splitRegion(layout, { regionId: 'r', axis: 'x', gap: 2, firstId: 'a', secondId: 'a', separatorId: 's' }).ok
    ).toBe(false);
    expect(
      splitRegion(layout, {
        regionId: 'r',
        axis: 'x',
        gap: 2,
        firstId: 'a',
        secondId: 'b',
        separatorId: 's',
        first: { constraints: { minUsefulWidth: 50 } }
      }).ok
    ).toBe(false);
    expect(JSON.stringify(layout)).toBe(snapshot);
  });

  it('locks useful width and height independently without resizing the envelope', () => {
    const base = value(createPartition(100, 80, 'r', { left: 2, right: 2, top: 2, bottom: 2 }));
    const locked = value(configureRegion(base, 'r', { constraints: { lockedUsefulWidth: 96 } }));
    expect(configureRegion(locked, 'r', { insets: { left: 3, right: 2, top: 2, bottom: 2 } }).ok).toBe(false);
    const changedHeight = value(configureRegion(locked, 'r', { insets: { left: 2, right: 2, top: 3, bottom: 2 } }));
    expect(usefulRect(region(changedHeight, 'r')).height).toBe(75);
    const both = value(configureRegion(changedHeight, 'r', { constraints: { lockedUsefulHeight: 75 } }));
    expect(region(both, 'r').constraints.lockedUsefulWidth).toBe(96);
    expect(configureRegion(both, 'r', { insets: { left: 2, right: 2, top: 4, bottom: 2 } }).ok).toBe(false);
    expect(configureRegion(both, 'r', { constraints: { minUsefulWidth: 97 } }).ok).toBe(false);
    expect(region(both, 'r').rect).toEqual({ x: 0, y: 0, width: 100, height: 80 });
    const unlocked = value(configureRegion(both, 'r', { constraints: { lockedUsefulWidth: undefined } }));
    expect(configureRegion(unlocked, 'r', { insets: { left: 3, right: 2, top: 3, bottom: 2 } }).ok).toBe(true);
  });

  it('does not silently discard a lock when splitting or merging', () => {
    const base = split(value(createPartition(100, 80, 'r')), 'r', 'x');
    const locked = value(configureRegion(base, 'ra', { constraints: { lockedUsefulHeight: 80 } }));
    expect(
      splitRegion(locked, { regionId: 'ra', axis: 'y', gap: 2, firstId: 'a', secondId: 'b', separatorId: 's' }).ok
    ).toBe(false);
    expect(mergeRegions(locked, ['ra', 'rb'], { id: 'm', insets: emptyInsets() }).ok).toBe(false);
  });

  it('merges non-sibling regions and trims a separator without moving the lower row', () => {
    let layout = split(value(createPartition(100, 80, 'r')), 'r', 'x');
    layout = split(split(layout, 'ra', 'y'), 'rb', 'y');
    const lower = ['rab', 'rbb'].map((id) => region(layout, id));
    const result = merged(layout, ['raa', 'rba'], 'top');
    expect(region(result, 'top').rect).toEqual({ x: 0, y: 0, width: 100, height: 39 });
    expect(['rab', 'rbb'].map((id) => region(result, id))).toEqual(lower);
    expect(result.separators.find((s) => s.id.startsWith('rs/'))?.rect).toEqual({ x: 49, y: 39, width: 2, height: 41 });
    expect(validatePartition(result)).toEqual([]);
    const whole = merged(
      result,
      result.regions.map((r) => r.id),
      'all'
    );
    expect(whole.regions).toHaveLength(1);
    expect(whole.separators).toEqual([]);
  });

  it('rejects L-shaped selections, unknown regions, single regions and repeated selection', () => {
    let layout = split(value(createPartition(100, 80, 'r')), 'r', 'x');
    layout = split(split(layout, 'ra', 'y'), 'rb', 'y');
    for (const ids of [['raa', 'rab', 'rba'], ['raa', 'missing'], ['raa'], ['raa', 'raa']]) {
      expect(mergeRegions(layout, ids, { id: 'm', insets: emptyInsets() }).ok).toBe(false);
    }
  });

  it('represents a pinwheel after rectangular merges, with no full-width or full-height tree cut', () => {
    const sizes = [30, 40, 30],
      starts = [0, 30, 70];
    let layout: Partition = {
      width: 100,
      height: 100,
      separators: [],
      regions: starts.flatMap((y, row) =>
        starts.map((x, col) => ({
          id: `${row}${col}`,
          rect: { x, y, width: sizes[col], height: sizes[row] },
          insets: emptyInsets(),
          constraints: {}
        }))
      )
    };
    layout = merged(layout, ['00', '01'], 'top');
    layout = merged(layout, ['02', '12'], 'right');
    layout = merged(layout, ['21', '22'], 'bottom');
    layout = merged(layout, ['10', '20'], 'left');
    expect(layout.regions.map((r) => r.id).sort()).toEqual(['11', 'bottom', 'left', 'right', 'top']);
    expect(validatePartition(layout)).toEqual([]);
    for (const axis of ['x', 'y'] as const) {
      const length = axis === 'x' ? 'width' : 'height';
      for (const cut of [30, 70]) {
        expect(layout.regions.some((r) => r.rect[axis] < cut && r.rect[axis] + r.rect[length] > cut)).toBe(true);
      }
    }
  });

  it('detects overlap and uncovered space even when total areas could otherwise look valid', () => {
    const layout = split(value(createPartition(100, 80, 'r')), 'r', 'x');
    const overlap = {
      ...layout,
      regions: layout.regions.map((r) => (r.id === 'rb' ? { ...r, rect: { ...r.rect, x: 50 } } : r))
    };
    expect(validatePartition(overlap).some((i) => i.code === 'overlap')).toBe(true);
    expect(validatePartition({ ...layout, separators: [] }).some((i) => i.code === 'coverage')).toBe(true);
  });

  it('conserves dimensions through decimal splits and repeated split/merge cycles', () => {
    let layout = value(createPartition(100.1, 80.3, 'r'));
    for (let i = 0; i < 100; i++) {
      layout = split(layout, 'r', i % 2 ? 'x' : 'y', 0.3, 1 / 3);
      expect(validatePartition(layout)).toEqual([]);
      layout = merged(layout, ['ra', 'rb'], 'r');
    }
    expect(region(layout, 'r').rect.width).toBeCloseTo(100.1, 10);
    expect(region(layout, 'r').rect.height).toBeCloseTo(80.3, 10);
  });

  it('keeps partitions valid across a reproducible series of recursive divisions', () => {
    let layout = value(createPartition(1000, 1000, 'r'));
    let seed = 42;
    for (let i = 0; i < 60; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const target = layout.regions.filter((r) => r.rect.width > 10 && r.rect.height > 10)[
        seed % layout.regions.filter((r) => r.rect.width > 10 && r.rect.height > 10).length
      ];
      layout = split(layout, target.id, seed % 2 ? 'x' : 'y', 0.3, 0.25 + (seed % 50) / 100);
      expect(validatePartition(layout)).toEqual([]);
    }
  });
});
