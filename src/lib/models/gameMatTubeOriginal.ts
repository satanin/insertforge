import type { GameMatTube } from './gameMatTube';
import { measureTubeLabelText, planTubeLabelText } from './gameMatTubeLabelText';
import { parseLabelFont } from './labelFontCatalog';

export const ORIGINAL_TUBE_REVISION = 'bf43f5c5ad77cf2b3454c75552f8ccace90b0673';
export const RECOVERED_TUBE_REVISION = 'bfd22e955c54662bb4f2f2bffc769902cd85ef6a9c8586f501bc4ca0269667f2';

/** Values from parametric_gamemat_storage.scad @ bf43f5c, not new design margins.
 * V2/V3 use matDiameter/matLength as the original inner diameter / total length.
 * V1 remains readable as the earlier JSCAD prototype, without migrating solids. */
export const originalGameMatTubeDefaults: GameMatTube = {
  version: 2, sourceRevision: ORIGINAL_TUBE_REVISION, matDiameter: 65, matLength: 430, diameterClearance: 0, lengthClearance: 0,
  wall: 4, endWall: 3.7, endBevel: 2, threadLength: 40, threadClearance: 0.6,
  bedWidth: 250, bedDepth: 250, buildHeight: 240, margin: 2, minParts: 2,
  surfacePattern: false, patternDepth: 0.2, patternLanes: 10, patternAngle: 45,
  patternTwistGain: 1, patternLineWidth: 1.15,
  labelEnabled: true, labelWidth: 12, labelLength: 120, labelThickness: 0.8,
  labelClearance: 0.25, labelRailBite: 1, labelSnapHeight: 0.4,
  labelSnapLength: 1.2, labelSnapOffset: 1, labelSnapWidthFactor: 0.7,
  labelEndClearance: 0.5, labelFaceRecess: 1.2, equalizeHeights: false
};

export const recoveredGameMatTubeDefaults: GameMatTube = {
  ...originalGameMatTubeDefaults, version: 4, sourceRevision: RECOVERED_TUBE_REVISION,
  matLength: 400, surfacePattern: true, labelWidth: 14, labelThickness: 1,
  labelClearance: 0.2, labelSnapHeight: 0.5, labelFaceRecess: 1.1,
  labelSnapEnabled: true, labelFrameDepth: 0.8, labelFrameBevel: 2.5,
  labelText: '', labelTextHeight: 4, labelTextDepth: 0.3,
  labelTextMode: 'engraved', labelColor: '#f0e2ba', labelTextColor: '#202020', labelAutoLength: false
};

/** Exact exposed Customizer ranges. The original assertions below also apply;
 * e.g. wall=2 is offered by the Customizer but fails the connector envelope. */
export const ORIGINAL_TUBE_RANGES = {
  matDiameter: [20, 200], matLength: [100, 1200], wall: [2, 20],
  buildHeight: [60, 350], minParts: [2, 12], threadLength: [20, 50], threadClearance: [0, 2],
  bedWidth: [120, 500], bedDepth: [120, 500],
  labelWidth: [10, 18], labelLength: [8, 300], labelThickness: [0.8, 2],
  labelRailBite: [0.5, 2], labelClearance: [0, 0.5], labelSnapHeight: [0.05, 1],
  labelSnapLength: [0.4, 3], labelSnapOffset: [0.2, 5], labelSnapWidthFactor: [0.3, 1],
  labelEndClearance: [0, 5], labelFaceRecess: [0, 10],
  patternDepth: [0.01, 0.8], patternLanes: [2, 40], patternAngle: [10, 75],
  patternTwistGain: [0.5, 3], patternLineWidth: [0.2, 3]
} as const;

export const RECOVERED_TUBE_RANGES = {
  ...ORIGINAL_TUBE_RANGES, matLength: [70, 1200], wall: [2.5, 6],
  labelClearance: [0, 0.8], labelFaceRecess: [0.4, 1.6],
  labelFrameDepth: [0.5, 1.2], labelFrameBevel: [0.2, 4]
} as const;

