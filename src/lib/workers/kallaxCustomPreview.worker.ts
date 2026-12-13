import { createCustomDovetailPreview } from '$lib/models/kallaxCustomDovetails3d';
import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';

self.onmessage = ({ data }) => {
  try {
    const preview = createCustomDovetailPreview(data);
    const dovetails = preview.dovetails;
    // Keep coplanar neighbouring backs visually separate without altering solids.
    const palette: [number, number, number][] = [
      [0.42, 0.63, 0.78],
      [0.2, 0.35, 0.52],
      [0.68, 0.8, 0.9],
      [0.29, 0.5, 0.67],
      [0.49, 0.57, 0.71],
      [0.58, 0.74, 0.78]
    ];
    const shellColors = new Map<string, [number, number, number]>();
    const regions = [...data.layout.regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
    for (const [index, region] of regions.entries()) {
      const a = region.rect;
      const used = new Set(
        regions
          .slice(0, index)
          .filter((other) => {
            const b = other.rect;
            const xOverlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
            const yOverlap = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
            return (
              (yOverlap > 1e-6 && (Math.abs(a.x + a.width - b.x) < 1e-6 || Math.abs(b.x + b.width - a.x) < 1e-6)) ||
              (xOverlap > 1e-6 && (Math.abs(a.y + a.height - b.y) < 1e-6 || Math.abs(b.y + b.height - a.y) < 1e-6))
            );
          })
          .map((other) => shellColors.get(other.id)?.join(','))
      );
      const fallback: [number, number, number] = [0.25 + (0.3 * index) / regions.length, 0.48, 0.72];
      shellColors.set(region.id, palette.find((color) => !used.has(color.join(','))) ?? fallback);
    }
    const parts = preview.parts.map((part) => {
      const color: [number, number, number, number] =
        part.kind === 'shell'
          ? [...shellColors.get(part.id)!, 1]
          : part.kind === 'divider'
            ? [0.35, 0.7, 0.6, 1]
            : [0.94, 0.66, 0.33, 1];
      const geometry = jscadToBufferGeometry(part.geometry);
      const colors = new Float32Array(geometry.getAttribute('position').count * 3);
      const positions = geometry.getAttribute('position').array,
        normals = geometry.getAttribute('normal').array;
      for (let i = 0; i < colors.length; i += 3) {
        // Front-facing interior surfaces would otherwise look identical through the opening.
        // Presentation only; retain the exact drawer solid and external colour.
        const shade =
          (part.front?.mode === 'finger-opening' || part.front?.mode === 'top-notch') &&
          positions[i + 1] >= part.outer.y + part.front.wall - 1e-5 &&
          normals[i + 1] < -0.5
            ? 0.6
            : 1;
        colors.set(
          color.slice(0, 3).map((c) => c * shade),
          i
        );
      }
      const result = {
        id: part.id,
        ownerDrawerId: part.ownerDrawerId,
        kind: part.kind,
        ownerShellId: part.ownerShellId,
        dividerNormal: part.dividerNormal,
        compartments: part.compartments,
        position: geometry.getAttribute('position').array,
        normal: geometry.getAttribute('normal').array,
        color: colors
      };
      geometry.dispose();
      return result;
    });
    self.postMessage({ parts, warnings: dovetails.warnings, dovetails });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Unable to generate basic preview.' });
  }
};
