# Label fonts

Shared picker: `LabelFontPicker.svelte`. Catalogue IDs are persisted in the
document: `GameMatTube.labelFont` (v4), `StorageDivider.font` (per divider) and
`CardStorageParams.snapBox.font` (Snap Card Box lids). New snap boxes explicitly
select Cinzel Black, with small capitals for lowercase letters. Existing boxes
retain their saved outline font. Classic is unavailable for snap lids.
Absent means `legacy`, the original `vectorTextWithAccents` stroke generator;
its geometry, uppercase handling, dimensions and export path are unchanged.
Choosing a new typeface is explicit. No project migration or preset update.

The initial catalogue includes Anton (condensed), Lilita One (rounded) and
Almendra Bold (serif), plus Audiowide (sci-fi). These preserve case. Both editors use the same IDs and
outline geometry. Tube sizing uses actual visible bounds and keeps the original
rail/backing margins and explicit overflow rejection. Card dividers retain their
existing fit-to-tab scaling and text depth. Fonts do not change structural sizes
or interfaces except the already explicit automatic tube label length.

## Sources and reproducibility

TTFs are bundled in `static/fonts/labels/` for the picker sample; geometry does
not depend on CSS, operating-system fonts, browser font availability or network
access. Corresponding SIL OFL licences are in `static/licenses/label-fonts/`.
Cinzel Black uses the static TTF and OFL from [the upstream Cinzel project](https://github.com/NDISCOVER/Cinzel/tree/dd598495b0fb2ad84270d5cc75d642d2f1e8eabf/fonts/ttf).
The other fonts come from the Google Fonts repository.

- https://github.com/google/fonts/tree/main/ofl/anton
- https://github.com/google/fonts/tree/main/ofl/lilitaone
- https://github.com/google/fonts/tree/main/ofl/almendra
- https://github.com/google/fonts/tree/main/ofl/audiowide (includes FONTLOG notice)

`node scripts/build-label-fonts.mjs` regenerates the JSON glyph contours and
kerning in `src/lib/data/label-fonts/` from the exact bundled TTF bytes, recording
SHA-256 in each asset. OpenType.js is a pinned development dependency, absent
from the runtime text path. Contours use a 1000-unit em, adaptive curve flattening
at 1.5 units and rounding to 0.001 units. Preserve the source/outline snapshot
for each font ID: changing an asset under an existing ID changes saved projects.
Use a new catalogue ID when updating a typeface incompatibly.

Glyph coverage: ASCII, available Latin-1 glyphs and selected European punctuation
and letters. Input is normalized to NFC; unsupported characters produce an
explicit error, with no silent substitution. Closed contours are composed by
nesting depth, preserving letter holes and detached accents, then extruded by
JSCAD. Tube engraving/inlay uses its existing Manifold Boolean path; dividers
keep the existing JSCAD geometry/export path and bicolour groups.

## Validation and limits

Tests cover legacy equivalence, hole preservation, case/accents, unsupported
characters, tube automatic length and backing/bounds, inlay volume conservation,
and font persistence in presets. Browser checks cover both shared selectors and
reopening saved projects.

These are real font outlines, not uniformly thick strokes. Thin features, serifs
and small counters can disappear when sliced, especially after divider fitting.
The picker help describes this; there is no automatic font thickening or
unverified minimum-feature guarantee. Slicer and physical checks of the new
fonts remain pending; geometric checks do not validate print legibility.
