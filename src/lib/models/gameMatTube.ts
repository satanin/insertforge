import type { LabelFontId } from './labelFontCatalog';

export interface GameMatTube {
  version: 1 | 2 | 3 | 4;
  matDiameter: number;
  matLength: number;
  diameterClearance: number;
  lengthClearance: number;
  wall: number;
  endWall: number;
  threadLength: number;
  threadClearance: number;
  bedWidth: number;
  bedDepth: number;
  buildHeight: number;
  margin: number;
  minParts: number;
  /** Absent in initial tube files: preserve the square closed-end edge. */
  endBevel?: number;
  surfacePattern?: boolean;
  patternDepth?: number;
  patternLanes?: number;
  labelEnabled?: boolean;
  labelWidth?: number;
  labelLength?: number;
  labelThickness?: number;
  labelClearance?: number;
  patternAngle?: number;
  patternTwistGain?: number;
  patternLineWidth?: number;
  labelRailBite?: number;
  labelSnapHeight?: number;
  labelSnapLength?: number;
  labelSnapOffset?: number;
  labelSnapWidthFactor?: number;
  labelEndClearance?: number;
  labelFaceRecess?: number;
  equalizeHeights?: boolean;
  sourceRevision?: string;
  labelSnapEnabled?: boolean;
  labelFrameDepth?: number;
  labelFrameBevel?: number;
  labelText?: string;
  labelFont?: LabelFontId;
  labelTextHeight?: number;
  labelTextDepth?: number;
  labelTextMode?: 'engraved' | 'inlay';
  labelColor?: string;
  labelTextColor?: string;
  labelAutoLength?: boolean;
}

export const prototypeGameMatTubeDefaults: GameMatTube = {
  version: 1, matDiameter: 65, matLength: 430, diameterClearance: 2,
  lengthClearance: 4, wall: 4, endWall: 3.7, threadLength: 35,
  threadClearance: 0.6, bedWidth: 250, bedDepth: 250, buildHeight: 240,
  margin: 2, minParts: 2, endBevel: 2,
  surfacePattern: false, patternDepth: 0.2, patternLanes: 16,
  labelEnabled: false, labelWidth: 12, labelLength: 120, labelThickness: 0.8, labelClearance: 0.25
};

import { originalGameMatTubeDefaults, parseOriginalGameMatTube, planOriginalGameMatTube } from './gameMatTubeOriginal';
export const defaultGameMatTube: GameMatTube = { ...originalGameMatTubeDefaults, version: 3 };

export type GameMatTubeView = 'assembled' | 'section' | 'print-bed';

/** Local Z-up print pose, shared by preview and exports. */
export function gameMatTubePrintPose(index: number, count: number, height: number) {
  return index === count - 1 ? { z: height, rotationX: Math.PI } : { z: 0, rotationX: 0 };
}

/** Conservative upright footprint packing: keep the bore, wall, support face and
 * a 6 mm gap. Additional plates never change the section geometry. */
export function layoutGameMatTubePrint(p: GameMatTube) {
  const plan = planGameMatTube(p);
  const diameter = 'printDiameter' in plan ? plan.printDiameter : plan.outerDiameter, gap = 6;
  const columns = Math.max(1, Math.floor((p.bedWidth - 2 * p.margin + gap + 1e-6) / (diameter + gap)));
  const rows = Math.max(1, Math.floor((p.bedDepth - 2 * p.margin + gap + 1e-6) / (diameter + gap)));
  const capacity = columns * rows;
  const plates = Array.from({ length: Math.ceil(plan.count / capacity) }, (_, plate) => {
    const count = Math.min(capacity, plan.count - plate * capacity);
    const usedColumns = Math.min(columns, count), usedRows = Math.ceil(count / columns);
    return Array.from({ length: count }, (_, slot) => ({
      index: plate * capacity + slot,
      rotationZ: 0,
      x: (slot % columns - (usedColumns - 1) / 2) * (diameter + gap),
      y: (Math.floor(slot / columns) - (usedRows - 1) / 2) * (diameter + gap)
    }));
  });
  if (plan.label) {
    const label = plan.label;
    for (const [width, depth, rotationZ] of [[label.width, label.tagLength, 0], [label.tagLength, label.width, Math.PI / 2]]) {
      if (width > p.bedWidth - 2 * p.margin + 1e-6 || depth > p.bedDepth - 2 * p.margin + 1e-6) continue;
      for (const plate of plates) {
        const xs = [-p.bedWidth / 2 + p.margin + width / 2, p.bedWidth / 2 - p.margin - width / 2,
          ...plate.flatMap(part => [part.x - (diameter + width) / 2 - gap, part.x + (diameter + width) / 2 + gap])];
        const ys = [-p.bedDepth / 2 + p.margin + depth / 2, p.bedDepth / 2 - p.margin - depth / 2,
          ...plate.flatMap(part => [part.y - (diameter + depth) / 2 - gap, part.y + (diameter + depth) / 2 + gap])];
        for (const x of xs) for (const y of ys) {
          if (Math.abs(x) + width / 2 > p.bedWidth / 2 - p.margin + 1e-6 || Math.abs(y) + depth / 2 > p.bedDepth / 2 - p.margin + 1e-6) continue;
          if (plate.some(part => Math.abs(part.x - x) < (diameter + width) / 2 + gap - 1e-6 && Math.abs(part.y - y) < (diameter + depth) / 2 + gap - 1e-6)) continue;
          plate.push({ index: plan.count, x, y, rotationZ });
          return plates;
        }
      }
    }
    // Keep an oversized accessory whole; reject rather than silently trim it.
    const rotationZ = label.width <= p.bedWidth - 2 * p.margin && label.tagLength <= p.bedDepth - 2 * p.margin ? 0 : Math.PI / 2;
    const width = rotationZ ? label.tagLength : label.width, depth = rotationZ ? label.width : label.tagLength;
    if (width > p.bedWidth - 2 * p.margin + 1e-6 || depth > p.bedDepth - 2 * p.margin + 1e-6) throw new Error('The interchangeable label exceeds the usable bed in both orientations. Reduce its length explicitly or use a larger bed.');
    plates.push([{ index: plan.count, x: 0, y: 0, rotationZ }]);
  }
  return plates;
}

