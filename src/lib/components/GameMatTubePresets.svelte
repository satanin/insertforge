<script lang="ts">
  import { onMount } from 'svelte';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import type { GameMatTube } from '$lib/models/gameMatTube';
  import { type GameMatTubePreset, tubeMatchesPreset } from '$lib/models/gameMatTubePresets';
  import { TUBE_SYSTEM_PRESETS } from '$lib/models/gameMatTubeSystemPresets';
  let { params, onload }: { params: GameMatTube; onload: (preset: GameMatTubePreset) => string | null } = $props();
  let drafts = $state<GameMatTubePreset[]>([]), selectedKey = $state(''), error = $state('');
  let Author = $state<typeof import('./GameMatTubePresetAuthor.svelte').default>();
  const options = $derived([
    ...TUBE_SYSTEM_PRESETS.map(preset => ({ key: `system:${preset.id}`, preset })),
    ...(import.meta.env.DEV ? drafts.map(preset => ({ key: `draft:${preset.id}`, preset })) : [])
  ]);
  const selected = $derived(options.find(option => option.key === selectedKey && tubeMatchesPreset(params, option.preset))
    ?? options.find(option => tubeMatchesPreset(params, option.preset)));
  onMount(() => {
    if (import.meta.env.DEV) import('./GameMatTubePresetAuthor.svelte').then(module => { Author = module.default; });
  });
  function choose(key: string) {
    const option = options.find(option => option.key === key);
    if (!option) return;
    error = onload(option.preset) ?? '';
    if (!error) selectedKey = key;
  }
</script>

<div class="gamePresetSelector" role="group" aria-label="Game presets">
    <label><HelpRow><span>Game preset</span><HelpTip label="About game mat presets">Loads the saved tube and label settings and uses the preset title as the project name. Your printer setup is kept; sections adapt to that printer. Editing the values creates a custom configuration. Published presets are curated files included with the app. {selected?.preset.reference ?? ''}</HelpTip></HelpRow>
      <select aria-label="Game mat preset" value={selected?.key ?? ''} onchange={e => choose(e.currentTarget.value)}>
        <option value="" disabled>Custom configuration</option>
        <optgroup label="Game presets">{#each TUBE_SYSTEM_PRESETS as preset}<option value={`system:${preset.id}`}>{preset.name}</option>{/each}</optgroup>
        {#if import.meta.env.DEV && drafts.length}<optgroup label="Local drafts · Development">{#each drafts as preset}<option value={`draft:${preset.id}`}>{preset.name}</option>{/each}</optgroup>{/if}
      </select>
    </label>
    {#if error}<p role="alert" class="warning">{error}</p>{/if}
    {#if import.meta.env.DEV && Author}<Author {params} selected={selected?.key.startsWith('draft:') ? selected.preset : undefined} onupdate={(values, id) => { drafts = values; if (id) selectedKey = `draft:${id}`; }} />{/if}
</div>

<style>
  .gamePresetSelector, label { display: flex; flex-direction: column; gap: var(--ui-gap); min-width: 0; }
  select { width: 100%; }
</style>
