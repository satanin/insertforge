import { prepareShelfMesh } from '$lib/utils/prepareShelfMesh';
import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';

const { cuboid, cylinder, roundedRectangle, roundedCuboid } = jscad.primitives;
const { rotateX, translate, scale } = jscad.transforms;
const { subtract, union, intersect } = jscad.booleans;

// Stash interface. All lengths are mm. Origin at the lower left of the assembled box.
export const snapOverlap = 6;
// Match the 3MF profile's first layer plus one regular layer for opaque lettering.
export const snapTextDepth = (inlay: boolean) => inlay ? 0.36 : 0.2;
export interface SnapBoxOptions {
  magnetDepth: 0 | 1 | 2;
  pocketDiameter: number;
  jointClearance: number;
}

export interface SnapBoxDimensions extends SnapBoxOptions {
  width: number;
  depth: number;
  height: number;
  floor: number;
}

export function resolveSnapBox(p: SnapBoxDimensions) {
  const { width, depth, height, floor, jointClearance, magnetDepth, pocketDiameter } = p;
  const errors: string[] = [];
  const half = (height + snapOverlap) / 2;
  const roof = magnetDepth === 2 ? 3 : 2;
  if (
    ![width, depth, height, floor].every(Number.isFinite) ||
    width < 32 ||
    depth < 20 ||
    floor < 2 ||
    half - snapOverlap < Math.max(floor, roof) + 2
  )
    errors.push('Snap box requires at least 32 × 20 mm, a 2 mm floor and room for the 6 mm joint.');
  if (!Number.isFinite(jointClearance) || jointClearance < 0 || jointClearance > 0.4)
    errors.push('Joint clearance must be between 0 and 0.4 mm per side.');
  if (![0, 1, 2].includes(magnetDepth)) errors.push('Unsupported magnet pocket depth.');
  if (magnetDepth && (!Number.isFinite(pocketDiameter) || pocketDiameter < 9.8 || pocketDiameter > 10.4))
    errors.push('Pocket diameter must be between 9.8 and 10.4 mm.');
  return { half, roof, errors };
}

/** Reusable outside the layer editor. Supply an optional flat label at Z=0, thickness snapTextDepth(inlay). */
export function createSnapBox(p: SnapBoxDimensions, label?: Geom3 | null, inlay = false) {
  const { half, roof, errors } = resolveSnapBox(p);
  if (errors.length) throw new Error(errors.join(' '));
  const { width, depth, height, floor, magnetDepth, jointClearance, pocketDiameter } = p;
  const x = width / 2,
    y = depth / 2;
  const seam = half - snapOverlap;
  const block = (inset: number, bottom: number, top: number) =>
    cuboid({ size: [width - inset * 2, depth - inset * 2, top - bottom], center: [x, y, (top + bottom) / 2] });
  const shell = (inset: number, radius: number, z: number, h: number) =>
    translate(
      [x, y, z],
      jscad.extrusions.extrudeLinear(
        { height: h },
        roundedRectangle({ size: [width - inset * 2, depth - inset * 2], roundRadius: radius, segments: 24 })
      )
    );
  const across = (cx: number, cz: number, radius: number, length: number, segments = 24) =>
    translate([cx, y, cz], rotateX(Math.PI / 2, cylinder({ height: length, radius, segments })));
  const ends = [2, width - 2];
  const catches = ends.map((cx) => across(cx, seam + 3, 0.75, 10));
  const base = subtract(
    union(shell(0, 2, 0, seam), shell(2, 1, seam, snapOverlap), ...catches),
    block(3, floor, half + 1)
  );

  // Round only the outside of the roof. The lower edge lands flat on the shoulder.
  const outside = intersect(
    roundedCuboid({
      size: [width, depth, half + 4],
      center: [x, y, height - (half + 4) / 2],
      roundRadius: 2,
      segments: 24
    }),
    block(-1, seam, height + 1)
  );
  const gripHalf = Math.min(20, x - 6);
  const gripRadius = (gripHalf ** 2 + snapOverlap ** 2) / (2 * snapOverlap);
  const grip = across(x, half - gripRadius, gripRadius, depth + 2, 96);
  let lid = subtract(
    outside,
    block(3, seam - 1, height - roof),
    block(2 - jointClearance, seam - 1, half + jointClearance),
    grip,
    ...ends.map((cx) => across(cx, seam + 3, 1, Math.min(20, depth - 8)))
  );
  if (magnetDepth) {
    lid = subtract(
      lid,
      cylinder({
        center: [x, y, height - roof + (magnetDepth - 1) / 2],
        radius: pocketDiameter / 2,
        height: magnetDepth + 1,
        segments: 24
      })
    );
  }
  const plainLid = lid;
  let text: Geom3 | undefined;
  if (label) {
    const [a, b] = jscad.measurements.measureBoundingBox(label);
    const factor = Math.min(1, (width - 10) / (b[0] - a[0]), (depth - 10) / (b[1] - a[1]));
    const letters = translate(
      [x - ((a[0] + b[0]) * factor) / 2, y - ((a[1] + b[1]) * factor) / 2, height - snapTextDepth(inlay)],
      scale([factor, factor, 1], label)
    );
    lid = subtract(lid, letters);
    if (inlay) text = letters;
  }
  // Conform split edges before the serializer snaps the curved shoulders and letter contours.
  const print = (g: Geom3) => prepareShelfMesh(translate([0, depth, height], rotateX(Math.PI, g)), true);
  return [
    { id: 'body', name: 'Base', geometry: prepareShelfMesh(base, true), assembled: base },
    {
      id: 'lid',
      name: 'Lid',
      geometry: print(lid),
      assembled: lid,
      text: text && print(text),
      assembledText: text,
      singleColor: text && print(plainLid)
    }
  ];
}
