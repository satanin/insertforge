// @vitest-environment node
import { expect, it } from 'vitest';
import jscad from '@jscad/modeling';
import { tubePreviewMesh } from './previewMesh';
import { tubePreviewGeometry } from '$lib/utils/tubePreviewGeometry';
import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';

it('matches the existing display triangles while retaining export precision and transferring buffers', () => {
  const solid = jscad.transforms.rotateX(0.31, jscad.primitives.cylinder({ radius: 32.123456789, height: 35, segments: 72 }));
  const expected = jscadToBufferGeometry(solid);
  const original = JSON.stringify(solid), packet = tubePreviewMesh(solid);
  expect(Array.from(packet.positions)).toEqual(Array.from(expected.getAttribute('position').array));
  const normals = expected.getAttribute('normal').array;
  packet.normals.forEach((value, i) => expect(value).toBeCloseTo(normals[i], 6));
  const received = structuredClone(packet, { transfer: [packet.positions.buffer, packet.normals.buffer] });
  expect(packet.positions.byteLength).toBe(0);
  expect(JSON.stringify(solid)).toBe(original);
  const geometry = tubePreviewGeometry(received);
  expect(geometry.getAttribute('position').array).toBe(received.positions);
  expect(geometry.getAttribute('normal').array).toBe(received.normals);
  expected.dispose(); geometry.dispose();
});
