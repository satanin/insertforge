<script lang="ts">
  import { onMount } from 'svelte';
  import { BufferGeometry, Float32BufferAttribute } from 'three';
  import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
  import type { KallaxCustomDesigner } from '$lib/models/kallaxCustomDesigner';
  import HelpRow from '../HelpRow.svelte';
  import HelpTip from '../HelpTip.svelte';
  import TrayViewer from '../TrayViewer.svelte';
  let { data }: { data: KallaxCustomDesigner } = $props();
  let parts = $state<{ kind: string; geometry: BufferGeometry; compartments: number }[]>([]);
  const compartmentCount = $derived(parts.reduce((sum, part) => sum + part.compartments, 0));
  let error = $state(''),
    loading = $state(true),
    extraction = $state(0),
    shells = $state(true),
    drawers = $state(true);
  let geometry = $state<BufferGeometry | null>(null);
  onMount(() => {
    const worker = new Worker(new URL('../../workers/kallaxCustomPreview.worker.ts', import.meta.url), {
      type: 'module'
    });
    worker.onmessage = ({ data: result }) => {
      loading = false;
      if (result.error) {
        error = result.error;
        return;
      }
      parts = result.parts.map(
        (part: {
          kind: string;
          compartments: number;
          position: Float32Array;
          normal: Float32Array;
          color: Float32Array;
        }) => {
          const geometry = new BufferGeometry();
          geometry.setAttribute('position', new Float32BufferAttribute(part.position, 3));
          geometry.setAttribute('normal', new Float32BufferAttribute(part.normal, 3));
          geometry.setAttribute('color', new Float32BufferAttribute(part.color, 3));
          return { kind: part.kind, geometry, compartments: part.compartments };
        }
      );
    };
    worker.onerror = () => {
      loading = false;
      error = 'Unable to generate basic preview. Return to the 2D layout and try again.';
    };
    worker.postMessage(JSON.parse(JSON.stringify(data)));
    return () => {
      worker.terminate();
      for (const part of parts) part.geometry.dispose();
    };
  });
  $effect(() => {
    const copies = parts
      .filter((p) => (p.kind === 'shell' ? shells : drawers))
      .map((p) => {
        const copy = p.geometry.clone();
        if (p.kind === 'drawer') copy.translate(0, (-extraction * data.depth) / 100, 0);
        return copy;
      });
    const merged = copies.length ? mergeGeometries(copies) : null;
    for (const copy of copies) copy.dispose();
    geometry = merged;
    return () => merged?.dispose();
  });
</script>

<section class="preview" aria-label="Basic Kallax 3D preview">
  <div class="controls">
    <HelpRow>
      <strong>Basic assembly</strong>
      <HelpTip label="About basic 3D preview">
        Blue shells have a complete back and full-depth shelves. Each shell starts with one drawer, even before editing
        its layout. Only regions explicitly marked Open space have no drawer. Orange drawers have a flat floor and an
        open top. Configured compartments form fixed dividers at the full useful drawer height, joined to its floor and
        walls. These are use positions, not printing orientations. Keys, guides, retention and handles are not generated
        yet. This preview does not validate strength or printability.
      </HelpTip>
    </HelpRow>
    <label>
      <input type="checkbox" bind:checked={shells} />
      Show shells
    </label>
    <label>
      <input type="checkbox" bind:checked={drawers} />
      Show drawers
    </label>
    <label>
      Drawer extraction · %
      <input type="range" min="0" max="100" step="5" bind:value={extraction} />
    </label>
    <output aria-live="polite">
      {loading
        ? 'Generating basic 3D…'
        : `${parts.filter((p) => p.kind === 'shell').length} shells · ${parts.filter((p) => p.kind === 'drawer').length} drawers${compartmentCount ? ` · ${compartmentCount} compartments` : ''}`}
    </output>
  </div>
  {#if error}<p role="alert">{error}</p>{:else if !loading}
    <div class="viewer">
      <TrayViewer
        {geometry}
        gameContainerWidth={data.layout.width}
        gameContainerDepth={data.depth * 2}
        gameContainerHeight={data.layout.height}
        hidePrintBed={true}
      />
    </div>
  {/if}
</section>

<style>
  .preview {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }
  .controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--ui-space, var(--size-4));
    padding: var(--ui-space, var(--size-4));
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--ui-gap, var(--size-2));
  }
  input[type='checkbox'] {
    display: inline-block;
    appearance: auto;
    position: static;
    opacity: 1;
    margin: 0;
    flex: 0 0 auto;
    width: 1rem;
    height: 1rem;
  }
  input[type='range'] {
    appearance: auto;
    width: 10rem;
  }
  .viewer {
    flex: 1;
    min-height: 20rem;
  }
  p {
    padding: var(--ui-space, var(--size-4));
  }
</style>
