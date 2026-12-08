import { LAYOUT_EPSILON, usefulRect, type Rect } from '$lib/layout/partition';
import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import {
  childLevel,
  defaultInteriorOptions,
  effectiveDrawerOptions,
  effectiveShellOptions,
  enterInterior,
  parseCustomDesigner,
  type KallaxCustomDesigner
} from './kallaxCustomDesigner';

const { cuboid } = jscad.primitives;
const { subtract } = jscad.booleans;
export interface BasicBox {
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}
export interface BasicPart {
  id: string;
  kind: 'shell' | 'drawer';
  outer: BasicBox;
  cavities: BasicBox[];
  compartmentCount?: number;
  ownerShellId?: string;
}
/** Use position: X right, Y into the shelf, Z up. Front is Y=0. No print transforms. */
export function resolveCustomBasic3d(input: KallaxCustomDesigner): BasicPart[] {
  const data = parseCustomDesigner(input),
    parts: BasicPart[] = [];
  const names = new Map(
    [...data.layout.regions]
      .sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x)
      .map((region, index) => [region.id, `Shell ${index + 1}`])
  );
  const box = (r: Rect, y: number, depth: number): BasicBox => ({
    x: r.x,
    y,
    z: data.layout.height - r.y - r.height,
    width: r.width,
    depth,
    height: r.height
  });
  for (const shell of data.layout.regions) {
    const options = effectiveShellOptions(data, shell.id),
      inner = usefulRect(shell);
    const depth = data.depth - options.wallThickness;
    if (depth <= 0)
      throw new Error(`${names.get(shell.id)}: shell depth must leave space in front of its complete back wall.`);
    // Missing layout means one default drawer, not an empty shell. Resolve it with
    // the same reserves as Edit drawers, without mutating/migrating the document.
    let defaultId = `default-drawers:${shell.id}`;
    while (data.interiors?.levels.some((l) => l.id === defaultId)) defaultId += ':';
    const existing = childLevel(data, null, shell.id);
    if (!existing) {
      const options = data.interiors?.options ?? defaultInteriorOptions;
      const minWidth = 2 * (options.clearance + options.drawerWall),
        minHeight = 2 * options.clearance + options.drawerFloor;
      if (inner.width - minWidth <= LAYOUT_EPSILON || inner.height - minHeight <= LAYOUT_EPSILON)
        throw new Error(
          `${names.get(shell.id)}: the default drawer cannot fit. Its inner opening is ${inner.width.toFixed(2)} × ${inner.height.toFixed(2)} mm; it needs more than ${minWidth.toFixed(2)} mm width and ${minHeight.toFixed(2)} mm height with the current walls, floor and clearance. Increase the shell size.`
        );
    }
    const resolved = existing ? data : enterInterior(data, null, shell.id, defaultId);
    const level = childLevel(resolved, null, shell.id)!;
    const openings = level
      ? level.layout.regions.map((region) => {
          const r = region.rect,
            half = options.shelfThickness / 2;
          const left = r.x > 1e-6 ? half : 0,
            right = r.x + r.width < inner.width - 1e-6 ? half : 0;
          const top = r.y > 1e-6 ? half : 0,
            bottom = r.y + r.height < inner.height - 1e-6 ? half : 0;
          return {
            x: inner.x + r.x + left,
            y: inner.y + r.y + top,
            width: r.width - left - right,
            height: r.height - top - bottom
          };
        })
      : [inner];
    if (openings.some((r) => r.width <= 0 || r.height <= 0))
      throw new Error('Shelf thickness leaves an invalid opening.');
    parts.push({
      id: shell.id,
      kind: 'shell',
      outer: box(shell.rect, 0, data.depth),
      cavities: openings.map((r) => box(r, 0, depth))
    });
    for (const region of level.layout.regions) {
      if (level.openIds.includes(region.id)) continue;
      const drawer = effectiveDrawerOptions(resolved, level.id, region.id),
        useful = usefulRect(region);
      const innerDepth = depth - 2 * drawer.clearance - 2 * drawer.drawerWall;
      if (innerDepth <= 0)
        throw new Error(
          `${names.get(shell.id)}: drawer depth must leave positive useful space after back wall, clearances and drawer walls.`
        );
      const content = box(
        { ...useful, x: inner.x + useful.x, y: inner.y + useful.y },
        drawer.clearance + drawer.drawerWall,
        innerDepth
      );
      const outer = {
        x: content.x - drawer.drawerWall,
        y: drawer.clearance,
        z: content.z - drawer.drawerFloor,
        width: content.width + 2 * drawer.drawerWall,
        depth: innerDepth + 2 * drawer.drawerWall,
        height: content.height + drawer.drawerFloor
      };
      const compartments = childLevel(resolved, level.id, region.id);
      const cavities = compartments
        ? compartments.layout.regions.map((cell) => {
            const space = usefulRect(cell);
            return {
              ...content,
              x: content.x + space.x,
              y: content.y + space.y,
              width: space.width,
              depth: space.height
            };
          })
        : [content];
      // Subtract only useful cells: the material between them forms fixed, full-height
      // dividers, continuous with the existing floor and walls (one drawer solid).
      parts.push({
        id: `${level.id}/${region.id}`,
        ownerShellId: shell.id,
        kind: 'drawer',
        outer,
        cavities,
        ...(compartments ? { compartmentCount: cavities.length } : {})
      });
    }
  }
  return parts;
}

/** Open-front shells, complete backs/full-depth shelves; open-top basic drawers. */
export function createCustomBasicPart(part: BasicPart): Geom3 {
  const solid = (b: BasicBox, open: 'front' | 'top' | undefined = undefined) => {
    // Extend cutters outside the open face, avoiding coincident boolean faces.
    const extra = 1;
    return cuboid({
      size: [b.width, b.depth + (open === 'front' ? extra : 0), b.height + (open === 'top' ? extra : 0)],
      center: [
        b.x + b.width / 2,
        b.y + b.depth / 2 - (open === 'front' ? extra / 2 : 0),
        b.z + b.height / 2 + (open === 'top' ? extra / 2 : 0)
      ]
    });
  };
  return subtract(solid(part.outer), ...part.cavities.map((c) => solid(c, part.kind === 'shell' ? 'front' : 'top')));
}
