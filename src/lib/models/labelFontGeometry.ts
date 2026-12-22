import jscad from '@jscad/modeling';
import anton from '$lib/data/label-fonts/anton.json';
import lilita from '$lib/data/label-fonts/lilita-one.json';
import almendra from '$lib/data/label-fonts/almendra-bold.json';
import cinzelBlack from '$lib/data/label-fonts/cinzel-black.json';
import audiowide from '$lib/data/label-fonts/audiowide.json';
import { parseLabelFont, type LabelFontId } from './labelFontCatalog';

type Point = [number, number];
interface FontData { glyphs: Record<string, { advance: number; contours: Point[][] }>; kerning: Record<string, number> }
const fonts = { anton, 'lilita-one': lilita, 'almendra-bold': almendra, 'cinzel-black': cinzelBlack, audiowide } as unknown as Record<Exclude<LabelFontId, 'legacy'>, FontData>;

/** Actual visible height in mm, matching tube text sizing. TTF contours are
 * flattened once at development time; worker and main thread share this data. */
export function outlineLabelText(text: string, fontId: LabelFontId, height: number) {
  const id = parseLabelFont(fontId);
  if (id === 'legacy') throw new Error('Classic text uses the original stroke generator.');
  const font = fonts[id], glyphs: Point[][][] = [];
  let cursor = 0, previous = '';
  for (const char of text.normalize('NFC')) {
    const glyph = font.glyphs[char];
    if (!glyph) throw new Error(`The selected font does not support “${char}”. Choose another font or edit the label.`);
    cursor += font.kerning[previous + char] ?? 0;
    if (glyph.contours.length) glyphs.push(glyph.contours.map(contour => contour.map(([x, y]) => [x + cursor, y])));
    cursor += glyph.advance;
    previous = char;
  }
  const points = glyphs.flat(2);
  if (!points.length) throw new Error('Enter printable label text.');
  const minX = Math.min(...points.map(p => p[0])), maxX = Math.max(...points.map(p => p[0]));
  const minY = Math.min(...points.map(p => p[1])), maxY = Math.max(...points.map(p => p[1]));
  const factor = height / (maxY - minY);
  return {
    width: (maxX - minX) * factor, height,
    glyphs: glyphs.map(contours => contours.map(contour => contour.map(([x, y]): Point => [(x - minX) * factor, (y - minY) * factor])))
  };
}

function contains(contour: Point[], [x, y]: Point) {
  let inside = false;
  for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
    const a = contour[i], b = contour[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

export function extrudeOutlineLabelText(layout: ReturnType<typeof outlineLabelText>, depth: number, mergeShortEdges = false) {
  const shapes = layout.glyphs.flatMap(contours => {
    const depths = contours.map((contour, i) => contours.filter((other, j) => i !== j && contains(other, contour[0])).length);
    const polygons = contours.map(points => {
      const area = points.reduce((sum, a, i) => { const b = points[(i + 1) % points.length]; return sum + a[0] * b[1] - b[0] * a[1]; }, 0);
      return jscad.geometries.geom2.fromPoints(area < 0 ? [...points].reverse() : points);
    });
    return polygons.flatMap((outer, i) => {
      if (depths[i] % 2) return [];
      const holes = polygons.filter((_, j) => depths[j] === depths[i] + 1 && contains(contours[i], contours[j][0]));
      return [holes.length ? jscad.booleans.subtract(outer, ...holes) : outer];
    });
  });
  const shape = jscad.booleans.union(...shapes);
  // Tiny segments at glyph intersections can collapse when the lid recess is cut.
  // Limit cleanup to the requested inlay, preserving existing divider and tube contours.
  if (mergeShortEdges) {
    const { geom2 } = jscad.geometries;
    const sides = geom2.toOutlines(shape).flatMap(points => {
      const loop = points.filter(([x, y], i) => {
        const prev = points[(i + points.length - 1) % points.length];
        return Math.hypot(x - prev[0], y - prev[1]) > 0.002;
      });
      return loop.map((p, i) => [loop[(i + loop.length - 1) % loop.length], p] as [typeof p, typeof p]);
    });
    return jscad.extrusions.extrudeLinear({ height: depth }, geom2.create(sides));
  }
  return jscad.extrusions.extrudeLinear({ height: depth }, shape);
}
