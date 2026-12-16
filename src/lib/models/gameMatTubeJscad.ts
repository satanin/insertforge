import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { GameMatTube } from './gameMatTube';
import { planOriginalGameMatTube } from './gameMatTubeOriginal';
import { prepareShelfMesh } from '$lib/utils/prepareShelfMesh';
import { booleanJscadTube, engraveTubeLabel, type TubePatternCache } from './gameMatTube/jscadBoolean';
import { tubeLabelTextCutters } from './gameMatTubeLabelText';

const { union, subtract } = jscad.booleans;
const { translate, rotateX, rotateY, rotateZ } = jscad.transforms;
const { polyhedron, polygon } = jscad.primitives;
const rad = Math.PI / 180;
type Point = [number, number, number];

/** OpenSCAD $fa=1, $fs=.45, $fn=0 fragment rule. */
export const originalFragments = (r: number) => Math.ceil(Math.max(Math.min(360, 2 * Math.PI * r / 0.45), 5));
function cylinder(h: number, r1: number, r2 = r1) {
  return jscad.primitives.cylinderElliptic({ height: h, startRadius: [r1, r1], endRadius: [r2, r2],
    segments: originalFragments(Math.max(r1, r2)), center: [0, 0, h / 2] });
}
function cube(size: Point, at: Point): Geom3 {
  return jscad.primitives.cuboid({ size, center: at.map((v, i) => v + size[i] / 2) as Point });
}

/** SCAD splits straight outline edges at $fs before a twisted extrusion, then
 * chooses the shorter diagonal of each non-planar side quad. JSCAD's standard
 * extrudeLinear keeps four corners and a fixed diagonal, so port this detail. */
export function originalTwistedGroove(radius: number, radial: number, width: number, height: number, twist: number, slices: number): Geom3 {
  const corners = [[radius - radial / 2, -width / 2], [radius + radial / 2, -width / 2], [radius + radial / 2, width / 2], [radius - radial / 2, width / 2]];
  const outline = corners.flatMap((a, i) => {
    const b = corners[(i + 1) % 4], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.45);
    return Array.from({ length: n }, (_, j) => a.map((v, axis) => v + (b[axis] - v) * j / n));
  });
  const count = outline.length, points: Point[] = [];
  for (let step = 0; step <= slices; step++) {
    const angle = -twist * step / slices;
    for (const [x, y] of outline) points.push([x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle), height * step / slices]);
  }
  const faces: number[][] = [];
  const distance = (a: number, b: number) => points[a].reduce((sum, v, i) => sum + (v - points[b][i]) ** 2, 0);
  for (let step = 0; step < slices; step++) for (let i = 0; i < count; i++) {
    const a = step * count + i, b = step * count + (i + 1) % count, A = a + count, B = b + count;
    if (distance(a, B) <= distance(b, A)) faces.push([a, b, B], [a, B, A]);
    else faces.push([a, b, A], [b, B, A]);
  }
  const bottom = points.length, top = bottom + 1;
  points.push([radius, 0, 0], [radius * Math.cos(-twist), radius * Math.sin(-twist), height]);
  for (let i = 0; i < count; i++) faces.push([bottom, (i + 1) % count, i], [top, slices * count + i, slices * count + (i + 1) % count]);
  return polyhedron({ points, faces, orientation: 'outward' });
}

/** Literal port of Ryan A. Colyer's CC0 threads-scad v2.1 ScrewThread and
 * ClosePoints. Preserve its non-planar rings, seam fudge, tip and triangulation:
 * an analytic triangular helix is NOT the same printed interface. */
