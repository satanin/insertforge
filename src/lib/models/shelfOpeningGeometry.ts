import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { CardSize } from '$lib/types/project';
import { createShelfPreview, DEFAULT_SHELF_TRIM_COLOR, shelfPartRgb, type ShelfModule } from './shelfStorage';
import { layoutShelfOpening } from './shelfLayout';
import { KALLAX_REFERENCE } from './shelfReference';
import { assembleShelfTrim, planShelfTrimSections, MIN_TRIM_WIDTH } from './shelfTrim';
import { resolveShelfDrawer } from './shelfStorage';
import { planShelfTopTrims, assembleShelfTopTrim } from './shelfTopTrim';

export interface OpeningFaceRange { id: string; start: number; end: number; }

/** Cache only the variants present in the current opening, including all geometry settings. */
export function createShelfOpeningBuilder() {
  let cache = new Map<string, Geom3>();
  return (modules: ShelfModule[], cards: CardSize[], faceRanges?: OpeningFaceRange[], alignment: 'front' | 'rear' = 'front', showTrims = false, trimColor = DEFAULT_SHELF_TRIM_COLOR,
    drawerOpening?: { moduleId: string; fraction: number }) => {
    const layout = layoutShelfOpening(modules, cards);
    const nextCache = new Map<string, Geom3>();
    const { width: w, height: h, depth: d } = KALLAX_REFERENCE;
    const placedIds = new Set(layout.placed.map(module => module.id));
    const longest = Math.max(0, ...modules.flatMap(module => module.type === 'card-drawer' && placedIds.has(module.id) ? [module.params.depth] : []));
    // Move the complete assembly, preserving front/connector alignment between modules.
    const depthOffset = alignment === 'rear' && longest > 0 ? d - 1.5 - longest : 0;
    const wall = 16; // Furniture context only; never exported as a printable part.
    const board = (size: [number, number, number], center: [number, number, number]) =>
      jscad.colors.colorize([0.72, 0.67, 0.58, 1], jscad.primitives.cuboid({ size, center }));
    const geometries: Geom3[] = [
      board([w + 2 * wall, d, wall], [w / 2, d / 2, -wall / 2]),
      board([w + 2 * wall, d, wall], [w / 2, d / 2, h + wall / 2]),
      board([wall, d, h], [-wall / 2, d / 2, h / 2]),
      board([wall, d, h], [w + wall / 2, d / 2, h / 2])
    ];
    if (showTrims) for (const trim of layout.trims) {
      const reference = modules.find(module => module.type === 'card-drawer');
      const rowHeight = reference?.type === 'card-drawer' ? resolveShelfDrawer(reference.params, cards).cellHeight : trim.height;
      if (trim.width >= MIN_TRIM_WIDTH && trim.height >= rowHeight) {
        for (const section of planShelfTrimSections(trim.height, rowHeight)) geometries.push(jscad.colors.colorize([...shelfPartRgb(trimColor, DEFAULT_SHELF_TRIM_COLOR), 1],
          jscad.transforms.translate([trim.x, depthOffset, h - trim.y - trim.height + section.index * rowHeight],
            assembleShelfTrim(trim.width, section.length, trim.side as 'left' | 'right', rowHeight, trim.side === 'left' && section.extraction))));
      }
    }
    if (showTrims) for (const piece of planShelfTopTrims(modules, cards).pieces) {
      geometries.push(jscad.colors.colorize([...shelfPartRgb(trimColor, DEFAULT_SHELF_TRIM_COLOR), 1],
        jscad.transforms.translate([piece.x, depthOffset, piece.z], assembleShelfTopTrim(piece))));
    }
    const triangleCount = (geometry: Geom3) => jscad.geometries.geom3.toPolygons(geometry)
      .reduce((count, polygon) => count + Math.max(0, polygon.vertices.length - 2), 0);
    let face = geometries.reduce((count, geometry) => count + triangleCount(geometry), 0);
    for (const placed of layout.placed) {
      const module = modules.find(item => item.id === placed.id)!;
      if (module.type !== 'card-drawer') continue;
      const fraction = drawerOpening?.moduleId === module.id ? Math.max(0, Math.min(0.7, drawerOpening.fraction)) : 0;
      const key = JSON.stringify([module.params, cards, fraction]);
      const geometry = nextCache.get(key) ?? cache.get(key) ?? createShelfPreview(module.params, cards, 0, false, { drawerOpenFraction: fraction });
      nextCache.set(key, geometry);
      const source = jscad.geometries.geom3.toPolygons(geometry);
      const translated = jscad.transforms.translate([placed.x, depthOffset, h - placed.y - placed.height], geometry);
      // JSCAD's lazy transform recreates polygons without their per-face colours.
      geometries.push(jscad.geometries.geom3.create(jscad.geometries.geom3.toPolygons(translated)
        .map((polygon, index) => ({ ...polygon, color: source[index].color }))));
      const end = face + triangleCount(geometries[geometries.length - 1]);
      faceRanges?.push({ id: module.id, start: face, end });
      face = end;
    }
    cache = nextCache;
    return jscad.geometries.geom3.create(geometries.flatMap(geometry =>
      jscad.geometries.geom3.toPolygons(geometry).map(polygon => ({ ...polygon, color: geometry.color ?? polygon.color }))));
  };
}
