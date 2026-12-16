import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';

/** Display-only Float32 buffers, matching Three's existing display precision.
 * The worker retains the original double-precision solids for every export. */
export interface TubePreviewMesh { positions: Float32Array; normals: Float32Array }
export function tubePreviewMesh(solid: Geom3): TubePreviewMesh {
  const polygons = jscad.geometries.geom3.toPolygons(solid);
  const length = polygons.reduce((sum, poly) => sum + Math.max(0, poly.vertices.length - 2) * 9, 0);
  const positions = new Float32Array(length), normals = new Float32Array(length);
  let offset = 0;
  for (const { vertices } of polygons) {
    if (vertices.length < 3) continue;
    const [a, b, c] = vertices;
    const u = b.map((n, i) => n - a[i]), v = c.map((n, i) => n - a[i]);
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const size = Math.hypot(...normal);
    if (size > 0) for (let axis = 0; axis < 3; axis++) normal[axis] /= size;
    for (let i = 1; i < vertices.length - 1; i++) for (const point of [a, vertices[i], vertices[i + 1]]) {
      positions.set(point, offset); normals.set(normal, offset); offset += 3;
    }
  }
  return { positions, normals };
}
