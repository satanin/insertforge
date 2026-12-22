export const LABEL_FONTS = [
  { id: 'legacy', name: 'Classic · Original', family: 'monospace' },
  { id: 'anton', name: 'Anton · Condensed', family: 'InsertForge Anton' },
  { id: 'lilita-one', name: 'Lilita One · Rounded', family: 'InsertForge Lilita' },
  { id: 'almendra-bold', name: 'Almendra · Bold serif', family: 'InsertForge Almendra' },
  { id: 'cinzel-black', name: 'Cinzel Black · Small caps', family: 'InsertForge Cinzel Black' },
  { id: 'audiowide', name: 'Audiowide · Sci-fi', family: 'InsertForge Audiowide' }
] as const;
export type LabelFontId = typeof LABEL_FONTS[number]['id'];

/** Absence is the historic geometry, never a migration to a new font. */
export function parseLabelFont(value: unknown): LabelFontId {
  if (value === undefined) return 'legacy';
  if (!LABEL_FONTS.some(font => font.id === value)) throw new Error('Unsupported label font. Choose a font from the catalogue.');
  return value as LabelFontId;
}
