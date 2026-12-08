import { createCustomKeyedPreview } from '$lib/models/kallaxCustomKeys';
import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';

self.onmessage = ({ data }) => {
  try {
    const preview = createCustomKeyedPreview(data);
    const parts = preview.parts.map((part) => {
      const color: [number, number, number, number] =
        part.kind === 'shell'
          ? [0.42, 0.63, 0.78, 1]
          : part.kind === 'key'
            ? [0.3, 0.85, 0.42, 1]
            : [0.94, 0.66, 0.33, 1];
      const geometry = jscadToBufferGeometry(part.geometry);
      const colors = new Float32Array(geometry.getAttribute('position').count * 3);
      for (let i = 0; i < colors.length; i += 3) colors.set(color.slice(0, 3), i);
      const result = {
        id: part.id,
        kind: part.kind,
        compartments: part.compartments,
        position: geometry.getAttribute('position').array,
        normal: geometry.getAttribute('normal').array,
        color: colors
      };
      geometry.dispose();
      return result;
    });
    self.postMessage({ parts, warnings: preview.warnings });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Unable to generate basic preview.' });
  }
};
