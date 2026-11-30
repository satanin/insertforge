<script lang="ts">
  let { label, size = [], value }: { label: string; size?: number[]; value?: string } = $props();
</script>

<div class="uiDimensionReadout">
  <span class="uiDimensionLabel">{label}</span>
  <output class="uiDimensionMeasure" data-ui-measure>{#if value !== undefined}{value}{:else}{#each size as dimension, index}{#if index > 0}{' × '}{/if}<span>{dimension.toFixed(2)}{#if index === size.length - 1}{' mm'}{/if}</span>{/each}{/if}</output>
</div>

<style>
  .uiDimensionReadout { display: grid; gap: 0.25rem; min-width: 0; }
  .uiDimensionLabel { color: var(--fgMuted); font-size: 0.75rem; }
  .uiDimensionMeasure { font-variant-numeric: tabular-nums; }
  .uiDimensionMeasure > span { white-space: nowrap; }
</style>
