import { BufferAttribute, BufferGeometry } from 'three';
import type { TubePreviewMesh } from '$lib/models/gameMatTube/previewMesh';

export function tubePreviewGeometry(mesh: TubePreviewMesh) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(mesh.normals, 3));
  return geometry;
}
