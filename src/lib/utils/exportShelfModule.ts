import stl from '@jscad/stl-serializer';
import jscad from '@jscad/modeling';
import threemf from '@jscad/3mf-serializer';
import type { ShelfModule } from '$lib/models/shelfStorage';
import { createShelfDrawerParts, shelfPrintGeometry, type ShelfPartId } from '$lib/models/shelfStorage';
import type { CardSize } from '$lib/types/project';
import { group3mf } from './group3mf';
import { sanitizeExportName } from './exportNames';
import { createShelfFrame } from '$lib/models/shelfFrame';
import { createShelfManufacturing, defaultShelfManufacturing, shelfCornerSamplePlate, shelfDividerRearReplacement, shelfManufacturingSets, shelfClosedFrontSample } from '$lib/models/shelfManufacturing';
import { buildShelfPlatesExport } from './exportShelfProject';
import { prepareShelfMesh } from './prepareShelfMesh';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { ShelfManufacturingSettings } from '$lib/models/shelfManufacturing';
import { packShelfPrintPieces } from '$lib/models/shelfPlatePacking';

async function singlePartPlate(geometry: Geom3, settings: ShelfManufacturingSettings, name: string, part: 'shell' | 'drawer') {
  const [min, max] = jscad.measurements.measureBoundingBox(geometry);
  const size = max.map((value, axis) => value - min[axis]) as [number, number, number];
  const [piece] = packShelfPrintPieces([{ name, geometry, size }], settings);
  return buildShelfPlatesExport({
    plates: [{ name, part, pieces: [piece] }], warnings: []
  }, settings, name);
}

export async function buildShelfModuleExport(module: ShelfModule, cards: CardSize[], part: ShelfPartId, format: 'stl' | '3mf') {
  if (module.type === 'card-drawer' && module.params.manufacturing?.split && part !== 'handle')
    throw new Error('Split manufacturing is enabled. Export the numbered sections and joining keys.');
  if (module.type === 'open-frame' && part !== 'shell') throw new Error('Open frames export as one piece.');
  const geometry = module.type === 'open-frame' ? createShelfFrame(module.params, true)
    : shelfPrintGeometry(createShelfDrawerParts(module.params, cards), part);
  const filename = `${sanitizeExportName(module.name)}-${module.type === 'open-frame' ? 'frame' : part}.${format}`;
  if (format === '3mf' && module.type === 'card-drawer' && (part === 'shell' || part === 'drawer')) {
    const settings = { ...defaultShelfManufacturing, ...module.params.manufacturing };
    const result = await singlePartPlate(geometry, settings, module.name, part);
    return { filename, blob: result.blob };
  }
  const blob = format === 'stl'
    ? new Blob(stl.serialize({ binary: true }, geometry))
    : await group3mf(new Blob(threemf.serialize({ unit: 'millimeter', metadata: true, compress: true }, geometry)), []);
  return { filename, blob };
}

