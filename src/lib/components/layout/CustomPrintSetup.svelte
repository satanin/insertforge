<script lang="ts">
  import { untrack } from 'svelte';
  import { parseCustomPrintVolume, type CustomPrintVolume } from '$lib/models/kallaxCustomDesigner';
  import HelpRow from '../HelpRow.svelte';
  import HelpTip from '../HelpTip.svelte';
  let {
    volume,
    onSave,
    disabled = false
  }: {
    volume?: CustomPrintVolume;
    onSave: (volume?: CustomPrintVolume) => string | null;
    disabled?: boolean;
  } = $props();
  const initial = untrack(() => volume);
  let width = $state<number | undefined>(initial?.bedWidth),
    depth = $state<number | undefined>(initial?.bedDepth),
    height = $state<number | undefined>(initial?.buildHeight),
    margin = $state(initial?.margin ?? 5),
    error = $state('');
  function apply() {
    try {
      error = onSave(parseCustomPrintVolume({ bedWidth: width, bedDepth: depth, buildHeight: height, margin })) ?? '';
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid print setup.';
    }
  }
  function remove() {
    error = onSave() ?? '';
    if (!error) {
      width = depth = height = undefined;
      margin = 5;
    }
  }
</script>

<section>
  <HelpRow>
    <span>Print volume · optional</span>
    <HelpTip label="About manufacturing setup">
      Without print limits, parts stay complete. Enter your actual bed, maximum print height and margins to calculate
      cuts and plates. This setting applies to the whole project. Packing preserves each part's support face; new cut
      orientations and joints require slicer and physical testing.
    </HelpTip>
  </HelpRow>
  <fieldset {disabled}>
    <div class="fields">
      <label>
        Bed width · mm
        <input type="number" min="1" max="10000" bind:value={width} />
      </label>
      <label>
        Bed depth · mm
        <input type="number" min="1" max="10000" bind:value={depth} />
      </label>
      <label>
        Maximum print height · mm
        <input type="number" min="1" max="10000" bind:value={height} />
      </label>
      <label>
        Bed margin · mm
        <input type="number" min="0" max="10000" step="0.1" bind:value={margin} />
      </label>
    </div>
    <div class="actions" data-ui-actions>
      <button onclick={apply}>Apply setup</button>
      <button onclick={remove} disabled={!volume}>Remove limits</button>
    </div>
  </fieldset>
  {#if error}<p role="alert">{error}</p>{/if}
</section>

<style>
  section {
    display: grid;
    gap: var(--ui-gap);
    padding: var(--ui-space);
  }
  fieldset {
    border: 0;
    padding: 0;
    margin: 0;
    min-width: 0;
    display: grid;
    gap: var(--ui-space);
  }
  .fields,
  .actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ui-gap);
  }
  label {
    display: grid;
    grid-template-rows: 1fr auto;
    gap: var(--ui-gap);
    min-width: 0;
  }
  input,
  button {
    width: 100%;
    min-width: 0;
    font: inherit;
  }
  [role='alert'] {
    color: var(--ui-danger, var(--fg));
  }
</style>
