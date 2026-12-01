import jscad from '@jscad/modeling';
import { jointProfile, shelfSocketProfile } from './shelfStorage';

export type TrimSide = 'left' | 'right';
export const TRIM_RETURN = 35;
export const MIN_TRIM_WIDTH = 4.2;
export const OPEN_BACK_RIGHT_TRIM_WIDTH = 2.4;
export const HOOK_THICKNESS = 4;
// The 2 mm root fillet fits inside the slot when the shank sits 2 mm above
// its bottom. Leave that clearance rather than letting the fillet hit the rear.
export const HOOK_LOWER = 7;
export const HOOK_REAR_CLEARANCE = 5;

export function planShelfTrimSections(height: number, rowHeight: number) {
  if (!Number.isFinite(height) || !Number.isFinite(rowHeight) || rowHeight < 40 || height < rowHeight)
    throw new Error('Invalid trim assembly height.');
  const count = Math.floor((height + 0.001) / rowHeight);
  return Array.from({ length: count }, (_, index) => ({
    id: `section-${index + 1}-of-${count}`, index,
    length: rowHeight,
    extraction: index === Math.floor(count / 2)
  }));
}

export function trimExtractionSlot(width: number, rowHeight: number) {
  if (width < 6.2 || rowHeight < 96) throw new Error('Extraction port requires 6.2 mm trim width and 96 mm row height.');
  return { x: width / 2 - 2.2, z: rowHeight / 2 - 36 };
}

/** Existing shell profiles and front stop; coupon centres on one connector. */
export function assembleShelfTrim(width: number, length: number, side: TrimSide, rowHeight = length, extraction = false) {
  const minimum = side === 'right' ? OPEN_BACK_RIGHT_TRIM_WIDTH : MIN_TRIM_WIDTH;
  if (!Number.isFinite(width) || width < minimum - 1e-6 || !Number.isFinite(length) || length < 40 || length > 350
    || !Number.isFinite(rowHeight) || rowHeight < 40)
    throw new Error(`Dovetail trim requires at least ${minimum} mm width and 40–350 mm length.`);
  const block = (x: number, y: number, z: number, w: number, d: number, h: number) =>
    jscad.primitives.cuboid({ size: [w, d, h], center: [x + w / 2, y + d / 2, z + h / 2] });
  // Solid narrow carrier gives continuous support from the outer-side print
  // bed to the joint; a hollow L here would suspend the inner wall by 35 mm.
  // Front is flush at Y=0. Preserve the joint's position and stop, rather than
  // moving the entire trim backwards (which would also move the dovetail).
  const base = block(0, 0, 0, width, TRIM_RETURN, length);
  const centres = length < rowHeight ? [length / 2]
    : Array.from({ length: Math.floor((length + 0.001) / rowHeight) }, (_, i) => (i + 0.5) * rowHeight);
  const profile = side === 'left' ? jointProfile() : shelfSocketProfile();
  const start = side === 'left' ? 10 : 9.8;
  const end = side === 'left' ? TRIM_RETURN : TRIM_RETURN + 0.1;
  const rail = jscad.transforms.rotateY(Math.PI / 2,
    jscad.transforms.translate([0, end, 0], jscad.transforms.rotateX(Math.PI / 2,
      jscad.extrusions.extrudeLinear({ height: end - start }, profile))));
  const joints = centres.map(z => jscad.transforms.translate([side === 'left' ? width : 0, 0, z], rail));
  const result = side === 'left' ? jscad.booleans.union(base, ...joints) : jscad.booleans.subtract(base, ...joints);
  if (!extraction) return result;
  if (side !== 'left' || length < rowHeight) throw new Error('Extraction is supported on a full left row only.');
  const slot = trimExtractionSlot(width, rowHeight);
  // Through-slot: the toe bears on the actual rear face at Y=35, not an
  // internal pocket wall. No hidden support or ceiling inside the trim.
  return jscad.booleans.subtract(result, block(slot.x, -0.1, slot.z, 4.4, TRIM_RETURN + 0.2, 16));
}

/** Male starts on the rear bed face. Female starts on the closed front face,
 * so the socket opens as it grows rather than ending in a printed ceiling. */
export function createShelfTrim(width: number, length: number, side: TrimSide, rowHeight = length, extraction = false) {
  const assembled = assembleShelfTrim(width, length, side, rowHeight, extraction);
  return side === 'left'
    ? jscad.transforms.translate([0, 0, TRIM_RETURN], jscad.transforms.rotateX(-Math.PI / 2, assembled))
    : jscad.transforms.translate([0, length, 0], jscad.transforms.rotateX(Math.PI / 2, assembled));
}

// The 4 mm toe needs the V6 through-slot; external shank and finger ring are 8 mm
// thick. All three start at X=0, giving one flat print face without floating tips.
function hookGeometry(bladeThickness = HOOK_THICKNESS, shaftTop = 15) {
  const alongX = (shape: ReturnType<typeof jscad.primitives.polygon>, thickness: number) =>
    jscad.transforms.rotateZ(Math.PI / 2, jscad.transforms.rotateX(Math.PI / 2,
      jscad.extrusions.extrudeLinear({ height: thickness }, shape)));
  const rear = TRIM_RETURN + HOOK_REAR_CLEARANCE;
  const arc = (x: number, z: number, radius: number, from: number, to: number): [number, number][] =>
    Array.from({ length: 9 }, (_, i) => {
      const angle = (from + (to - from) * i / 8) * Math.PI / 180;
      return [x + radius * Math.cos(angle), z + radius * Math.sin(angle)];
    });
  const toe = jscad.primitives.polygon({ points: [
    [-44, 9], ...arc(rear - 2, 7, 2, 90, 0), // Add material at the loaded root.
    ...arc(rear + 0.5, 1.5, 0.5, 180, 270),
    ...arc(rear + 7, 2, 1, 270, 360),
    ...arc(rear + 7, shaftTop - 1, 1, 0, 90), [-44, shaftTop]
  ] });
  const shank = jscad.primitives.polygon({ points: [[-44, 6], [-8, 6], [-4, 9], [-4, shaftTop], [-8, shaftTop + 3], [-44, shaftTop + 3]] });
  const ring = jscad.booleans.subtract(jscad.primitives.circle({ radius: 19, center: [-58, 9], segments: 64 }),
    jscad.primitives.circle({ radius: 12, center: [-58, 9], segments: 64 }));
  return jscad.booleans.union(alongX(toe, bladeThickness), alongX(shank, 8), alongX(ring, 8));
}
export function createShelfTrimHook(options: { bladeThickness?: number; shaftTop?: number } = {}) {
  return jscad.transforms.translate([77, 10, 0], jscad.transforms.rotateX(-Math.PI / 2,
    jscad.transforms.rotateZ(-Math.PI / 2, hookGeometry(options.bladeThickness, options.shaftTop))));
}

/** Testable insertion/lowering/pull path in the trim assembly coordinates. */
export function assembleShelfTrimHook(width: number, rowHeight: number, lower = 0, pull = 0) {
  const slot = trimExtractionSlot(width, rowHeight);
  return jscad.transforms.translate([(width - HOOK_THICKNESS) / 2, -pull, slot.z - lower],
    hookGeometry());
}
