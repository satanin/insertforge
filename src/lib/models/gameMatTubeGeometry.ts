import jscad from '@jscad/modeling';
import { planGameMatTube, type GameMatTube } from './gameMatTube';
import { prepareShelfMesh } from '$lib/utils/prepareShelfMesh';

type Ring = { z: number; radius: (angle: number) => number; angles?: number[] };
const circleAngles = Array.from({ length: 128 }, (_, i) => i * 2 * Math.PI / 128);

/** Closed, triangulated radial surfaces. Thread profile is sampled directly, avoiding
 * fragile boolean subtraction of long helices. Pitch/depth follow the SCAD prototype.
 * This is a new interface: compatibility with printed OpenSCAD threads is not assumed. */
export function createGameMatTubeParts(p: GameMatTube) {
  const plan = planGameMatTube(p);
  const pitch = 10, depth = 0.65;
  const tooth = (angle: number, z: number) => {
    const phase = ((z / pitch - angle / (2 * Math.PI)) % 1 + 1) % 1;
    return Math.max(0, 1 - Math.abs(phase - 0.5) / 0.37);
  };
  return plan.parts.map(({ index, height, kind }) => {
    if (kind === 'label') return createLabelTag(plan.label!);
    const bottomClosed = index === 0, topClosed = index === plan.count - 1;
    const maleStart = height - plan.overlap;
    const constant = (z: number, radius: number): Ring => ({ z, radius: () => radius });
    const rings: Ring[] = [];
    const outer = plan.outerDiameter / 2, inner = plan.bore / 2;
    const bevel = p.endBevel ?? 0;
    rings.push(constant(0, bottomClosed ? outer - bevel : outer));
    if (bottomClosed && bevel > 0) rings.push(constant(bevel, outer));
    const patternStart = Math.max(bottomClosed ? p.endWall : plan.overlap + 2, (bottomClosed ? bevel : 0) + 2);
    const patternEnd = (topClosed ? height - bevel : maleStart) - 2;
    if (p.surfacePattern && patternEnd > patternStart + 2) {
      const lanes = p.patternLanes ?? 16, period = 2 * Math.PI / lanes;
      const distance = (angle: number) => Math.abs(((angle + period / 2) % period + period) % period - period / 2) * outer;
      const steps = Math.ceil((patternEnd - patternStart) * 2);
      for (let step = 0; step <= steps; step++) {
        const z = patternStart + (patternEnd - patternStart) * step / steps;
        const twist = (z - patternStart) / outer;
        // Include groove centres and shoulders explicitly. A fixed angular
        // grid would miss the narrow grooves on large-diameter tubes.
        const samples = [...circleAngles];
        for (let lane = 0; lane < lanes; lane++) for (const centre of [lane * period + twist, lane * period - twist + period / 2]) for (const edge of [-1, 0, 1]) {
          let a = ((centre + edge * 1.15 / 2 / outer) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
          const nearest = Math.round(a / (2 * Math.PI / 128)) % 128;
          if (Math.abs(Math.atan2(Math.sin(a - circleAngles[nearest]), Math.cos(a - circleAngles[nearest]))) < 1e-8) a = circleAngles[nearest];
          if (topClosed && plan.label && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) <= labelSectorAngle(plan.label) + 1e-8) continue;
          samples.push(a);
        }
        samples.sort((a, b) => a - b);
        const angles = samples.filter((a, i) => i === 0 || a - samples[i - 1] > 1e-8);
        rings.push({ z, angles, radius: angle => {
          const label = topClosed ? plan.label : null;
          // Keep the face and both label rails smooth and at their full thickness.
          if (label && Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) <= labelSectorAngle(label) + 1e-8) return outer;
          const d = Math.min(distance(angle - twist), distance(angle + twist - period / 2));
          const fade = Math.min(1, z - patternStart, patternEnd - z);
          return outer - (p.patternDepth ?? 0.2) * Math.max(0, 1 - d / (1.15 / 2)) * fade;
        } });
      }
    }
    if (topClosed) {
      if (bevel > 0) rings.push(constant(height - bevel, outer));
      rings.push(constant(height, outer - bevel), constant(height, 0), constant(height - p.endWall, 0), constant(height - p.endWall, inner));
    }
    else {
      rings.push(constant(maleStart, outer));
      for (let step = 0; step <= Math.ceil(plan.overlap * 4); step++) {
        const z = step * plan.overlap / Math.ceil(plan.overlap * 4);
        rings.push({ z: maleStart + z, radius: angle => plan.majorRadius - depth + depth * tooth(angle, z) * Math.min(1, (plan.overlap - z) / 0.8) });
      }
      rings.push(constant(height, inner));
    }
    if (bottomClosed) rings.push(constant(p.endWall, inner), constant(p.endWall, 0), constant(0, 0));
    else {
      rings.push(constant(plan.overlap + 1, inner));
      // Socket starts above the shoulder with axial runout; no reduction of useful bore.
      for (let step = Math.ceil((plan.overlap + 0.5) * 4); step >= 0; step--) {
        const z = step * (plan.overlap + 0.5) / Math.ceil((plan.overlap + 0.5) * 4);
        rings.push({ z, radius: angle => plan.majorRadius - depth + p.threadClearance / 2 + depth * tooth(angle, z) });
      }
    }
    const offsets: number[] = [];
    let offset = 0;
    const points: [number, number, number][] = rings.flatMap(ring => {
      const angles = ring.angles ?? circleAngles;
      offsets.push(offset); offset += angles.length;
      return angles.map(a => {
      const r = ring.radius(a);
      return [r * Math.cos(a), r * Math.sin(a), ring.z] as [number, number, number];
      });
    });
    const faces: number[][] = [];
    for (let row = 0; row < rings.length; row++) {
      const next = (row + 1) % rings.length, aAngles = rings[row].angles ?? circleAngles, bAngles = rings[next].angles ?? circleAngles;
      let i = 0, j = 0;
      while (i < aAngles.length || j < bAngles.length) {
        const a = offsets[row] + i % aAngles.length, d = offsets[next] + j % bAngles.length;
        const angleA = i + 1 < aAngles.length ? aAngles[i + 1] : 2 * Math.PI;
        const angleB = j + 1 < bAngles.length ? bAngles[j + 1] : 2 * Math.PI;
        const advanceA = i < aAngles.length && (j >= bAngles.length || angleA <= angleB + 1e-10);
        const advanceB = j < bAngles.length && (i >= aAngles.length || angleB <= angleA + 1e-10);
        const b = advanceA ? offsets[row] + (i + 1) % aAngles.length : a;
        const c = advanceB ? offsets[next] + (j + 1) % bAngles.length : d;
        if (advanceA && rings[row].radius(0) > 0) faces.push([a, b, d]);
        if (advanceB && rings[next].radius(0) > 0) faces.push([b, c, d]);
        if (advanceA) i++;
        if (advanceB) j++;
      }
    }
    const body = jscad.primitives.polyhedron({ points, faces, orientation: 'outward' });
    return topClosed && plan.label ? cutLabelSlot(body, plan.label, outer, height, rings) : body;
  });
}

