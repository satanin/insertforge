import { createCustomBasicPart, resolveCustomBasic3d } from '$lib/models/kallaxCustomBasic3d';
import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';

self.onmessage = ({ data }) => {
  try {
    const parts = resolveCustomBasic3d(data).map((part) => {
      const color: [number, number, number, number] =
        part.kind === 'shell' ? [0.42, 0.63, 0.78, 1] : [0.94, 0.66, 0.33, 1];
      const geometry = jscadToBufferGeometry(createCustomBasicPart(part));
      const colors = new Float32Array(geometry.getAttribute('position').count * 3);
      for (let i = 0; i < colors.length; i += 3) colors.set(color.slice(0, 3), i);
      const result = {
        id: part.id,
        kind: part.kind,
        compartments: part.compartmentCount ?? 0,
        position: geometry.getAttribute('position').array,
        normal: geometry.getAttribute('normal').array,
        color: colors
      };
      geometry.dispose();
      return result;
    });
    self.postMessage({ parts });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Unable to generate basic preview.' });
  }
};
