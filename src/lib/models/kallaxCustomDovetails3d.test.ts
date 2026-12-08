import { splitRegion } from '$lib/layout/partition';
import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import { createCustomBasicPart, resolveCustomBasic3d } from './kallaxCustomBasic3d';
import {
  createCustomDesigner,
  replaceLevelLayout,
  resizeCustomDesigner,
  setIndividualOption,
  type KallaxCustomDesigner
} from './kallaxCustomDesigner';
import { createCustomDovetail, createCustomDovetailPreview } from './kallaxCustomDovetails3d';
import { createShelfDrawerParts, defaultShelfDrawerParams, jointProfile } from './shelfStorage';
const volume = jscad.measurements.measureVolume,
  bounds = jscad.measurements.measureBoundingBox;
function split(data: KallaxCustomDesigner, id: string, axis: 'x' | 'y', a: string, b: string) {
  const result = splitRegion(data.layout, {
    regionId: id,
    axis,
    gap: 0,
    firstId: a,
    secondId: b,
    separatorId: `${id}-cut`
  });
  if (!result.ok) throw new Error('Invalid fixture');
  return replaceLevelLayout(data, null, result.layout);
}
describe('contact dovetail solids', () => {
  it.each(['x', 'y'] as const)('mates with the existing Shelf shell in both male/female directions on %s', (axis) => {
    const cards = [
      {
        id: 'standard',
        name: 'Standard',
        width: 63,
        length: 88,
        thickness: 0.3,
        sleeveThicknesses: { none: 0.3, normal: 0.5, premium: 0.8 }
      }
    ];
    const previous = createShelfDrawerParts(
      { ...defaultShelfDrawerParams, shellThickness: 3.6, roofThickness: 3.6, socketWebThickness: 1 },
      cards
    );
    const r = previous.resolved;
    expect(r.valid).toBe(true);
    let data = resizeCustomDesigner(
      createCustomDesigner(),
      r.bodyWidth * (axis === 'x' ? 2 : 1),
      r.bodyHeight * (axis === 'y' ? 2 : 1)
    );
    data = { ...data, depth: defaultShelfDrawerParams.depth };
    data = split(data, 'shell-1', axis, 'a', 'b');
    const result = createCustomDovetailPreview(data),
      contact = result.dovetails.contacts[0];
    const newMale = result.parts.find((p) => p.id === contact.maleId)!.geometry;
    const newFemale = result.parts.find((p) => p.id === contact.femaleId)!.geometry;
    const oldMale = previous.shell;
    const oldFemale = jscad.transforms.translate(
      axis === 'x' ? [r.bodyWidth, 0, 0] : [0, 0, r.bodyHeight],
      previous.shell
    );
    for (const [male, female] of [
      [newMale, oldFemale],
      [oldMale, newFemale]
    ]) {
      for (const offset of [0, 30])
        expect(volume(jscad.booleans.intersect(jscad.transforms.translate([0, offset, 0], male), female))).toBeCloseTo(
          0,
          4
        );
      expect(volume(jscad.booleans.intersect(jscad.transforms.translate([0, -0.4, 0], male), female))).toBeGreaterThan(
        0.01
      );
    }
  });
  it.each(['x', 'y'] as const)('preserves profile, socket backing and sliding stop on %s contacts', (axis) => {
    const data = split(createCustomDesigner(), 'shell-1', axis, 'a', 'b');
    const before = JSON.stringify(data),
      result = createCustomDovetailPreview(data),
      plan = result.dovetails;
    const contact = plan.contacts[0];
    const male = result.parts.find((p) => p.id === contact.maleId)!.geometry;
    const female = result.parts.find((p) => p.id === contact.femaleId)!.geometry;
    const rail = createCustomDovetail(contact, plan),
      socket = createCustomDovetail(contact, plan, true);
    expect(plan.geometryApplied).toBe(true);
    expect(plan.assemblyOrder).toEqual([contact.femaleId, contact.maleId]);
    expect(bounds(rail)[0][1]).toBeCloseTo(10);
    expect(bounds(rail)[1][1]).toBeCloseTo(data.depth);
    expect(bounds(socket)[0][1]).toBeCloseTo(9.8);
    expect(bounds(socket)[1][1]).toBeCloseTo(data.depth + 0.1);
    expect(volume(rail)).toBeCloseTo(
      volume(jscad.extrusions.extrudeLinear({ height: data.depth - 10 }, jointProfile())),
      4
    );
    const root = resolveCustomBasic3d(data).find((p) => p.id === contact.maleId)!;
    expect(volume(jscad.booleans.intersect(rail, createCustomBasicPart(root)))).toBeGreaterThan(0.01);
    for (const delta of [0, -0.1, 25, data.depth / 2, data.depth + 5]) {
      expect(volume(jscad.booleans.intersect(jscad.transforms.translate([0, delta, 0], male), female))).toBeCloseTo(
        0,
        4
      );
    }
    // Pulling forward beyond the original 0.2 mm play must meet the intact front stop.
    expect(volume(jscad.booleans.intersect(jscad.transforms.translate([0, -0.4, 0], male), female))).toBeGreaterThan(
      0.01
    );
    const normal = plan.profile.socketDepth + contact.backing / 2;
    const probe = jscad.primitives.cuboid({
      size: contact.axis === 'x' ? [contact.backing - 0.002, 2, 2] : [2, 2, contact.backing - 0.002],
      center: [
        contact.x + (contact.axis === 'x' ? normal : 0),
        data.depth / 2,
        contact.z + (contact.axis === 'z' ? normal : 0)
      ]
    });
    expect(volume(jscad.booleans.intersect(probe, female))).toBeCloseTo(volume(probe), 4);
    for (const part of result.parts.filter((p) => p.kind === 'drawer')) {
      const original = resolveCustomBasic3d(data).find((p) => p.id === part.id)!;
      expect(volume(part.geometry)).toBeCloseTo(volume(createCustomBasicPart(original)), 4);
      for (const shell of [male, female])
        for (const shift of [0, -25]) {
          expect(
            volume(jscad.booleans.intersect(jscad.transforms.translate([0, shift, 0], part.geometry), shell))
          ).toBeCloseTo(0, 4);
        }
    }
    for (const part of result.parts) {
      const box = bounds(part.geometry);
      expect(box[0][0]).toBeGreaterThanOrEqual(-1e-6);
      expect(box[1][0]).toBeLessThanOrEqual(data.layout.width + 1e-6);
      expect(box[0][2]).toBeGreaterThanOrEqual(-1e-6);
      expect(box[1][2]).toBeLessThanOrEqual(data.layout.height + 1e-6);
    }
    expect(JSON.stringify(data)).toBe(before);
  });
  it('joins a large shell to both smaller neighbours with a feasible insertion order', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'x', 'large', 'right');
    data = split(data, 'right', 'y', 'upper', 'lower');
    const result = createCustomDovetailPreview(data);
    expect(result.dovetails.contacts.filter((c) => c.maleId === 'large')).toHaveLength(2);
    expect(result.dovetails.assemblyOrder).toEqual(['upper', 'lower', 'large']);
    const large = result.parts.find((p) => p.id === 'large')!.geometry;
    for (const id of ['upper', 'lower']) {
      const female = result.parts.find((p) => p.id === id)!.geometry;
      for (const shift of [0, 50, data.depth + 5])
        expect(volume(jscad.booleans.intersect(jscad.transforms.translate([0, shift, 0], large), female))).toBeCloseTo(
          0,
          4
        );
    }
    expect(result.parts.filter((p) => p.kind === 'drawer').every((p) => p.ownerShellId)).toBe(true);
  });
  it('omits both halves of an unavailable connection without thinning or resizing a shell', () => {
    let data = split(createCustomDesigner(), 'shell-1', 'x', 'a', 'b');
    data = setIndividualOption(data, null, 'b', 'wallThickness', 3.5);
    const result = createCustomDovetailPreview(data);
    expect(result.dovetails.contacts[0].available).toBe(false);
    expect(result.dovetails.warnings).toHaveLength(1);
    for (const part of resolveCustomBasic3d(data)) {
      const generated = result.parts.find((p) => p.id === part.id)!.geometry;
      expect(volume(generated)).toBeCloseTo(volume(createCustomBasicPart(part)), 4);
      expect(bounds(generated)).toEqual(bounds(createCustomBasicPart(part)));
    }
  });
});