export function parseOriginalGameMatTube(value: unknown): GameMatTube {
  if (!value || typeof value !== 'object' || ![2, 3, 4].includes((value as GameMatTube).version)) throw new Error('Unsupported original tube document.');
  const recovered = (value as GameMatTube).version === 4;
  const result = { ...(recovered ? recoveredGameMatTubeDefaults : originalGameMatTubeDefaults) };
  for (const key of Object.keys(result) as (keyof GameMatTube)[]) {
    const n = (value as GameMatTube)[key] ?? result[key];
    if (key === 'sourceRevision') {
      if (n !== (recovered ? RECOVERED_TUBE_REVISION : ORIGINAL_TUBE_REVISION)) throw new Error('Unsupported original tube revision. Preserve this document and use its matching generator.');
    } else if (key === 'labelText') {
      if (typeof n !== 'string') throw new Error('Invalid labelText.');
    } else if (key === 'labelTextMode') {
      if (n !== 'engraved' && n !== 'inlay') throw new Error('Invalid labelTextMode.');
    } else if (key === 'labelColor' || key === 'labelTextColor') {
      if (typeof n !== 'string' || !/^#[0-9a-f]{6}$/i.test(n)) throw new Error(`Invalid ${key}.`);
    } else if (key === 'surfacePattern' || key === 'labelEnabled' || key === 'equalizeHeights' || key === 'labelSnapEnabled' || key === 'labelAutoLength') {
      if (typeof n !== 'boolean') throw new Error(`Invalid ${key}.`);
    } else if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`Invalid ${key}.`);
    Object.assign(result, { [key]: n });
  }
  if (recovered && (value as GameMatTube).labelFont !== undefined) result.labelFont = parseLabelFont((value as GameMatTube).labelFont);
  for (const [key, [min, max]] of Object.entries(recovered ? RECOVERED_TUBE_RANGES : ORIGINAL_TUBE_RANGES)) {
    const n = result[key as keyof GameMatTube] as number;
    if (n < min || n > max) throw new Error(`${key} must be ${min}–${max}, as in the original OpenSCAD Customizer.`);
  }
  if (!Number.isInteger(result.minParts) || !Number.isInteger(result.patternLanes)) throw new Error('Section count and pattern lanes must be integers.');
  if (result.diameterClearance !== 0 || result.lengthClearance !== 0) throw new Error('The original model uses explicit inner diameter and total tube length. Clearances are not added a second time.');
  if (result.margin < 0 || result.margin * 2 >= Math.min(result.bedWidth, result.bedDepth)) throw new Error('Invalid print bed margin.');
  if (result.endWall <= 0) throw new Error('Closed-end thickness must be positive.');
  return result;
}

