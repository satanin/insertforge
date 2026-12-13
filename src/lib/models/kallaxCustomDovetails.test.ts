import { splitRegion } from '$lib/layout/partition';
import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import {
  createCustomDesigner,
  replaceLevelLayout,
  setIndividualOption,
  type KallaxCustomDesigner
} from './kallaxCustomDesigner';
import { resolveCustomDovetails } from './kallaxCustomDovetails';
import { jointProfile, shelfSocketProfile } from './shelfStorage';
function split(data: KallaxCustomDesigner, id: string, axis: 'x' | 'y', a: string, b: string, ratio = 0.5) {
  const result = splitRegion(data.layout, {
    regionId: id,
    axis,
    ratio,
    gap: 0,
    firstId: a,
    secondId: b,
    separatorId: `${id}-cut`
  });
  if (!result.ok) throw new Error('Invalid fixture');
  return replaceLevelLayout(data, null, result.layout);
}
describe('contact-based dovetail positions', () => {
  it('places two right-side males on a large shell touching two smaller shells', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'x', 'large', 'right');
    data = split(data, 'right', 'y', 'upper', 'lower');
    const before = JSON.stringify(data),
      plan = resolveCustomDovetails(data);
    expect(plan.contacts).toHaveLength(3);
    expect(plan.warnings).toEqual([]);
    for (const contact of plan.contacts) expect(contact.z + contact.y).toBeCloseTo(data.layout.height);
    const side = plan.contacts.filter((c) => c.maleId === 'large');
    expect(side.map((c) => [c.femaleId, c.x, c.y])).toEqual([
      ['upper', 167.5, 83.75],
      ['lower', 167.5, 251.25]
    ]);
    expect(plan.contacts.find((c) => c.axis === 'z')).toMatchObject({
      maleId: 'lower',
      femaleId: 'upper',
      x: 251.25,
      y: 167.5
    });
    expect(JSON.stringify(data)).toBe(before);
  });
  it('places two upward males on a large lower shell, independently of upper widths', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'y', 'top', 'large');
    data = split(data, 'top', 'x', 'left', 'right', 0.3);
    const plan = resolveCustomDovetails(data);
    const top = plan.contacts.filter((c) => c.maleId === 'large');
    expect(top).toHaveLength(2);
    expect(top.map((c) => c.femaleId)).toEqual(['left', 'right']);
    expect(top[0].x).toBeCloseTo(50.25);
    expect(top[1].x).toBeCloseTo(217.75);
    for (const contact of plan.contacts) {
      expect(contact.available).toBe(true);
      const position = contact.axis === 'x' ? contact.y : contact.x;
      expect(position - plan.profile.socketWidth / 2 - contact.start).toBeGreaterThanOrEqual(
        contact.edgeReserve - 1e-6
      );
      expect(contact.end - position - plan.profile.socketWidth / 2).toBeGreaterThanOrEqual(contact.edgeReserve - 1e-6);
    }
  });
  it('does not connect diagonal corners', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'x', 'left', 'right');
    data = split(data, 'left', 'y', 'tl', 'bl');
    data = split(data, 'right', 'y', 'tr', 'br');
    const plan = resolveCustomDovetails(data);
    expect(plan.contacts).toHaveLength(4);
    expect(
      plan.contacts.some((c) => [c.maleId, c.femaleId].includes('tl') && [c.maleId, c.femaleId].includes('br'))
    ).toBe(false);
  });
  it('rejects short contact or insufficient female backing without changing dimensions', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'y', 'thin', 'rest', 0.08);
    data = split(data, 'thin', 'x', 'left', 'right');
    const before = JSON.stringify(data),
      short = resolveCustomDovetails(data);
    expect(short.contacts.find((c) => c.maleId === 'left' && c.femaleId === 'right')!.available).toBe(false);
    expect(JSON.stringify(data)).toBe(before);
    data = split(createCustomDesigner(), 'shell-1', 'x', 'male', 'female');
    data = setIndividualOption(data, null, 'female', 'wallThickness', 3.5);
    const plan = resolveCustomDovetails(data);
    expect(plan.contacts[0].available).toBe(false);
    expect(plan.contacts[0].reason).toContain('backing');
    expect(plan.contacts[0].backing).toBeCloseTo(0.9);
  });
  it('reads the protected existing profiles and preserves their complete length and stop', () => {
    const data = createCustomDesigner(),
      plan = resolveCustomDovetails(data);
    const male = jscad.measurements.measureBoundingBox(jointProfile());
    const socket = jscad.measurements.measureBoundingBox(shelfSocketProfile());
    expect(plan.profile.maleWidth).toBe(male[1][0] - male[0][0]);
    expect(plan.profile.socketDepth).toBe(socket[1][1]);
    expect(plan.profile.projection).toBe(2.4);
    expect(plan.profile.railStart).toBe(10);
    expect(plan.profile.railEnd).toBe(data.depth);
    expect(plan.contacts).toHaveLength(0);
  });
});