export function originalScrewThread(outerDiameter: number, height: number, tipHeight = 0): Geom3 {
  const pitch = 10, toothHeight = Math.min(9, Math.max(0.2, 1.3 * Math.tan(80 * rad)));
  const resolution = 0.2, tipMinFraction = 0.25;
  const outer = outerDiameter / 2, inner = (outerDiameter - toothHeight / Math.tan(80 * rad)) / 2;
  const steps = Math.max(4, Math.ceil(2 * 3.14159265359 * outer / resolution));
  const hsteps = Math.ceil(3 * height / pitch) + 6, extent = outer - inner;
  const tipStart = height - tipHeight, tipScale = tipHeight / (1 - tipMinFraction);
  const tipInner = tipScale > toothHeight / 2 ? tipScale - toothHeight / 2 : tipScale;
  const tipWidth = Math.min(tipScale, toothHeight), tipWidthStart = height + tipScale - tipHeight - tipWidth;
  const rings: Point[][] = [];
  for (let hs = 0; hs <= hsteps; hs++) {
    const ring: Point[] = [];
    for (let s = 0; s < steps; s++) {
      const angle = s * 360 / steps, fudge = pitch * 0.001;
      const last = s === steps - 1, before = s === steps - 2;
      const mod = hs % 3 === 2 ? (last ? toothHeight - fudge : before ? toothHeight / 2 : 0)
        : hs % 3 === 0 ? (last ? pitch - toothHeight / 2 : before ? pitch - toothHeight + fudge : 0)
          : (last ? pitch - toothHeight / 2 + fudge : before ? toothHeight / 2 : 0);
      const level = hs % 3 === 2 ? toothHeight - fudge : hs % 3 === 0 ? 0 : toothHeight / 2;
      const unbounded = Math.floor((hs - 3) / 3) * pitch + level + angle * pitch / 360 - mod;
      const hmax = height - (hsteps - hs) * fudge, hmin = hs * fudge;
      const h = unbounded < hmin ? hmin : unbounded > hmax ? hmax : unbounded;
      const ht = h - tipStart, hfInner = ht / tipInner;
      const hfWidth = Math.max(0, Math.min(1, (h - tipWidthStart) / tipWidth));
      const tipExtent = h <= tipWidthStart ? extent : (1 - hfWidth) * extent;
      const full = h * 360 / pitch - angle;
      let phase = Math.atan2(Math.sin(full * rad), Math.cos(full * rad)) / rad;
      if (phase < 0) phase += 360;
      const frac = phase / 360, half = toothHeight / (2 * pitch);
      const normal = frac > 2 * half ? 0 : frac <= half ? frac / half * tipExtent : (1 - (frac - half) / half) * tipExtent;
      const w = h <= tipWidthStart ? normal : (1 - hfWidth) * normal + hfWidth * (0.1 * resolution + normal ** 3 / (tipExtent ** 2 + 0.1 * resolution));
      const r = ht <= 0 ? inner + w : (ht < tipInner ? (2 / (1 + hfInner ** 2) - 1) * inner : 0) + w;
      ring.push([r * Math.cos(angle * rad), r * Math.sin(angle * rad), h]);
    }
    rings.push(ring);
  }
  // ClosePoints uses OpenSCAD clockwise face winding; JSCAD uses outward CCW.
  const average = (points: Point[]) => points.reduce((p, v, n) => p.map((c, i) => c + (v[i] - c) / (n + 1)) as Point, [0, 0, 0] as Point);
  const points = [average(rings[0]), ...rings.flat(), average(rings.at(-1)!)];
  const faces: number[][] = [];
  for (let i = 0; i < steps; i++) faces.push([0, 1 + (i + 1) % steps, i + 1]);
  for (let row = 0; row < rings.length - 1; row++) for (let i = 0; i < steps; i++) {
    const a = 1 + row * steps + i, b = 1 + (row + 1) * steps + i;
    const c = 1 + (row + 1) * steps + (i + 1) % steps, d = 1 + row * steps + (i + 1) % steps;
    faces.push([a, c, b], [a, d, c]);
  }
  const top = 1 + (rings.length - 1) * steps;
  for (let i = 0; i < steps; i++) faces.push([points.length - 1, top + i, top + (i + 1) % steps]);
  return polyhedron({ points, faces, orientation: 'outward' });
}

export function originalLabelJscad(p: GameMatTube, centered = true): Geom3 {
  const label = planOriginalGameMatTube(p).label!;
  const width = label.width, length = label.tagLength, t = label.thickness, chamfer = 1.2;
  const front = translate([-0.02, -0.01, t - chamfer], rotateY(Math.PI / 2,
    jscad.extrusions.extrudeLinear({ height: width + 0.04 }, polygon({ points: [[0, 0], [chamfer + 0.02, 0], [0, chamfer + 0.02]] }))));
  const back = translate([-0.02, length + 0.01, t - chamfer], rotateY(Math.PI / 2,
    jscad.extrusions.extrudeLinear({ height: width + 0.04 }, polygon({ points: [[0, 0], [0, -chamfer - 0.02], [chamfer + 0.02, 0]] }))));
  const plate = subtract(cube([width, length, t], [0, 0, 0]), front, back);
  const snapWidth = Math.max(2, Math.min(width - 0.4, width * p.labelSnapWidthFactor!));
  const x = (width - snapWidth) / 2, y2 = length - p.labelSnapOffset!, y1 = Math.max(0.4, y2 - p.labelSnapLength!);
  const snap = jscad.hulls.hull(cube([snapWidth, 0.02, 0.02], [x, y1, t]), cube([snapWidth, 0.02, p.labelSnapHeight!], [x, y2 - 0.02, t]));
  const result = p.version === 4 && !p.labelSnapEnabled ? plate : union(plate, snap);
  return centered ? translate([-width / 2, -length / 2, 0], result) : result;
}

