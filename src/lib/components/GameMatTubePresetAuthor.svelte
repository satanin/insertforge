<script lang="ts">
  import { onMount } from 'svelte';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import type { GameMatTube } from '$lib/models/gameMatTube';
  import { parseTubePreset, parseTubePresets, tubePresetDesign, type GameMatTubePreset } from '$lib/models/gameMatTubePresets';
  import { sanitizeExportName } from '$lib/utils/exportNames';
  let { params, selected, onupdate }: { params: GameMatTube; selected?: GameMatTubePreset; onupdate: (drafts: GameMatTubePreset[], selectedId?: string) => void } = $props();
  const key = 'insertforge-game-mat-preset-drafts-v1';
  let drafts = $state<GameMatTubePreset[]>([]), name = $state(''), reference = $state(''), message = $state(''), error = $state(''), ready = $state(false);
  onMount(() => {
    if (!import.meta.env.DEV) return;
    try { drafts = parseTubePresets(JSON.parse(localStorage.getItem(key) ?? '[]')); ready = true; onupdate(drafts); }
    catch (e) { error = e instanceof Error ? e.message : 'Cannot read local drafts.'; }
  });
  function save() {
    if (!import.meta.env.DEV || !ready) return;
    error = message = '';
    try {
      const preset = parseTubePreset({ id: crypto.randomUUID(), name, reference, tube: tubePresetDesign(params) });
      const next = parseTubePresets([...drafts, preset]);
      localStorage.setItem(key, JSON.stringify(next)); drafts = next; onupdate(next, preset.id);
      message = 'Draft saved in this browser. Export it to keep a file copy.';
    } catch (e) { error = e instanceof Error ? e.message : 'Cannot save draft.'; }
  }
  function download() {
    if (!import.meta.env.DEV || !selected) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(selected, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `${sanitizeExportName(selected.name)}.preset.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
</script>

{#if import.meta.env.DEV}
  <details class="shelfNestedDisclosure">
    <summary>Preset authoring · Local development</summary>
    <section>
      <HelpRow><span>Local draft</span><HelpTip label="About local preset authoring">Only available in development. Save a v4 design here, select the draft, then export its JSON. Reviewed files are added to the repository catalog by the maintainer. Saving never publishes a preset. Printer settings and the project name are not included.</HelpTip></HelpRow>
      <label>Preset name<input aria-label="Tube preset name" bind:value={name} maxlength="120" /></label>
      <label>Reference / edition<input aria-label="Tube preset reference" bind:value={reference} maxlength="600" /></label>
      <button disabled={!ready || params.version !== 4} onclick={save}>Save current as tube preset</button>
      {#if selected}<button onclick={download}>Export tube preset · JSON</button>{/if}
      {#if error}<p class="warning" role="alert">{error}</p>{/if}
      {#if message}<p role="status">{message}</p>{/if}
    </section>
  </details>
{/if}

<style>
  section, label { display: flex; flex-direction: column; gap: var(--ui-gap); min-width: 0; }
  input, button { width: 100%; }
</style>