export function parseGameMatTube(value: unknown): GameMatTube {
  if ([2, 3, 4].includes((value as GameMatTube)?.version)) return parseOriginalGameMatTube(value);
  if (!value || typeof value !== 'object' || (value as GameMatTube).version !== 1) throw new Error('Unsupported Game Mat Tube document.');
  const result = { ...prototypeGameMatTubeDefaults };
  for (const key of Object.keys(result) as (keyof GameMatTube)[]) {
    if (key === 'surfacePattern' || key === 'labelEnabled') {
      const enabled = (value as GameMatTube)[key] ?? false;
      if (typeof enabled !== 'boolean') throw new Error(`Invalid ${key}.`);
      result[key] = enabled;
      continue;
    }
    const optional = ['patternDepth', 'patternLanes', 'labelWidth', 'labelLength', 'labelThickness', 'labelClearance'].includes(key);
    const n = (value as GameMatTube)[key] ?? (key === 'endBevel' ? 0 : optional ? prototypeGameMatTubeDefaults[key] : undefined);
    if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`Invalid ${key}.`);
    result[key] = n as never;
  }
  if (result.matDiameter < 20 || result.matDiameter > 300 || result.matLength < 40 || result.matLength > 3000) throw new Error('Mat dimensions must be 20–300 mm in diameter and 40–3000 mm in length.');
  if (result.wall < 4 || result.wall > 20 || result.endWall < 2 || result.endWall > 10) throw new Error('Wall must be 4–20 mm and end thickness 2–10 mm.');
  if (result.diameterClearance < 0 || result.diameterClearance > 20 || result.lengthClearance < 0 || result.lengthClearance > 30) throw new Error('Invalid mat clearance.');
  if (result.threadLength < 20 || result.threadLength > 50 || result.threadClearance < 0.1 || result.threadClearance > 1) throw new Error('Thread engagement must be 20–50 mm and diametral clearance 0.1–1 mm.');
  if (!Number.isInteger(result.minParts) || result.minParts < 2 || result.minParts > 24) throw new Error('Minimum sections must be an integer from 2 to 24.');
  if (result.margin < 0 || result.margin > 20 || [result.bedWidth, result.bedDepth, result.buildHeight].some(n => n < 60 || n > 1000)) throw new Error('Invalid printer volume or margin.');
  if ((result.endBevel ?? 0) < 0 || (result.endBevel ?? 0) > Math.min(3, result.endWall)) throw new Error('Closed-end bevel must be 0–3 mm and no larger than the end thickness, preserving the useful bore and full side wall.');
  if (result.patternDepth! < 0.1 || result.patternDepth! > 0.4 || !Number.isInteger(result.patternLanes) || result.patternLanes! < 16 || result.patternLanes! > 32) throw new Error('Pattern depth must be 0.1–0.4 mm and lanes an integer from 16 to 32.');
  if (result.labelWidth! < 10 || result.labelWidth! > 18 || result.labelLength! < 12 || result.labelLength! > 300 || result.labelThickness! < 0.8 || result.labelThickness! > 2 || result.labelClearance! < 0.15 || result.labelClearance! > 0.5) throw new Error('Label limits: width 10–18 mm, length 12–300 mm, thickness 0.8–2 mm and insertion clearance 0.15–0.5 mm.');
  return result;
}