function slotCutters(p: GameMatTube, h: number): Geom3[] {
  const plan = planOriginalGameMatTube(p), l = plan.label!;
  const width = l.channelWidth, open = Math.max(0.6, width - 2 * Math.max(0.2, p.labelRailBite!));
  const entryHeight = Math.max(0.8, p.labelEndClearance! + 0.6);
  const faceDepth = Math.max(0.45, Math.min(1.2, p.labelFaceRecess!)), entryDepth = Math.max(0.25, p.labelFaceRecess!);
  const channelDepth = faceDepth + l.thickness + l.clearance, innerDepth = Math.max(0.2, channelDepth - faceDepth);
  const outer = plan.outerDiameter / 2, floor = outer - channelDepth - 0.02;
  const snapWidth = Math.max(2, Math.min(width - 0.4, l.width * p.labelSnapWidthFactor!));
  const z2 = h - p.labelSnapOffset!, z1 = Math.max(l.z0 + 0.4, z2 - p.labelSnapLength!), depth = p.labelSnapHeight! + l.clearance;
  const cutters = [
    cube([innerDepth + 0.08, width, l.slotLength + 0.02], [floor, -width / 2, l.z0 - 0.01]),
    cube([faceDepth + 0.06, open, Math.max(0.02, l.slotLength - entryHeight + 0.03)], [outer - faceDepth - 0.02, -open / 2, l.z0 - 0.01]),
    cube([entryDepth + 0.06, width, entryHeight + 0.02], [outer - entryDepth - 0.02, -width / 2, h - entryHeight - 0.01]),
    jscad.hulls.hull(cube([0.03, snapWidth, 0.02], [floor - 0.02, -snapWidth / 2, z1]),
      cube([depth + 0.04, snapWidth, 0.02], [floor - depth - 0.02, -snapWidth / 2, z2 - 0.02])),
    cube([depth + 0.04, snapWidth, 0.24], [floor - depth - 0.02, -snapWidth / 2, z2 - 0.22])
  ];
  return p.version === 4 && !p.labelSnapEnabled ? cutters.slice(0, 3) : cutters;
}

/** Literal recovered curved frame, including overlap and outer bevel cutters. */
async function recoveredLabelFrame(p: GameMatTube, h: number): Promise<Geom3> {
  const plan = planOriginalGameMatTube(p), l = plan.label!, r = plan.outerDiameter / 2;
  const thickness = Math.max(2.8, p.labelRailBite! + l.clearance + 1.8);
  const depth = Math.max(0.4, p.labelFrameDepth!);
  const z0 = Math.max(0, l.z0 - thickness), z1 = Math.min(h - p.endBevel!, h + 0.6);
  const height = Math.max(0.8, z1 - z0), opening = Math.max(0.6, l.channelWidth - 2 * Math.max(0.2, p.labelRailBite!));
  const theta = Math.asin(Math.min(0.999, (opening + 2 * thickness) / 2 / Math.max(0.01, r)));
  const windowTheta = Math.asin(Math.min(0.999, opening / 2 / Math.max(0.01, r)));
  const endBevel = Math.min(Math.max(0.2, p.labelFrameBevel!), height / 3, depth * 1.2);
  const sideBevel = Math.min(Math.max(0.2, p.labelFrameBevel!), thickness * 0.95, depth * 4);
  const sideTheta = Math.max(0.6 * rad, Math.min(theta * 0.85, sideBevel / Math.max(0.01, r)));
  const shell = Math.max(0.35, Math.min(depth * 0.9, 0.35 + 0.2 * sideBevel));
  const innerCut = Math.max(r + 0.02, r + depth - shell), outerCut = r + depth + 0.2, overscan = 0.35 * rad;
  const revolve = (points: [number, number][], angle: number, z: number) => translate([0, 0, z], rotateZ(-angle,
    jscad.extrusions.extrudeRotate({ angle: 2 * angle, segments: originalFragments(Math.max(...points.map(point => point[0]))) }, polygon({ points }))));
  const positive = revolve([[r - 0.02, 0], [r + depth + 0.02, endBevel], [r + depth + 0.02, height - endBevel], [r - 0.02, height]], theta, z0);
  const window = revolve([[r - 0.08, 0], [r + depth + 0.1, 0], [r + depth + 0.1, Math.max(0.6, height - thickness)], [r - 0.08, Math.max(0.6, height - thickness)]], windowTheta, z0 + thickness);
  const wedges = [1, -1].map(sign => translate([0, 0, z0 - 0.02], jscad.extrusions.extrudeLinear({ height: height + 0.04 }, polygon({ orientation: sign < 0 ? 'clockwise' : 'counterclockwise', points: [
    [innerCut * Math.cos(sign * (theta + overscan)), innerCut * Math.sin(sign * (theta + overscan))],
    [outerCut * Math.cos(sign * (theta - sideTheta)), outerCut * Math.sin(sign * (theta - sideTheta))],
    [outerCut * Math.cos(sign * (theta + overscan)), outerCut * Math.sin(sign * (theta + overscan))]
  ] }))));
  return booleanJscadTube([positive], [window, ...wedges]);
}

