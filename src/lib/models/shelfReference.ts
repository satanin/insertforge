// Design reference used by this project, not a guarantee of furniture dimensions.
export const KALLAX_REFERENCE = { width: 335, height: 335, depth: 390 } as const;
export const KALLAX_REFERENCE_DIMENSIONS = `${KALLAX_REFERENCE.width} × ${KALLAX_REFERENCE.height} × ${KALLAX_REFERENCE.depth} mm`;
export const KALLAX_MODULAR_WORKSPACE_NAME = 'KALLAX Modular Drawers';
export const KALLAX_MODULAR_DRAWER_WALL = 2.7;
export const KALLAX_MODULAR_EXTRA_CAVITY_WIDTH = 1.3;
// Replace the two tested 5 mm support sets with the same lift across three rows.
export const KALLAX_MODULAR_EXTRA_CAVITY_HEIGHT = 5 / 3;
// Original three shell bodies were 328.65 mm, with 8 mm measured above them.
export const KALLAX_MODULAR_TESTED_OPENING_HEIGHT = 336.65;
