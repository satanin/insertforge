<script lang="ts">
  import EditorSection from '../EditorSection.svelte';
  import QuantityInput from '../QuantityInput.svelte';
  import OuterCornerControls from './OuterCornerControls.svelte';
  import { Button, Input, InputCheckbox, FormControl, Spacer, Select, Link, IconButton, Icon, addToast } from '@tableslayer/ui';
  import { IconX, IconMenu } from '@tabler/icons-svelte';
  import type { CounterTray, CounterShapeCategory } from '$lib/types/project';
  import type { CounterTrayParams, EdgeOrientation } from '$lib/models/counterTray';
  import { getTrayDimensions } from '$lib/models/box';
  import { getCounterShapes, getProject, moveCounterContentToNewTray } from '$lib/stores/project.svelte';
  import { getCounterRequiredDimensions } from '$lib/utils/counterTrayBounds';
  import { fitCounterEdit, fitCounterStacksToProject, isCounterContentReduction } from '$lib/utils/counterStackHeight';
  import { DEFAULT_SHAPE_IDS } from '$lib/models/counterTray';

  interface Props {
    tray: CounterTray;
    trayLetter: string;
    onUpdateParams: (params: CounterTrayParams) => void;
    onUpdateTray?: (updates: Partial<CounterTray>) => void;
    actualHeight?: number;
    displayDimensions?: { width: number; depth: number; height: number } | null;
    allowedShapeCategory?: CounterShapeCategory;
    renderMode?: 'all' | 'settings' | 'counters';
  }

  let {
    tray,
    trayLetter,
    onUpdateParams,
    onUpdateTray,
    actualHeight,
    displayDimensions,
    allowedShapeCategory = 'counter',
    renderMode = 'all'
  }: Props = $props();

  // Drag and drop state
  let draggedIndex: number | null = $state(null);
  let draggedType: 'top' | 'edge' | null = $state(null);
  let dragOverIndex: number | null = $state(null);

  // Get shape options from project-level counterShapes
  let availableShapes = $derived(getCounterShapes().filter((s) => (s.category ?? 'counter') === allowedShapeCategory));
  let shapeOptions = $derived(availableShapes.map((s) => ({ id: s.id, name: s.name })));
  let smallestShapeId = $derived.by(
    () =>
      [...availableShapes].sort(
        (a, b) =>
          Math.max(a.width, a.length) * Math.min(a.width, a.length) -
          Math.max(b.width, b.length) * Math.min(b.width, b.length)
      )[0]?.id ?? DEFAULT_SHAPE_IDS.square
  );

  const orientationOptions: EdgeOrientation[] = ['lengthwise', 'crosswise'];
  let rejectedParams: CounterTrayParams | null = $state(null);
  let fitError = $state('');
  const loose = $derived(getProject().layers.some(l => l.looseTrays.some(t => t.id === tray.id)));
  const requiredDimensions = $derived(getCounterRequiredDimensions(tray.params, getCounterShapes()));
  const exteriorAxes = [
    { key: 'trayWidthOverride', label: 'Width', axis: 'width' },
    { key: 'trayDepthOverride', label: 'Depth', axis: 'depth' },
    { key: 'trayHeightOverride', label: 'Height', axis: 'height' }
  ] as const;
  function moveRejectedContent() {
    if (!rejectedParams) return;
    fitError = moveCounterContentToNewTray(tray.id, rejectedParams, undefined, notice => addToast({ data: { title: 'Token content applied', body: notice, type: 'info' } })) ?? '';
    if (!fitError) rejectedParams = null;
  }
  const stackHeightStatus = $derived.by(() => {
    try {
      const fitted = fitCounterStacksToProject(getProject(), tray.id, tray.params);
      return { message: fitted.warning && fitted.params === tray.params ? '' : fitted.message, error: '', warning: fitted.warning ? fitted.message : '' };
    }
    catch (error) { return { message: '', error: error instanceof Error ? error.message : 'Token stacks exceed the height limit.', warning: '' }; }
  });

  // Compute minimum tray width for display
  let minTrayWidth = $derived.by(() => {
    const paramsWithoutOverride = { ...tray.params, trayWidthOverride: 0 };
    return getTrayDimensions(paramsWithoutOverride, getCounterShapes()).width;
  });
  let trayWidthFits = $derived(
    tray.params.trayWidthOverride <= 0 || minTrayWidth <= tray.params.trayWidthOverride + 0.01
  );

  // Compute dimensions, using actualHeight if provided (when tray expands to match box height)
  // If displayDimensions is provided (with rotation applied), use those for display
  let dimensions = $derived.by(() => {
    if (displayDimensions) {
      return displayDimensions;
    }
    const baseDims = getTrayDimensions(tray.params, getCounterShapes());
    return {
      ...baseDims,
      height: actualHeight && actualHeight > baseDims.height ? actualHeight : baseDims.height
    };
  });

  // Get combined stack reference (top-loaded first, then edge-loaded)
  function getStackRef(type: 'top' | 'edge', index: number): string {
    const topCount = tray.params.topLoadedStacks.length;
    const stackNum = type === 'top' ? index + 1 : topCount + index + 1;
    return `${trayLetter}${stackNum}`;
  }

  function updateParam<K extends keyof CounterTrayParams>(key: K, value: CounterTrayParams[K]) {
    submitParams({ ...tray.params, [key]: value, ...(key === 'topStackOrder' ? { topRowSplit: undefined } : {}) });
  }

  function submitParams(nextParams: CounterTrayParams) {
    let heightNotice = '';
    try {
      const fitted = fitCounterEdit(getProject(), tray.id, tray.params, nextParams);
      nextParams = fitted.params;
      heightNotice = fitted.message;
    } catch (error) {
      rejectedParams = nextParams;
      fitError = error instanceof Error ? error.message : 'Cannot fit token stacks.';
      addToast({ data: { title: 'Token stacks do not fit', body: error instanceof Error ? error.message : 'Cannot fit token stacks.', type: 'danger' } });
      return;
    }
    if (nextParams.trayWidthOverride > 0 && !isCounterContentReduction(tray.params, nextParams)) {
      const currentMinWidth = getTrayDimensions({ ...tray.params, trayWidthOverride: 0 }, getCounterShapes()).width;
      const minWidth = getTrayDimensions({ ...nextParams, trayWidthOverride: 0 }, getCounterShapes()).width;
      const currentOverflow =
        tray.params.trayWidthOverride > 0 ? Math.max(currentMinWidth - tray.params.trayWidthOverride, 0) : 0;
      const nextOverflow = Math.max(minWidth - nextParams.trayWidthOverride, 0);
      const currentlyInvalid = currentOverflow > 0.01;
      const nextInvalid = nextOverflow > 0.01;
      const doesNotWorsenInvalidState = currentlyInvalid && nextInvalid && nextOverflow <= currentOverflow + 0.01;

      if (nextInvalid && !doesNotWorsenInvalidState) {
        addToast({
          data: {
            title: 'Tray does not fit',
            body: `This change would require at least ${minWidth.toFixed(1)}mm of tray width, but the tray is fixed to ${nextParams.trayWidthOverride.toFixed(1)}mm.`,
            type: 'danger'
          }
        });
        return;
      }
    }
    onUpdateParams(nextParams);
    rejectedParams = null;
    fitError = '';
    if (heightNotice) addToast({ data: { title: 'Token tray updated', body: heightNotice, type: 'info' } });
  }

  // Drag handlers
  function handleDragStart(e: DragEvent, index: number, type: 'top' | 'edge') {
    draggedIndex = index;
    draggedType = type;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', index.toString());
    }
  }

  function handleDragOver(e: DragEvent, index: number, type: 'top' | 'edge') {
    e.preventDefault();
    if (draggedType === type) {
      dragOverIndex = index;
    }
  }

  function handleDragEnd() {
    draggedIndex = null;
    draggedType = null;
    dragOverIndex = null;
  }

  function handleDrop(e: DragEvent, targetIndex: number, type: 'top' | 'edge') {
    e.preventDefault();
    if (draggedIndex === null || draggedType !== type) return;

    if (type === 'top') {
      const newStacks = [...tray.params.topLoadedStacks];
      const [removed] = newStacks.splice(draggedIndex, 1);
      newStacks.splice(targetIndex, 0, removed);
      submitParams({ ...tray.params, topLoadedStacks: newStacks });
    } else {
      const newStacks = [...tray.params.edgeLoadedStacks];
      const [removed] = newStacks.splice(draggedIndex, 1);
      newStacks.splice(targetIndex, 0, removed);
      submitParams({ ...tray.params, edgeLoadedStacks: newStacks });
    }

    handleDragEnd();
  }

  // Top-loaded stack handlers
  function updateTopLoadedStack(index: number, field: 'shape' | 'count' | 'label', value: string | number) {
    const newStacks = [...tray.params.topLoadedStacks];
    const current = newStacks[index];
    if (field === 'shape') {
      newStacks[index] = [value as string, current[1], current[2]];
    } else if (field === 'count') {
      newStacks[index] = [current[0], value as number, current[2]];
    } else {
      newStacks[index] = [current[0], current[1], (value as string) || undefined];
    }
    submitParams({ ...tray.params, topLoadedStacks: newStacks });
  }

  function addTopLoadedStack() {
    submitParams({
      ...tray.params,
      topLoadedStacks: [...tray.params.topLoadedStacks, [smallestShapeId, 10, undefined]]
    });
  }

  function removeTopLoadedStack(index: number) {
    const newStacks = tray.params.topLoadedStacks.filter((_, i) => i !== index);
    submitParams({ ...tray.params, topLoadedStacks: newStacks });
  }

  // Edge-loaded stack handlers
  function updateEdgeLoadedStack(
    index: number,
    field: 'shape' | 'count' | 'orientation' | 'label',
    value: string | number
  ) {
    const newStacks = [...tray.params.edgeLoadedStacks];
    const current = newStacks[index];
    if (field === 'shape') {
      newStacks[index] = [value as string, current[1], current[2], current[3]];
    } else if (field === 'count') {
      newStacks[index] = [current[0], value as number, current[2], current[3]];
    } else if (field === 'orientation') {
      newStacks[index] = [current[0], current[1], value as EdgeOrientation, current[3]];
    } else {
      newStacks[index] = [current[0], current[1], current[2], (value as string) || undefined];
    }
    submitParams({ ...tray.params, edgeLoadedStacks: newStacks });
  }

  function addEdgeLoadedStack() {
    submitParams({
      ...tray.params,
      edgeLoadedStacks: [...tray.params.edgeLoadedStacks, [smallestShapeId, 10, 'lengthwise', undefined]]
    });
  }

  function removeEdgeLoadedStack(index: number) {
    const newStacks = tray.params.edgeLoadedStacks.filter((_, i) => i !== index);
    submitParams({ ...tray.params, edgeLoadedStacks: newStacks });
  }
