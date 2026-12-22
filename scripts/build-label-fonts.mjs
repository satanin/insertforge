// Rebuild deterministic outline assets from the bundled, OFL-licensed TTFs.
// Run: node scripts/build-label-fonts.mjs
import opentype from 'opentype.js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const fonts = [
  ['anton', 'Anton-Regular.ttf'],
  ['lilita-one', 'LilitaOne-Regular.ttf'],
  ['almendra-bold', 'Almendra-Bold.ttf'],
  ['cinzel-black', 'Cinzel-Black.ttf'],
  ['audiowide', 'Audiowide-Regular.ttf']
];
const characters = [...new Set([
  ...Array.from({ length: 95 }, (_, i) => String.fromCodePoint(i + 32)),
  ...Array.from({ length: 96 }, (_, i) => String.fromCodePoint(i + 160)),
  ...'ŒœŠšŽžŸŁł€–—‘’“”…'
])];
const midpoint = (a, b) => a.map((v, i) => (v + b[i]) / 2);
function flatten(points, output, level = 0) {
  const a = points[0], b = points.at(-1), dx = b[0] - a[0], dy = b[1] - a[1];
  const error = Math.max(...points.slice(1, -1).map(p => Math.abs(dy * (p[0] - a[0]) - dx * (p[1] - a[1])) / (Math.hypot(dx, dy) || 1)));
  if (error <= 1.5 && Math.hypot(dx, dy) > 0 || level >= 12) { output.push(b); return; }
  const rows = [points];
  while (rows.at(-1).length > 1) rows.push(rows.at(-1).slice(1).map((p, i) => midpoint(rows.at(-1)[i], p)));
  flatten(rows.map(row => row[0]), output, level + 1);
  flatten(rows.map(row => row.at(-1)).reverse(), output, level + 1);
}
mkdirSync('src/lib/data/label-fonts', { recursive: true });
for (const [id, file] of fonts) {
  const bytes = readFileSync(`static/fonts/labels/${file}`);
  const font = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const glyphs = {};
  for (const char of characters) {
    if (!font.charToGlyphIndex(char)) continue;
    const glyph = font.charToGlyph(char), contours = [];
    let contour, cursor;
    for (const c of glyph.getPath(0, 0, 1000).commands) {
      const end = c.x === undefined ? undefined : [c.x, -c.y];
      if (c.type === 'M') { contour = [end]; contours.push(contour); }
      else if (c.type === 'L') contour.push(end);
      else if (c.type === 'Q') flatten([cursor, [c.x1, -c.y1], end], contour);
      else if (c.type === 'C') flatten([cursor, [c.x1, -c.y1], [c.x2, -c.y2], end], contour);
      if (end) cursor = end;
    }
    const clean = contours.map(points => points.map(p => p.map(n => Math.round(n * 1000) / 1000))
      .filter((p, i, all) => !i || p.some((n, axis) => n !== all[i - 1][axis])))
      .map(points => points.length > 1 && points[0].every((n, axis) => n === points.at(-1)[axis]) ? points.slice(0, -1) : points)
      .filter(points => points.length >= 3);
    glyphs[char] = { advance: glyph.advanceWidth * 1000 / font.unitsPerEm, contours: clean };
  }
  const kerning = {};
  for (const a of Object.keys(glyphs)) for (const b of Object.keys(glyphs)) {
    const value = font.getKerningValue(font.charToGlyph(a), font.charToGlyph(b)) * 1000 / font.unitsPerEm;
    if (value) kerning[a + b] = value;
  }
  const data = { sourceFile: file, sha256: createHash('sha256').update(bytes).digest('hex'), glyphs, kerning };
  writeFileSync(`src/lib/data/label-fonts/${id}.json`, JSON.stringify(data) + '\n');
  console.log(id, Object.keys(glyphs).length, 'glyphs');
}
