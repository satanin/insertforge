# Game Mat Tube system presets

Only maintainer-reviewed JSON files in this directory are bundled as read-only
presets. The published app can select them; it has no preset authoring or draft
storage reader. Local browser drafts are never published automatically.

In local development, use Game preset under the project title → Preset authoring. With a
valid v4 design, enter a name and a measured reference/edition, save the current
design and export its JSON. Drafts are stored only in that browser. Keep the
exported files for backup or another computer. Review the exported file, then
add it here to include it in a future release. No automatic commit or publishing.

Each JSON contains `{ "id": "stable-unique-id", "name": "Visible name",
"reference": "Measurement source and edition", "tube": { ... } }`. Preserve
IDs when revising a preset; IDs and names must be unique within the catalog.
The design snapshot includes the v4 revision, dimensions, joints, pattern and
label/text settings. It excludes printer dimensions, build height, margin and
project name: selecting a preset retains the printer values and sets the project
name to the preset title. The selector is always visible in the inspector header.
Configurations that cannot fit are rejected without resizing or changing the
current project. A reference tube is not a guarantee for every rolled mat or
edition; use the reference field for that scope.

The initial Deep Rock Galactic preset uses the user's May 2026 printed 3MF
reference: bore 62 mm, assembled length 610 mm, wall 4 mm, label 14 × 118 mm.
The optional app lettering uses the shared vector font and flush two-colour
inlay; the reference file's Bambu text was a separate Segoe UI shape. Do not
claim font/text parity with that file or derive presets for other games without
measurements. See `docs/plans/game-mat-tube.md` for the geometry audit.

Validate the catalog with `gameMatTubePresets.test.ts`, `pnpm run check` and
`pnpm run build`. Verify selection in production as well as local authoring in
development. Never copy a browser's draft list into the public catalog wholesale.
