<script lang="ts">
  import { T } from '@threlte/core';
  import type { BufferGeometry } from 'three';
  import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
  import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
  import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
  let { geometry }: { geometry: BufferGeometry } = $props();
  let lines = $state<LineSegments2[]>([]);
  $effect(() => {
    const segments = new LineSegmentsGeometry();
    segments.setPositions(Array.from(geometry.getAttribute('position').array));
    const halo = new LineMaterial({ color: '#ffffff', linewidth: 6, depthTest: true, depthWrite: false });
    const accent = new LineMaterial({ color: '#0866e8', linewidth: 3, depthTest: true, depthWrite: false });
    lines = [new LineSegments2(segments, halo), new LineSegments2(segments, accent)];
    return () => {
      segments.dispose();
      halo.dispose();
      accent.dispose();
    };
  });
</script>

{#each lines as line, index}
  <T is={line} renderOrder={index + 2} raycast={() => {}} />
{/each}
