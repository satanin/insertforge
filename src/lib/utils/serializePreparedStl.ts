import jscad from '@jscad/modeling';
import type { Geom3 } from '@jscad/modeling/src/geometries/types';

/** Binary STL for already conforming native triangle meshes. Preserve the cached
 * surface instead of snapping/repairing fine grooves and label rails again. */
export function serializePreparedStl(geometry: Geom3): ArrayBuffer {
  const polygons = jscad.geometries.geom3.toPolygons(geometry);
  const buffer = new ArrayBuffer(84 + polygons.length * 50), view = new DataView(buffer);
  new Uint8Array(buffer, 0, 80).set(new TextEncoder().encode('InsertForge - prepared triangle mesh'));
  view.setUint32(80, polygons.length, true);
  let offset = 84;
  for (const polygon of polygons) {
    if (polygon.vertices.length !== 3) throw new Error('Prepared STL meshes must contain only triangles.');
    const [a, b, c] = polygon.vertices;
    const u = b.map((n, i) => n - a[i]), v = c.map((n, i) => n - a[i]);
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...normal);
    for (const n of [...normal.map(n => length ? n / length : 0), ...a, ...b, ...c]) {
      if (!Number.isFinite(n)) throw new Error('Invalid STL vertex or normal.');
      view.setFloat32(offset, n, true); offset += 4;
    }
    view.setUint16(offset, 0, true); offset += 2;
  }
  return buffer;
}
