import jscad from '@jscad/modeling';
import type { GameMatTube } from './gameMatTube';
import { vectorTextWithAccents } from './vectorTextWithAccents';
import { parseLabelFont } from './labelFontCatalog';
import { outlineLabelText, extrudeOutlineLabelText } from './labelFontGeometry';

type LabelFace = { width: number; tagLength: number; channelWidth: number; thickness: number; lipBite: number };

/** Text is on the outside face (Z=0), opposite the snap. Keep lettering inside
 * the visible opening and away from the original end chamfers and rails. */
export function measureTubeLabelText(p: GameMatTube) {
  const text = p.labelText?.trim() ?? '';
  if (p.version !== 4 || !text) return null;
  if (text.length > 100 || /[\r\n]/.test(text)) throw new Error('Label text must be a single line of at most 100 characters.');
  const height = p.labelTextHeight ?? 4, depth = p.labelTextDepth ?? 0.3, stroke = 0.8;
  if (!Number.isFinite(height) || height < 2 || height > 8) throw new Error('Label text height must be 2–8 mm.');
  if (!Number.isFinite(depth) || depth < 0.1 || depth > 0.6 || (p.labelThickness ?? 1) - depth < 0.5 - 1e-6)
    throw new Error('Label engraving must leave at least 0.5 mm of plate behind the text (depth 0.1–0.6 mm).');
  const font = parseLabelFont(p.labelFont);
  if (font !== 'legacy') {
    const outline = outlineLabelText(text, font, height);
    return { outline, segments: [] as [number, number][][], depth, stroke: 0, textLength: outline.width, textHeight: outline.height };
  }
  const shapes = vectorTextWithAccents({ height, text }).filter(segment => segment.length >= 2);
  const points = shapes.flat();
  if (!points.length) throw new Error('Enter printable label text.');
  const minX = Math.min(...points.map(p => p[0])), maxX = Math.max(...points.map(p => p[0]));
  const minY = Math.min(...points.map(p => p[1])), maxY = Math.max(...points.map(p => p[1]));
  if (maxY <= minY) throw new Error('Enter printable label text.');
  const scale = height / (maxY - minY), textLength = (maxX - minX) * scale + stroke;
  // Looking at the outward/bottom face, preserve readable handedness. The
  // long text axis follows +Y; glyph top follows +X (a proper 3D rotation).
  const segments = shapes.map(segment => segment.map(([x, y]): [number, number] => [
    (y - (minY + maxY) / 2) * scale, (x - (minX + maxX) / 2) * scale
  ]));
  return { segments, depth, stroke, textLength, textHeight: height + stroke };
}

export function planTubeLabelText(p: GameMatTube, label: LabelFace) {
  const text = measureTubeLabelText(p);
  if (!text) return null;
  const availableWidth = Math.min(label.width, Math.max(0.6, label.channelWidth - 2 * Math.max(0.2, label.lipBite))) - 1;
  const availableLength = label.tagLength - 4.4;
  if (text.textHeight > availableWidth + 1e-6 || text.textLength > availableLength + 1e-6)
    throw new Error(`Label text needs ${text.textLength.toFixed(1)} × ${text.textHeight.toFixed(1)} mm; ${availableLength.toFixed(1)} × ${availableWidth.toFixed(1)} mm available. Shorten the text or reduce its height explicitly.`);
  return { ...text, availableLength, availableWidth };
}

export function tubeLabelTextCutters(p: GameMatTube, label: LabelFace, bottom = -0.02) {
  const plan = planTubeLabelText(p, label);
  if (!plan) return [];
  if (plan.outline) {
    const solid = extrudeOutlineLabelText(plan.outline, plan.depth - bottom);
    const centered = jscad.transforms.center({ axes: [true, true, false] }, solid);
    return [jscad.transforms.translate([0, 0, bottom], jscad.transforms.mirror({ normal: [1, -1, 0] }, centered))];
  }
  // Convex round-ended strokes avoid self-intersecting expanded font paths
  // (closed glyphs and accents). Union them in the existing boolean kernel.
  const end = jscad.primitives.circle({ radius: plan.stroke / 2, segments: 24 });
  return plan.segments.flatMap(segment => segment.slice(1).flatMap((b, i) => {
    const a = segment[i];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-9) return [];
    return [jscad.transforms.translate([0, 0, bottom],
      jscad.extrusions.extrudeLinear({ height: plan.depth - bottom }, jscad.hulls.hull(
        jscad.transforms.translate(a, end), jscad.transforms.translate(b, end))))];
  }));
}
