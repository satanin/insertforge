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
  const keyCount = $derived(parts.filter((part) => part.kind === 'key').length);
  let keys = $state(true),
    warnings = $state<string[]>([]);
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
      warnings = result.warnings ?? [];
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
      .filter((p) => (p.kind === 'shell' ? shells : p.kind === 'key' ? keys : drawers))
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
        Neighbouring shells use different blue shades to distinguish their boundaries, including the complete backs.
        Each shell has full-depth shelves and starts with one drawer, even before editing its layout. Only regions
        explicitly marked Open space have no drawer. Orange drawers have a flat floor and an open top. Configured
        compartments form fixed dividers at the full useful drawer height, joined to its floor and walls. These are use
        positions, not printing orientations. Guides, drawer retention and handles are not generated yet. This preview
        does not validate strength or printability.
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
    <HelpRow>
      <label>
        <input type="checkbox" bind:checked={keys} disabled={!keyCount} />
        Show rear Keys
      </label>
      <HelpTip label="About rear Keys prototype">
        Green rear Keys reuse the seated Shelf profile. Assemble from the back before placing the project in the shelf.
        Seats stay inside the existing rear walls; unequal walls use the thinner wall for key length. This is a
        prototype: its pressure fit is not a positive lock against drawer pulling. Adhesive may be needed; dry retention
        and loading require physical testing. Orbit to the back or hide shells to inspect the connections. No printing
        or export is available yet.
      </HelpTip>
    </HelpRow>
    <span aria-label="Rear key count">{keyCount} rear Keys · prototype</span>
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
  {#if warnings.length}<ul aria-label="Rear key limitations">
      {#each warnings as warning}<li>{warning}</li>{/each}
    </ul>{/if}
  {#if error}<p role="alert">{error}</p>{:else if !loading}
    <div class="viewer">
      <TrayViewer
        showRearView={true}
        {geometry}
        gameContainerWidth={data.layout.width}
        gameContainerDepth={data.depth * (1 + extraction / 100)}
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
  .preview > ul {
    max-height: 8rem;
    overflow: auto;
    flex: 0 1 auto;
    margin: var(--ui-gap, var(--size-2)) var(--ui-space, var(--size-4));
  }
  p {
    padding: var(--ui-space, var(--size-4));
  }
</style>
