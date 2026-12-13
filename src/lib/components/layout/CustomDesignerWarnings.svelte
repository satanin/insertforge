<script lang="ts">
  import HelpRow from '../HelpRow.svelte';
  import HelpTip from '../HelpTip.svelte';
  let { warnings, label, onInspect }: { warnings: string[]; label: string; onInspect?: (shellNumber: number) => void } =
    $props();
  function summary(warning: string) {
    const pair = warning.match(/^Shell \d+ \/ Shell \d+:/)?.[0];
    if (pair && warning.includes('too short'))
      return `${pair} no dovetail — shared edge too short. Increase the shared edge in the 2D layout.`;
    if (pair && warning.includes('backing'))
      return `${pair} no dovetail — insufficient wall backing. Review wall thickness in the 2D layout.`;
    return warning;
  }
</script>

{#if warnings.length}
  <ul aria-label={label}>
    {#each warnings as warning, index}
      <li>
        <HelpRow>
          <span>{summary(warning)}</span>
          {#if summary(warning) !== warning}<HelpTip label={`Technical details for warning ${index + 1}`}>
              {warning}
            </HelpTip>{/if}
        </HelpRow>
        {#if onInspect}
          <div class="actions" data-ui-actions>
            {#each [...new Set([...warning.matchAll(/Shell (\d+)/g)].map((match) => Number(match[1])))] as shell}
              <button onclick={() => onInspect?.(shell)}>Inspect Shell {shell}</button>
            {/each}
          </div>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  ul {
    max-height: 20vh;
    overflow: auto;
    flex: 0 1 auto;
    padding-inline: var(--ui-space);
    list-style: none;
  }
  li {
    padding-block: var(--ui-gap);
    border-bottom: var(--borderThin);
  }
  .actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ui-gap);
  }
  .actions:has(> button:only-child) {
    grid-template-columns: 1fr;
  }
  button {
    width: 100%;
  }
</style>
