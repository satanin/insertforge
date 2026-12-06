import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { BoundingBox } from '@jscad/modeling/src/measurements/types';
import type { ShelfManufacturingSettings } from './shelfManufacturing';

interface Rect { x: number; y: number; w: number; h: number }
const EPS = 1e-6;
const GAP = 6;
function reserve(free: Rect[], used: Rect): Rect[] {
  const split = free.flatMap(r => {
    if (used.x >= r.x + r.w - EPS || used.x + used.w <= r.x + EPS || used.y >= r.y + r.h - EPS || used.y + used.h <= r.y + EPS) return [r];
    const result: Rect[] = [];
    if (used.x > r.x + EPS) result.push({ ...r, w: used.x - r.x });
    if (used.x + used.w < r.x + r.w - EPS) result.push({ ...r, x: used.x + used.w, w: r.x + r.w - used.x - used.w });
    if (used.y > r.y + EPS) result.push({ ...r, h: used.y - r.y });
    if (used.y + used.h < r.y + r.h - EPS) result.push({ ...r, y: used.y + used.h, h: r.y + r.h - used.y - used.h });
    return result;
  });
  return split.filter((a, i) => !split.some((b, j) => i !== j && b.x <= a.x + EPS && b.y <= a.y + EPS
    && b.x + b.w >= a.x + a.w - EPS && b.y + b.h >= a.y + a.h - EPS
    && (j < i || b.w > a.w + EPS || b.h > a.h + EPS)));
}

/** Rectangle packing with lateral pockets and Z-only quarter turns. No change
 * to bed contact faces, print Z or the manufactured solids. */
export function packShelfPrintPieces<T extends { geometry: Geom3; size: [number, number, number]; parallelAxis?: number; key?: boolean }>(pieces: T[], settings: ShelfManufacturingSettings) {
  const baseline = packPieces(pieces, settings);
  const plateCount = (result: typeof baseline) => Math.max(0, ...result.pieces.map(piece => piece.plateIndex)) + 1;
  const candidates = pieces.filter(piece => piece.parallelAxis !== undefined).length < 2 ? [] : [0, 1].map(axis => packPieces(pieces, settings, axis))
    .filter(result => result.valid && plateCount(result) <= plateCount(baseline));
  candidates.sort((a, b) => plateCount(a) - plateCount(b));
  const keys = pieces.filter(piece => piece.key);
  const bodies = pieces.filter(piece => !piece.key);
  let selected = candidates[0]?.pieces ?? baseline.pieces;
  if (keys.length && bodies.length > 1 && bodies.every(piece => piece.parallelAxis !== undefined)) {
    const parallelLayouts = [1, 0].map(axis => packPieces(bodies, settings, axis));
    parallelLayouts.sort((a, b) => Math.max(...a.pieces.map(piece => piece.bounds[1][0])) - Math.max(...b.pieces.map(piece => piece.bounds[1][0])));
    for (const main of parallelLayouts) {
      if (!main.valid || plateCount(main) !== 1) continue;
      const mainWidth = Math.max(...main.pieces.map(piece => piece.bounds[1][0])) - settings.margin;
      const mainDepth = Math.max(...main.pieces.map(piece => piece.bounds[1][1])) - settings.margin;
      const small = packPieces(keys, { ...settings, bedWidth: mainWidth + 2 * settings.margin }, undefined, true);
      if (!small.valid || plateCount(small) !== 1) continue;
      const keyDepth = Math.max(...small.pieces.map(piece => piece.bounds[1][1])) - settings.margin;
      const keyWidth = Math.max(...small.pieces.map(piece => piece.bounds[1][0])) - settings.margin;
      if (mainDepth + GAP + keyDepth > settings.bedDepth - 2 * settings.margin + EPS) continue;
      selected = [
        ...main.pieces.map(piece => shiftPiece(piece, 0, keyDepth + GAP)),
        ...small.pieces.map(piece => shiftPiece(piece, (mainWidth - keyWidth) / 2, 0))
      ];
      break;
    }
  }
  const extents = new Map<number, { minX: number; minY: number; maxX: number; maxY: number }>();
  for (const piece of selected) {
    const previous = extents.get(piece.plateIndex);
    extents.set(piece.plateIndex, {
      minX: Math.min(previous?.minX ?? Infinity, piece.bounds[0][0]),
      minY: Math.min(previous?.minY ?? Infinity, piece.bounds[0][1]),
      maxX: Math.max(previous?.maxX ?? -Infinity, piece.bounds[1][0]),
      maxY: Math.max(previous?.maxY ?? -Infinity, piece.bounds[1][1])
    });
  }
  return selected.map(piece => {
    const box = extents.get(piece.plateIndex)!;
    if (box.maxX - box.minX > settings.bedWidth - 2 * settings.margin + EPS ||
      box.maxY - box.minY > settings.bedDepth - 2 * settings.margin + EPS) return piece;
    return shiftPiece(piece,
      piece.plateIndex * (settings.bedWidth + 20) + settings.bedWidth / 2 - (box.minX + box.maxX) / 2,
      settings.bedDepth / 2 - (box.minY + box.maxY) / 2);
  });
}

