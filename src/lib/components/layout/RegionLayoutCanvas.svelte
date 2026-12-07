<script lang="ts">
  import { usefulRect, type Partition } from '$lib/layout/partition';
  let {
    layout,
    selectedIds,
    multiple = false,
    onSelect
  }: {
    layout: Partition;
    selectedIds: string[];
    multiple?: boolean;
    onSelect: (id: string, multiple: boolean) => void;
  } = $props();
  const regions = $derived([...layout.regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x));
  const padding = $derived(Math.max(layout.width, layout.height) * 0.075);
  const textSize = $derived(Math.max(layout.width, layout.height) * 0.027);
</script>

<svg
  class="regionCanvas"
  viewBox={`${-padding} ${-padding} ${layout.width + 2 * padding} ${layout.height + 2 * padding}`}
  role="group"
  aria-label="2D region layout"
>
  <text class="outerDimension" x={layout.width / 2} y={-padding * 0.4} font-size={textSize} text-anchor="middle">
    {layout.width.toFixed(2)} mm
  </text>
  <text
    class="outerDimension"
    transform={`translate(${-padding * 0.4},${layout.height / 2}) rotate(-90)`}
    font-size={textSize}
    text-anchor="middle"
  >
    {layout.height.toFixed(2)} mm
  </text>
  <rect class="domain" width={layout.width} height={layout.height} />
  {#each layout.separators as separator (separator.id)}
    <rect class="separator" {...separator.rect} />
  {/each}
  {#each regions as region, index (region.id)}
    {@const r = region.rect}
    {@const useful = usefulRect(region)}
    <g
      role="button"
      tabindex="0"
      aria-label={`Region ${index + 1}`}
      aria-pressed={selectedIds.includes(region.id)}
      data-region-id={region.id}
      class:selected={selectedIds.includes(region.id)}
      onclick={(event) => onSelect(region.id, multiple || event.shiftKey || event.ctrlKey || event.metaKey)}
      onkeydown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(region.id, multiple || event.shiftKey);
        }
      }}
    >
      <title>
        Region {index + 1} · outer {r.width.toFixed(2)} × {r.height.toFixed(2)} mm · useful {useful.width.toFixed(2)} × {useful.height.toFixed(
          2
        )} mm
      </title>
      <rect class="shell" {...r} />
      <rect class="interior" {...useful} />
      {#if r.width > textSize * 7 && r.height > textSize * 4}
        <text x={r.x + r.width / 2} y={r.y + r.height / 2 - textSize * 0.4} font-size={textSize} text-anchor="middle">
          Region {index + 1}
        </text>
        <text
          class="innerDimension"
          x={r.x + r.width / 2}
          y={r.y + r.height / 2 + textSize * 1.15}
          font-size={textSize * 0.85}
          text-anchor="middle"
        >
          {useful.width.toFixed(1)} × {useful.height.toFixed(1)} mm
        </text>
      {/if}
      {#if region.constraints.lockedUsefulWidth !== undefined || region.constraints.lockedUsefulHeight !== undefined}
        <text x={r.x + r.width / 2} y={r.y + textSize * 1.5} font-size={textSize} text-anchor="middle">🔒</text>
      {/if}
    </g>
  {/each}
</svg>

<style>
  .regionCanvas {
    display: block;
    width: 100%;
    height: 100%;
    min-height: 20rem;
    max-height: 100%;
  }
  .domain {
    fill: var(--contrastEmpty);
    stroke: var(--fgMuted);
    stroke-width: 1;
  }
  .separator,
  .shell {
    fill: var(--contrastMedium);
  }
  .shell {
    stroke: var(--fgMuted);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .interior {
    fill: var(--contrastEmpty);
    stroke: var(--contrastLow);
    stroke-width: 1;
    pointer-events: none;
  }
  g {
    cursor: pointer;
  }
  g.selected .shell,
  g:focus-visible .shell {
    stroke: var(--ui-accent, var(--fgPrimary));
    stroke-width: 3;
  }
  g:focus-visible {
    outline: none;
  }
  text {
    fill: var(--fg);
    pointer-events: none;
    font-variant-numeric: tabular-nums;
  }
  .outerDimension,
  .innerDimension {
    fill: var(--fgMuted);
  }
</style>