function recoveredPatternKeepout(p: GameMatTube, h: number, start: number, end: number): Geom3 | undefined {
  const plan = planOriginalGameMatTube(p), l = plan.label!, r = plan.outerDiameter / 2;
  const opening = Math.max(0.6, l.channelWidth - 2 * Math.max(0.2, p.labelRailBite!));
  const thickness = Math.max(2.8, p.labelRailBite! + l.clearance + 1.8);
  const width = opening + 2 * thickness + 0.1, depth = Math.max(1.4, p.labelFaceRecess! + p.patternDepth! + 1.2);
  const entryHeight = Math.max(0.8, p.labelEndClearance! + 0.6);
  const z0 = Math.max(start, Math.max(0, l.z0 - 0.6) - Math.max(0.6, p.labelFrameBevel!));
  const z1 = Math.min(end, Math.min(h - p.endBevel!, l.z0 + Math.max(0.8, l.slotLength - entryHeight)) + 0.8);
  return z1 - z0 > 0.2 ? cube([depth + 1.2, width, z1 - z0 + 0.04], [r - depth, -width / 2, z0 - 0.02]) : undefined;
}

export async function originalTubeJscadPart(p: GameMatTube, index: number, progress?: (message: string) => void, patternCache?: TubePatternCache): Promise<Geom3> {
  const plan = planOriginalGameMatTube(p), h = plan.parts[index].height;
  const base = index === 0, cap = index === plan.count - 1, male = !cap, female = !base;
  const bodyHeight = h - (male ? plan.overlap : 0), bevel = p.endBevel!;
  const bb = base ? bevel : 0, tb = cap ? bevel : 0, outer = plan.outerDiameter / 2;
  const body: Geom3[] = [];
  if (bb > 0) body.push(cylinder(bb, outer - bb, outer));
  if (bodyHeight - bb - tb > 0) body.push(translate([0, 0, bb], cylinder(bodyHeight - bb - tb, outer)));
  if (tb > 0) body.push(translate([0, 0, bodyHeight - tb], cylinder(tb, outer, outer - tb)));
  if (male) {
    body.push(translate([0, 0, bodyHeight - 0.3], cylinder(1.1, outer, plan.majorRadius)));
    body.push(translate([0, 0, bodyHeight + 0.5], originalScrewThread(plan.majorRadius * 2, plan.overlap - 0.5)));
  }
  if (p.version === 4 && cap && plan.label) body.push(await recoveredLabelFrame(p, h));
  const cutters: Geom3[] = [];
  const z0 = base ? p.endWall : 0, z1 = cap ? h - p.endWall : h;
  cutters.push(translate([0, 0, z0 - 0.05], cylinder(z1 - z0 + 0.1, plan.bore / 2)));
  if (female) {
    cutters.push(translate([0, 0, -0.01], originalScrewThread(plan.majorRadius * 2 + p.threadClearance, p.threadLength + 0.02, 0.8)));
    cutters.push(translate([0, 0, -0.01], cylinder(1.2, plan.majorRadius + p.threadClearance / 2 + 0.35, plan.majorRadius + p.threadClearance / 2)));
  }
  const grooves: Geom3[] = [];
  let patternKey: string | undefined;
  if (p.surfacePattern) {
    const start = bb, height = bodyHeight - bb - tb;
    if (height > 2) {
      const r = outer - p.patternDepth! / 2, lanes = Math.max(16, p.patternLanes!);
      const twist = height * Math.max(0.15, Math.tan(p.patternAngle! * rad)) / r * p.patternTwistGain!;
      const steps = Math.max(72, Math.ceil(height * 2.8));
      const phase = p.version === 4 ? -(plan.parts[index].assembledZ + start) * Math.max(0.15, Math.tan(p.patternAngle! * rad)) / r * p.patternTwistGain! : 0;
      if (patternCache && p.version === 4 && cap) patternKey = JSON.stringify([r, p.patternDepth, p.patternLineWidth, height, twist, steps, phase, lanes, start]);
      if (!patternKey || !patternCache?.get(patternKey)) for (const sign of [1, -1]) {
        const groove = translate([0, 0, start], originalTwistedGroove(r, Math.max(0.8, p.patternDepth! * 2), Math.max(0.75, p.patternLineWidth!), height, sign * twist, steps));
        for (let lane = 0; lane < lanes; lane++) grooves.push(rotateZ((lane + (sign < 0 ? 0.5 : 0)) * 2 * Math.PI / lanes + sign * phase, groove));
      }
    }
  }
  const slots = cap && plan.label ? slotCutters(p, h) : [];
  if (patternKey && patternCache) {
    const keepout = plan.label ? recoveredPatternKeepout(p, h, bb, bodyHeight - tb) : undefined;
    progress?.(patternCache.get(patternKey) ? 'Reusing surface pattern for label slot' : 'Combining surface pattern');
    return booleanJscadTube(body, [...cutters, ...slots], { cache: patternCache, key: patternKey, grooves, keepout });
  }
  if (p.version === 4 && cap && plan.label && grooves.length) {
    const keepout = recoveredPatternKeepout(p, h, bb, bodyHeight - tb);
    if (keepout) {
      const protectedGrooves = await booleanJscadTube(grooves, [keepout]);
      grooves.splice(0, grooves.length, protectedGrooves);
    }
  }
  progress?.('Combining JSCAD meshes');
  return booleanJscadTube(body, [...cutters, ...slots, ...grooves]);
}

