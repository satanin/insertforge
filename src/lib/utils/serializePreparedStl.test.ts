import { expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { serializePreparedStl } from './serializePreparedStl';

it('writes all cached triangles and finite normals in standard binary STL, and rejects unprepared polygons', () => {
  const tetrahedron = jscad.primitives.polyhedron({ points: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], faces: [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]] });
  const geometry = jscad.transforms.translate([10, 20, 0], tetrahedron);
  const buffer = serializePreparedStl(geometry), data = new DataView(buffer);
  expect(data.getUint32(80, true)).toBe(4);
  expect(buffer.byteLength).toBe(84 + 4 * 50);
  const vertices: number[][] = [];
  for (let triangle = 0; triangle < 4; triangle++) {
    const offset = 84 + triangle * 50;
    const normal = [0, 1, 2].map(axis => data.getFloat32(offset + axis * 4, true));
    expect(Math.hypot(...normal)).toBeCloseTo(1);
    for (let vertex = 0; vertex < 3; vertex++) vertices.push([0, 1, 2].map(axis => data.getFloat32(offset + 12 + vertex * 12 + axis * 4, true)));
  }
  expect([...new Set(vertices.map(v => v.join(',')))].sort()).toEqual(['10,20,0', '10,20,1', '10,21,0', '11,20,0']);
  expect(() => serializePreparedStl(jscad.primitives.cuboid())).toThrow(/triangles/);
});
