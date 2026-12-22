import jscad from '@jscad/modeling';
import type { CardStoragePart } from '$lib/models/cardStorageTray';
import { defaultShelfManufacturing } from '$lib/models/shelfManufacturing';
import { buildShelfPlatesExport } from './exportShelfProject';

export const snapProcess = {
  name: 'InsertForge Snap Card Box v0.1',
  version: '0.1',
  settings: {
    layer_height: '0.16', initial_layer_print_height: '0.2',
    initial_layer_line_width: '0.42', initial_layer_speed: ['30'], initial_layer_infill_speed: ['60'],
    wall_generator: 'arachne', detect_thin_wall: '0', wall_loops: '2', top_shell_layers: '5', bottom_shell_layers: '5',
    top_shell_thickness: '0.9', bottom_shell_thickness: '0.9',
    sparse_infill_density: '15%', sparse_infill_pattern: 'zig-zag',
    outer_wall_speed: ['80'], inner_wall_speed: ['180'], top_surface_speed: ['80'],
    enable_support: '0', brim_type: 'no_brim', brim_width: '0'
  }
};

// Print the base separately so it needs only one filament.
export async function buildSnapBox3mf(trayName: string, parts: CardStoragePart[]) {
  if (!parts.length) throw new Error('No snap box parts selected.');
  const bed = { ...defaultShelfManufacturing, bedWidth: 256, bedDepth: 256, buildHeight: 250 };
  const plates = parts.map(part => {
    const [min, max] = jscad.measurements.measureBoundingBox(part.geometry);
    const name = `${trayName} - ${part.name}`;
    const offset: [number, number, number] = [
      (bed.bedWidth - max[0] - min[0]) / 2, (bed.bedDepth - max[1] - min[1]) / 2, -min[2]
    ];
    return { name, pieces: [part.geometry, ...(part.text ? [part.text] : [])].map((solid, i) => ({
      name: i ? name + ' - text' : name, groupKey: name, extruder: i + 1,
      // Snap solids already have conforming faces. Apply the same final triangulation as the
      // generic 3MF serializer once, without re-splitting every triangle in the plate writer.
      meshPrepared: true,
      geometry: (jscad.modifiers.generalize as unknown as typeof jscad.modifiers.generalize.generalize)(
        { snap: false, triangulate: true }, jscad.transforms.translate(offset, solid)
      )
    })) };
  });
  return (await buildShelfPlatesExport({ plates, warnings: [], process: snapProcess }, bed, trayName)).blob;
}
