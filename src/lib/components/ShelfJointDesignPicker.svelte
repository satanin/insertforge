<script lang="ts">
  import { Canvas } from '@threlte/core';
  import ShelfJointPreviewScene from './three/ShelfJointPreviewScene.svelte';
  type JointStyle = 'keys' | 'lap-keys' | 'seated-keys' | 'divider-dovetail';
  let { value, onchange }: { value: JointStyle; onchange: (value: JointStyle) => void } = $props();
  let open = $state(false);
  const choices = [
    { id: 'divider-dovetail', name: 'Dovetail', description: 'Slides vertically into a fixed divider. No separate drawer keys.' },
    { id: 'lap-keys', name: 'Lap and keys', description: 'Overlapping floor with separate keys joining the side walls.' },
    { id: 'seated-keys', name: 'Keys only', description: 'Seated wall and floor keys. Both sections print floor down.' }
  ] as const;
</script>

<details class="jointPicker" bind:open>
  <summary class="jointDesignTrigger select__button" aria-label="Drawer joint design">{choices.find(choice => choice.id === value)?.name ?? 'Joining keys'}</summary>
  {#if open}
    <div class="choices" role="group" aria-label="Choose drawer joint design">
      {#each choices as choice}
        <button type="button" class="choice" aria-pressed={value === choice.id} onclick={() => { onchange(choice.id); open = false; }}>
          <span class="preview" aria-hidden="true"><Canvas><ShelfJointPreviewScene jointStyle={choice.id} /></Canvas></span>
          <strong>{choice.name}</strong>
          <span class="description">{choice.description}</span>
        </button>
      {/each}
      <span class="caption">Joint detail · parts separated to show the connection</span>
    </div>
  {/if}
</details>

<style>
  .jointPicker { width: 100%; min-width: 0; }
  .jointPicker > .jointDesignTrigger { box-sizing: border-box; width: 100%; min-height: var(--ui-control, 2.5rem); padding: 0.4rem 0.6rem; border: var(--borderThin); border-radius: 0.4rem; background: var(--inputBg); color: var(--fg); font: inherit; cursor: pointer; }
  .choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; padding-top: 0.6rem; }
  .choices > .choice { display: flex; flex-direction: column; align-items: stretch; gap: 0.5rem; min-width: 0; padding: 0.5rem; text-align: start; font-weight: 400; }
  .preview { height: 140px; width: 100%; display: block; pointer-events: none; background: var(--inputBg); border-radius: 0.3rem; }
  .description, .caption { font-size: var(--ui-meta, 0.85rem); line-height: 1.4; }
  .caption { grid-column: 1 / -1; color: var(--fgMuted); }
  @media (max-width: 380px) { .choices { grid-template-columns: 1fr; } }
</style>
