# Kallax Custom Designer system presets

Only reviewed JSON files in this directory are bundled into the application as read-only system presets. Local browser drafts are never published automatically.

Run the app locally in development, save/import a draft under Project → Project templates, select it and use **Export preset · JSON**. Copy the reviewed JSON here with a descriptive filename. Each file contains `{ "id": "stable-unique-id", "name": "Visible name", "designer": { ... } }`. Preserve the ID when revising a preset; IDs and names must be unique across the catalog. The designer snapshot includes opening dimensions, drawers, interiors, fronts and print setup.

Validate with `pnpm run check`, the preset tests and `pnpm run build`. Review the layout in preview before publishing. Committing or pushing remains an explicit repository operation; exporting a draft does not publish it.

The built-in parametric layouts remain in `src/lib/models/kallaxCustomTemplates.ts`. This directory is reserved for the specifically chosen, complete system projects.
