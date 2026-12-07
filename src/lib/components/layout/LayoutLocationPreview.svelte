<script lang="ts">
  import { usefulRect, type Partition } from '$lib/layout/partition';
  let {
    layout,
    shellId,
    drawers,
    drawerId,
    label
  }: {
    layout: Partition;
    shellId: string;
    drawers?: Partition;
    drawerId?: string;
    label: string;
  } = $props();
  const shell = $derived(layout.regions.find((r) => r.id === shellId));
  const inner = $derived(shell ? usefulRect(shell) : undefined);
</script>

<svg
  class="locationPreview"
  viewBox={`-3 -3 ${layout.width + 6} ${layout.height + 6}`}
  role="img"
  aria-label={`Location in Kallax: ${label}`}
>
  <title>Current editing location · {label}</title>
  <rect class="opening" width={layout.width} height={layout.height} />
  {#each layout.regions as region (region.id)}
    <rect
      class="cell"
      class:parent={!!drawers && region.id === shellId}
      class:current={!drawers && region.id === shellId}
      {...region.rect}
    />
  {/each}
  {#if drawers && inner}
    {#each drawers.regions as region (region.id)}
      <rect
        class="drawerCell"
        class:current={region.id === drawerId}
        x={inner.x + region.rect.x}
        y={inner.y + region.rect.y}
        width={region.rect.width}
        height={region.rect.height}
      />
    {/each}
  {/if}
</svg>

<style>
  .locationPreview {
    width: 6rem;
    height: 6rem;
    flex: 0 0 6rem;
  }
  .opening {
    fill: var(--contrastEmpty);
    stroke: var(--fgMuted);
    stroke-width: 1;
  }
  .cell,
  .drawerCell {
    fill: var(--contrastLow);
    stroke: var(--fgMuted);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .drawerCell {
    fill: var(--contrastEmpty);
  }
  .parent {
    stroke: var(--fgPrimary);
    stroke-width: 2;
    stroke-dasharray: 4 2;
  }
  .current {
    stroke: var(--ui-accent, var(--fgPrimary));
    stroke-width: 3;
  }
</style>
