import { configureRegion, splitRegion, usefulRect, validatePartition } from '$lib/layout/partition';
import { describe, expect, it } from 'vitest';
import { resolveCustomBasic3d } from './kallaxCustomBasic3d';
import {
  createCustomDesigner,
  deleteShell,
  enterInterior,
  replaceLevelLayout,
  setIndividualOption,
  setShellEmpty,
  shellRemovalOptions,
  type KallaxCustomDesigner
} from './kallaxCustomDesigner';
import { resolveCustomDovetails } from './kallaxCustomDovetails';

function split(data: KallaxCustomDesigner, id: string, axis: 'x' | 'y', a: string, b: string) {
  const result = splitRegion(data.layout, {
    regionId: id,
    axis,
    gap: 0,
    firstId: a,
    secondId: b,
    separatorId: `${id}-cut`
  });
  if (!result.ok) throw new Error('Bad fixture');
  return replaceLevelLayout(data, null, result.layout);
}
describe('delete and redistribute shell regions', () => {
  it('extends the wall to the top as in the screenshot, including legacy empty neighbours', () => {
    let data = createCustomDesigner();
    const template = data.layout.regions[0];
    data = replaceLevelLayout(data, null, {
      ...data.layout,
      regions: [
        { ...template, id: 'top', rect: { x: 0, y: 0, width: 335, height: 43 } },
        { ...template, id: 'left-upper', rect: { x: 0, y: 43, width: 238.3, height: 121.2 } },
        { ...template, id: 'right', rect: { x: 238.3, y: 43, width: 96.7, height: 225.4 } },
        { ...template, id: 'left-lower', rect: { x: 0, y: 164.2, width: 238.3, height: 104.2 } },
        { ...template, id: 'bottom', rect: { x: 0, y: 268.4, width: 335, height: 66.6 } }
      ]
    });
    for (const id of ['left-upper', 'right', 'left-lower', 'bottom']) data = setShellEmpty(data, id, true);
    const next = deleteShell(data, 'top');
    expect(next.layout.regions.find((r) => r.id === 'left-upper')!.rect).toEqual({
      x: 0,
      y: 0,
      width: 238.3,
      height: 164.2
    });
    const right = next.layout.regions.find((r) => r.id === 'right')!.rect;
    expect(right.y).toBe(0);
    expect(right.height).toBeCloseTo(268.4);
    for (const id of ['left-lower', 'bottom'])
      expect(next.layout.regions.find((r) => r.id === id)).toEqual(data.layout.regions.find((r) => r.id === id));
    expect(next.emptyShellIds).toEqual(['left-lower', 'bottom']);
    expect(
      resolveCustomBasic3d(next)
        .filter((p) => p.kind === 'shell')
        .map((p) => p.id)
    ).toEqual(['left-upper', 'right']);
    expect(validatePartition(next.layout)).toEqual([]);
  });
  it('tries another side automatically when the preferred neighbour has a useful size lock', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'x', 'left', 'rest');
    data = split(data, 'rest', 'x', 'middle', 'right');
    const left = data.layout.regions.find((r) => r.id === 'left')!;
    const configured = configureRegion(data.layout, 'left', {
      constraints: { lockedUsefulWidth: usefulRect(left).width }
    });
    if (!configured.ok) throw new Error('Bad fixture');
    data = replaceLevelLayout(data, null, configured.layout);
    const next = deleteShell(data, 'middle');
    expect(next.layout.regions.find((r) => r.id === 'left')!.rect).toEqual(left.rect);
    expect(next.layout.regions.find((r) => r.id === 'right')!.rect.width).toBeCloseTo(167.5);
    expect(validatePartition(next.layout)).toEqual([]);
  });
  it.each(['left', 'right', 'top', 'bottom'] as const)(
    'expands %s neighbours to exactly cover a removed region',
    (side) => {
      const horizontal = side === 'left' || side === 'right';
      const data = split(createCustomDesigner(), 'shell-1', horizontal ? 'x' : 'y', 'first', 'second');
      const deleted = side === 'left' || side === 'top' ? 'second' : 'first';
      const before = JSON.stringify(data);
      const next = deleteShell(data, deleted, side);
      expect(next.layout.regions).toHaveLength(1);
      expect(next.layout.regions[0].rect).toEqual({ x: 0, y: 0, width: 335, height: 335 });
      expect(validatePartition(next.layout)).toEqual([]);
      expect(next.layout.regions[0].id).not.toBe(deleted);
      expect(resolveCustomBasic3d(next).filter((p) => p.kind === 'shell')).toHaveLength(1);
      expect(resolveCustomDovetails(next).contacts).toEqual([]);
      expect(JSON.stringify(data)).toBe(before);
    }
  );
  it('fills a large deleted shell with two neighbours at a T junction without changing their IDs', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'x', 'left', 'right');
    data = split(data, 'right', 'y', 'upper', 'lower');
    expect(shellRemovalOptions(data, 'left')).toEqual([{ side: 'right', ids: ['upper', 'lower'] }]);
    const next = deleteShell(data, 'left');
    expect(next.layout.regions.map((r) => r.id)).toEqual(['upper', 'lower']);
    for (const r of next.layout.regions) {
      expect(r.rect.x).toBe(0);
      expect(r.rect.width).toBe(335);
    }
    expect(validatePartition(next.layout)).toEqual([]);
    expect(resolveCustomDovetails(next).contacts).toHaveLength(1);
  });
  it('removes only deleted content and overrides, reflowing the surviving interior and keeping its settings', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'x', 'left', 'right');
    data = enterInterior(data, null, 'left', 'left-drawers');
    data = enterInterior(data, 'left-drawers', 'left-drawers-region', 'left-cells');
    data = enterInterior(data, null, 'right', 'right-drawers');
    data = setIndividualOption(data, null, 'left', 'wallThickness', 4);
    data = setIndividualOption(data, null, 'right', 'wallThickness', 5);
    data = setIndividualOption(data, 'left-drawers', 'left-drawers-region', 'drawerWall', 3);
    const next = deleteShell(data, 'left');
    expect(next.interiors!.levels.map((l) => l.id)).toEqual(['right-drawers']);
    expect(next.overrides!.shells).toEqual([{ regionId: 'right', wallThickness: 5 }]);
    expect(next.overrides!.drawers).toEqual([]);
    expect(next.interiors!.levels[0].layout.width).toBeCloseTo(325);
    expect(next.layout.regions[0].insets.left).toBe(5);
  });
  it('reclaims a previously saved empty region and protects locks and the last region', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'x', 'left', 'right');
    data = setShellEmpty(data, 'left', true);
    expect(deleteShell(data, 'left').emptyShellIds).toEqual([]);
    const locked = configureRegion(data.layout, 'right', {
      constraints: { lockedUsefulWidth: usefulRect(data.layout.regions.find((r) => r.id === 'right')!).width }
    });
    if (!locked.ok) throw new Error('Bad fixture');
    data = replaceLevelLayout(data, null, locked.layout);
    const before = JSON.stringify(data);
    expect(() => deleteShell(data, 'left')).toThrow('cannot absorb');
    expect(JSON.stringify(data)).toBe(before);
    expect(() => deleteShell(createCustomDesigner(), 'shell-1')).toThrow('last shell');
    expect(() => deleteShell(data, 'missing')).toThrow('not found');
  });
});