export async function buildShelfManufacturingExport(module: ShelfModule, cards: CardSize[], itemId: string, format: 'stl' | '3mf') {
  if (module.type !== 'card-drawer') throw new Error('Depth splitting currently supports card drawers only.');
  if (itemId === 'closed-front-fit-test') {
    const sample = shelfClosedFrontSample(module.params, cards);
    if (!sample.fits) throw new Error('The front sample exceeds the print volume.');
    const geometry = prepareShelfMesh(sample.printGeometry);
    const blob = format === 'stl' ? new Blob(stl.serialize({ binary: true }, geometry))
      : await group3mf(new Blob(threemf.serialize({ unit: 'millimeter', metadata: true, compress: true }, geometry)), []);
    return { filename: `${sanitizeExportName(module.name)}-closed-front-fit-test-${sample.size.map(value => value.toFixed(2)).join('x')}mm.${format}`, blob };
  }
  if (itemId === 'divider-rear-replacement-380') {
    const replacement = shelfDividerRearReplacement(module.params, cards);
    if (!replacement.fits) throw new Error('The replacement exceeds the configured print volume.');
    const geometry = prepareShelfMesh(replacement.printGeometry);
    const blob = format === 'stl' ? new Blob(stl.serialize({ binary: true }, geometry))
      : await group3mf(new Blob(threemf.serialize({ unit: 'millimeter', metadata: true, compress: true }, geometry)), []);
    return { filename: `divider-rear-replacement-390-to-380mm.${format}`, blob };
  }
  const model = createShelfManufacturing(module.params, cards);
  if (itemId.startsWith('set-')) {
    const set = shelfManufacturingSets(model).find(set => set.id === itemId);
    if (!set || !set.fits) throw new Error('The selected set contains a part outside the print volume.');
    const geometry = set.pieces.map(piece => prepareShelfMesh(piece.geometry));
    const filename = `${sanitizeExportName(module.name)}-${set.part}-${module.params.depth}mm-${set.part === 'drawer' ? model.settings.jointStyle : 'set'}.${format}`;
    if (format === '3mf' && (set.part === 'shell' || set.part === 'drawer')) {
      const plates = Array.from({ length: set.plates }, (_, plateIndex) => ({
        name: `${module.name} · ${set.name} · ${plateIndex + 1}/${set.plates}`,
        part: set.part,
        pieces: set.pieces.filter(piece => piece.plateIndex === plateIndex).map(piece => ({
          name: piece.name,
          geometry: jscad.transforms.translate([-plateIndex * (model.settings.bedWidth + 20), 0, 0], piece.geometry)
        }))
      }));
      const result = await buildShelfPlatesExport({ plates, warnings: [] }, model.settings, module.name);
      return { filename, blob: result.blob };
    }
    const blob = format === 'stl' ? new Blob(stl.serialize({ binary: true }, ...geometry))
      : await group3mf(new Blob(threemf.serialize({ unit: 'millimeter', metadata: true, compress: true }, ...geometry)), []);
    return { filename, blob };
  }
  const item = model.items.find(item => item.id === itemId);
  if (!item) throw new Error('Select an available manufacturing part.');
  if (!item.fits) throw new Error('This part exceeds the configured print volume.');
  const geometry = prepareShelfMesh(item.printGeometry);
  const variant = model.divider && (item.part === 'drawer' || item.id.startsWith('divider-test-'))
    ? `-divider-dovetail-${model.resolved.depth}mm-shell`
    : '';
  const filename = `${sanitizeExportName(module.name)}${variant}-${item.id}-x${item.quantity}.${format}`;
  if (format === '3mf' && (item.part === 'shell' || item.part === 'drawer')) {
    const result = await singlePartPlate(geometry, model.settings, item.name, item.part);
    return { filename, blob: result.blob };
  }
  const blob = format === 'stl' ? new Blob(stl.serialize({ binary: true }, geometry))
    : await group3mf(new Blob(threemf.serialize({ unit: 'millimeter', metadata: true, compress: true }, geometry)), []);
  return { filename, blob };
}

export async function exportShelfManufacturing(module: ShelfModule, cards: CardSize[], itemId: string, format: 'stl' | '3mf') {
  const { filename, blob } = await buildShelfManufacturingExport(module, cards, itemId, format);
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function buildShelfCornerSampleExport(module: ShelfModule, cards: CardSize[]) {
  if (module.type !== 'card-drawer') throw new Error('Select a card drawer.');
  const model = createShelfManufacturing(module.params, cards);
  const geometry = shelfCornerSamplePlate(model).map(geometry => prepareShelfMesh(geometry));
  const blob = await group3mf(new Blob(threemf.serialize({ unit: 'millimeter', metadata: true, compress: true }, ...geometry)), []);
  return { filename: `${sanitizeExportName(module.name)}-cf-corner-test-floor-${module.params.drawerFloor}mm${model.floorKeys ? '-floor-keys' : ''}-${geometry.length}-parts.3mf`, blob };
}
export async function exportShelfCornerSample(module: ShelfModule, cards: CardSize[]) {
  const { filename, blob } = await buildShelfCornerSampleExport(module, cards);
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportShelfModule(module: ShelfModule, cards: CardSize[], part: ShelfPartId, format: 'stl' | '3mf') {
  const { filename, blob } = await buildShelfModuleExport(module, cards, part, format);
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