function shiftPiece<T extends { geometry: Geom3; bounds: BoundingBox }>(piece: T, x: number, y: number) {
  const geometry = jscad.transforms.translate([x, y, 0], piece.geometry);
  return { ...piece, geometry, bounds: jscad.measurements.measureBoundingBox(geometry) };
}

function packPieces<T extends { geometry: Geom3; size: [number, number, number]; parallelAxis?: number }>(
  pieces: T[], settings: ShelfManufacturingSettings, parallelAxis?: number, keepRotation = false
) {
  const width = settings.bedWidth - 2 * settings.margin, depth = settings.bedDepth - 2 * settings.margin;
  if (width <= 0 || depth <= 0) throw new Error('Bed margin leaves no usable print area.');
  const beds: Rect[][] = [];
  let valid = true;
  const placed = [...pieces].sort((a, b) => b.size[0] * b.size[1] - a.size[0] * a.size[1]).map(piece => {
    let best: { plate: number; rect: Rect; rotate: boolean; short: number; long: number } | undefined;
    function search(plate: number) {
      for (const free of beds[plate]) for (const rotate of [false, true]) {
        if (keepRotation && rotate) continue;
        if (piece.parallelAxis !== undefined && parallelAxis !== undefined) {
          if (rotate !== (piece.parallelAxis !== parallelAxis)) continue;
        }
        const w = piece.size[rotate ? 1 : 0] + GAP, h = piece.size[rotate ? 0 : 1] + GAP;
        if (w > free.w + EPS || h > free.h + EPS) continue;
        const short = Math.min(free.w - w, free.h - h), long = Math.max(free.w - w, free.h - h);
        if (!best || short < best.short - EPS || (Math.abs(short - best.short) <= EPS && long < best.long - EPS))
          best = { plate, rect: { x: free.x, y: free.y, w, h }, rotate, short, long };
      }
    }
    beds.forEach((_, plate) => search(plate));
    if (!best) {
      beds.push([{ x: settings.margin, y: settings.margin, w: width + GAP, h: depth + GAP }]);
      search(beds.length - 1);
    }
    const placement = best ?? { plate: beds.length - 1, rect: { x: settings.margin, y: settings.margin, w: piece.size[0] + GAP, h: piece.size[1] + GAP }, rotate: false };
    if (!best) valid = false;
    // Oversize parts retain a separate plate and the caller's existing fit warning.
    beds[placement.plate] = best ? reserve(beds[placement.plate], placement.rect) : [];
    const oriented = placement.rotate ? jscad.transforms.rotateZ(Math.PI / 2, piece.geometry) : piece.geometry;
    const [min] = jscad.measurements.measureBoundingBox(oriented);
    const geometry = jscad.transforms.translate([placement.rect.x - min[0] + placement.plate * (settings.bedWidth + 20), placement.rect.y - min[1], -min[2]], oriented);
    const size: [number, number, number] = placement.rotate ? [piece.size[1], piece.size[0], piece.size[2]] : piece.size;
    return { ...piece, size, geometry, plateIndex: placement.plate, bounds: jscad.measurements.measureBoundingBox(geometry) };
  });
  return { pieces: placed, valid };
}
