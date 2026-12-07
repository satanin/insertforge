<script lang="ts">
  import { getProject, setCustomDesigner } from '$lib/stores/project.svelte';
  import {
    configureRegion,
    mergeRegions,
    splitRegion,
    usefulRect,
    type LayoutResult,
    type Partition
  } from '$lib/layout/partition';
  import { createHistory, recordHistory, redoHistory, undoHistory } from '$lib/layout/history';
  import {
    parseCustomDesigner,
    resizeCustomDesigner,
    wallInsets,
    type KallaxCustomDesigner
  } from '$lib/models/kallaxCustomDesigner';
  import DimensionReadout from './DimensionReadout.svelte';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import RegionLayoutCanvas from './layout/RegionLayoutCanvas.svelte';

  const project = $derived(getProject());
  const designer = $derived(project.customDesigner!);
  let selectedIds = $state<string[]>([]);
  let multiple = $state(false);
  let error = $state('');
  let history = $state(createHistory(parseCustomDesigner(getProject().customDesigner)));
  const regions = $derived([...designer.layout.regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x));
  const selected = $derived(selectedIds.length === 1 ? regions.find((r) => r.id === selectedIds[0]) : undefined);
  const useful = $derived(selected ? usefulRect(selected) : undefined);

  function select(id: string, add: boolean) {
    error = '';
    selectedIds = add
      ? selectedIds.includes(id)
        ? selectedIds.filter((value) => value !== id)
        : [...selectedIds, id]
      : [id];
  }
  function save(next: KallaxCustomDesigner, nextSelection = selectedIds) {
    const message = setCustomDesigner(next);
    if (message) {
      error = message;
      return;
    }
    history = recordHistory(history, parseCustomDesigner(next));
    selectedIds = nextSelection.filter((id) => next.layout.regions.some((r) => r.id === id));
    error = '';
  }
  function apply(result: LayoutResult, ids = selectedIds) {
    if (!result.ok) {
      error = result.issues[0].message;
      return;
    }
    save({ ...designer, layout: result.layout }, ids);
  }
  function split(axis: 'x' | 'y') {
    if (!selected) return;
    const firstId = crypto.randomUUID(),
      secondId = crypto.randomUUID();
    apply(
      splitRegion(designer.layout, {
        regionId: selected.id,
        axis,
        gap: 0,
        firstId,
        secondId,
        separatorId: crypto.randomUUID(),
        first: { constraints: { minUsefulWidth: 1, minUsefulHeight: 1 } },
        second: { constraints: { minUsefulWidth: 1, minUsefulHeight: 1 } }
      }),
      [firstId]
    );
  }
  function merge() {
    const id = crypto.randomUUID();
    apply(
      mergeRegions(designer.layout, selectedIds, {
        id,
        insets: wallInsets(designer.wallThickness),
        constraints: { minUsefulWidth: 1, minUsefulHeight: 1 }
      }),
      [id]
    );
  }
  function lock(axis: 'width' | 'height', enabled: boolean) {
    if (!selected || !useful) return;
    apply(
      configureRegion(designer.layout, selected.id, {
        constraints:
          axis === 'width'
            ? { lockedUsefulWidth: enabled ? useful.width : undefined }
            : { lockedUsefulHeight: enabled ? useful.height : undefined }
      })
    );
  }
  function settings(field: 'width' | 'height' | 'depth' | 'wallThickness', value: number) {
    try {
      let next = designer;
      if (field === 'width' || field === 'height')
        next = resizeCustomDesigner(
          designer,
          field === 'width' ? value : designer.layout.width,
          field === 'height' ? value : designer.layout.height
        );
      else if (field === 'depth') next = parseCustomDesigner({ ...designer, depth: value });
      else {
        const layout: Partition = {
          ...designer.layout,
          regions: designer.layout.regions.map((r) => ({ ...r, insets: wallInsets(value) }))
        };
        next = parseCustomDesigner({ ...designer, wallThickness: value, layout });
      }
      save(next);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid dimensions.';
    }
  }
  function restore(direction: 'undo' | 'redo') {
    const next = direction === 'undo' ? undoHistory(history) : redoHistory(history);
    const message = setCustomDesigner(next.present);
    if (message) {
      error = message;
      return;
    }
    history = next;
    selectedIds = selectedIds.filter((id) => next.present.layout.regions.some((r) => r.id === id));
    error = '';
  }
</script>

