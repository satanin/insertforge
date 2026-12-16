import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import Module, { type Manifold, type ManifoldToplevel } from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';

let runtime: Promise<ManifoldToplevel> | undefined;
async function engine() {
  runtime ??= Module(import.meta.env.SSR ? undefined : { locateFile: () => wasmUrl }).then(module => { module.setup(); return module; });
  return runtime;
}

/** JSCAD supplies all vertices and operations' operands. Manifold performs only
 * the boolean on those meshes; no SCAD parser, source or interpreter is loaded. */
export async function booleanJscadTube(positive: Geom3[], negative: Geom3[]): Promise<Geom3> {
  const module = await engine(), owned: Manifold[] = [];
  const toManifold = (solid: Geom3) => {
    const points: number[] = [], indices: number[] = [], names = new Map<string, number>();
    for (const poly of jscad.geometries.geom3.toPolygons(solid)) {
      const vertices = poly.vertices.map(point => {
        const key = point.join(',');
        let index = names.get(key);
        if (index === undefined) { index = points.length / 3; names.set(key, index); points.push(...point); }
        return index;
      });
      for (let i = 2; i < vertices.length; i++) indices.push(vertices[0], vertices[i - 1], vertices[i]);
    }
    const result = new module.Manifold(new module.Mesh64({ numProp: 3, vertProperties: new Float64Array(points), triVerts: new Uint32Array(indices) }));
    owned.push(result);
    return result;
  };
  try {
    const body = module.Manifold.union(positive.map(toManifold)); owned.push(body);
    const cuts = module.Manifold.union(negative.map(toManifold)); owned.push(cuts);
    const result = body.subtract(cuts); owned.push(result);
    const mesh = result.getMesh64();
    const points = Array.from({ length: mesh.vertProperties.length / mesh.numProp }, (_, index) =>
      Array.from(mesh.vertProperties.slice(index * mesh.numProp, index * mesh.numProp + 3)) as [number, number, number]);
    const polygons = [];
    for (let i = 0; i < mesh.triVerts.length; i += 3) polygons.push(jscad.geometries.poly3.fromPoints([
      points[mesh.triVerts[i]], points[mesh.triVerts[i + 1]], points[mesh.triVerts[i + 2]]
    ]));
    return jscad.geometries.geom3.create(polygons);
  } finally {
    for (let i = owned.length - 1; i >= 0; i--) owned[i].delete();
  }
}
