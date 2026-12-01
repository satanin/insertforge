import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import { createShelfTrim, createShelfTrimHook, planShelfTrimSections, type TrimSide } from '$lib/models/shelfTrim';
import { buildShelfPlatesExport } from './exportShelfProject';
import { defaultShelfManufacturing, fitShelfPrint, type ShelfManufacturingSettings } from '$lib/models/shelfManufacturing';
import { createShelfTopTrim, type ShelfTopTrim } from '$lib/models/shelfTopTrim';
import { createShelfBottomSupport, createShelfBottomKey, type ShelfBottomSupport } from '$lib/models/shelfBottomSupport';

/** Narrow accessory footprints need an explicit brim, rather than auto detection.
 * Leave 0.2 mm inside the existing plate margin, including the 0.1 mm brim gap.
 * Adjacent brims may meet in the existing 6 mm part spacing; models stay separate. */
function trimPlateSettings(settings: ShelfManufacturingSettings): ShelfManufacturingSettings {
  return { ...settings, bambuBrimWidth: Math.min(4, Math.max(0, settings.margin - 0.2)) };
}

export async function buildShelfTrimExport(width: number, length: number, side: TrimSide, rowHeight = length, settings: ShelfManufacturingSettings = defaultShelfManufacturing, section = '', extraction = false) {
  const fitted = fitShelfPrint(createShelfTrim(width, length, side, rowHeight, extraction), settings);
  if (!fitted.fits) throw new Error('Trim exceeds the configured print volume.');
  const pieces = placeShelfTrimPlate([{ name: `${side} trim`, geometry: fitted.printGeometry }], settings);
  const { blob } = await buildShelfPlatesExport({ plates: [{ name: 'Trim', pieces }], warnings: [] }, trimPlateSettings(settings), 'kallax-trim');
  return { blob, filename: `kallax-trim-dovetail-v6-${side === 'left' ? 'rear' : 'front'}-down-${side}${section ? `-${section}` : ''}${extraction ? '-through-extraction' : ''}-${width.toFixed(2)}x${length.toFixed(2)}mm.3mf` };
}

export async function buildShelfTrimHookExport(settings: ShelfManufacturingSettings = defaultShelfManufacturing) {
  const fitted = fitShelfPrint(createShelfTrimHook(), settings);
  if (!fitted.fits) throw new Error('Extraction hook exceeds the configured print volume.');
  const pieces = placeShelfTrimPlate([{ name: 'Removable finger hook', geometry: fitted.printGeometry }], settings);
  const { blob } = await buildShelfPlatesExport({ plates: [{ name: 'Extraction hook', pieces }], warnings: [] }, trimPlateSettings(settings), 'kallax-hook');
  return { blob, filename: 'kallax-trim-through-hook-v7-rounded.3mf' };
}

export function placeShelfTrimPlate<T extends { geometry: Geom3 }>(pieces: T[], settings: ShelfManufacturingSettings) {
  let x = settings.margin, y = settings.margin, rowDepth = 0;
  return pieces.map(piece => {
    const fitted = fitShelfPrint(piece.geometry, settings);
    if (!fitted.fits) throw new Error('A trim part exceeds the configured print volume.');
    if (x + fitted.size[0] > settings.bedWidth - settings.margin) { x = settings.margin; y += rowDepth + 6; rowDepth = 0; }
    if (y + fitted.size[1] > settings.bedDepth - settings.margin) throw new Error('All trim parts do not fit together on one configured plate.');
    const geometry = jscad.transforms.translate([x, y, 0], fitted.printGeometry);
    x += fitted.size[0] + 6; rowDepth = Math.max(rowDepth, fitted.size[1]);
    return { ...piece, geometry };
  });
}

export async function buildShelfTrimSetExport(trims: { side: string; width: number; height: number }[], rowHeight: number, settings: ShelfManufacturingSettings) {
  if (trims.length !== 2) throw new Error('Two side trim references are required.');
  const sections = planShelfTrimSections(trims[0].height, rowHeight);
  const parts = sections.flatMap(section => trims.map(trim => ({
    name: `${trim.side} ${section.id}${trim.side === 'left' && section.extraction ? ' extraction port' : ''} · ${rowHeight.toFixed(2)} mm`,
    geometry: createShelfTrim(trim.width, section.length, trim.side as TrimSide, rowHeight, trim.side === 'left' && section.extraction)
  })));
  parts.push({ name: 'Removable finger hook · 24 mm opening', geometry: createShelfTrimHook() });
  const pieces = placeShelfTrimPlate(parts, settings);
  const result = await buildShelfPlatesExport({ plates: [{ name: 'Side trims + rounded through extraction hook', pieces }], warnings: [] }, trimPlateSettings(settings), 'kallax-side-trims-rounded-hook-v7-one-plate');
  return { ...result, filename: 'kallax-side-trims-rounded-hook-v7-one-plate.3mf' };
}

export async function buildShelfTopTrimExport(parts: ShelfTopTrim[], settings: ShelfManufacturingSettings) {
  if (!parts.length) throw new Error('No supported top trim configuration.');
  const pieces = placeShelfTrimPlate(parts.map(piece => ({
    name: `Top trim ${piece.index + 1} of ${parts.length} · left to right · ${piece.width.toFixed(2)} x ${piece.height.toFixed(2)} mm`,
    geometry: createShelfTopTrim(piece)
  })), settings);
  const openBack = parts.every(piece => piece.openBack);
  const name = openBack ? 'Top trims · open-back sockets · 2.4 mm' : 'Top trims V2 · two halves · height +2 mm';
  const file = openBack ? 'kallax-top-trims-open-back-2.4mm' : 'kallax-top-trims-v2-two-halves-plus2mm';
  const result = await buildShelfPlatesExport({ plates: [{ name, pieces }], warnings: [] }, trimPlateSettings(settings), file);
  return { ...result, filename: `${file}-one-plate.3mf` };
}

export async function buildShelfBottomSupportExport(parts: ShelfBottomSupport[], settings: ShelfManufacturingSettings) {
  if (parts.length !== 4) throw new Error('Four bottom supports are required.');
  const pieces = placeShelfTrimPlate([
    ...parts.map(piece => ({ name: `Bottom ${piece.position} ${piece.index + 1} · ${piece.height.toFixed(2)} mm${piece.position === 'rear' ? ' · tape retention' : ' · horizontal key port'}`,
      geometry: createShelfBottomSupport(piece) })),
    { name: 'Bottom key V2 · 2.8 x 9 mm blade · not side key V7', geometry: createShelfBottomKey() }
  ], settings);
  const result = await buildShelfPlatesExport({ plates: [{ name: 'Bottom supports V2 · 0.9 mm port walls · 5 mm level', pieces }], warnings: [] }, trimPlateSettings(settings), 'kallax-bottom-supports-v2-thick-walls');
  return { ...result, filename: 'kallax-bottom-supports-v2-thick-walls-one-plate.3mf' };
}