/** Upright sections, two closed ends. Joints overlap without reducing the bore. */
export function planGameMatTube(input: GameMatTube) {
  if (input.version !== 1) return planOriginalGameMatTube(input);
  const p = parseGameMatTube(input);
  const bore = p.matDiameter + p.diameterClearance;
  const outerDiameter = bore + 2 * p.wall;
  const length = p.matLength + p.lengthClearance + 2 * p.endWall;
  const overlap = p.threadLength;
  const majorRadius = bore / 2 + 1 + 0.65 + (p.wall - 1.1 - 1 - 0.65) * 0.35;
  const femaleWall = outerDiameter / 2 - majorRadius - p.threadClearance / 2;
  if (femaleWall < 1) throw new Error('Thread socket leaves less than 1 mm of backing. Increase wall thickness or reduce thread clearance.');
  if (outerDiameter > Math.min(p.bedWidth, p.bedDepth) - 2 * p.margin) throw new Error(`Tube diameter ${outerDiameter.toFixed(2)} mm exceeds the usable bed. Increase the bed size; the bore and walls are preserved.`);
  if (p.buildHeight <= overlap + p.endWall + 2) throw new Error('Build height is too small for the threaded joint and closed end.');
  let count = p.minParts;
  while ((length + (count - 1) * overlap) / count > p.buildHeight && count <= 64) count++;
  if (count > 64) throw new Error('More than 64 sections required. Increase build height.');
  const height = (length + (count - 1) * overlap) / count;
  if (height < 2 * overlap + p.endWall + 2) throw new Error('Sections are too short to separate the male and female threads. Reduce minimum sections or thread engagement.');
  const label = p.labelEnabled ? (() => {
    const radius = outerDiameter / 2, clearance = p.labelClearance!, width = p.labelWidth!;
    const channelWidth = width + 2 * clearance;
    // Two 0.4 mm lines at the face of each retaining rail, accounting for curvature.
    const faceDepth = Math.max(1.2, radius - Math.sqrt(radius * radius - (channelWidth / 2) ** 2) + 0.8);
    const faceX = radius - faceDepth - 0.02, floorX = faceX - p.labelThickness! - clearance;
    const snapDepth = 0.4 + clearance;
    const backing = floorX - snapDepth - bore / 2;
    if (backing < 1.2 - 1e-6) throw new Error(`Label pocket leaves ${backing.toFixed(2)} mm of backing; at least 1.20 mm is required. Increase wall thickness to at least ${(Math.ceil((p.wall + 1.2 - backing) * 100) / 100).toFixed(2)} mm, or reduce label width/thickness/clearance. The bore is preserved.`);
    const slotLength = Math.min(p.labelLength!, 150, height - (overlap + 2 + (p.endBevel ?? 0)));
    const trim = Math.max(0.5, p.endBevel ?? 0), tagLength = slotLength - trim;
    if (tagLength < 10) throw new Error('No safe space for the label above the threaded socket. Increase section height or reduce thread engagement.');
    const usableWidth = p.bedWidth - 2 * p.margin, usableDepth = p.bedDepth - 2 * p.margin;
    if (!((width <= usableWidth && tagLength <= usableDepth) || (tagLength <= usableWidth && width <= usableDepth))) throw new Error('The interchangeable label exceeds the usable bed in both orientations. Reduce its length explicitly or use a larger bed.');
    return { width, channelWidth, slotLength, tagLength, z0: height - slotLength,
      thickness: p.labelThickness!, clearance, faceX, floorX, snapDepth, backing,
      railFace: 0.8, lipBite: 1, snapHeight: 0.4, snapLength: 1.2, snapOffset: 1 };
  })() : null;
  const parts: { index: number; name: string; height: number; assembledZ: number; kind: 'tube' | 'label' }[] = Array.from({ length: count }, (_, index) => ({ index, name: index === 0 ? 'Base' : index === count - 1 ? 'Cap' : `Section ${index + 1}`, height, assembledZ: index * (height - overlap), kind: 'tube' }));
  if (label) parts.push({ index: count, name: 'Interchangeable label', height: label.thickness + label.snapHeight, assembledZ: 0, kind: 'label' });
  return { bore, outerDiameter, length, overlap, count, height, majorRadius, femaleWall,
    label,
    coreWall: majorRadius - 0.65 - bore / 2,
    parts };
}