export function planOriginalGameMatTube(input: GameMatTube) {
  const p = parseOriginalGameMatTube(input), bore = p.matDiameter, length = p.matLength;
  const outerDiameter = bore + 2 * p.wall, overlap = p.threadLength - 5;
  const threadWall = p.version === 4 ? Math.min(1, Math.max(0.6, p.wall - 1.1 - 0.65)) : 1;
  const majorMin = bore + 2 * (threadWall + 0.65), majorMax = outerDiameter - 2 * 1.1;
  const major = majorMin + (majorMax - majorMin) * 0.35, majorRadius = major / 2;
  const coreWall = (major - 2 * 0.65 - bore) / 2;
  const assert = (condition: boolean, message: string) => { if (!condition) throw new Error(message); };
  assert(majorMin <= majorMax + 1e-6, 'Not enough wall for internal thread. Increase wall_thickness or reduce thread_depth/thread_min_wall.');
  assert(major <= outerDiameter + 1e-6, 'Thread connector exceeds outer diameter.');
  assert(major > bore + 2, 'Connector too thin. Increase wall thickness.');
  assert(coreWall >= threadWall - 1e-6, 'Connector wall too thin. Increase wall thickness.');
  assert((p.endBevel ?? 0) >= 0 && (p.endBevel ?? 0) < outerDiameter / 4, 'end_base_bevel out of range');
  let count = p.minParts;
  const physicalHeight = (n: number) => p.equalizeHeights ? length / n + overlap : (length + (n - 1) * overlap) / n;
  // Original exposed ranges guarantee buildHeight > overlap, so the original
  // recursive solver terminates. Do not impose a new 64-section limit.
  while (physicalHeight(count) > p.buildHeight) count++;
  const height = physicalHeight(count), topHeight = p.equalizeHeights ? length / count : height;
  assert(p.endWall < (p.equalizeHeights ? topHeight : height - overlap), 'end_cap_thickness too large for current piece geometry.');
  const checkLabel = p.version !== 4 || p.labelEnabled;
  assert(!checkLabel || (p.labelWidth! >= 10 && p.labelLength! > 10), 'label dimensions are too small.');
  assert(p.labelThickness! >= 0.8, 'label_thickness should be >= 0.8 mm');
  assert(p.labelRailBite! > 0 && p.labelRailBite! < p.labelWidth! / 2, 'label_rail_bite must be in (0, label_width/2)');
  assert(!checkLabel || (p.labelFaceRecess! >= 0 && p.labelFaceRecess! < p.wall), 'label_face_recess must be in [0, wall_thickness)');
  const excludedBottom = p.wall >= 5.5 ? 0 : p.threadLength;
  const lengthLimit = Math.min(150, topHeight - excludedBottom - 2 - (p.endBevel ?? 0));
  assert(!checkLabel || lengthLimit > 8, 'No room for label slot with current thread/margin constraints.');
  const autoText = p.version === 4 && p.labelEnabled && p.labelAutoLength ? measureTubeLabelText(p) : null;
  const requestedLength = autoText ? Math.ceil(Math.max(10.5, autoText.textLength + 4.4 + (p.endBevel ?? 0)) * 10000) / 10000 : p.labelLength!;
  assert(!autoText || requestedLength <= lengthLimit + 1e-6, 'The automatic label is too long for the available slot. Shorten the text or reduce letter height explicitly.');
  const slotLength = Math.min(requestedLength, lengthLimit), tagLength = Math.max(0.2, slotLength - (p.endBevel ?? 0));
  const faceDepth = Math.max(0.45, Math.min(1.2, p.labelFaceRecess!));
  const faceX = outerDiameter / 2 - faceDepth - 0.02;
  const floorX = faceX - p.labelThickness! - p.labelClearance!;
  const label = p.labelEnabled ? {
    width: p.labelWidth!, channelWidth: p.labelWidth! + 2 * p.labelClearance!, slotLength, tagLength,
    z0: topHeight - slotLength, thickness: p.labelThickness!, clearance: p.labelClearance!, faceX, floorX,
    snapDepth: p.labelSnapHeight! + p.labelClearance!,
    // Informational only: the source pocket may be backed by the blind end,
    // rather than this extrapolation of the cylindrical bore. No new rejection.
    backing: floorX - p.labelSnapHeight! - p.labelClearance! - 0.02 - bore / 2,
    railFace: Math.sqrt((outerDiameter / 2) ** 2 - ((p.labelWidth! + 2 * p.labelClearance!) / 2) ** 2) - faceX,
    lipBite: p.labelRailBite!, snapHeight: p.labelSnapEnabled === false ? 0 : p.labelSnapHeight!, snapLength: p.labelSnapLength!, snapOffset: p.labelSnapOffset!
  } : null;
  if (label) planTubeLabelText(p, label);
  const parts: { index: number; name: string; height: number; assembledZ: number; kind: 'tube' | 'label' }[] = Array.from({ length: count }, (_, index) => ({
    index, name: index === 0 ? 'Base' : index === count - 1 ? 'Cap' : `Section ${index + 1}`,
    height: index === count - 1 ? topHeight : height, assembledZ: index * (height - overlap), kind: 'tube'
  }));
  if (label) parts.push({ index: count, name: 'Interchangeable label', height: p.labelThickness! + label.snapHeight, assembledZ: 0, kind: 'label' });
  // App-only manufacturing checks preserve the source geometry; never shrink it.
  assert(outerDiameter <= Math.min(p.bedWidth, p.bedDepth) - 2 * p.margin + 1e-6, `Tube diameter ${outerDiameter.toFixed(2)} mm exceeds the usable bed.`);
  const printDiameter = outerDiameter + (p.version === 4 && label ? 2 * (p.labelFrameDepth! + 0.02) : 0);
  assert(printDiameter <= Math.min(p.bedWidth, p.bedDepth) - 2 * p.margin + 1e-6, 'The cap reinforcement exceeds the usable bed. Use a larger bed without shrinking the tube.');
  if (label) assert((label.width <= p.bedWidth - 2 * p.margin && tagLength <= p.bedDepth - 2 * p.margin) || (tagLength <= p.bedWidth - 2 * p.margin && label.width <= p.bedDepth - 2 * p.margin), 'The label exceeds the usable bed in both orientations.');
  return { bore, outerDiameter, printDiameter, length, overlap, count, height, majorRadius,
    femaleWall: outerDiameter / 2 - majorRadius - p.threadClearance / 2, coreWall, label, parts,
    usefulLength: length - 2 * (p.endWall - 0.05), labelRestrictedToBody: p.wall < 5.5,
    effectivePatternLanes: Math.max(16, p.patternLanes!), effectivePatternDepth: p.patternDepth! / 2 + Math.max(0.8, p.patternDepth! * 2) / 2
  };
}

