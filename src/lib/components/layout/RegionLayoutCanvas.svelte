<script lang="ts">
  import { usefulRect, type Partition } from '$lib/layout/partition';
  import { regionBoundaries, type RegionBoundary } from '$lib/layout/boundaries';
  let {
    layout,
    selectedIds,
    multiple = false,
    onSelect,
    onBegin,
    onPreview,
    onFinish,
    regionLabels = {},
    depthView = false
  }: {
    layout: Partition;
    selectedIds: string[];
    multiple?: boolean;
    onSelect: (id: string, multiple: boolean) => void;
    onBegin?: (boundaryId: string) => void;
    onPreview?: (boundaryId: string, delta: number) => void;
    onFinish?: (cancel: boolean) => void;
    regionLabels?: Record<string, string>;
    depthView?: boolean;
  } = $props();
  let svg: SVGSVGElement;
  let drag = $state<{
    pointerId: number;
    boundary: RegionBoundary;
    start: number;
    target: SVGGElement;
    order: RegionBoundary[];
    origin: { x: number; y: number };
    candidates: RegionBoundary[];
    chosen: boolean;
    captureId: string;
  } | null>(null);
  const boundaries = $derived(onBegin && onPreview && onFinish ? regionBoundaries(layout) : []);
  // Moving a keyed SVG node in the DOM releases browser pointer capture. Keep
  // the complete handle order/topology stable until the gesture is finished.
  const renderedBoundaries = $derived(
    drag ? drag.order.map((initial) => boundaries.find((current) => current.id === initial.id) ?? initial) : boundaries
  );
  const regions = $derived([...layout.regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x));
  const padding = $derived(Math.max(layout.width, layout.height) * 0.075);
  const textSize = $derived(Math.max(layout.width, layout.height) * 0.027);

  function coordinate(event: PointerEvent, axis: 'x' | 'y'): number | null {
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())[axis];
  }
  function begin(event: PointerEvent, boundary: RegionBoundary) {
    if (event.button !== 0 || drag) return;
    const x = coordinate(event, 'x'),
      y = coordinate(event, 'y'),
      matrix = svg.getScreenCTM();
    if (x === null || y === null || !matrix) return;
    const origin = { x, y };
    const scaleX = Math.hypot(matrix.a, matrix.b),
      scaleY = Math.hypot(matrix.c, matrix.d);
    const radius = event.pointerType === 'touch' ? 22 : 8;
    const candidates = boundaries.filter((b) => {
      const axisScale = b.axis === 'x' ? scaleX : scaleY,
        crossScale = b.axis === 'x' ? scaleY : scaleX;
      const cross = b.axis === 'x' ? y : x;
      return (
        Math.abs(origin[b.axis] - b.position) * axisScale <= radius &&
        cross >= b.start - radius / crossScale &&
        cross <= b.end + radius / crossScale
      );
    });
    event.preventDefault();
    event.stopPropagation();
    const target = event.currentTarget as SVGGElement;
    target.focus();
    target.setPointerCapture(event.pointerId);
    const order = boundaries;
    drag = {
      pointerId: event.pointerId,
      boundary,
      start: origin[boundary.axis],
      target,
      order,
      origin,
      candidates,
      chosen: false,
      captureId: boundary.id
    };
    onBegin?.(boundary.id);
  }
  function preview(event: PointerEvent) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.chosen) {
      const x = coordinate(event, 'x'),
        y = coordinate(event, 'y'),
        matrix = svg.getScreenCTM();
      if (x === null || y === null || !matrix) return;
      const dx = Math.abs(x - drag.origin.x) * Math.hypot(matrix.a, matrix.b);
      const dy = Math.abs(y - drag.origin.y) * Math.hypot(matrix.c, matrix.d);
      if (Math.max(dx, dy) < 2) return;
      const axis = dx > dy ? 'x' : 'y';
      // Overlapping hit strips at a junction should follow the intended motion,
      // rather than whichever SVG line happened to be painted last.
      const matching = drag.candidates.filter((b) => b.axis === axis);
      const chosen =
        matching.find((b) => b.id === drag!.boundary.id) ??
        matching.sort((a, b) => {
          const cross = axis === 'x' ? drag!.origin.y : drag!.origin.x;
          return Math.abs((a.start + a.end) / 2 - cross) - Math.abs((b.start + b.end) / 2 - cross);
        })[0];
      if (chosen) {
        drag.boundary = chosen;
        drag.start = drag.origin[chosen.axis];
      }
      drag.chosen = true;
    }
    const position = coordinate(event, drag.boundary.axis);
    if (position !== null) onPreview?.(drag.boundary.id, position - drag.start);
  }
  function finish(cancel: boolean) {
    if (!drag) return;
    const previous = drag;
    drag = null;
    if (previous.target.hasPointerCapture(previous.pointerId))
      previous.target.releasePointerCapture(previous.pointerId);
    onFinish?.(cancel);
  }
  function keyboard(event: KeyboardEvent, boundary: RegionBoundary) {
    if (drag) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        finish(true);
      }
      return;
    }
    const positive = boundary.axis === 'x' ? 'ArrowRight' : 'ArrowDown';
    const negative = boundary.axis === 'x' ? 'ArrowLeft' : 'ArrowUp';
    if (![positive, negative, 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const delta =
      event.key === 'Home'
        ? boundary.minDelta
        : event.key === 'End'
          ? boundary.maxDelta
          : (event.key === positive ? 1 : -1) * (event.shiftKey ? 10 : 1);
    onBegin?.(boundary.id);
    onPreview?.(boundary.id, delta);
    onFinish?.(false);
  }
</script>

<svg
  bind:this={svg}
  class="regionCanvas"
  viewBox={`${-padding} ${-padding} ${layout.width + 2 * padding} ${layout.height + 2 * padding}`}
  role="group"
  aria-label="2D region layout"
>
  <text class="outerDimension" x={layout.width / 2} y={-padding * 0.4} font-size={textSize} text-anchor="middle">
    Width {layout.width.toFixed(2)} mm
  </text>
  <text
    class="outerDimension"
    transform={`translate(${-padding * 0.4},${layout.height / 2}) rotate(-90)`}
    font-size={textSize}
    text-anchor="middle"
  >
    {depthView ? 'Depth' : 'Height'}
    {layout.height.toFixed(2)} mm
  </text>
  <rect class="domain" width={layout.width} height={layout.height} />
  {#each layout.separators as separator (separator.id)}
    <rect class="separator" {...separator.rect} />
  {/each}
  {#each regions as region, index (region.id)}
    {@const r = region.rect}
    {@const useful = usefulRect(region)}
    {@const label = regionLabels[region.id] ?? `Region ${index + 1}`}
    {@const measure = `Useful ${useful.width.toFixed(1)} × ${useful.height.toFixed(1)} mm`}
    <g
      role="button"
      tabindex="0"
      aria-label={`Select ${label} in layout`}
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
        {label} · allocated {r.width.toFixed(2)} × {r.height.toFixed(2)} mm · useful {useful.width.toFixed(2)} × {useful.height.toFixed(
          2
        )} mm
      </title>
      <rect class="shell" {...r} />
      <rect class="interior" {...useful} />
      {#if r.width > textSize * Math.max(6, label.length * 0.6 + 1) && r.height > textSize * 4}
        <text x={r.x + r.width / 2} y={r.y + r.height / 2 - textSize * 0.4} font-size={textSize} text-anchor="middle">
          {label}
        </text>
        {#if r.width > textSize * 0.85 * measure.length * 0.55}
          <text
            class="innerDimension"
            x={r.x + r.width / 2}
            y={r.y + r.height / 2 + textSize * 1.15}
            font-size={textSize * 0.85}
            text-anchor="middle"
          >
            {measure}
          </text>
        {/if}
      {/if}
      {#if region.constraints.lockedUsefulWidth !== undefined || region.constraints.lockedUsefulHeight !== undefined}
        <text x={r.x + r.width / 2} y={r.y + textSize * 1.5} font-size={textSize} text-anchor="middle">🔒</text>
      {/if}
    </g>
  {/each}
  {#each renderedBoundaries as boundary, index (boundary.id)}
    <g
      class="boundary"
      class:vertical={boundary.axis === 'x'}
      class:dragging={drag?.boundary.id === boundary.id}
      class:inactive={!!drag && drag.boundary.id !== boundary.id && drag.captureId !== boundary.id}
      aria-hidden={!!drag && drag.boundary.id !== boundary.id && drag.captureId !== boundary.id}
      role="slider"
      tabindex={drag && drag.boundary.id !== boundary.id ? -1 : 0}
      aria-label={`${boundary.axis === 'x' ? 'Vertical' : 'Horizontal'} separator ${index + 1}`}
      aria-orientation={boundary.axis === 'x' ? 'horizontal' : 'vertical'}
      aria-valuenow={boundary.position}
      aria-valuemin={boundary.position + boundary.minDelta}
      aria-valuemax={boundary.position + boundary.maxDelta}
      aria-valuetext={`${boundary.position.toFixed(2)} mm`}
      aria-disabled={boundary.minDelta === boundary.maxDelta}
      onpointerdown={(event) => begin(event, boundary)}
      onpointermove={preview}
      onpointerup={(event) => {
        if (drag?.pointerId === event.pointerId) {
          preview(event);
          finish(false);
        }
      }}
      onpointercancel={(event) => {
        if (drag?.pointerId === event.pointerId) finish(true);
      }}
      onlostpointercapture={() => finish(true)}
      onkeydown={(event) => keyboard(event, boundary)}
    >
      <title>
        Drag to resize. Arrow keys move 1 mm, Shift moves 10 mm. Escape cancels. Locked useful dimensions limit
        movement.
      </title>
      <line
        class="boundaryLine"
        x1={boundary.axis === 'x' ? boundary.position : boundary.start}
        y1={boundary.axis === 'x' ? boundary.start : boundary.position}
        x2={boundary.axis === 'x' ? boundary.position : boundary.end}
        y2={boundary.axis === 'x' ? boundary.end : boundary.position}
      />
      <line
        class="boundaryHit"
        x1={boundary.axis === 'x' ? boundary.position : boundary.start}
        y1={boundary.axis === 'x' ? boundary.start : boundary.position}
        x2={boundary.axis === 'x' ? boundary.position : boundary.end}
        y2={boundary.axis === 'x' ? boundary.end : boundary.position}
      />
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
  .boundary {
    cursor: row-resize;
  }
  .boundary.vertical {
    cursor: col-resize;
  }
  .boundary.inactive {
    visibility: hidden;
    pointer-events: none;
  }
  .boundaryLine {
    stroke: var(--fgPrimary);
    opacity: 0.6;
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
    pointer-events: none;
  }
  .boundaryHit {
    stroke: transparent;
    stroke-width: 16;
    vector-effect: non-scaling-stroke;
    pointer-events: stroke;
    touch-action: none;
  }
  .boundary:focus-visible .boundaryLine,
  .boundary:hover .boundaryLine,
  .boundary.dragging .boundaryLine {
    stroke: var(--ui-accent, var(--fgPrimary));
    opacity: 1;
    stroke-width: 3;
  }
  .boundary:focus-visible {
    outline: none;
  }
  @media (pointer: coarse) {
    .boundaryHit {
      stroke-width: 44;
    }
  }
</style>
