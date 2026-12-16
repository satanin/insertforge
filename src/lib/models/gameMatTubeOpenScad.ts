import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import type { InitOptions } from '@lofcz/openscad-wasm';
import type { GameMatTube } from './gameMatTube';
import { originalTubeArguments, planOriginalGameMatTube } from './gameMatTubeOriginal';
import source from './gameMatTube/original/parametric_gamemat_storage.scad?raw';
import threads from './gameMatTube/original/threads-scad/threads.scad?raw';
import recoveredSource from './gameMatTube/recovered-2026-12-15/parametric_gamemat_storage.scad?raw';

export { ORIGINAL_TUBE_REVISION } from './gameMatTubeOriginal';
export { source as originalTubeSource, threads as originalTubeThreads };

export function originalTubeWrapper(module: string) {
  return `include <model.scad>;\nmodule assembled_layout() {}\nmodule print_bed_layout() {}\n${module};\n`;
}

export async function renderOriginalTubeModule(params: GameMatTube, module: string, initOptions: InitOptions = {}) {
  const { default: OpenSCAD } = await import('@lofcz/openscad-wasm');
  const logs: string[] = [];
  const instance = await OpenSCAD({ ...initOptions, noInitialRun: true,
    print: text => logs.push(text), printErr: text => logs.push(text) });
  instance.FS.mkdir('/threads-scad');
  instance.FS.writeFile('/threads-scad/threads.scad', threads);
  instance.FS.writeFile('/model.scad', params.version === 4 ? recoveredSource : source);
  instance.FS.writeFile('/input.scad', originalTubeWrapper(module));
  const definitions = Object.entries(originalTubeArguments(params)).flatMap(([key, value]) => ['-D', `${key}=${JSON.stringify(value)}`]);
  const exit = instance.callMain(['/input.scad', '--backend=Manifold', '--export-format=binstl', '-o', '/part.stl', ...definitions]);
  if (exit !== 0 || logs.some(line => /ERROR:|Assertion.*failed/.test(line))) throw new Error(logs.filter(line => /ERROR:|Assertion|TRACE:/.test(line)).join('\n') || 'The original OpenSCAD model could not generate this part.');
  const bytes = instance.FS.readFile('/part.stl', { encoding: 'binary' });
  return { bytes, logs };
}

/** Load the actual OpenSCAD STL triangles, not a reconstruction of its profiles. */
export function originalStlGeometry(bytes: Uint8Array): Geom3 {
  if (bytes.byteLength < 84) throw new Error('Empty OpenSCAD geometry.');
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), count = data.getUint32(80, true);
  if (bytes.byteLength !== 84 + count * 50 || count === 0) throw new Error('Invalid OpenSCAD STL output.');
  return jscad.geometries.geom3.create(Array.from({ length: count }, (_, triangle) => {
    const points = Array.from({ length: 3 }, (_, vertex) => [0, 1, 2].map(axis => data.getFloat32(84 + triangle * 50 + 12 + vertex * 12 + axis * 4, true)) as [number, number, number]);
    if (points.flat().some(n => !Number.isFinite(n))) throw new Error('Invalid OpenSCAD vertex.');
    return jscad.geometries.poly3.fromPoints(points);
  }));
}

export async function createOriginalTubeParts(params: GameMatTube, options: {
  initOptions?: InitOptions; progress?: (message: string) => void; cancelled?: () => boolean;
} = {}) {
  const plan = planOriginalGameMatTube(params), parts: Geom3[] = [], variants = new Map<string, Geom3>();
  for (const part of plan.parts) {
    if (options.cancelled?.()) return null;
    options.progress?.(`Generating ${part.name} · ${part.index + 1}/${plan.parts.length}`);
    const variant = part.kind === 'label' ? 'label' : part.index === 0 ? 'base' : part.index === plan.count - 1 ? 'cap' : 'middle';
    let geometry = variants.get(variant);
    if (!geometry) {
      const { bytes, logs } = await renderOriginalTubeModule(params, part.kind === 'label' ? 'content_label_tag()' : `part_by_index(${part.index})`, options.initOptions);
      const echoedCount = logs.map(line => line.match(/piece_count = (\d+)/)?.[1]).find(Boolean);
      if (Number(echoedCount) !== plan.count) throw new Error('Tube planning differs from the original OpenSCAD. Export stopped.');
      geometry = originalStlGeometry(bytes);
      if (part.kind === 'label' && plan.label) geometry = jscad.transforms.translate([-plan.label.width / 2, -plan.label.tagLength / 2, 0], geometry);
      variants.set(variant, geometry);
    }
    parts.push(geometry);
  }
  if (options.cancelled?.()) return null;
  let assembledLabel: Geom3 | undefined;
  if (plan.label) {
    // Keep the original label-fit preview transforms as well as its solids.
    options.progress?.('Preparing assembled label preview');
    const { bytes } = await renderOriginalTubeModule(params, 'label_fit_preview_local(piece_height_top)', options.initOptions);
    assembledLabel = originalStlGeometry(bytes);
  }
  return { parts, assembledLabel };
}
