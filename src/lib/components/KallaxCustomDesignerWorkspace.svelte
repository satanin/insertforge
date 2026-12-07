<script lang="ts">
  import { onMount } from 'svelte';
  import { flushPendingSave } from '$lib/stores/saveManager';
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
  import { moveRegionBoundary, regionBoundaries, setRegionUsefulSize } from '$lib/layout/boundaries';
  import {
    parseCustomDesigner,
    childLevel,
    enterInterior,
    levelLayout,
    replaceLevelLayout,
    reflowInteriors,
    removeInterior,
    setIndividualOption,
    inheritIndividualOptions,
    defaultInteriorOptions,
    type ShellOptions,
    type DrawerOptions,
    resizeCustomDesigner,
    wallInsets,
    type KallaxCustomDesigner
  } from '$lib/models/kallaxCustomDesigner';
  import DimensionReadout from './DimensionReadout.svelte';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import RegionLayoutCanvas from './layout/RegionLayoutCanvas.svelte';
  import OptionOverrideField from './layout/OptionOverrideField.svelte';
  import LayoutLocationPreview from './layout/LayoutLocationPreview.svelte';

  onMount(() => {
    window.addEventListener('beforeunload', flushPendingSave);
    window.addEventListener('pagehide', flushPendingSave);
    return () => {
      window.removeEventListener('beforeunload', flushPendingSave);
      window.removeEventListener('pagehide', flushPendingSave);
    };
  });

  const project = $derived(getProject());
  const designer = $derived(project.customDesigner!);
  let previewSnapshot = $state<KallaxCustomDesigner | null>(null);
  let activeId = $state<string | null>(null);
  let dragBaseline = $state<KallaxCustomDesigner | null>(null);
  let draft = $state<KallaxCustomDesigner | null>(null);
  const visible = $derived(draft ?? designer);
  const activeLevel = $derived(visible.interiors?.levels.find((l) => l.id === activeId));
  const currentLayout = $derived(activeLevel?.layout ?? visible.layout);
  const itemName = $derived(
    activeLevel?.kind === 'compartments' ? 'Compartment' : activeLevel?.kind === 'drawers' ? 'Drawer' : 'Shell'
  );
  const depthView = $derived(activeLevel?.kind === 'compartments');
  const boundaries = $derived(regionBoundaries(currentLayout));
  const parentLevel = $derived(
    activeLevel?.parentLevelId ? visible.interiors?.levels.find((l) => l.id === activeLevel.parentLevelId) : undefined
  );
  $effect(() => {
    if (activeId && !designer.interiors?.levels.some((l) => l.id === activeId)) {
      activeId = null;
      selectedIds = [];
    }
  });
  let selectedIds = $state<string[]>([]);
  let multiple = $state(false);
  let error = $state('');
  let history = $state(createHistory(parseCustomDesigner(getProject().customDesigner)));
  const regions = $derived([...currentLayout.regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x));
  const regionLabels = $derived(
    Object.fromEntries(
      regions.map((r, index) => [r.id, `${activeLevel?.openIds.includes(r.id) ? 'Open space' : itemName} ${index + 1}`])
    )
  );
  const shellLevel = $derived(parentLevel ?? activeLevel);
  const contextTitle = $derived(
    activeLevel
      ? depthView && parentLevel
        ? `${levelTitle(parentLevel)} / ${levelTitle(activeLevel)} · Compartments`
        : `${levelTitle(activeLevel)} · Drawers`
      : 'Kallax opening · Shells'
  );
  const selected = $derived(selectedIds.length === 1 ? regions.find((r) => r.id === selectedIds[0]) : undefined);
  const useful = $derived(selected ? usefulRect(selected) : undefined);
  const individualFields = $derived(
    activeLevel?.kind === 'compartments'
      ? []
      : activeLevel
        ? [
            ['drawerWall', 'Drawer wall'],
            ['drawerFloor', 'Drawer floor'],
            ['clearance', 'Drawer clearance'],
            ['dividerThickness', 'Compartment divider']
          ]
        : [
            ['wallThickness', 'Shell wall'],
            ['shelfThickness', 'Shelf / partition']
          ]
  );
  const individual = $derived(
    selected
      ? activeLevel
        ? designer.overrides?.drawers.find((r) => r.levelId === activeId && r.regionId === selected.id)
        : designer.overrides?.shells.find((r) => r.regionId === selected.id)
      : undefined
  );
  const individualCount = $derived(individualFields.filter(([key]) => customValue(key) !== undefined).length);

  function select(id: string, add: boolean) {
    error = '';
    selectedIds = add
      ? selectedIds.includes(id)
        ? selectedIds.filter((value) => value !== id)
        : [...selectedIds, id]
      : [id];
  }
  function save(next: KallaxCustomDesigner, nextSelection = selectedIds) {
    if (JSON.stringify(next) === JSON.stringify(parseCustomDesigner(designer))) {
      error = '';
      return;
    }
    const message = setCustomDesigner(next);
    if (message) {
      error = message;
      return;
    }
    history = recordHistory(history, parseCustomDesigner(next));
    selectedIds = nextSelection.filter((id) => levelLayout(next, activeId)?.regions.some((r) => r.id === id));
    error = '';
  }
  function apply(
    result: LayoutResult,
    ids = selectedIds,
    source = designer,
    replaced?: { oldIds: string[]; newIds: string[] }
  ) {
    if (!result.ok) {
      error = result.issues[0].message;
      return;
    }
    try {
      const inherited = replaced
        ? inheritIndividualOptions(source, activeId, replaced.oldIds, replaced.newIds)
        : source;
      save(replaceLevelLayout(inherited, activeId, result.layout), ids);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid interior layout.';
    }
  }
  function split(axis: 'x' | 'y') {
    if (!selected) return;
    const firstId = crypto.randomUUID(),
      secondId = crypto.randomUUID();
    apply(
      splitRegion(currentLayout, {
        regionId: selected.id,
        axis,
        gap: 0,
        firstId,
        secondId,
        separatorId: crypto.randomUUID(),
        first: {
          constraints: {
            minUsefulWidth: selected.constraints.minUsefulWidth ?? 1,
            minUsefulHeight: selected.constraints.minUsefulHeight ?? 1
          }
        },
        second: {
          constraints: {
            minUsefulWidth: selected.constraints.minUsefulWidth ?? 1,
            minUsefulHeight: selected.constraints.minUsefulHeight ?? 1
          }
        }
      }),
      [firstId],
      activeLevel?.openIds.includes(selected.id)
        ? withOpenIds([...activeLevel.openIds.filter((id) => id !== selected.id), firstId, secondId])
        : designer,
      { oldIds: [selected.id], newIds: [firstId, secondId] }
    );
  }
  function merge() {
    const id = crypto.randomUUID();
    const openCount = selectedIds.filter((id) => activeLevel?.openIds.includes(id)).length;
    if (openCount && openCount !== selectedIds.length) {
      error = 'Merge drawers or open spaces separately. Change their type explicitly first.';
      return;
    }
    apply(
      mergeRegions(currentLayout, selectedIds, {
        id,
        insets: wallInsets(0),
        constraints: {
          minUsefulWidth: Math.max(
            ...regions.filter((r) => selectedIds.includes(r.id)).map((r) => r.constraints.minUsefulWidth ?? 1)
          ),
          minUsefulHeight: Math.max(
            ...regions.filter((r) => selectedIds.includes(r.id)).map((r) => r.constraints.minUsefulHeight ?? 1)
          )
        }
      }),
      [id],
      openCount ? withOpenIds([...activeLevel!.openIds.filter((id) => !selectedIds.includes(id)), id]) : designer,
      { oldIds: selectedIds, newIds: [id] }
    );
  }
  function lock(axis: 'width' | 'height', enabled: boolean) {
    if (!selected || !useful) return;
    apply(
      configureRegion(currentLayout, selected.id, {
        constraints:
          axis === 'width'
            ? { lockedUsefulWidth: enabled ? useful.width : undefined }
            : { lockedUsefulHeight: enabled ? useful.height : undefined }
      })
    );
  }
  function minimum(axis: 'width' | 'height', value: number) {
    if (!selected) return;
    apply(
      configureRegion(currentLayout, selected.id, {
        constraints: axis === 'width' ? { minUsefulWidth: value } : { minUsefulHeight: value }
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
      else if (field === 'depth') next = reflowInteriors({ ...designer, depth: value });
      else {
        const layout: Partition = {
          ...designer.layout,
          regions: designer.layout.regions.map((r) => ({ ...r, insets: wallInsets(value) }))
        };
        next = reflowInteriors({ ...designer, wallThickness: value, layout });
      }
      save(next);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid dimensions.';
    }
  }
  function restore(direction: 'undo' | 'redo') {
    const previousParent = activeLevel?.parentLevelId ?? null;
    const next = direction === 'undo' ? undoHistory(history) : redoHistory(history);
    const message = setCustomDesigner(next.present);
    if (message) {
      error = message;
      return;
    }
    history = next;
    if (activeId && !next.present.interiors?.levels.some((l) => l.id === activeId)) activeId = previousParent;
    selectedIds = selectedIds.filter((id) =>
      (next.present.interiors?.levels.find((l) => l.id === activeId)?.layout ?? next.present.layout).regions.some(
        (r) => r.id === id
      )
    );
    error = '';
  }
  function beginDrag() {
    dragBaseline = parseCustomDesigner(designer);
    draft = dragBaseline;
    error = '';
  }
  function previewDrag(boundaryId: string, delta: number) {
    if (!dragBaseline) return;
    const result = moveRegionBoundary(levelLayout(dragBaseline, activeId), boundaryId, delta, true);
    if (result.ok) {
      try {
        draft = replaceLevelLayout(dragBaseline, activeId, result.layout);
        error = '';
      } catch (e) {
        error = e instanceof Error ? e.message : 'Interior constraints prevent this move.';
      }
    } else error = result.issues[0].message;
  }
  function finishDrag(cancel: boolean) {
    const next = draft;
    const constraintError = error;
    draft = null;
    dragBaseline = null;
    if (!cancel && next) {
      save(next);
      if (constraintError) error = constraintError;
    } else error = '';
  }
  function resizeUseful(axis: 'x' | 'y', target: number) {
    if (selected) apply(setRegionUsefulSize(currentLayout, selected.id, axis, target));
  }
  function hasBoundary(axis: 'x' | 'y') {
    return (
      selected &&
      boundaries.some((b) => b.axis === axis && (b.beforeIds.includes(selected.id) || b.afterIds.includes(selected.id)))
    );
  }
  function navigate(id: string | null) {
    activeId = id;
    selectedIds = [];
    multiple = false;
    error = '';
  }
  function levelTitle(level: NonNullable<typeof activeLevel>) {
    const items = [...levelLayout(visible, level.parentLevelId).regions].sort(
      (a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x
    );
    return `${level.kind === 'drawers' ? 'Shell' : 'Drawer'} ${items.findIndex((r) => r.id === level.parentRegionId) + 1}`;
  }
  function enter() {
    if (!selected) return;
    try {
      const existing = childLevel(designer, activeId, selected.id),
        id = existing?.id ?? crypto.randomUUID();
      if (!existing) {
        const next = enterInterior(designer, activeId, selected.id, id);
        const message = setCustomDesigner(next);
        if (message) throw new Error(message);
        history = recordHistory(history, parseCustomDesigner(next));
      }
      navigate(id);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not open interior.';
    }
  }
  function removeSelectedInterior() {
    if (!selected) return;
    const child = childLevel(designer, activeId, selected.id);
    if (child) save(removeInterior(designer, child.id));
  }
  function interiorOption(key: keyof import('$lib/models/kallaxCustomDesigner').InteriorOptions, value: number) {
    try {
      save(
        reflowInteriors({
          ...designer,
          interiors: { ...designer.interiors!, options: { ...designer.interiors!.options, [key]: value } }
        })
      );
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid interior settings.';
    }
  }
  function openRegion(open: boolean) {
    if (!selected || !activeLevel) return;
    try {
      save(
        reflowInteriors({
          ...designer,
          interiors: {
            ...designer.interiors!,
            levels: designer.interiors!.levels.map((l) =>
              l.id === activeId
                ? { ...l, openIds: open ? [...l.openIds, selected.id] : l.openIds.filter((id) => id !== selected.id) }
                : l
            )
          }
        })
      );
    } catch (e) {
      error = e instanceof Error ? e.message : 'Remove the interior first.';
    }
  }
  function withOpenIds(openIds: string[]): KallaxCustomDesigner {
    return {
      ...designer,
      interiors: {
        ...designer.interiors!,
        levels: designer.interiors!.levels.map((l) => (l.id === activeId ? { ...l, openIds } : l))
      }
    };
  }
  function individualOption(key: string, value: number | undefined) {
    if (!selected) return;
    try {
      save(
        setIndividualOption(designer, activeId, selected.id, key as keyof ShellOptions | keyof DrawerOptions, value)
      );
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid individual setting.';
    }
  }
  function globalValue(key: string): number {
    return key === 'wallThickness'
      ? designer.wallThickness
      : (designer.interiors?.options ?? defaultInteriorOptions)[key as keyof typeof defaultInteriorOptions];
  }
  function customValue(key: string): number | undefined {
    return individual ? (individual as unknown as Record<string, number | undefined>)[key] : undefined;
  }
</script>

<section class="customDesigner" aria-label="Kallax Custom Designer workspace">
  <header>
    <div>
      <h1>Kallax Custom Designer</h1>
      <span class="scope">
        {previewSnapshot
          ? 'Basic assembly · 3D preview'
          : `${itemName} layout · ${depthView ? 'Top view · X / Y' : 'Front view · X / Z'}`}
      </span>
    </div>
    <div class="history" data-ui-actions>
      <button onclick={() => restore('undo')} disabled={!!previewSnapshot || !!dragBaseline || !history.past.length}>
        Undo
      </button>
      <button onclick={() => restore('redo')} disabled={!!previewSnapshot || !!dragBaseline || !history.future.length}>
        Redo
      </button>
    </div>
  </header>
  <nav class="breadcrumbs" aria-label="Designer view">
    <button aria-pressed={!previewSnapshot} onclick={() => (previewSnapshot = null)}>2D layout</button>
    <button
      aria-pressed={!!previewSnapshot}
      disabled={!!dragBaseline}
      onclick={() => (previewSnapshot = parseCustomDesigner(designer))}
    >
      Preview 3D
    </button>
  </nav>
  {#if previewSnapshot}
    {#await import('./layout/KallaxCustomPreview.svelte') then { default: Preview }}
      <Preview data={previewSnapshot} />
    {/await}
  {/if}
  <div class="editor" class:previewHidden={!!previewSnapshot}>
    <nav class="breadcrumbs" aria-label="Layout levels">
      <button disabled={!!dragBaseline} onclick={() => navigate(null)}>Kallax</button>
      {#if activeLevel}
        <span aria-hidden="true">›</span>
        <button disabled={!!dragBaseline} onclick={() => navigate(parentLevel?.id ?? activeLevel.id)}>
          {levelTitle(parentLevel ?? activeLevel)}
        </button>
        {#if depthView}<span aria-hidden="true">›</span>
          <button disabled={!!dragBaseline} onclick={() => navigate(activeLevel.id)}>
            {levelTitle(activeLevel)}
          </button>{/if}
      {/if}
    </nav>
    <div class="workspace">
      <div class="drawing">
        <div class="viewContext" aria-label="Current editing context">
          {#if shellLevel}<LayoutLocationPreview
              layout={visible.layout}
              shellId={shellLevel.parentRegionId}
              drawers={parentLevel?.layout}
              drawerId={activeLevel?.parentRegionId}
              label={contextTitle}
            />{/if}
          <div>
            <h2>{contextTitle}</h2>
            <span class="scope">{depthView ? 'Top view · width × depth' : 'Front view · width × height'}</span>
          </div>
        </div>
        <div class="canvasStage">
          <RegionLayoutCanvas
            layout={currentLayout}
            {selectedIds}
            {multiple}
            onSelect={select}
            onBegin={beginDrag}
            onPreview={previewDrag}
            onFinish={finishDrag}
            {regionLabels}
            {depthView}
          />
        </div>
        <div class="drawingLegend">
          <span>
            <i class="reservedSwatch"></i>
            Construction reserve
          </span>
          <span>
            <i class="usefulSwatch"></i>
            Useful space
          </span>
          <HelpTip label="About diagram regions">
            The border reserves walls and any applicable clearances. The labelled inner dimensions are useful space.
            Front views show width and height; compartment plans show width and depth. The small overview outlines the
            shell or drawer currently being edited. Select a region to read all its dimensions in the inspector.
          </HelpTip>
        </div>
        <output class="count">
          {#if activeLevel?.kind === 'drawers'}{regions.length - activeLevel.openIds.length} drawers · {activeLevel
              .openIds.length} open spaces{:else}{regions.length}
            {itemName.toLowerCase()}{regions.length === 1 ? '' : 's'}{/if} · {selectedIds.length} selected
        </output>
      </div>
      <aside class="panelContent" aria-label="Layout properties">
        <fieldset disabled={!!dragBaseline}>
          {#if designer.interiors}
            <details>
              <summary>Global interior options</summary>
              <div class="sectionBody">
                <HelpRow>
                  <span>2D construction reserves · mm</span>
                  <HelpTip label="About interior reserves">
                    Shelf walls are shared: each neighbouring region reserves half the thickness. Drawers reserve side
                    walls, floor and clearance, with an open top. Compartment depth subtracts one rear shell wall, two
                    clearances and two drawer walls from Common depth. Fronts, handles and their reserves are not
                    modelled yet. Changing a parent explicitly redistributes its interiors; incompatible useful locks
                    reject the change. These are editable 2D trial values, not a validated print interface.
                  </HelpTip>
                </HelpRow>
                {#each [['shelfThickness', 'Shelf / partition thickness'], ['drawerWall', 'Drawer wall'], ['drawerFloor', 'Drawer floor'], ['clearance', 'Drawer clearance per side'], ['dividerThickness', 'Compartment divider']] as [key, label]}
                  <label>
                    {label}
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={designer.interiors.options[key as keyof typeof designer.interiors.options]}
                      onchange={(event) => {
                        interiorOption(
                          key as keyof typeof designer.interiors.options,
                          event.currentTarget.valueAsNumber
                        );
                        event.currentTarget.value = String(
                          designer.interiors!.options[key as keyof typeof designer.interiors.options]
                        );
                      }}
                    />
                  </label>
                {/each}
              </div>
            </details>
          {/if}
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
            <summary>Global shell options</summary>
            <div class="sectionBody">
              <HelpRow>
                <span>Independent shell walls</span>
                <HelpTip label="About shell walls">
                  Each shell has its own exterior walls. Adjacent shells keep both walls. The initial 3.6 mm comes from
                  the current modular trial; it is not a validated manufacturing profile for this designer. The drawing
                  shows allocated and useful dimensions.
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
            <summary>{selected ? `Selected · ${regionLabels[selected.id]}` : 'Selected regions'}</summary>
            <div class="sectionBody">
              <HelpRow>
                <label class="check">
                  <input type="checkbox" bind:checked={multiple} />
                  Select multiple
                </label>
                <HelpTip label="About selecting regions">
                  Click a region or use its list button. Enable Select multiple to add or remove regions from the
                  selection. Shift-click also selects multiple regions. Merge is available when the selected regions
                  form a rectangle.
                </HelpTip>
              </HelpRow>
              <div class="regionList" aria-label={`${itemName} selection`}>
                {#each regions as region, index (region.id)}
                  <button aria-pressed={selectedIds.includes(region.id)} onclick={() => select(region.id, multiple)}>
                    {regionLabels[region.id]}
                  </button>
                {/each}
              </div>
              {#if selected && useful}
                {#if individualFields.length && !activeLevel?.openIds.includes(selected.id)}
                  <details class="individualDisclosure">
                    <summary>
                      <span class="disclosureTitle">Individual {activeLevel ? 'drawer' : 'shell'} options</span>
                      <span class="disclosureStatus">
                        {individualCount ? `${individualCount} custom` : 'All global'}
                      </span>
                    </summary>
                    <div class="sectionBody">
                      <HelpRow>
                        <span>Global or custom per parameter</span>
                        <HelpTip label="About individual options">
                          Enable a custom value only for the selected item. Other parameters keep following their global
                          values. Use global removes that exception. Changes are rejected if useful locks or interior
                          dimensions cannot fit. Depth always remains common. Splitting copies explicit exceptions;
                          merging different exceptions requires matching them or restoring global values first.
                        </HelpTip>
                      </HelpRow>
                      {#each individualFields as [key, label]}
                        <OptionOverrideField
                          {label}
                          globalValue={globalValue(key)}
                          customValue={customValue(key)}
                          min={key === 'clearance' ? 0 : 0.1}
                          onChange={(value) => individualOption(key, value)}
                        />
                      {/each}
                    </div>
                  </details>
                {/if}
                {#if activeLevel?.kind === 'drawers'}<label class="check">
                    <input
                      type="checkbox"
                      checked={activeLevel.openIds.includes(selected.id)}
                      onchange={(event) => {
                        openRegion(event.currentTarget.checked);
                        event.currentTarget.checked = activeLevel!.openIds.includes(selected!.id);
                      }}
                    />
                    Open space · no drawer
                  </label>{/if}
                {#if !depthView}
                  <div data-ui-actions class="actions">
                    <button disabled={activeLevel?.openIds.includes(selected.id)} onclick={enter}>
                      {activeLevel ? 'Edit compartments' : 'Edit drawers'}
                    </button>
                  </div>
                  {#if childLevel(designer, activeId, selected.id)}<div data-ui-actions class="actions">
                      <button onclick={removeSelectedInterior}>Remove interior layout</button>
                    </div>{/if}
                {/if}
                <div class="dimensionSummary">
                  <DimensionReadout
                    label={activeLevel ? 'Allocated width' : 'Outer width'}
                    size={[selected.rect.width]}
                  />
                  <DimensionReadout
                    label={depthView ? 'Allocated depth' : activeLevel ? 'Allocated height' : 'Outer height'}
                    size={[selected.rect.height]}
                  />
                </div>
                <HelpRow>
                  <span>Useful dimensions · mm</span>
                  <HelpTip label="About resizing regions">
                    Drag an internal separator or enter the useful inner size. Wall thickness is included in the
                    calculation. Exact sizes adjust the right or bottom edge first, otherwise the left or top edge when
                    it can fit. Connected neighbours share the adjustment. The opening never grows. Dimensions spanning
                    the whole current space are changed in its parent layout (Opening dimensions at Kallax level). An
                    impossible exact size is rejected; dragging stops at its valid limit.
                  </HelpTip>
                </HelpRow>
                <div class="fields">
                  <label>
                    Useful width
                    <input
                      type="number"
                      step="0.01"
                      min={selected.constraints.minUsefulWidth ?? 1}
                      value={Number(useful.width.toFixed(4))}
                      disabled={!hasBoundary('x') || selected.constraints.lockedUsefulWidth !== undefined}
                      onchange={(event) => {
                        resizeUseful('x', event.currentTarget.valueAsNumber);
                        event.currentTarget.value = String(Number((useful?.width ?? 0).toFixed(4)));
                      }}
                    />
                  </label>
                  <label>
                    Useful {depthView ? 'depth' : 'height'}
                    <input
                      type="number"
                      step="0.01"
                      min={selected.constraints.minUsefulHeight ?? 1}
                      value={Number(useful.height.toFixed(4))}
                      disabled={!hasBoundary('y') || selected.constraints.lockedUsefulHeight !== undefined}
                      onchange={(event) => {
                        resizeUseful('y', event.currentTarget.valueAsNumber);
                        event.currentTarget.value = String(Number((useful?.height ?? 0).toFixed(4)));
                      }}
                    />
                  </label>
                </div>
                <HelpRow>
                  <span>Minimum useful dimensions · mm</span>
                  <HelpTip label="About minimum useful dimensions">
                    Minimum sizes limit resizing without fixing the current size. A larger minimum is rejected if the
                    region cannot fit it. Splitting copies both minima to each new region; merging keeps the largest
                    minimum on each axis. Parent dimensions and wall changes must also respect these limits. Locks
                    additionally fix the current useful size.
                  </HelpTip>
                </HelpRow>
                <div class="fields">
                  <label>
                    Minimum useful width
                    <input
                      type="number"
                      step="0.1"
                      min="0.01"
                      value={selected.constraints.minUsefulWidth ?? 1}
                      onchange={(event) => {
                        minimum('width', event.currentTarget.valueAsNumber);
                        event.currentTarget.value = String(selected?.constraints.minUsefulWidth ?? 1);
                      }}
                    />
                  </label>
                  <label>
                    Minimum useful {depthView ? 'depth' : 'height'}
                    <input
                      type="number"
                      step="0.1"
                      min="0.01"
                      value={selected.constraints.minUsefulHeight ?? 1}
                      onchange={(event) => {
                        minimum('height', event.currentTarget.valueAsNumber);
                        event.currentTarget.value = String(selected?.constraints.minUsefulHeight ?? 1);
                      }}
                    />
                  </label>
                </div>
                <HelpRow>
                  <span>Lock useful dimensions</span>
                  <HelpTip label="About useful dimension locks">
                    A lock fixes the inner space, without growing the shell. Unlock a region before splitting or merging
                    it. Changes to opening size or wall thickness are rejected if they would alter a locked useful
                    dimension.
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
                    Lock {depthView ? 'depth' : 'height'}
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
        </fieldset>
      </aside>
    </div>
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
  .breadcrumbs {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--ui-gap, var(--size-2));
    padding: var(--ui-gap, var(--size-2)) var(--ui-space, var(--size-4));
    border-bottom: var(--borderThin);
  }
  .breadcrumbs button {
    width: auto;
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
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
  .editor {
    display: flex;
    flex: 1;
    min-height: 0;
    flex-direction: column;
  }
  .editor.previewHidden {
    display: none;
  }
  .drawing {
    display: flex;
    flex-direction: column;
    position: relative;
    min-width: 0;
    min-height: 0;
    padding: var(--ui-space, var(--size-4));
  }
  .viewContext {
    display: flex;
    align-items: center;
    gap: var(--ui-space, var(--size-4));
    flex: 0 0 auto;
  }
  .viewContext h2 {
    margin: 0 0 var(--ui-gap, var(--size-2));
    font-size: var(--ui-font, 1rem);
  }
  .canvasStage {
    flex: 1;
    min-height: 0;
  }
  .drawingLegend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--ui-space, var(--size-4));
    color: var(--fgMuted);
    font-size: var(--ui-meta, 1rem);
    padding-block: var(--ui-gap, var(--size-2));
  }
  .drawingLegend > span {
    display: flex;
    align-items: center;
    gap: var(--ui-gap, var(--size-2));
  }
  .drawingLegend i {
    display: inline-block;
    width: 1em;
    height: 1em;
    border: 1px solid var(--fgMuted);
  }
  .reservedSwatch {
    background: var(--contrastMedium);
  }
  .usefulSwatch {
    background: var(--contrastEmpty);
  }
  .count {
    display: block;
    flex: 0 0 auto;
  }
  aside {
    min-width: 0;
    overflow-y: auto;
    border-left: var(--borderThin);
    background: var(--contrastEmpty);
  }
  summary {
    display: flex;
    align-items: center;
    gap: var(--ui-gap, var(--size-2));
    list-style: none;
    padding: var(--ui-space, var(--size-4));
    border-bottom: var(--borderThin);
    cursor: pointer;
    font-weight: 600;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary::marker {
    content: '';
  }
  summary::before {
    content: '▸';
    flex: 0 0 1em;
    color: var(--fgPrimary);
    text-align: center;
  }
  details[open] > summary::before {
    content: '▾';
  }
  summary:focus-visible {
    outline: 3px solid var(--ui-accent, var(--fgPrimary));
    outline-offset: -3px;
  }
  .individualDisclosure {
    border: var(--borderThin);
    border-radius: var(--ui-radius, var(--radius-2));
    overflow: clip;
  }
  .customDesigner .individualDisclosure > summary {
    display: grid;
    grid-template-columns: 1em minmax(0, 1fr);
    row-gap: 0.25rem;
    background: var(--contrastLow);
  }
  .individualDisclosure > summary::before {
    grid-column: 1;
    grid-row: 1 / span 2;
  }
  .disclosureTitle,
  .disclosureStatus {
    grid-column: 2;
    min-width: 0;
  }
  .disclosureStatus {
    font-size: var(--ui-meta, 1rem);
    color: var(--fgMuted);
    font-weight: 400;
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
      height: auto;
      flex-shrink: 0;
    }
    .canvasStage {
      height: 55vh;
      flex: 0 0 55vh;
    }
    aside {
      overflow-y: visible;
      border-left: 0;
      border-top: var(--borderThin);
    }
  }
</style>
