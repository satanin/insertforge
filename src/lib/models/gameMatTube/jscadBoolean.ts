import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';
import Module, { type Manifold, type ManifoldToplevel } from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';

let runtime: Promise<ManifoldToplevel> | undefined;
/** One expensive patterned cap operand per worker. Replace/dispose on a new
 * structural key; never retain an unbounded collection of dense meshes. */
export class TubePatternCache {
  private key?: string;
  private solid?: Manifold;
  get(key: string) { return this.key === key ? this.solid : undefined; }
  set(key: string, solid: Manifold) { this.clear(); this.key = key; this.solid = solid; }
  clear() { this.solid?.delete(); this.solid = undefined; this.key = undefined; }
}
async function engine() {
  runtime ??= Module(import.meta.env.SSR ? undefined : { locateFile: () => wasmUrl }).then(module => { module.setup(); return module; });
  return runtime;
}

/** JSCAD supplies all vertices and operations' operands. Manifold performs only
 * the boolean on those meshes; no SCAD parser, source or interpreter is loaded. */
export async function booleanJscadTube(positive: Geom3[], negative: Geom3[], pattern?: {
  cache: TubePatternCache; key: string; grooves: Geom3[]; keepout?: Geom3;
}): Promise<Geom3> {
  const module = await engine(), owned: Manifold[] = [];
  const toManifold = (solid: Geom3) => nativeMesh(module, solid, owned);
  try {
    const body = module.Manifold.union(positive.map(toManifold)); owned.push(body);
    const negatives = negative.map(toManifold);
    if (pattern) {
      let grooves = pattern.cache.get(pattern.key);
      if (!grooves) {
        grooves = module.Manifold.union(pattern.grooves.map(toManifold));
        pattern.cache.set(pattern.key, grooves);
      }
      if (pattern.keepout) {
        const protectedGrooves = grooves.subtract(toManifold(pattern.keepout));
        owned.push(protectedGrooves); negatives.push(protectedGrooves);
      } else negatives.push(grooves);
    }
    const cuts = module.Manifold.union(negatives); owned.push(cuts);
    const result = body.subtract(cuts); owned.push(result);
    return jscadMesh(result);
  } finally {
    for (let i = owned.length - 1; i >= 0; i--) owned[i].delete();
  }
}

/** Engraving and flush inlay have the same XY outlines. Union them once and
 * trim the cutter's 0.02 mm bottom overscan for the text body. */
export async function engraveTubeLabel(blank: Geom3, cutters: Geom3[], inlay: boolean) {
  if (!cutters.length) return { body: blank, text: undefined };
  const module = await engine(), owned: Manifold[] = [];
  try {
    const body = nativeMesh(module, blank, owned);
    const cuts = module.Manifold.union(cutters.map(solid => nativeMesh(module, solid, owned))); owned.push(cuts);
    const engraved = body.subtract(cuts); owned.push(engraved);
    const text = inlay ? cuts.trimByPlane([0, 0, 1], 0) : undefined;
    if (text) owned.push(text);
    return { body: jscadMesh(engraved), text: text ? jscadMesh(text) : undefined };
  } finally { for (let i = owned.length - 1; i >= 0; i--) owned[i].delete(); }
}

/** Close an exact source mesh at sample cut planes without rescaling its
 * interface. The source remains available for full-size geometry/export. */
export async function clipJscadTube(solid: Geom3, low: [number, number, number], high: [number, number, number]) {
  if (low.some((n, axis) => !Number.isFinite(n) || !Number.isFinite(high[axis]) || n >= high[axis])) throw new Error('Invalid sample clipping bounds.');
  const module = await engine(), owned: Manifold[] = [];
  try {
    let result = nativeMesh(module, solid, owned);
    for (let axis = 0; axis < 3; axis++) for (const sign of [1, -1]) {
      const normal: [number, number, number] = [0, 0, 0]; normal[axis] = sign;
      result = result.trimByPlane(normal, sign > 0 ? low[axis] : -high[axis]); owned.push(result);
    }
    return jscadMesh(result);
  } finally { for (let i = owned.length - 1; i >= 0; i--) owned[i].delete(); }
}

function nativeMesh(module: ManifoldToplevel, solid: Geom3, owned: Manifold[]) {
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
}

function jscadMesh(result: Manifold): Geom3 {
    const mesh = result.getMesh64();
    const points = Array.from({ length: mesh.vertProperties.length / mesh.numProp }, (_, index) =>
      Array.from(mesh.vertProperties.slice(index * mesh.numProp, index * mesh.numProp + 3)) as [number, number, number]);
    const polygons = [];
    for (let i = 0; i < mesh.triVerts.length; i += 3) polygons.push(jscad.geometries.poly3.fromPoints([
      points[mesh.triVerts[i]], points[mesh.triVerts[i + 1]], points[mesh.triVerts[i + 2]]
    ]));
    return jscad.geometries.geom3.create(polygons);
}