/** Only layout entry points are suppressed; the vendored model/library are
 * byte-identical to the tested repository. No manufacturing module is replaced. */
export function originalTubeArguments(input: GameMatTube): Record<string, number | boolean> {
  const p = parseOriginalGameMatTube(input);
  return {
    total_length_mm: p.matLength, inner_diameter_mm: p.matDiameter, wall_thickness_mm: p.wall,
    max_piece_height_mm: p.buildHeight, min_pieces: p.minParts, thread_length_mm: p.threadLength,
    thread_clearance_mm: p.threadClearance, bed_size_x_mm: p.bedWidth, bed_size_y_mm: p.bedDepth,
    end_cap_thickness_mm: p.endWall, end_base_bevel_mm: p.endBevel!, equalize_visible_heights: p.equalizeHeights!,
    label_enabled: p.labelEnabled!, label_width_mm: p.labelWidth!, label_length_mm: p.labelAutoLength ? planOriginalGameMatTube(p).label?.slotLength ?? p.labelLength! : p.labelLength!,
    label_thickness_mm: p.labelThickness!, label_rail_bite_mm: p.labelRailBite!, label_insert_clearance_mm: p.labelClearance!,
    label_snap_height_mm: p.labelSnapHeight!, label_snap_length_mm: p.labelSnapLength!, label_snap_offset_mm: p.labelSnapOffset!,
    label_snap_width_factor: p.labelSnapWidthFactor!, label_insert_end_clearance_mm: p.labelEndClearance!, label_face_recess_mm: p.labelFaceRecess!,
    surface_pattern: p.surfacePattern!, pattern_depth_mm: p.patternDepth!, pattern_lanes: p.patternLanes!,
    pattern_angle: p.patternAngle!, pattern_twist_gain: p.patternTwistGain!, pattern_line_width: p.patternLineWidth!,
    ...(p.version === 4 ? { label_snap_enabled: p.labelSnapEnabled!, label_frame_depth_mm: p.labelFrameDepth!, label_frame_side_bevel_mm: p.labelFrameBevel! } : {})
  };
}
