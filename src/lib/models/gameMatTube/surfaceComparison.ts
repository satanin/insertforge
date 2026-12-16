/** Test-only independent triangle BVH. Compare both directions; equal volumes
 * alone would miss a wrong thread phase or an inward/outward shape change. */
import { Box3, Triangle, Vector3 } from 'three';
import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';

type Node = { box: Box3; triangles?: Triangle[]; left?: Node; right?: Node };
function triangles(geometry: Geom3): Triangle[] {
  return jscad.geometries.geom3.toPolygons(geometry).flatMap(poly => poly.vertices.slice(2).map((v, i) =>
    new Triangle(new Vector3(...poly.vertices[0]), new Vector3(...poly.vertices[i + 1]), new Vector3(...v))));
}
function tree(triangles: Triangle[]): Node {
  const box = new Box3();
  for (const t of triangles) { box.expandByPoint(t.a); box.expandByPoint(t.b); box.expandByPoint(t.c); }
  if (triangles.length <= 12) return { box, triangles };
  const size = box.getSize(new Vector3());
  const axis = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
  triangles.sort((a, b) => a.a[axis] + a.b[axis] + a.c[axis] - b.a[axis] - b.b[axis] - b.c[axis]);
  const middle = triangles.length >>> 1;
  return { box, left: tree(triangles.slice(0, middle)), right: tree(triangles.slice(middle)) };
}
function nearest(node: Node, p: Vector3, best = Infinity): number {
  if (node.box.distanceToPoint(p) >= best) return best;
  if (node.triangles) {
    const closest = new Vector3();
    for (const triangle of node.triangles) best = Math.min(best, triangle.closestPointToPoint(p, closest).distanceTo(p));
    return best;
  }
  const a = node.left!, b = node.right!;
  if (a.box.distanceToPoint(p) < b.box.distanceToPoint(p)) return nearest(b, p, nearest(a, p, best));
  return nearest(a, p, nearest(b, p, best));
}
export function compareTubeSurfaces(a: Geom3, b: Geom3, samples = 10000) {
  const at = triangles(a), bt = triangles(b), aTree = tree([...at]), bTree = tree([...bt]);
  const directed = (source: Triangle[], target: Node) => {
    const distances: number[] = [];
    const stride = Math.max(1, Math.floor(source.length / samples));
    for (let i = 0; i < source.length; i += stride) {
      const t = source[i];
      // Vertices, midpoint and centroid include edges as well as face interiors.
      for (const p of [t.a, t.b, t.c, new Vector3().addVectors(t.a, t.b).multiplyScalar(0.5), t.getMidpoint(new Vector3())]) distances.push(nearest(target, p));
    }
    distances.sort((a, b) => a - b);
    return { max: distances.at(-1)!, p99: distances[Math.floor(distances.length * 0.99)], samples: distances.length };
  };
  return { aToB: directed(at, bTree), bToA: directed(bt, aTree) };
}