type Label = NonNullable<ReturnType<typeof planGameMatTube>['label']>;
function labelSectorAngle(label: Label) {
  const step = 2 * Math.PI / 128;
  return (Math.ceil(Math.atan2(label.channelWidth / 2 + 2, label.floorX - label.snapDepth) / step) + 1) * step;
}
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  return jscad.primitives.cuboid({ size: [x1 - x0, y1 - y0, z1 - z0], center: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] });
}

/** Original side-insert channel: wide cavity, narrower face, two retaining lips,
 * entry at the closed end and a single ramp/stop pocket. Above the socket only. */
function cutLabelSlot(body: ReturnType<typeof jscad.primitives.polyhedron>, label: Label, outer: number, height: number, rings: Ring[]) {
  const { floorX, faceX, channelWidth, z0, tagLength } = label;
  const half = channelWidth / 2, opening = half - label.lipBite, entryHeight = 1.1;
  const snapWidth = label.width * 0.7 + 2 * label.clearance;
  const z2 = z0 + tagLength - label.snapOffset, z1 = z2 - label.snapLength;
  const pocket = jscad.hulls.hull(
    box(floorX - 0.02, floorX + 0.02, -snapWidth / 2, snapWidth / 2, z1, z1 + 0.02),
    box(floorX - label.snapDepth, floorX + 0.02, -snapWidth / 2, snapWidth / 2, z2 - 0.02, z2)
  );
  // Isolate only the angular sector containing the slot. Building a BSP of the
  // entire helical socket/pattern for every small cutter is prohibitively slow.
  // Its radial side faces are temporary; the untouched native mesh is stitched
  // back after cutting, then all shared edges are made conforming.
  const angle = labelSectorAngle(label);
  const native = jscad.geometries.geom3.toPolygons(body);
  const inside = (v: number[]) => Math.hypot(v[0], v[1]) < 1e-8 || Math.abs(Math.atan2(v[1], v[0])) <= angle + 1e-8;
  const sector = native.filter(poly => poly.vertices.every(inside));
  const rest = native.filter(poly => !poly.vertices.every(inside));
  for (const sign of [-1, 1]) {
    const theta = sign * angle;
    const crossSection = jscad.extrusions.extrudeLinear({ height: 0.1 }, jscad.primitives.polygon({ points: rings.map(ring => [ring.radius(theta), ring.z]) }));
    const faceZ = sign === 1 ? 0 : 0.1;
    const caps = jscad.geometries.geom3.toPolygons(crossSection).filter(poly => poly.vertices.every(v => Math.abs(v[2] - faceZ) < 1e-8));
    sector.push(...caps.map(poly => jscad.geometries.poly3.fromPoints(poly.vertices.map(([r, z]) => [r * Math.cos(theta), r * Math.sin(theta), z]))));
  }
  const result = jscad.booleans.subtract(jscad.geometries.geom3.create(sector),
    box(floorX, faceX + 0.08, -half, half, z0, height + 0.1),
    box(faceX, outer + 0.1, -opening, opening, z0, height - entryHeight),
    box(faceX, outer + 0.1, -half, half, height - entryHeight, height + 0.1),
    pocket, box(floorX - label.snapDepth, floorX + 0.02, -snapWidth / 2, snapWidth / 2, z2 - 0.22, z2 + 0.02));
  const onSide = (v: number[], theta: number) => Math.abs(v[1] * Math.cos(theta) - v[0] * Math.sin(theta)) < 1e-6;
  const cut = jscad.geometries.geom3.toPolygons(result).filter(poly => !poly.vertices.every(v => onSide(v, angle)) && !poly.vertices.every(v => onSide(v, -angle)));
  return prepareShelfMesh(jscad.geometries.geom3.create([...rest, ...cut]), true);
}

function createLabelTag(label: Label) {
  const w = label.width / 2, l = label.tagLength / 2, c = 0.6, t = label.thickness;
  const plate = jscad.extrusions.extrudeLinear({ height: t }, jscad.primitives.polygon({ points: [
    [-w + c, -l], [w - c, -l], [w, -l + c], [w, l - c], [w - c, l], [-w + c, l], [-w, l - c], [-w, -l + c]
  ] }));
  const sw = label.width * 0.7 / 2, y2 = l - label.snapOffset, y1 = y2 - label.snapLength;
  const bump = jscad.primitives.polyhedron({ points: [
    [-sw, y1, t - 0.1], [sw, y1, t - 0.1], [sw, y2, t - 0.1], [-sw, y2, t - 0.1],
    [-sw, y1, t + 0.02], [sw, y1, t + 0.02], [sw, y2, t + label.snapHeight], [-sw, y2, t + label.snapHeight]
  ], faces: [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], orientation: 'outward' });
  return prepareShelfMesh(jscad.booleans.union(plate, bump), true);
}
