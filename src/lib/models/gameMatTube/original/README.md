# March Game Mat Tube reference · v3

Scope correction, 2026-12-15: these files reproduce the March revision only.
The newer source recovered from the other computer is preserved separately in
`../recovered-2026-12-15/` and is the reference for explicit app revision v4.
The reported five or six printed tubes must not all be attributed to this
March revision: the May 3MF has the later pattern phase and raised label frame.

These are the **unmodified** original sources supplied by the user from
`/mnt/CEREBRO/code/parametric-gamemat-storage/`, revision
`bf43f5c5ad77cf2b3454c75552f8ccace90b0673`.

The user reports five or six complete printed tubes, including two- and
three-section configurations. Preserve that validation: do not reinterpret
profiles, defaults, limits or label/pattern rules. The user explicitly chose
JSCAD for the app: preserve the original operations and verify surfaces against
these sources, rather than inventing a similar-looking helix or new limits.

SHA-256:

- `parametric_gamemat_storage.scad`: `e2493127b98ac65b4ec7cc5cfbef3e612b8dbc0e8fd88b70f353b12fa51f1f1b`
- `threads-scad/threads.scad`: `43ad776c3a2775ef4594812fe40f724af58be5b76c2331191dfa0d139dbe5ba4`

Historical corrections preserved include `c8ce08f` (thread/label limits),
`0948882`/`d5bc43f` (rail-and-snap system and tolerances), and `bf43f5c`
(do not cut the cap slot when labels are disabled).

The development-only oracle `gameMatTubeOpenScad.ts` executes these files using the pinned local
`@lofcz/openscad-wasm@0.0.2` runtime (upstream fork revision
`96c8ea8f6a676920e8d21858ae2c603fde2c7c4d`). Only the two layout entry
points are suppressed, so the app can request the original part modules
individually and apply its own plate layout without changing the pieces.
All original assertions and internal defaults still execute. This module is not
imported by the production worker. App document v3 uses `gameMatTubeJscad.ts`;
its surface/volume/bounds comparisons and thread-limit matrix are in
`gameMatTubeJscad.test.ts`. V2 records the previous SCAD-based integration and
offers an explicit transition preserving parameters and a JSON backup.

V3 constructs every operand in JSCAD and uses the pinned **Manifold 4.0.0**
geometry kernel only for mesh booleans, via `gameMatTube/jscadBoolean.ts`.
It does not use JSCAD's BSP for the tube boolean: that attempt produced
coplanar artifacts and was discarded, including its mesh repairs. No SCAD
interpreter/source is bundled. The kernel's Apache-2.0 license ships at
`static/licenses/manifold-3d/LICENSE`; the rest of the app keeps its existing
JSCAD operations.

`reference-fixtures.json` was generated independently from the files at the
original path, using the same pinned runtime and Manifold backend. It records
binary STL SHA-256, triangle counts, bounds and volumes for default base/cap/tag,
three-section middle/cap, patterned base, and label-disabled cap. Tests require
the development oracle to reproduce these STLs **byte for byte**. The JSCAD
adaptation is checked by bidirectional sampled surface distances (<0.00005 mm),
bounds, volumes and closed export edges. Extrusion outline subdivisions and
diagonal selection are ported too, not just the nominal groove dimensions.
These checks establish geometric parity; they are not new print/load tests
or a claim about a different slicer configuration.

The companion preset JSON at the original path contains older variable names
and removed parameters. It is not substituted for the current SCAD defaults.

Do not edit these files or change the meaning of document version 2 in place.
If the source, runtime or mechanical interface changes, retain this revision
and add an explicit new revision with comparisons and any necessary targeted
physical check. JSCAD draft documents (version 1) remain a separate interface.

The vendored threads library is CC0 (its attribution/license header is intact).
The development reference runtime is GPL-2.0-only, with license included in its
npm package. It is not shipped in the app. Runtime/source project:
https://github.com/lofcz/openscad-wasm/tree/96c8ea8f6a676920e8d21858ae2c603fde2c7c4d
