import { resolveCustomBasic3d } from './kallaxCustomBasic3d';
import {
  createCustomDesigner,
  enterInterior,
  replaceLevelLayout,
  setCustomPrintVolume,
  type KallaxCustomDesigner
} from './kallaxCustomDesigner';

export const CUSTOM_PROJECT_TEMPLATES = [
  { id: 'four', label: '4 drawers · 2 × 2', rows: [2, 2] },
  { id: 'six', label: '6 drawers · 2 × 3', rows: [2, 2, 2] },
  { id: 'wide-bottom', label: '5 drawers · wide bottom', rows: [2, 2, 1] }
] as const;

/** Fresh layout at the current opening size; project printer and common settings stay explicit. */
export function applyCustomProjectTemplate(source: KallaxCustomDesigner, id: string): KallaxCustomDesigner {
  const template = CUSTOM_PROJECT_TEMPLATES.find((template) => template.id === id);
  if (!template) throw new Error('Choose a project template.');
  let next = setCustomPrintVolume({ ...createCustomDesigner(), depth: source.depth }, source.manufacturing);
  const width = source.layout.width,
    height = source.layout.height;
  const cell = next.layout.regions[0];
  let index = 0;
  const regions = template.rows.flatMap((columns, row) =>
    Array.from({ length: columns }, (_, column) => ({
      ...cell,
      id: `template-${id}-shell-${++index}`,
      rect: {
        x: (column * width) / columns,
        y: (row * height) / template.rows.length,
        width: width / columns,
        height: height / template.rows.length
      }
    }))
  );
  next = replaceLevelLayout(
    {
      ...next,
      wallThickness: source.wallThickness,
      interiors: { options: { ...(source.interiors?.options ?? next.interiors!.options) }, levels: [] }
    },
    null,
    { ...next.layout, width, height, regions }
  );
  for (const region of next.layout.regions) next = enterInterior(next, null, region.id, `drawers-${region.id}`);
  resolveCustomBasic3d(next);
  return next;
}