</script>

{#if rejectedParams}
  <div role="alert" class="section">
    <p>{fitError}</p>
    <div class="formGrid">
      <Button size="sm" onclick={() => { rejectedParams = null; fitError = ''; }}>Cancel change</Button>
      {#if loose}<Button size="sm" onclick={moveRejectedContent}>Split content into two trays</Button>{/if}
    </div>
  </div>
{/if}

{#if renderMode === 'all' || renderMode === 'counters'}
  <div class="panelFormSection">
    <!-- Top-Loaded Stacks -->
    <EditorSection title="Content · top-loaded stacks">
      <section class="section">
        <h3 class="sectionTitle">Top-Loaded Stacks</h3>
        <FormControl label="Stack order" name="topStackOrder">
          {#snippet input({ inputProps })}
            <Select {...inputProps} selected={[tray.params.topStackOrder ?? 'size']}
              options={[{ value: 'list', label: 'List order' }, { value: 'size', label: 'Optimise by size' }]}
              onSelectedChange={(selected) => updateParam('topStackOrder', selected[0] as 'list' | 'size')} />
          {/snippet}
        </FormControl>
        {#if stackHeightStatus.message}
          <Button size="sm" style="width: 100%;" onclick={() => submitParams(tray.params)}>Fit stacks to available space</Button>
        {/if}
        {#if stackHeightStatus.error}
          <p role="alert">{stackHeightStatus.error}</p>
          {#if loose && !rejectedParams}
            <Button size="sm" style="width: 100%;" onclick={() => { rejectedParams = tray.params; moveRejectedContent(); }}>Split content into two trays</Button>
          {/if}
        {/if}
        {#if stackHeightStatus.warning}<p class="warningText" role="alert">{stackHeightStatus.warning}</p>{/if}
        <Spacer size="0.5rem" />
        <div class="stackList">
          {#each tray.params.topLoadedStacks as stack, index (index)}
            <div
              class="stackRow {draggedIndex === index && draggedType === 'top'
                ? 'stackRow--dragging'
                : ''} {dragOverIndex === index && draggedType === 'top' && draggedIndex !== index
                ? 'stackRow--dragover'
                : ''}"
              role="listitem"
              ondragover={(e) => handleDragOver(e, index, 'top')}
              ondrop={(e) => handleDrop(e, index, 'top')}
            >
              <span
                class="dragHandle"
                title="Drag to reorder"
                draggable="true"
                ondragstart={(e) => handleDragStart(e, index, 'top')}
                ondragend={handleDragEnd}
                role="button"
                tabindex="0"
              >
                <Icon Icon={IconMenu} size="1rem" color="var(--fgMuted)" />
              </span>
              <div class="stackLabelInput">
                <span class="stackRef">{getStackRef('top', index)}</span>
                <Input
                  type="text"
                  placeholder="Label"
                  value={stack[2] ?? ''}
                  onchange={(e) => updateTopLoadedStack(index, 'label', e.currentTarget.value)}
                />
              </div>
              <div class="stackSelect">
                <Select
                  selected={[stack[0]]}
                  options={shapeOptions.map((s) => ({
                    value: s.id,
                    label: s.name
                  }))}
                  onSelectedChange={(selected) => updateTopLoadedStack(index, 'shape', selected[0])}
                />
              </div>
              <QuantityInput
                label={`Counters in stack ${index + 1}`}
                legacyStyle="width: 3.5rem;"
                value={stack[1]}
                onChange={(value) => updateTopLoadedStack(index, 'count', value)}
              />
              <IconButton
                variant="ghost"
                onclick={() => removeTopLoadedStack(index)}
                title="Remove stack"
                color="var(--fgMuted)"
              >
                <Icon Icon={IconX} color="var(--fgMuted)" />
              </IconButton>
            </div>
          {/each}
          <Spacer size="0.5rem" />
          <Link as="button" onclick={addTopLoadedStack}>Add top-loaded stack</Link>
        </div>
      </section>
    </EditorSection>

    <Spacer size="0.5rem" />

    <!-- Edge-Loaded Stacks -->
    <EditorSection title="Content · edge-loaded stacks">
      <section class="section">
        <h3 class="sectionTitle">Edge-Loaded Stacks</h3>
        <Spacer size="0.5rem" />
        <div class="stackList">
          {#each tray.params.edgeLoadedStacks as stack, index (index)}
            <div
              class="stackRow {draggedIndex === index && draggedType === 'edge'
                ? 'stackRow--dragging'
                : ''} {dragOverIndex === index && draggedType === 'edge' && draggedIndex !== index
                ? 'stackRow--dragover'
                : ''}"
              role="listitem"
              ondragover={(e) => handleDragOver(e, index, 'edge')}
              ondrop={(e) => handleDrop(e, index, 'edge')}
            >
              <span
                class="dragHandle"
                title="Drag to reorder"
                draggable="true"
                ondragstart={(e) => handleDragStart(e, index, 'edge')}
                ondragend={handleDragEnd}
                role="button"
                tabindex="0"
              >
                <Icon Icon={IconMenu} size="sm" color="var(--fgMuted)" />
              </span>
              <div class="stackLabelInput">
                <span class="stackRef">{getStackRef('edge', index)}</span>
                <Input
                  type="text"
                  placeholder="Label"
                  value={stack[3] ?? ''}
                  onchange={(e) => updateEdgeLoadedStack(index, 'label', e.currentTarget.value)}
                />
              </div>
              <div class="stackSelect">
                <Select
                  selected={[stack[0]]}
                  options={shapeOptions.map((s) => ({
                    value: s.id,
                    label: s.name
                  }))}
                  onSelectedChange={(selected) => updateEdgeLoadedStack(index, 'shape', selected[0])}
                />
              </div>
              <QuantityInput
                label={`Counters in stack ${index + 1}`}
                legacyStyle="width: 3rem;"
                value={stack[1]}
                onChange={(value) => updateEdgeLoadedStack(index, 'count', value)}
              />
              <div class="stackSelectSmall">
                <Select
                  selected={[stack[2] ?? 'lengthwise']}
                  options={orientationOptions.map((o) => ({ value: o, label: o.slice(0, 6) }))}
                  onSelectedChange={(selected) => updateEdgeLoadedStack(index, 'orientation', selected[0])}
                />
              </div>
              <IconButton onclick={() => removeEdgeLoadedStack(index)} title="Remove stack" variant="ghost">
                <Icon Icon={IconX} color="var(--fgMuted)" />
              </IconButton>
            </div>
          {/each}
          <Spacer size="0.5rem" />
          <Link as="button" onclick={addEdgeLoadedStack}>Add edge-loaded stack</Link>
        </div>
      </section>
    </EditorSection>
  </div>
{/if}

{#if renderMode === 'all' || renderMode === 'settings'}
  <div class="panelFormSection">
    <!-- Tray Settings -->
    <EditorSection title="Dimensions">
      <section class="section">
        <h3 class="sectionTitle">Exterior dimensions</h3>
        <Spacer size="0.5rem" />
        {#if !trayWidthFits}
          <p class="warningText">
            Current fixed width is too small for this content. Increase Width or move the excess to another token tray.
          </p>
          <Spacer size="0.5rem" />
        {/if}
        <div class="formGrid">
          {#each exteriorAxes as field (field.key)}
            <FormControl label="{field.label} (min: {requiredDimensions[field.axis].toFixed(1)})" name={field.key}>
              {#snippet input({ inputProps })}
                <Input {...inputProps} type="number" step="0.1" min="0" placeholder="Auto"
                  value={tray.params[field.key] || ''}
                  onchange={(e) => {
                    const input = e.currentTarget;
                    updateParam(field.key, input.value === '' ? 0 : input.valueAsNumber);
                    input.value = String(tray.params[field.key] || '');
                  }} />
              {/snippet}
              {#snippet end()}mm{/snippet}
            </FormControl>
          {/each}
        </div>
        {#if onUpdateTray && !(tray.params.trayHeightOverride && tray.params.trayHeightOverride > 0)}
          <Spacer size="1rem" />
          <InputCheckbox
            label="Auto-adjust height to layer"
            checked={tray.autoHeight ?? true}
            onchange={(e) => onUpdateTray({ autoHeight: e.currentTarget.checked })}
          />
        {/if}
      </section>
    </EditorSection>

    <EditorSection title="Manufacturing">
      <section class="section">
        <div class="sectionHeader">
          <h3 class="sectionTitle sectionTitle--featured">Tray Settings</h3>
          {#if dimensions}
            <span class="dimensionsInfo">
              {dimensions.width.toFixed(1)} × {dimensions.depth.toFixed(1)} × {dimensions.height.toFixed(1)} mm
            </span>
          {/if}
        </div>
        <Spacer size="0.5rem" />
        <div class="formGrid">
          <FormControl label="Clearance" name="clearance">
            {#snippet input({ inputProps })}
              <Input
                {...inputProps}
                type="number"
                step="0.1"
                value={tray.params.clearance}
                onchange={(e) => updateParam('clearance', parseFloat(e.currentTarget.value))}
              />
            {/snippet}
            {#snippet end()}mm{/snippet}
          </FormControl>
          <OuterCornerControls
            value={tray.params.outerCornerRadius}
            width={dimensions.width}
            depth={dimensions.depth}
            margin={tray.params.wallThickness}
            onchange={(value) => updateParam('outerCornerRadius', value)}
          />
          <FormControl label="Wall" name="wallThickness">
            {#snippet input({ inputProps })}
              <Input
                {...inputProps}
                type="number"
                step="0.1"
                value={tray.params.wallThickness}
                onchange={(e) => updateParam('wallThickness', parseFloat(e.currentTarget.value))}
              />
            {/snippet}
            {#snippet end()}mm{/snippet}
          </FormControl>
          <FormControl label="Inner wall" name="innerWallThickness">
            {#snippet input({ inputProps })}
              <Input
                {...inputProps}
                type="number"
                step="0.1"
                value={tray.params.innerWallThickness ?? tray.params.wallThickness}
                onchange={(e) => updateParam('innerWallThickness', parseFloat(e.currentTarget.value))}
              />
            {/snippet}
            {#snippet end()}mm{/snippet}
          </FormControl>
          <FormControl label="Floor" name="floorThickness">
            {#snippet input({ inputProps })}
              <Input
                {...inputProps}
                type="number"
                step="0.1"
                value={tray.params.floorThickness}
                onchange={(e) => updateParam('floorThickness', parseFloat(e.currentTarget.value))}
              />
            {/snippet}
            {#snippet end()}mm{/snippet}
          </FormControl>
          <FormControl label="Rim" name="rimHeight">
            {#snippet input({ inputProps })}
              <Input
                {...inputProps}
                type="number"
                step="0.1"
                value={tray.params.rimHeight}
                onchange={(e) => updateParam('rimHeight', parseFloat(e.currentTarget.value))}
              />
            {/snippet}
            {#snippet end()}mm{/snippet}
          </FormControl>
          <FormControl label="Cutout %" name="cutoutRatio">
            {#snippet input({ inputProps })}
              <Input
                {...inputProps}
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={tray.params.cutoutRatio}
                onchange={(e) => updateParam('cutoutRatio', parseFloat(e.currentTarget.value))}
              />
            {/snippet}
          </FormControl>
          <FormControl label="Cutout max" name="cutoutMax">
            {#snippet input({ inputProps })}
              <Input
                {...inputProps}
                type="number"
                step="1"
                value={tray.params.cutoutMax}
                onchange={(e) => updateParam('cutoutMax', parseFloat(e.currentTarget.value))}
              />
            {/snippet}
            {#snippet end()}mm{/snippet}
          </FormControl>
        </div>
      </section>
    </EditorSection>
  </div>
{/if}

<style>
  .panelFormSection {
    padding: 0 0.75rem;
  }

  .section {
    margin-bottom: 1rem;
  }

  .sectionHeader {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .sectionTitle {
    margin-bottom: 0.5rem;
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--fgMuted);
  }

  .warningText {
    margin: 0;
    color: #c9503c;
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .sectionHeader .sectionTitle {
    margin-bottom: 0;
  }

  .formGrid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }

  :global(.formGrid__spanTwo) {
    grid-column: span 2;
  }

  .stackList {
    display: flex;
    flex-direction: column;
  }

  .stackRow {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.25rem 0;
    border-radius: var(--radius-2);
    border: solid 1px transparent;
    position: relative;
  }

  .stackRow--dragging {
    opacity: 0.4;
    background: var(--contrastLow);
  }

  .stackRow--dragover::before {
    content: '';
    position: absolute;
    top: -2px;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--fgPrimary);
    border-radius: 1px;
  }

  .dragHandle {
    display: flex;
    cursor: grab;
    color: var(--fgMuted);
    width: 1rem;
    min-width: 1rem;
    min-height: 2rem;
    padding: 0.5rem;
  }

  .dragHandle:active {
    cursor: grabbing;
  }

  .stackRow:has(.dragHandle:hover) {
    border: dashed 1px var(--contrastLow);
    background: var(--contrastEmpty);
  }

  .dragHandle:hover {
    color: var(--fg);
  }

  .stackSelect {
    width: 7rem;
    flex-shrink: 0;
  }

  .stackSelectSmall {
    width: 6rem;
    flex-shrink: 0;
  }

  .stackLabelInput {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex: 1;
    min-width: 0;
  }

  .stackRef {
    font-family: var(--font-mono);
    font-size: 0.625rem;
    color: var(--fgMuted);
    width: 1.75rem;
    text-align: right;
    flex-shrink: 0;
  }

  .dimensionsInfo {
    font-size: 0.75rem;
    color: var(--fgMuted);
    margin: 0;
  }
</style>