<section class="customDesigner" aria-label="Kallax Custom Designer workspace">
  <header>
    <div>
      <h1>Kallax Custom Designer</h1>
      <span class="scope">Kallax · Shell layout · Front view</span>
    </div>
    <div class="history" data-ui-actions>
      <button onclick={() => restore('undo')} disabled={!history.past.length}>Undo</button>
      <button onclick={() => restore('redo')} disabled={!history.future.length}>Redo</button>
    </div>
  </header>
  <div class="workspace">
    <div class="drawing">
      <RegionLayoutCanvas layout={designer.layout} {selectedIds} {multiple} onSelect={select} />
      <output class="count">
        {regions.length}
        {regions.length === 1 ? 'shell' : 'shells'} · {selectedIds.length} selected
      </output>
    </div>
    <aside class="panelContent" aria-label="Layout properties">
      <details open>
        <summary>Opening dimensions</summary>
        <div class="sectionBody">
          <HelpRow>
            <span>Available opening · mm</span>
            <HelpTip label="About opening dimensions">
              Starts from the shared nominal KALLAX reference. Enter your measured opening. Changing its size
              redistributes shell proportions; locked useful dimensions must still fit.
            </HelpTip>
          </HelpRow>
          <div class="fields">
            <label>
              Width
              <input
                aria-label="Opening width"
                type="number"
                min="1"
                max="10000"
                step="0.1"
                value={designer.layout.width}
                onchange={(event) => {
                  settings('width', event.currentTarget.valueAsNumber);
                  event.currentTarget.value = String(designer.layout.width);
                }}
              />
            </label>
            <label>
              Height
              <input
                aria-label="Opening height"
                type="number"
                min="1"
                max="10000"
                step="0.1"
                value={designer.layout.height}
                onchange={(event) => {
                  settings('height', event.currentTarget.valueAsNumber);
                  event.currentTarget.value = String(designer.layout.height);
                }}
              />
            </label>
          </div>
          <label>
            Common depth · mm
            <input
              type="number"
              min="1"
              max="10000"
              step="0.1"
              value={designer.depth}
              onchange={(event) => {
                settings('depth', event.currentTarget.valueAsNumber);
                event.currentTarget.value = String(designer.depth);
              }}
            />
          </label>
        </div>
      </details>
      <details open>
        <summary>Shell options</summary>
        <div class="sectionBody">
          <HelpRow>
            <span>Independent shell walls</span>
            <HelpTip label="About shell walls">
              Each shell has its own exterior walls. Adjacent shells keep both walls. The initial 3.6 mm comes from the
              current modular trial; it is not a validated manufacturing profile for this designer. The drawing shows
              allocated and useful dimensions.
            </HelpTip>
          </HelpRow>
          <label>
            Wall thickness · mm
            <input
              type="number"
              min="0.1"
              max="100"
              step="0.1"
              value={designer.wallThickness}
              onchange={(event) => {
                settings('wallThickness', event.currentTarget.valueAsNumber);
                event.currentTarget.value = String(designer.wallThickness);
              }}
            />
          </label>
        </div>
      </details>
      <details open>
        <summary>Selected regions</summary>
        <div class="sectionBody">
          <HelpRow>
            <label class="check">
              <input type="checkbox" bind:checked={multiple} />
              Select multiple
            </label>
            <HelpTip label="About selecting regions">
              Click a region or use its list button. Enable Select multiple to add or remove regions from the selection.
              Shift-click also selects multiple regions. Merge is available when the selected regions form a rectangle.
            </HelpTip>
          </HelpRow>
          <div class="regionList" aria-label="Shell selection">
            {#each regions as region, index (region.id)}
              <button aria-pressed={selectedIds.includes(region.id)} onclick={() => select(region.id, multiple)}>
                Shell {index + 1}
              </button>
            {/each}
          </div>
          {#if selected && useful}
            <div class="dimensionSummary">
              <DimensionReadout label="Outer width" size={[selected.rect.width]} />
              <DimensionReadout label="Outer height" size={[selected.rect.height]} />
              <DimensionReadout label="Useful width" size={[useful.width]} />
              <DimensionReadout label="Useful height" size={[useful.height]} />
            </div>
            <HelpRow>
              <span>Lock useful dimensions</span>
              <HelpTip label="About useful dimension locks">
                A lock fixes the inner space, without growing the shell. Unlock a region before splitting or merging it.
                Changes to opening size or wall thickness are rejected if they would alter a locked useful dimension.
              </HelpTip>
            </HelpRow>
            <div class="fields">
              <label class="check">
                <input
                  type="checkbox"
                  checked={selected.constraints.lockedUsefulWidth !== undefined}
                  onchange={(event) => lock('width', event.currentTarget.checked)}
                />
                Lock width
              </label>
              <label class="check">
                <input
                  type="checkbox"
                  checked={selected.constraints.lockedUsefulHeight !== undefined}
                  onchange={(event) => lock('height', event.currentTarget.checked)}
                />
                Lock height
              </label>
            </div>
          {/if}
          <div data-ui-actions class="actions">
            <button disabled={!selected} onclick={() => split('x')}>Split vertically</button>
            <button disabled={!selected} onclick={() => split('y')}>Split horizontally</button>
          </div>
          <div data-ui-actions class="actions">
            <button disabled={selectedIds.length < 2} onclick={merge}>Merge selected</button>
          </div>
          {#if error}<p role="alert">{error}</p>{/if}
        </div>
      </details>
    </aside>
  </div>
</section>

<style>
  .customDesigner {
    display: flex;
    flex: 1;
    width: 100%;
    min-width: 0;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    color: var(--fg);
    background: var(--bg);
    font-size: var(--ui-font, 1rem);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space, var(--size-4));
    padding: var(--ui-space, var(--size-4));
    border-bottom: var(--borderThin);
  }
  h1 {
    margin: 0 0 var(--ui-gap, var(--size-2));
    font-size: var(--ui-font, 1rem);
  }
  .scope,
  .count {
    color: var(--fgMuted);
    font-size: var(--ui-meta, var(--fontSize-1));
  }
  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(19rem, 1fr);
    min-height: 0;
    flex: 1;
  }
  .drawing {
    position: relative;
    min-width: 0;
    min-height: 0;
    padding: var(--ui-space, var(--size-4));
  }
  .count {
    position: absolute;
    bottom: var(--ui-gap, var(--size-2));
    left: var(--ui-space, var(--size-4));
  }
  aside {
    min-width: 0;
    overflow-y: auto;
    border-left: var(--borderThin);
    background: var(--contrastEmpty);
  }
  summary {
    padding: var(--ui-space, var(--size-4));
    border-bottom: var(--borderThin);
    cursor: pointer;
    font-weight: 600;
  }
  .sectionBody {
    display: grid;
    gap: var(--ui-space, var(--size-4));
    padding: var(--ui-space, var(--size-4));
  }
  .fields,
  .actions,
  .history,
  .regionList {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ui-gap, var(--size-2));
  }
  .actions:has(> button:only-child) {
    grid-template-columns: 1fr;
  }
  .customDesigner header .history {
    width: 12rem;
    min-width: 12rem;
    flex: 0 0 auto;
  }
  label {
    display: grid;
    gap: var(--ui-gap, var(--size-2));
    min-width: 0;
  }
  .check {
    display: flex;
    align-items: center;
    gap: var(--ui-gap, var(--size-2));
  }
  .check input[type='checkbox'] {
    appearance: auto;
    position: static;
    opacity: 1;
    width: 1rem;
    height: 1rem;
    margin: 0;
    flex: 0 0 auto;
  }
  input:not([type='checkbox']),
  button {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    min-height: var(--ui-control, 2.5rem);
    font: inherit;
    color: var(--fg);
    background: var(--inputBg);
    border: var(--borderThin);
    border-radius: var(--ui-radius, var(--radius-2));
    padding: var(--ui-gap, var(--size-2));
  }
  button {
    cursor: pointer;
  }
  button:hover:not(:disabled) {
    background: var(--contrastLow);
  }
  button[aria-pressed='true'] {
    border-color: var(--ui-accent, var(--fgPrimary));
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .dimensionSummary {
    display: grid;
    gap: var(--ui-gap, var(--size-2));
    padding: var(--ui-space, var(--size-4));
    background: var(--contrastLow);
    border-radius: var(--ui-radius, var(--radius-2));
  }
  [role='alert'] {
    margin: 0;
    color: var(--ui-danger, var(--fg));
  }
  @media (max-width: 768px) {
    .customDesigner {
      overflow-y: auto;
    }
    header {
      flex-wrap: wrap;
    }
    .workspace {
      display: flex;
      flex-direction: column;
      min-height: auto;
    }
    .drawing {
      height: 55vh;
      flex-shrink: 0;
    }
    aside {
      overflow-y: visible;
      border-left: 0;
      border-top: var(--borderThin);
    }
  }
</style>
