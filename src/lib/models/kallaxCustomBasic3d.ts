import { LAYOUT_EPSILON, usefulRect, type Rect } from '$lib/layout/partition';
import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import {
  childLevel,
  defaultInteriorOptions,
  effectiveDrawerFrontMode,
  effectiveDrawerOptions,
  effectiveShellOptions,
  enterInterior,
  parseCustomDesigner,
  type DrawerFrontMode,
  type KallaxCustomDesigner
} from './kallaxCustomDesigner';
import { removableDividerGeometry } from './kallaxCustomRemovableGeometry';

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
  kind: 'shell' | 'drawer' | 'divider';
  outer: BasicBox;
  cavities: BasicBox[];
  compartmentCount?: number;
  ownerShellId?: string;
  front?: { mode: Exclude<DrawerFrontMode, 'plain'>; wall: number };
  dividerTopClearance?: BasicBox;
  cuts?: BasicBox[];
  dividerNormal?: 'x' | 'y';
  ownerDrawerId?: string;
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
    if (data.emptyShellIds?.includes(shell.id)) continue;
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
      const removable =
        compartments?.dividerMode === 'removable'
          ? removableDividerGeometry(
              compartments.layout,
              content,
              drawer.dividerThickness,
              compartments.dividerHeight ?? content.height
            )
          : undefined;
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
      // Useful cells remain unchanged. A clearance above shortened dividers removes
      // only internal partition material, retaining the full-height exterior walls.
      parts.push({
        id: `${level.id}/${region.id}`,
        ownerShellId: shell.id,
        kind: 'drawer',
        outer,
        cavities: removable ? [content] : cavities,
        ...(removable ? { cuts: removable.cuts } : {}),
        ...(compartments?.dividerHeight !== undefined && compartments.dividerHeight < content.height - LAYOUT_EPSILON
          ? {
              dividerTopClearance: {
                ...content,
                z: content.z + compartments.dividerHeight,
                height: content.height - compartments.dividerHeight
              }
            }
          : {}),
        ...(effectiveDrawerFrontMode(resolved, level.id, region.id) !== 'plain'
          ? {
              front: {
                mode: effectiveDrawerFrontMode(resolved, level.id, region.id) as Exclude<DrawerFrontMode, 'plain'>,
                wall: drawer.drawerWall
              }
            }
          : {}),
        ...(compartments ? { compartmentCount: compartments.layout.regions.length } : {})
      });
      removable?.panels.forEach((panel, index) =>
        parts.push({
          id: `${level.id}/${region.id}/removable-${index + 1}`,
          kind: 'divider',
          ownerShellId: shell.id,
          ownerDrawerId: `${level.id}/${region.id}`,
          outer: panel.outer,
          cavities: [],
          cuts: panel.notches,
          dividerNormal: panel.normal
        })
      );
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
  const body = subtract(
    solid(part.outer),
    ...part.cavities.map((c) => solid(c, part.kind === 'shell' ? 'front' : 'top')),
    ...(part.cuts ?? []).map((c) => solid(c)),
    ...(part.dividerTopClearance ? [solid(part.dividerTopClearance, 'top')] : [])
  );
  if (part.kind !== 'drawer' || !part.front) return body;
  const b = part.outer,
    centerZ = b.z + b.height / 2,
    centerX = b.x + b.width / 2;
  if (part.front.mode === 'finger-opening') {
    const circle = jscad.primitives.circle({ radius: 9, segments: 32 });
    const opening = jscad.hulls.hull(
      jscad.transforms.translate([-12, 0], circle),
      jscad.transforms.translate([12, 0], circle)
    );
    const cutter = jscad.transforms.translate(
      [centerX, b.y + part.front.wall, centerZ],
      jscad.transforms.rotateX(Math.PI / 2, jscad.extrusions.extrudeLinear({ height: part.front.wall + 0.1 }, opening))
    );
    return subtract(body, cutter);
  }
  if (part.front.mode === 'top-notch') {
    // Open from the upper edge: no roof to bridge; preserve full-height side corners.
    const opening = jscad.primitives.roundedRectangle({ size: [42, 28], roundRadius: 7, segments: 32 });
    const cutter = jscad.transforms.translate(
      [centerX, b.y + part.front.wall, b.z + b.height],
      jscad.transforms.rotateX(Math.PI / 2, jscad.extrusions.extrudeLinear({ height: part.front.wall + 0.1 }, opening))
    );
    return subtract(body, cutter);
  }
  // Continuous grip/root; the underside grows at 45 degrees when printing floor down.
  // Root overlaps only the existing front wall, never the useful interior.
  const coreProfile = jscad.primitives.polygon({
    points: [
      [0, -10.4],
      [-11.2, 0.8],
      [-11.2, 7.2],
      [0, 7.2]
    ]
      .map(([y, z]): [number, number] => [-z, y])
      .reverse()
  });
  const profile = jscad.expansions.expand({ delta: 0.8, corners: 'round', segments: 16 }, coreProfile);
  const pull = jscad.transforms.translate(
    [centerX - 17, b.y, centerZ],
    jscad.transforms.rotateY(Math.PI / 2, jscad.extrusions.extrudeLinear({ height: 34 }, profile))
  );
  // Open upwards: 28 × 7 mm finger pocket, 6 mm deep, with side walls 3 mm
  // and a 2.5 mm outer lip. Its floor stays above the rising underside.
  // The cutter remains entirely outside the intact drawer front.
  const pocket = jscad.transforms.translate(
    [centerX, b.y - 6, centerZ + 2],
    jscad.extrusions.extrudeLinear(
      { height: 8 },
      jscad.primitives.roundedRectangle({ size: [28, 7], roundRadius: 2, segments: 32 })
    )
  );
  return jscad.booleans.union(body, subtract(pull, pocket));
}