export async function printableTubeLabel(p: GameMatTube): Promise<Geom3> {
  return (await printableTubeLabelParts(p)).body;
}

export async function printableTubeLabelParts(p: GameMatTube): Promise<{body: Geom3; text?: Geom3}> {
  const blank = prepareShelfMesh(originalLabelJscad(p), true), label = planOriginalGameMatTube(p).label!;
  const cutters = tubeLabelTextCutters(p, label).map(solid => prepareShelfMesh(solid, true));
  const { body, text } = await engraveTubeLabel(blank, cutters, p.version === 4 && p.labelTextMode === 'inlay');
  if (p.version === 4) body.color = jscad.colors.hexToRgb(p.labelColor ?? '#f0e2ba');
  if (text) text.color = jscad.colors.hexToRgb(p.labelTextColor ?? '#202020');
  return { body, text };
}

export function originalAssembledLabelJscad(p: GameMatTube, printed?: Geom3): Geom3 | undefined {
  const plan = planOriginalGameMatTube(p), l = plan.label;
  if (!l) return undefined;
  const radial = l.thickness + l.snapHeight;
  const center: Point = [l.width / 2, -radial / 2, l.tagLength / 2];
  return translate([plan.outerDiameter / 2 - 0.6 * l.width, radial - l.clearance, l.z0],
    translate(center, rotateZ(-Math.PI / 2, translate(center.map(n => -n) as Point, rotateX(Math.PI / 2,
      printed ? translate([l.width / 2, l.tagLength / 2, 0], printed) : originalLabelJscad(p, false))))));
}

export async function createReferenceJscadTubeParts(p: GameMatTube, options: {
  progress?: (message: string) => void; cancelled?: () => boolean; patternCache?: TubePatternCache;
} = {}) {
  const plan = planOriginalGameMatTube(p), variants = new Map<string, Geom3>(), parts: Geom3[] = [];
  let labelText: Geom3 | undefined;
  for (const part of plan.parts) {
    await new Promise(resolve => setTimeout(resolve, 0));
    if (options.cancelled?.()) return null;
    options.progress?.(`Generating ${part.name} in JSCAD · ${part.index + 1}/${plan.parts.length}`);
    const variant = part.kind === 'label' ? 'label' : p.version === 4 && p.surfacePattern ? `phase-${part.index}` : part.index === 0 ? 'base' : part.index === plan.count - 1 ? 'cap' : 'middle';
    let geometry = variants.get(variant);
    if (!geometry) {
      if (part.kind === 'label') {
        const label = await printableTubeLabelParts(p);
        geometry = label.body; labelText = label.text;
      } else geometry = await originalTubeJscadPart(p, part.index, message => options.progress?.(`${part.name} · ${message}`), options.patternCache);
      variants.set(variant, geometry);
    }
    parts.push(geometry);
  }
  return { parts, labelText, assembledText: labelText ? originalAssembledLabelJscad(p, labelText) : undefined,
    assembledLabel: originalAssembledLabelJscad(p, plan.label ? parts[plan.count] : undefined) };
}
