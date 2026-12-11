<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import { PaneGroup, Pane, PaneResizer } from 'paneforge';
  import { ConfirmActionButton } from '@tableslayer/ui';
  import { getProject, addShelfModule, canAddShelfModule, addShelfFrame, selectShelfModule, removeShelfModule, updateShelfModule as saveShelfModule, updateShelfPrintVolume, resetShelfDefaults, restoreShelfDrawerSystem, syncShelfFrames, setShelfDrawerCustomSetting as saveDrawerOverride } from '$lib/stores/project.svelte';
  import { layoutShelfOpening } from '$lib/models/shelfLayout';
  import { SHELF_DRAWER_COLUMNS, SHELF_DRAWER_ROWS, shelfDrawerFootprint } from '$lib/models/shelfDrawerNames';
  import { getProjectCardSizes } from '$lib/utils/projectCards';
  import { resolveShelfDrawer, createShelfPreview, hasShelfDividerSlots, mixedShelfDrawerRowParams, upperShelfDrawerParams, minimumShelfDrawerWallOverride, STANDARD_SHELF_DEPTH, DEFAULT_SHELF_DRAWER_COLOR, DEFAULT_SHELF_SHELL_COLOR, MAX_SHELF_DRAWER_WALL_OVERRIDE, type ShelfDrawerParams, type ShelfDrawerTierOptions, type ShelfPartId, type ShelfPreviewCote } from '$lib/models/shelfStorage';
  import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';
  import { exportShelfModule } from '$lib/utils/exportShelfModule';
  import { buildShelfProjectExport, planShelfProjectPlates, shelfProjectPreview } from '$lib/utils/exportShelfProject';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import { KALLAX_MODULAR_WORKSPACE_NAME, KALLAX_REFERENCE } from '$lib/models/shelfReference';
  import ShelfFitPreview from './ShelfFitPreview.svelte';
  import ShelfOpeningView from './ShelfOpeningView.svelte';
  import ShelfProjectOptions from './ShelfProjectOptions.svelte';
  import DimensionReadout from './DimensionReadout.svelte';
  import ShelfFrameEditor from './ShelfFrameEditor.svelte';
  import ShelfManufacturingEditor from './ShelfManufacturingEditor.svelte';
  import ShelfJointDesignPicker from './ShelfJointDesignPicker.svelte';
  import { createShelfManufacturing, defaultShelfManufacturing, getShelfPrintVolume, resolveShelfManufacturing, shelfPrintVolumeFields, shelfJointPreview, shelfManufacturingSets, shelfCardSpans, type ShelfManufacturingSettings } from '$lib/models/shelfManufacturing';
  import { createShelfFrame, resolveShelfFrame } from '$lib/models/shelfFrame';
  import type { BufferGeometry } from 'three';
  import './shelfControls.css';
  import jscad from '@jscad/modeling';

  let { isMobile = false, projectFiles }: { isMobile?: boolean; projectFiles?: Snippet } = $props();
  const project = $derived(getProject());
  const modules = $derived(project.shelfModules ?? []);
  const selected = $derived(modules.find(m => m.id === project.selectedShelfModuleId) ?? modules[0]);
  const cards = $derived(getProjectCardSizes(project));
  const resolved = $derived(selected?.type === 'card-drawer' ? resolveShelfDrawer(selected.params, cards) : null);
  const separateDrawers = $derived(selected?.type === 'card-drawer' && (resolved?.drawerUnits ?? 0) > 1
    && (selected.params.separateDrawerSettings ?? !!selected.params.upperDrawer));
  const lowRows = $derived(resolved?.mixedRows ?? [!!resolved?.compactPair, !!resolved?.compactPair]);

  function showSelectedModule() {
    openingView = false;
    shelfFit = false;
    showProjectPreview = false;
    print = false;
    jointPreview = false;
  }

  function inspectSelectedModule() {
    showSelectedModule();
    openSelectedModuleInspector();
  }

  function updateShelfModule(id: string, params: Partial<ShelfDrawerParams>, name?: string) {
    const error = saveShelfModule(id, params, name);
    if (!error && id === selected?.id) showSelectedModule();
    return error;
  }

  function setShelfDrawerCustomSetting(id: string, key: 'depth' | 'labelWindow', enabled: boolean) {
    saveDrawerOverride(id, key, enabled);
    if (id === selected?.id) showSelectedModule();
  }

  function focusEditedDrawer(upper: boolean) {
    if ((resolved?.drawerUnits ?? 0) <= 1) return;
    drawerFocus = upper ? (resolved?.mixedRows?.[0] ? 2 : 1) : 0;
    extraction = 70;
  }

  function setLowDrawerRow(row: 0 | 1, low: boolean) {
    if (selected?.type !== 'card-drawer') return;
    const next: [boolean, boolean] = [lowRows[0], lowRows[1]];
    next[row] = low;
    contentError = updateShelfModule(selected.id, {
      lowDrawers: next[0] && next[1], lowDrawerRows: next[0] === next[1] ? undefined : next,
      manufacturing: { ...defaultShelfManufacturing, ...selected.params.manufacturing, split: true }
    });
    if (!contentError) {
      drawerFocus = row === 0 ? 0 : next[0] ? 2 : 1;
      extraction = 70;
    }
  }

  function upperSnapshot(): ShelfDrawerTierOptions {
    if (selected?.type !== 'card-drawer' || !resolved) return {};
    const p = selected.params;
    return {
      fullHeightWalls: resolved.fullHeightWalls, centerDivider: resolved.centerDivider,
      interiorRows: p.interiorRows ?? (p.columns === 3 ? 3 : 2), labelWindow: resolved.labelWindow,
      labelWindows: resolved.labelWindows, wideHandle: resolved.wideHandle,
      drawerColor: p.drawerColor ?? DEFAULT_SHELF_DRAWER_COLOR, handleColor: p.handleColor ?? '#df9756',
      customWindow: selected.customSettings?.labelWindow === true,
      jointStyle: p.manufacturing?.jointStyle ?? defaultShelfManufacturing.jointStyle,
      drawerWallOverride: p.drawerWallOverride,
      fixedCardDividers: p.fixedCardDividers,
      slottedCardDividers: p.slottedCardDividers ?? p.fixedCardDividers ?? 0,
      slottedDividerSlots: hasShelfDividerSlots(p),
      slottedDividerLabels: p.slottedDividerLabels,
      looseCardDividers: p.looseCardDividers,
      ...p.upperDrawer
    };
  }

  function updateDrawerTier(editingUpper: boolean, options: ShelfDrawerTierOptions) {
    if (selected?.type !== 'card-drawer') return;
    const changes = !separateDrawers ? options
      : editingUpper ? { upperDrawer: { ...upperSnapshot(), ...options } }
      : { ...options, upperDrawer: upperSnapshot() };
    contentError = updateShelfModule(selected.id, changes);
    if (!contentError) focusEditedDrawer(editingUpper);
  }

  function setDrawerWallThickness(editingUpper: boolean, params: ShelfDrawerParams, value: number | undefined) {
    const candidate = { ...params, drawerWallOverride: value };
    const check = params.manufacturing?.split
      ? resolveShelfManufacturing(candidate, cards)
      : resolveShelfDrawer(candidate, cards);
    if (check.valid) updateDrawerTier(editingUpper, { drawerWallOverride: value });
    else contentError = check.errors.join(' ');
  }

  function setDrawerWindowOverride(editingUpper: boolean, enabled: boolean) {
    if (selected?.type !== 'card-drawer' || !project.shelfOptions) return;
    if (editingUpper) {
      updateDrawerTier(true, { customWindow: enabled, ...(!enabled ? { labelWindow: project.shelfOptions.labelWindow } : {}) });
      return;
    }
    if (separateDrawers) updateShelfModule(selected.id, { upperDrawer: upperSnapshot() });
    setShelfDrawerCustomSetting(selected.id, 'labelWindow', enabled);
    focusEditedDrawer(false);
  }

  function setDrawerJoint(editingUpper: boolean, jointStyle: NonNullable<ShelfManufacturingSettings['jointStyle']>) {
    if (selected?.type !== 'card-drawer') return;
    const current = selected.params;
    const drawer = resolved?.mixedRows ? mixedShelfDrawerRowParams(current, editingUpper ? 1 : 0)
      : editingUpper ? upperShelfDrawerParams(current) : current;
    const manufacturing = { ...defaultShelfManufacturing, ...drawer.manufacturing, jointStyle };
    const plan = resolveShelfManufacturing({ ...drawer, manufacturing }, cards);
    if (!plan.valid) {
      contentError = plan.errors.join(' ');
      return;
    }
    if (editingUpper) contentError = updateShelfModule(selected.id, {
      manufacturing: current.manufacturing ?? { ...defaultShelfManufacturing },
      upperDrawer: { ...upperSnapshot(), jointStyle }
    });
    else contentError = updateShelfModule(selected.id, { manufacturing,
      ...(separateDrawers ? { upperDrawer: upperSnapshot() } : {}) });
    if (!contentError) focusEditedDrawer(editingUpper);
  }
  const frameResolved = $derived(selected?.type === 'open-frame' ? resolveShelfFrame(selected.params) : null);
  const openingLayout = $derived(layoutShelfOpening(modules, cards));
  const placementIssue = $derived(openingLayout.unplaced.find(item => item.id === selected?.id));
  let contentError = $state('');
  let resetError = $state('');
  let resetModuleRevision = $state(0);
  function resetDrawerLength() {
    if (selected?.type !== 'card-drawer') return;
    setShelfDrawerCustomSetting(selected.id, 'depth', project.shelfOptions?.depth !== STANDARD_SHELF_DEPTH);
    updateShelfModule(selected.id, { depth: STANDARD_SHELF_DEPTH });
  }
  function changeContent(key: 'cardSizeId' | 'sleeve' | 'orientation', input: HTMLSelectElement) {
    if (selected?.type !== 'card-drawer') return;
    contentError = updateShelfModule(selected.id, { [key]: input.value });
    input.value = selected.params[key];
  }
  $effect(() => { selected?.id; contentError = ''; drawerFocus = undefined; });
  let extraction = $state(70);
  let drawerFocus = $state<number | undefined>(undefined);
  const visibleDrawerFocus = $derived(drawerFocus !== undefined && drawerFocus < (resolved?.drawerUnits ?? 0) && (resolved?.drawerUnits ?? 0) > 1 ? drawerFocus : undefined);
  let cardPreviewByModule = $state<Record<string, boolean>>({});
  const contents = $derived(selected
    ? cardPreviewByModule[selected.id] ?? resolved?.rows !== 2
    : false);
  let cutaway = $state(false);
  let stack = $state(false);
  let adjacent = $state(false);
  let print = $state(false);
  let shelfFit = $state(false);
  let openingView = $state(true);
  let removing = $state<string | null>(null);
  let frameSyncMessage = $state('');
  let busy = $state(false);
  let exportError = $state('');
  let projectExportMessage = $state('');
  let projectExportWarnings = $state<string[]>([]);
  const projectPrintSettings = $derived({ ...defaultShelfManufacturing, ...getShelfPrintVolume(project) });
  let printVolumeError = $state('');
  let showProjectPreview = $state(false);
  let platePreviewScope = $state<'module' | 'project'>('project');
  const projectPreview = $derived.by(() => {
    if (!showProjectPreview) return null;
    const previewProject = platePreviewScope === 'module' ? { ...project, shelfModules: selected ? [selected] : [] } : project;
    try { return { plan: planShelfProjectPlates(previewProject, projectPrintSettings), error: '' }; }
    catch (error) { return { plan: null, error: error instanceof Error ? error.message : 'Preview failed.' }; }
  });
  let unlockedModuleId = $state<string | null>(null);
  const systemEditing = $derived(!!selected && unlockedModuleId === selected.id);
  $effect(() => {
    const moduleId = selected?.id;
    untrack(() => { if (unlockedModuleId !== moduleId) unlockedModuleId = null; });
  });
  let printSetupOpen = $state(false);
  let projectOptionsOpen = $state(false);
  let selectedModuleOpen = $state(false);
  let previousModuleId: string | null | undefined;
  $effect(() => {
    const moduleId = selected?.id ?? null;
    if (previousModuleId !== undefined && moduleId && moduleId !== previousModuleId) {
      openSelectedModuleInspector();
    }
    previousModuleId = moduleId;
  });
  function openSelectedModuleInspector() {
    printSetupOpen = false;
    projectOptionsOpen = false;
    void revealInspectorSection('shelf-selected-module');
  }
  function selectModule(id: string) {
    if (id === selected?.id) openSelectedModuleInspector();
    selectShelfModule(id);
  }
  async function revealInspectorSection(id: string) {
    if (id === 'shelf-print-setup') printSetupOpen = true;
    if (id === 'shelf-project-options') projectOptionsOpen = true;
    if (id === 'shelf-selected-module') selectedModuleOpen = true;
    await tick();
    document.getElementById(id)?.querySelector('summary')?.scrollIntoView({ block: 'nearest' });
  }

  let cardsAndLabelOpen = $state(false);
  $effect(() => {
    if (selected?.id) cardsAndLabelOpen = false;
  });
  let geometry = $state<BufferGeometry | null>(null);
  let cotes = $state<ShelfPreviewCote[]>([]);
  let showDimensions = $state(false);
  const partCotes = $derived(showDimensions ? cotes : []);
  let manufacturingPart = $state('shell-1');
  let jointPreview = $state(false), jointSeparation = $state(25);
  const manufacturingModel = $derived.by(() => {
    if (selected?.type !== 'card-drawer' || !(selected.params.manufacturing || hasShelfDividerSlots(selected.params) || selected.params.looseCardDividers)) return null;
    try { return createShelfManufacturing(selected.params, cards); } catch { return null; }
  });
  const manufacturingItems = $derived(manufacturingModel ? shelfManufacturingSets(manufacturingModel) : []);
  const cardSpans = $derived(manufacturingModel && selected?.type === 'card-drawer'
    ? shelfCardSpans(manufacturingModel, selected.params.cardClearance) : undefined);
  const upperResolved = $derived(selected?.type === 'card-drawer' && separateDrawers && selected.params.upperDrawer
    ? resolveShelfDrawer(upperShelfDrawerParams(selected.params), cards) : null);
  const upperCardSpans = $derived(selected?.type === 'card-drawer' && upperResolved?.valid
    ? shelfCardSpans(resolveShelfManufacturing(upperShelfDrawerParams(selected.params), cards), selected.params.cardClearance)
    : undefined);
  const previewCapacity = $derived(resolved?.valid && cardSpans
    ? cardSpans.reduce((total, [start, end]) => total + Math.floor((end - start) / resolved.cardThickness), 0) * resolved.cardRows
      * (upperResolved ? 1 : resolved.drawerUnits)
      + (upperResolved && upperCardSpans ? upperCardSpans.reduce((total, [start, end]) =>
        total + Math.floor((end - start) / upperResolved.cardThickness), 0) * upperResolved.cardRows : 0)
    : resolved && upperResolved ? resolved.capacityPerRow * resolved.cardRows + upperResolved.capacity : resolved?.capacity);
  const assembledDrawer = $derived(manufacturingModel && selected?.type === 'card-drawer' && selected.params.manufacturing?.split
    ? jscad.geometries.geom3.create(manufacturingModel.assembly.filter(item => item.owner === 'drawer' && !item.upper)
      .flatMap(item => jscad.geometries.geom3.toPolygons(item.geometry))) : undefined);
  const assembledUpper = $derived(manufacturingModel?.distinctUpper && assembledDrawer
    ? jscad.geometries.geom3.create(manufacturingModel.assembly.filter(item => item.owner === 'drawer' && item.upper)
      .flatMap(item => jscad.geometries.geom3.toPolygons(item.geometry))) : undefined);
  const manufacturingItem = $derived(manufacturingItems.find(item => item.id === manufacturingPart) ?? manufacturingItems[0]);
  $effect(() => {
    const nextCotes: ShelfPreviewCote[] = [];
    const next = showProjectPreview && projectPreview?.plan
      ? jscadToBufferGeometry(shelfProjectPreview(projectPreview.plan, projectPrintSettings))
      : selected?.type === 'open-frame' && frameResolved?.valid
      ? jscadToBufferGeometry(createShelfFrame(selected.params, print))
      : selected?.type === 'card-drawer' && resolved?.valid
        ? jscadToBufferGeometry(print && manufacturingItem && manufacturingModel ? manufacturingItem.geometry
          : jointPreview && manufacturingModel ? shelfJointPreview(manufacturingModel, jointSeparation, nextCotes)
          : createShelfPreview(selected.params, cards, extraction, contents, { cutaway, stack, adjacent, print, focusDrawer: visibleDrawerFocus, cotes: nextCotes, assembledDrawer,
            assembledUpper, cardSpans, upperCardSpans })) : null;
    geometry = next;
    cotes = showProjectPreview ? [] : print && manufacturingItem ? manufacturingItem.pieces.map(piece => ({ part: piece.name, bounds: piece.bounds })) : nextCotes;
    return () => next?.dispose();
  });

  const manufacturing = [
    { key: 'shellThickness', label: 'Shell thickness', min: 1.2, max: 10 },
    { key: 'drawerFloor', label: 'Drawer floor', min: 0.8, max: 10 },
    { key: 'slidingClearance', label: 'Sliding clearance / side', min: 0.1, max: 3 },
    { key: 'cardClearance', label: 'Card clearance / side', min: 0.2, max: 10 }
  ] as const;
  function numeric(key: keyof ShelfDrawerParams, input: HTMLInputElement) {
    if (selected) updateShelfModule(selected.id, { [key]: input.valueAsNumber });
  }
  function transferBottomTracks() {
    if (selected?.type !== 'card-drawer' || !resolved?.bottomTracks) return;
    updateShelfModule(selected.id, { bottomTracks: false, drawerFloor: selected.params.drawerFloor + resolved.trackHeight });
  }
  async function download(part: ShelfPartId, format: 'stl' | '3mf') {
    if (!selected || busy || !resolved?.valid) return;
    busy = true;
    exportError = '';
    try { await exportShelfModule(selected, cards, part, format); }
    catch (e) { exportError = e instanceof Error ? e.message : 'Export failed.'; }
    finally { busy = false; }
  }
  async function downloadProject() {
    busy = true;
    exportError = '';
    projectExportMessage = '';
    projectExportWarnings = [];
    try {
      const result = await buildShelfProjectExport(project, projectPrintSettings);
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      projectExportMessage = `${result.plateCount} unique plates · ${result.printRuns} print runs. Repeat each plate as indicated by xN in its name.`;
      projectExportWarnings = result.warnings;
    } catch (error) {
      exportError = error instanceof Error ? error.message : 'Project export failed.';
    } finally { busy = false; }
  }
</script>

{#snippet advancedSystemSettings()}
  {#if selected?.type === 'card-drawer'}
    <details class="advancedSystemSettings" open={systemEditing}>
      <summary>Advanced system settings</summary>
      <section>
        <HelpRow><strong>System dimensions {systemEditing ? 'unlocked' : 'locked'}</strong><HelpTip label="About system compatibility">Allows changing labels, walls, clearances and structural sizing for this module. Card format, sleeve and orientation are content settings and preserve the existing system size. Structural edits may break compatibility with printed parts or frame snapshots. Selecting another module locks its settings.</HelpTip></HelpRow>
        <button onclick={() => unlockedModuleId = systemEditing ? null : selected.id}>{systemEditing ? 'Lock system dimensions' : 'Edit system dimensions'}</button>
        {#if systemEditing}<output class="printReview">Changes can affect compatibility with printed parts.</output>{/if}
      </section>
    </details>
  {/if}
{/snippet}

{#snippet moduleExportPanel()}
  <details>
    <summary>Module plates</summary>
    <section>
      <button disabled={busy || !selected} onclick={() => { openingView = false; platePreviewScope = 'module'; showProjectPreview = true; shelfFit = false; }}>Preview module plates</button>
      {#if platePreviewScope === 'module'}
        {#if projectPreview?.error}<p role="alert">{projectPreview.error}</p>{/if}
        {#each projectPreview?.plan?.warnings ?? [] as warning}<output class="printReview">{warning}</output>{/each}
      {/if}
    </section>
  </details>
{/snippet}

{#snippet projectExportPanel()}
  <details>
    <summary>Print plates</summary>
    <section>
      <div class="actions" data-ui-actions>
        <button disabled={busy || !modules.length} onclick={() => { openingView = false; platePreviewScope = 'project'; showProjectPreview = true; shelfFit = false; }}>Preview plates</button>
        <button class="shelfPrimary" disabled={busy || !modules.length} onclick={downloadProject}>{busy ? 'Preparing export…' : 'Download 3MF'}</button>
      </div>
      {#if platePreviewScope === 'project' && projectPreview?.error}<p role="alert">{projectPreview.error}</p>{/if}
      {#if projectPreview?.plan && platePreviewScope === 'project'}
        <details class="shelfNestedDisclosure"><summary>{projectPreview.plan.plates.length} unique plates · {projectPreview.plan.plates.reduce((total, plate) => total + (plate.quantity ?? 1), 0)} print runs</summary><section>
          <small>Print each plate as many times as its ×N label indicates.</small>
          {#each projectPreview.plan.plates as plate, index}<output>{index + 1}. {plate.name} · {plate.pieces.length} parts</output>{/each}
        </section></details>
        {#each projectPreview.plan.warnings as warning}<output class="printReview">{warning}</output>{/each}
      {/if}
      {#if projectExportMessage}<output>{projectExportMessage}</output>{/if}
      {#each projectExportWarnings as warning}<output class="printReview">{warning}</output>{/each}
      {#if exportError}<p role="alert">{exportError}</p>{/if}
    </section>
  </details>
{/snippet}

<PaneGroup direction={isMobile ? 'vertical' : 'horizontal'} class="shelfPanes">
  <Pane defaultSize={75} minSize={30}>
    <main class="shelfView">
      <nav class="viewNavigation" aria-label="Shelf workspace view">
        <button aria-pressed={openingView} onclick={() => { openingView = true; shelfFit = false; }}>KALLAX overview</button>
        <button aria-pressed={!openingView} disabled={!selected} title="Inspect selected module" onclick={inspectSelectedModule}>{selected?.name ?? 'Selected module'}</button>
      </nav>
      <div class="viewerBody">
      {#if openingView}
        <ShelfOpeningView onOpenModule={inspectSelectedModule} onSelectModule={selectModule} />
      {/if}
      <div class="moduleView" class:overviewHidden={openingView} inert={openingView}>
      <nav aria-label="Shelf modules" class="moduleList">
        <strong>Modules</strong>
        {#each modules as module (module.id)}
          <div class="moduleRow">
            <button class="moduleName" class:active={module.id === selected?.id} onclick={() => { removing = null; unlockedModuleId = null; selectModule(module.id); }}>{module.name}</button>
            <button aria-label={`Remove ${module.name}`} title={`Remove ${module.name}`} onclick={() => removing = module.id}>×</button>
          </div>
          {#if removing === module.id}
            <div class="removePrompt"><span>Remove {module.name}?</span><div>
              <button onclick={() => { shelfFit = false; removeShelfModule(module.id); removing = null; }}>Remove</button>
              <button onclick={() => removing = null}>Cancel</button>
            </div></div>
          {/if}
        {/each}
        {#each SHELF_DRAWER_ROWS as rows}
          {#each SHELF_DRAWER_COLUMNS as columns}
            <button disabled={!canAddShelfModule(columns, rows)} onclick={() => addShelfModule(columns, true, rows)}>+ Drawer {shelfDrawerFootprint(columns, rows)}</button>
          {/each}
        {/each}
        <button disabled={!modules.some(m => m.type === 'card-drawer' && m.params.stackingEnabled !== false)} onclick={() => { shelfFit = false; addShelfFrame(); }}>+ Add open frame</button>
        {#if selected?.type === 'card-drawer' && modules.some(m => m.type === 'open-frame')}
          <HelpRow><button disabled={!resolved?.valid || !resolved.stacking} onclick={() => { const count = syncShelfFrames(selected.id); frameSyncMessage = `${count} frame(s) updated from ${selected.name}`; }}>Update all frames</button><HelpTip label="About updating all frames">Copies this drawer's current cell pitch and depth to every open frame in this project. Keeps each frame's columns, rows, walls and name. Use after a deliberate revision of the system unit; saved frames never resize silently.</HelpTip></HelpRow>
        {/if}
        {#if frameSyncMessage}<small role="status">{frameSyncMessage}</small>{/if}
      </nav>
      {#if selected}
        <div class="modelCanvas" class:modelHidden={shelfFit}>
        {#await import('./TrayViewer.svelte') then { default: TrayViewer }}
          <TrayViewer {geometry} {partCotes} selectedTrayId={selected.id} gameContainerWidth={showProjectPreview && projectPreview?.plan ? Math.ceil(Math.sqrt(projectPreview.plan.plates.length)) * projectPrintSettings.bedWidth * 1.2 : Math.max(selected.params.depth * 1.8, (resolved?.height ?? 100) * 2, resolved && resolved.drawerUnits > 1 ? resolved.bodyWidth * 2 + 18 : 0)}
            gameContainerDepth={showProjectPreview && projectPreview?.plan ? Math.ceil(Math.sqrt(projectPreview.plan.plates.length)) * projectPrintSettings.bedDepth * 1.2 : selected.params.depth} selectionType="tray" hidePrintBed={true} />
        {/await}
        </div>
        <div class="previewControls">
          {#if showProjectPreview}
            <output>{platePreviewScope === 'module' ? `Module preview · ${selected.name}` : 'Complete project preview'} · {projectPreview?.plan?.plates.length ?? 0} unique plates</output>
            <button onclick={() => showProjectPreview = false}>Back to module</button>
          {:else}
          {#if cotes.length}
            <label><input type="checkbox" bind:checked={showDimensions} /> Dimensions</label>
          {/if}
          {#if selected.type === 'card-drawer' && resolved?.valid}
            {#if print && manufacturingItem}
              <output>{manufacturingItem.name} · {manufacturingItem.pieces.length} printable parts · {selected.params.depth} mm shell</output>
            {:else}
              <output>Depth · Shell {resolved.depth.toFixed(2)} mm · Drawer assembled {resolved.drawerDepth.toFixed(2)} mm without handle</output>
            {/if}
          {/if}
          {#if selected.type === 'card-drawer'}
          <button disabled={!resolved?.valid} onclick={() => shelfFit = true}>Check KALLAX fit</button>
          {/if}
          <label><input type="checkbox" bind:checked={print} /> Print orientation</label>
          {#if print && manufacturingModel}
            <select aria-label="Manufacturing part" value={manufacturingItem?.id} onchange={e => manufacturingPart = e.currentTarget.value}>
              {#each manufacturingItems as item}<option value={item.id}>{item.name}</option>{/each}
            </select>
          {/if}
          {#if selected.type === 'card-drawer'}
          {#if selected.params.manufacturing?.split && manufacturingModel && !print}
            <label><input type="checkbox" bind:checked={jointPreview} /> Preview depth joints</label>
            {#if jointPreview}<label>Joint separation <input aria-label="Joint separation" type="range" min="0" max="50" bind:value={jointSeparation} /> {jointSeparation} mm</label>{/if}
          {/if}
          {#if !jointPreview || !manufacturingModel}
          {#if !print && resolved && resolved.drawerUnits > 1}
            <label>Focus drawer <select value={visibleDrawerFocus ?? ''} onchange={event => {
              const value = event.currentTarget.value;
              drawerFocus = value === '' ? undefined : Number(value);
              if (value !== '') extraction = 70;
            }}>
              <option value="">All drawers</option>
              {#each resolved.drawerZOffsets as _, index}
                <option value={index}>Drawer {index + 1}{index === 0 ? ' (bottom)' : index === resolved.drawerUnits - 1 ? ' (top)' : ''}</option>
              {/each}
            </select></label>
          {/if}
          <HelpRow><label>Explode <input aria-label="Explode" type="range" min="0" max="100" bind:value={extraction} disabled={print} /> {extraction}%</label><HelpTip label="About disassembly preview">0–70% pulls out the drawers. A focused drawer also slides sideways near the end of its travel. 70–100% lifts the handles off. This is a preview only.</HelpTip></HelpRow>
          <label><input type="checkbox" checked={contents && !resolved?.compactPair && !resolved?.mixedRows} disabled={print || resolved?.compactPair || !!resolved?.mixedRows} onchange={event => {
            if (selected) cardPreviewByModule[selected.id] = event.currentTarget.checked;
          }} /> Preview cards</label>
          <label><input type="checkbox" bind:checked={cutaway} disabled={print} /> Cutaway shell</label>
          <label><input type="checkbox" bind:checked={stack} disabled={!resolved?.stacking || print} /> Preview stack</label>
          <label><input type="checkbox" bind:checked={adjacent} disabled={!resolved?.stacking || print} /> Preview adjacent</label>
          {/if}
          {/if}
          {/if}
        </div>
        {#if shelfFit && selected.type === 'card-drawer' && resolved?.valid}
          <ShelfFitPreview module={resolved} capacity={resolved.capacity} color={selected.params.handleColor ?? '#df9756'} initialMargin={selected.params.bottomTracks === false && selected.params.drawerFloor >= 2 ? 1.5 : 2} onclose={() => shelfFit = false} />
        {/if}
      {:else}
        <div class="emptyState"><h1>{KALLAX_MODULAR_WORKSPACE_NAME}</h1><button onclick={() => addShelfModule()}>Create first card drawer</button></div>
      {/if}
      </div>
      </div>
    </main>
  </Pane>
  <PaneResizer class="shelfResizer" />
  <Pane defaultSize={25} minSize={20}>
    <aside class="shelfEditor" aria-label="Shelf module editor">
      <header class="editorNavigation">
        <h2>{KALLAX_MODULAR_WORKSPACE_NAME}</h2>
        <div class="shelfReference">
          <HelpRow><small>Reference opening · {KALLAX_REFERENCE.width} × {openingLayout.openingHeight} × {KALLAX_REFERENCE.depth} mm</small><HelpTip label="About the KALLAX reference">Width × height × depth. The fitted preset needs at least 336.05 mm of clear height for three rows including the upper dovetail. Measure your own opening before printing. Module dimensions and exports use each piece's saved settings.</HelpTip></HelpRow>
        </div>
      </header>
      <nav class="inspectorShortcuts" aria-label="Inspector sections">
        <button aria-controls="shelf-print-setup" aria-expanded={printSetupOpen} onclick={() => revealInspectorSection('shelf-print-setup')}>Print</button>
        <button aria-controls="shelf-project-options" aria-expanded={projectOptionsOpen} onclick={() => revealInspectorSection('shelf-project-options')}>Project</button>
        <button disabled={!selected} aria-controls="shelf-selected-module" aria-expanded={selectedModuleOpen} onclick={() => revealInspectorSection('shelf-selected-module')}>Module</button>
      </nav>
      <details bind:open={printSetupOpen} class="shelfInspectorGroup" id="shelf-print-setup">
        <summary class="shelfGroupHeading">Print setup <span class="shelfScope">Entire project</span></summary>
        <section>
          <div class="fieldGrid">
            {#each shelfPrintVolumeFields as { key, label, min, max }}
              <label>{label} (mm)
                <input type="number" {min} {max} step="any" value={projectPrintSettings[key]} onchange={event => {
                  const input = event.currentTarget;
                  printVolumeError = updateShelfPrintVolume({ [key]: input.valueAsNumber });
                  if (printVolumeError) input.value = String(projectPrintSettings[key]);
                }} />
              </label>
            {/each}
          </div>
          {#if printVolumeError}<p role="alert">{printVolumeError}</p>{/if}
        </section>
      </details>
      <ShelfProjectOptions projectExport={projectExportPanel} {projectFiles} bind:open={projectOptionsOpen} />
      {#if selected}
      <details bind:open={selectedModuleOpen} class="shelfInspectorGroup" id="shelf-selected-module">
        <summary class="shelfGroupHeading shelfModuleHeading">Selected module <span class="shelfScope">{selected.type === 'card-drawer' ? shelfDrawerFootprint(selected.params.columns ?? 1, selected.params.rows ?? 1) : 'Open frame'}</span></summary>
      {#snippet resetModule()}
      <details><summary>Reset module</summary><section>
        {#key `${selected.id}:${resetModuleRevision}`}
          <ConfirmActionButton action={() => {
            resetError = resetShelfDefaults(selected.id);
            if (!resetError) {
              delete cardPreviewByModule[selected.id];
              drawerFocus = undefined;
              showSelectedModule();
            }
            resetModuleRevision += 1;
          }} actionButtonText="Reset module" portal=".appContainer">
            {#snippet trigger({ triggerProps })}
              <button type="button" {...triggerProps}>Reset module to default values</button>
            {/snippet}
            {#snippet actionMessage()}<p>Restore the selected module’s defaults and inherited project settings? Its name and footprint stay the same.</p>{/snippet}
          </ConfirmActionButton>
        {/key}
        {#if resetError}<p role="alert">{resetError}</p>{/if}
      </section></details>
      {/snippet}
      {#if selected?.type === 'open-frame'}
        <ShelfFrameEditor module={selected} onedit={showSelectedModule} />
        {@render moduleExportPanel()}
      {:else if selected?.type === 'card-drawer' && resolved}
        {#snippet drawerColours(editingUpper: boolean)}
          {@const drawerParams = resolved.mixedRows ? mixedShelfDrawerRowParams(selected.params, editingUpper ? 1 : 0)
            : editingUpper ? upperShelfDrawerParams(selected.params) : selected.params}
          <div class="fieldGrid">
            <label>Drawer colour <input type="color" value={drawerParams.drawerColor ?? DEFAULT_SHELF_DRAWER_COLOR} onchange={e => updateDrawerTier(editingUpper, { drawerColor: e.currentTarget.value })} /></label>
            <label>Handle colour <input type="color" value={drawerParams.handleColor ?? '#df9756'} onchange={e => updateDrawerTier(editingUpper, { handleColor: e.currentTarget.value })} /></label>
          </div>
        {/snippet}
        <section aria-label="Selected module configuration">
          <label>Name <input value={selected.name} onchange={e => updateShelfModule(selected.id, {}, e.currentTarget.value)} /></label>
            <label>Drawer configuration
              <select value={resolved.mixedRows ? '3' : String(resolved.drawerUnits)} onchange={e => {
                const units = Number(e.currentTarget.value);
                const stackedDrawers = units > 1;
                const isLowPair = stackedDrawers && (resolved.rows === 1 || units >= 3);
                contentError = updateShelfModule(selected.id, { stackedDrawers, lowDrawers: units === 4,
                  lowDrawerRows: units === 3 ? [true, false] : undefined,
                  ...(isLowPair ? { manufacturing: { ...defaultShelfManufacturing, ...selected.params.manufacturing, split: true } } : {}) });
                if (contentError) e.currentTarget.value = String(resolved.drawerUnits);
              }}>
                <option value="1">{resolved.rows === 2 ? 'One tall drawer' : 'One drawer'}</option>
                <option value="2">{resolved.rows === 2 ? 'Two drawers · shared shell' : 'Two low drawers · shared shell'}</option>
                {#if resolved.rows === 2}
                  <option value="3">One standard and two low drawers</option>
                  <option value="4">Four low drawers · shared shell</option>
                {/if}
              </select>
            </label>
          {#if resolved.rows === 2 && resolved.drawerUnits > 1}
            <div class="fieldGrid">
              {#each [0, 1] as index}
                {@const row = index as 0 | 1}
                <label>{row === 0 ? 'Lower row' : 'Upper row'}
                  <select value={lowRows[row] ? 'low' : 'standard'} onchange={e => setLowDrawerRow(row, e.currentTarget.value === 'low')}>
                    <option value="standard">One standard drawer</option>
                    <option value="low">Two low drawers</option>
                  </select>
                </label>
              {/each}
            </div>
          {/if}
          {#if resolved.compactPair}<HelpRow><span>{resolved.drawerUnits === 4 ? 'Four low drawers' : 'Two low drawers'}</span><HelpTip label="About low drawers">The upper drawer in each pair rests on the side rails. Support it as you pull it out. The prototype has no travel stop. The standard identification window is too tall for the low fronts.</HelpTip></HelpRow>{/if}
          <div class="shelfLengthField">
            <div class="shelfLengthHeader">
              <label for="module-drawer-length">Exterior depth (mm)</label>
              <button title={`Reset this drawer length to ${STANDARD_SHELF_DEPTH} mm`} disabled={selected.params.depth === STANDARD_SHELF_DEPTH && (project.shelfOptions?.depth !== STANDARD_SHELF_DEPTH || !selected.customSettings?.depth)} onclick={resetDrawerLength}>Default</button>
            </div>
            <input id="module-drawer-length" type="number" min="45" max="1000" step="1" disabled={!!project.shelfOptions && !selected.customSettings?.depth && selected.params.depth === project.shelfOptions.depth} value={selected.params.depth} onchange={e => numeric('depth', e.currentTarget)} />
          </div>
          {#if project.shelfOptions}
            <label class="checkField"><input type="checkbox" checked={selected.customSettings?.depth === true || selected.params.depth !== project.shelfOptions.depth} onchange={e => setShelfDrawerCustomSetting(selected.id, 'depth', e.currentTarget.checked)} /> Custom length for this drawer</label>
          {/if}
          {#snippet drawerOptions(editingUpper: boolean)}
            {@const drawerParams = resolved.mixedRows ? mixedShelfDrawerRowParams(selected.params, editingUpper ? 1 : 0)
              : editingUpper ? upperShelfDrawerParams(selected.params) : selected.params}
            {@const drawerResolved = editingUpper || resolved.mixedRows ? resolveShelfDrawer(drawerParams, cards) : resolved}
            {@const customWindow = (editingUpper ? selected.params.upperDrawer?.customWindow ?? selected.customSettings?.labelWindow : selected.customSettings?.labelWindow)
              || (drawerParams.labelWindow !== false) !== project.shelfOptions?.labelWindow}
            <div class="jointDesignField">
              <HelpRow><span>Drawer joint design</span><HelpTip label="About drawer joint design">Used when the drawer must split to fit the printer. Dovetail adds a fixed divider across the drawer. Keys only joins the sections with printed keys.</HelpTip></HelpRow>
              <ShelfJointDesignPicker value={drawerParams.manufacturing?.jointStyle ?? 'divider-dovetail'} onchange={style => setDrawerJoint(editingUpper, style)} />
            </div>
            {@const minimumWall = minimumShelfDrawerWallOverride(drawerParams.manufacturing?.jointStyle)}
            <label>Drawer wall thickness (mm)
              <input type="number" min={minimumWall} max={MAX_SHELF_DRAWER_WALL_OVERRIDE} step="0.1" value={drawerResolved.drawerWall} aria-describedby={minimumWall === 2 ? `lap-wall-minimum-${editingUpper ? 'upper' : 'lower'}` : undefined} onchange={event => {
                setDrawerWallThickness(editingUpper, drawerParams, event.currentTarget.valueAsNumber);
                if (contentError) event.currentTarget.value = String(drawerResolved.drawerWall);
              }} />
            </label>
            {#if minimumWall === 2}
              <small id={`lap-wall-minimum-${editingUpper ? 'upper' : 'lower'}`}>The key seats need at least 2 mm of wall thickness.</small>
            {/if}
            {#if drawerParams.drawerWallOverride !== undefined}
              <button onclick={() => setDrawerWallThickness(editingUpper, drawerParams, undefined)}>Use default wall thickness</button>
            {/if}
            {@const slottedCount = drawerParams.slottedCardDividers ?? drawerParams.fixedCardDividers ?? 0}
            {@const slotsEnabled = hasShelfDividerSlots(drawerParams)}
            <HelpRow><label class="checkField"><input type="checkbox" checked={slotsEnabled} onchange={event => {
              const enabled = event.currentTarget.checked;
              const plan = resolveShelfManufacturing({ ...drawerParams, slottedDividerSlots: enabled }, cards);
              if (!enabled || plan.valid) updateDrawerTier(editingUpper, { slottedDividerSlots: enabled });
              else {
                contentError = plan.errors.join(' ');
                event.currentTarget.checked = slotsEnabled;
              }
            }} /> Card divider slots</label><HelpTip label="About card divider slots">Adds notches to the drawer walls. Set the number of slotted dividers to zero to print just the drawer and add dividers later.</HelpTip></HelpRow>
            {#if slotsEnabled}
            <HelpRow><label><span>Slotted card dividers</span>
              <select value={slottedCount} onchange={event => {
                const count = Number(event.currentTarget.value);
                const plan = resolveShelfManufacturing({ ...drawerParams, slottedCardDividers: count }, cards);
                if (plan.valid) updateDrawerTier(editingUpper, { slottedDividerSlots: true, slottedCardDividers: count, fixedCardDividers: undefined });
                else {
                  contentError = plan.errors.join(' ');
                  event.currentTarget.value = String(slottedCount);
                }
              }}>
                {#each Array.from({ length: 13 }, (_, index) => index) as count}<option value={count}>{count}</option>{/each}
              </select>
            </label><HelpTip label="About slotted card dividers">Separate tabbed plates sit in 8 mm notches with rounded entries, cut through the top of the drawer walls every 10 mm. Their ears end inside the drawer footprint. Notches skip the front ramp and joining hardware.</HelpTip></HelpRow>
            {#each Array.from({ length: slottedCount }, (_, index) => index) as index}
              <label>Slotted divider {index + 1} label
                <input maxlength="24" value={drawerParams.slottedDividerLabels?.[index] ?? ''} onchange={event => {
                  const labels = Array.from({ length: slottedCount }, (_, i) => drawerParams.slottedDividerLabels?.[i] ?? '');
                  labels[index] = event.currentTarget.value;
                  updateDrawerTier(editingUpper, { slottedDividerLabels: labels });
                }} />
              </label>
            {/each}
            {/if}
            <HelpRow><label><span>Removable card dividers</span>
              <select value={drawerParams.looseCardDividers ?? 0} onchange={event => {
                updateDrawerTier(editingUpper, { looseCardDividers: Number(event.currentTarget.value) || undefined });
              }}>
                {#each Array.from({ length: 13 }, (_, index) => index) as count}<option value={count}>{count}</option>{/each}
              </select>
            </label><HelpTip label="About removable card dividers">Separate tabbed plates that sit between cards. Download them in Export parts or with the project plates.</HelpTip></HelpRow>
            {#if !drawerResolved.compactPair}
            <HelpRow><label><span>Drawer wall profile</span>
              <select value={drawerResolved?.fullHeightWalls ? 'full' : 'rebated'} onchange={event => updateDrawerTier(editingUpper, { fullHeightWalls: event.currentTarget.value === 'full' })}>
                <option value="rebated">Rebated sides · standard</option>
                <option value="full">Full-height walls</option>
              </select>
            </label><HelpTip label="About drawer wall profiles">Full-height sides and back reach the height of the front. The matching shell omits the internal guide lips. Print the matching shell and support the drawer as you pull it out.</HelpTip></HelpRow>
            {/if}
            {#if resolved.columns > 1}
              <HelpRow><label><span>Drawer interior</span><select value={String(drawerResolved?.compartments)} onchange={e => {
                const count = Number(e.currentTarget.value) as 1 | 2 | 3;
                const centerDivider = count > 1;
                if (resolved.rows === 1) cardPreviewByModule[selected.id] = centerDivider;
                updateDrawerTier(editingUpper, { centerDivider, interiorRows: count > 1 ? count as 2 | 3 : undefined,
                  labelWindows: (drawerResolved?.labelWindows ?? 1) > 1 ? count : 1 });
                if (contentError) e.currentTarget.value = String(drawerResolved?.compartments ?? 1);
              }}>
                <option value="1">Open · no longitudinal dividers</option>
                <option value="2">Two compartments · centre divider</option>
                {#if resolved.columns === 3}<option value="3">Three compartments · two dividers</option>{/if}
              </select></label><HelpTip label="About drawer interiors">Compartments have equal widths; their longitudinal dividers do not change the shell or the module's cells in the shelf. The Dovetail depth joint also creates a fixed transverse divider. Choose Keys only for an open joint.</HelpTip></HelpRow>
            {/if}
            {#if !drawerResolved.compactPair}
            {#if project.shelfOptions}
              <label class="checkField"><input type="checkbox" checked={customWindow} onchange={e => setDrawerWindowOverride(editingUpper, e.currentTarget.checked)} /> Custom window option for this drawer</label>
            {/if}
            <HelpRow><label class="checkField"><input type="checkbox" disabled={!!project.shelfOptions && !customWindow} checked={drawerParams?.labelWindow !== false} onchange={e => updateDrawerTier(editingUpper, { labelWindow: e.currentTarget.checked })} /> Identification window</label><HelpTip label="About window options">The closed front retains a short top-loading handle socket. Both options use the same handle and shell dimensions. Enable Custom window option to edit only this drawer. Changing the project window option replaces custom window choices on all drawers.</HelpTip></HelpRow>
            {/if}
            {#if resolved.columns > 1}
              {#if drawerResolved?.labelWindow && drawerResolved.centerDivider}
                <label>Identification windows<select value={String(drawerResolved.labelWindows)} onchange={e => updateDrawerTier(editingUpper, { labelWindows: Number(e.currentTarget.value) as 1 | 2 | 3 })}>
                  <option value="1">One central window</option><option value={String(drawerResolved.compartments)}>{drawerResolved.compartments === 3 ? 'Three' : 'Two'} windows · one per compartment</option>
                </select></label>
              {/if}
              <HelpRow><label><span>Handle width</span><select value={drawerResolved?.wideHandle ? 'wide' : 'standard'} onchange={e => updateDrawerTier(editingUpper, { wideHandle: e.currentTarget.value === 'wide' })}>
                <option value="standard">Standard</option><option value="wide">Wide · full drawer width</option>
              </select></label><HelpTip label="About wide handles">One continuous wider handle. Its front tongues follow the identification sockets; the rear leg and upper bridge remain continuous. Shell size is unchanged. Print the matching drawer and handle together when changing these options.</HelpTip></HelpRow>
            {/if}
          {/snippet}
          <HelpRow><label class="checkField"><input type="checkbox" checked={selected.params.openShellBack === true} onchange={e => updateShelfModule(selected.id, { openShellBack: e.currentTarget.checked || undefined })} /> Open shell back</label><HelpTip label="About shell back access">Leaves a rim to stop the drawer. Remove a drawer to reach through its shell. Check access and grip on an unloaded assembly first.</HelpTip></HelpRow>
          {#if resolved.drawerUnits > 1}
            <label class="checkField"><input type="checkbox" checked={separateDrawers} onchange={e => {
              const enabled = e.currentTarget.checked;
              contentError = updateShelfModule(selected.id, { separateDrawerSettings: enabled,
                ...(enabled ? { upperDrawer: upperSnapshot() } : {}) });
              if (contentError) e.currentTarget.checked = separateDrawers;
            }} /> {resolved.drawerUnits === 4 ? 'Customize lower and upper drawers in each pair' : 'Customize drawers separately'}</label>
          {/if}
          {#if separateDrawers}
            <details><summary>{resolved.mixedRows ? 'Lower row settings' : resolved.drawerUnits === 4 ? 'Lower drawer in each pair' : 'Lower drawer'}</summary><section>
              {@render drawerOptions(false)}
            </section></details>
            <details><summary>{resolved.mixedRows ? 'Upper row settings' : resolved.drawerUnits === 4 ? 'Upper drawer in each pair' : 'Upper drawer'}</summary><section>
              {@render drawerOptions(true)}
            </section></details>
          {:else}
            {@render drawerOptions(false)}
          {/if}
          {#if systemEditing}
          {#if resolved.labelWindow || upperResolved?.labelWindow}
            <div class="fieldGrid">
              <label>Bare label card width (mm)<input type="number" min="20" max="150" value={selected.params.labelWidth ?? 63} onchange={e => numeric('labelWidth', e.currentTarget)} /></label>
              <label>Bare label card height (mm)<input type="number" min="20" max="180" value={selected.params.labelHeight ?? 88} onchange={e => numeric('labelHeight', e.currentTarget)} /></label>
            </div>
            <HelpRow><span>Top-loading label behind handle</span><HelpTip label="About identification card">Remove the U handle upwards to change the label. Bare card dimensions gain 1.5 mm per edge for a sleeve, plus 0.3 mm sliding clearance per side. Slot depth reserves at least the project's Premium thickness (minimum 0.8 mm), plus 0.6 mm clearance. Front lips and solid back are at least 2.4 mm each. Check your sleeve's actual footprint; adjust the card dimensions if needed. The slot remains open at the top for printing.</HelpTip></HelpRow>
          {/if}
          {/if}
          {#if placementIssue}
            <output class="printReview">This module is outside the opening: {placementIssue.reason}</output>
            {#if placementIssue.reason.includes('cell pitch') || placementIssue.reason.includes('reference')}<button onclick={() => {
              contentError = restoreShelfDrawerSystem(selected.id);
              if (!contentError) showSelectedModule();
            }}>Restore project system size</button>{/if}
          {/if}
          {#if contentError}<p role="alert">{contentError}</p>{/if}
        </section>
        <details><summary>Module colours</summary><section>
            <label>Shell colour <input type="color" value={selected.params.shellColor ?? DEFAULT_SHELF_SHELL_COLOR} onchange={e => updateShelfModule(selected.id, { shellColor: e.currentTarget.value })} /></label>
            {#if separateDrawers}<strong>{resolved.mixedRows ? 'Lower row' : 'Lower drawer'}</strong>{/if}
            {@render drawerColours(false)}
            {#if separateDrawers}
              <strong>{resolved.mixedRows ? 'Upper row' : 'Upper drawer'}</strong>
              {@render drawerColours(true)}
            {/if}
        </section></details>
        <details open={systemEditing}><summary>Dimensions</summary><section>
          {#if systemEditing}
          <HelpRow><button onclick={() => updateShelfModule(selected.id, { shellThickness: 2, roofThickness: 2, socketWebThickness: 1.2, handleClearance: 0.25, handleRetention: false, drawerFloor: 1.2, bottomTracks: true, drawerWall: 2, slidingClearance: 0.5, cardClearance: 1, headroom: 1 })}>Compact for Kallax</button><HelpTip label="About compact preset">Restores the earlier compact trial: shell skin/roof 2 mm, socket backing 1.2 mm, handle clearance 0.25 mm without clip, drawer floor 1.2 mm, drawer walls 2 mm, sliding clearance 0.5 mm, card clearance 1 mm and headroom 1 mm. Bottom/left keep at least 3.8 mm for the tested dovetail sockets. The 8 mm handle leaves the entire Premium label clear. Changes module pitch; existing printed shells and frame snapshots use the previous dimensions. This is a trial configuration, not a load rating.</HelpTip></HelpRow>
          {/if}
          {#if systemEditing}<label>Headroom (mm)<input type="number" min="0" max="40" step="1" value={selected.params.headroom} onchange={e => numeric('headroom', e.currentTarget)} /></label>{/if}
          {#if resolved.valid}
            <div class="dimensionSummary">
              <DimensionReadout label="Shell" size={[resolved.width, resolved.depth, resolved.height]} />
              <DimensionReadout label="Drawer" size={[resolved.drawerWidth, resolved.drawerDepth, resolved.drawerHeight]} />
              {#if resolved.columns === 3 && !resolved.centerDivider}<DimensionReadout label="Open interior width" size={[resolved.drawerWidth - 2 * resolved.drawerWall]} />{/if}
              {#if resolved.columns === 3 && resolved.centerDivider}<DimensionReadout label="Clear width per compartment" size={[resolved.availableCardWidth + 2 * selected.params.cardClearance]} />{/if}
              <DimensionReadout label="System cell · width × height" size={[resolved.cellWidth, resolved.cellHeight]} />
              {#if resolved.rows > 1}<DimensionReadout label="Cells occupied · width × height" value={`${resolved.columns} × ${resolved.rows}`} />{/if}
              <HelpRow><small>Width × depth × height</small><HelpTip label="About dimensions">System cell is the spacing between neighbouring positions in the shelf grid. Double and triple drawers occupy two and three cells horizontally. The drawer dimensions are for the assembled body without its handle. The total depth with the handle is {(resolved.depth + resolved.handleProjection).toFixed(2)} mm.</HelpTip></HelpRow>
            </div>
            <div class="dimensionSummary">
              {#if resolved.compactPair}
                <DimensionReadout label="Low drawer interior · width × height" size={[resolved.drawerWidth - 2 * resolved.drawerWall, resolved.sideHeight - selected.params.drawerFloor]} />
              {:else}
                <DimensionReadout label="Available per row · width × height" size={[resolved.availableCardWidth, resolved.availableCardHeight]} />
              {/if}
              {#if resolved.labelWindow}
                <DimensionReadout label="Premium label allowance" size={[resolved.labelWidth, resolved.labelHeight, resolved.premiumThickness]} />
                <DimensionReadout label="Label slot depth" size={[resolved.labelSlotDepth]} />
              {/if}
            </div>
          {/if}
        </section></details>
        {#if !resolved.compactPair && !resolved.mixedRows}<details bind:open={cardsAndLabelOpen}><summary>Preview options</summary><section>
          <HelpRow><label><span>Card format</span><select value={selected.params.cardSizeId} onchange={e => changeContent('cardSizeId', e.currentTarget)}>
            {#each project.cardSizes as card}<option value={card.id}>{card.name} · {card.width} × {card.length} mm</option>{/each}
          </select></label><HelpTip label="About drawer content sizing">Card format, sleeve and orientation change the contents while keeping the shell, drawer envelope and mating rails unchanged. A format that exceeds the available space is rejected. Smaller cards leave spare space; no reducing inserts are added automatically.</HelpTip></HelpRow>
          <label>Orientation <select value={selected.params.orientation} onchange={e => changeContent('orientation', e.currentTarget)}>
            <option value="vertical">Portrait</option><option value="horizontal">Landscape</option>
          </select></label>
          <div class="fieldGrid sleeveCapacity">
            <HelpRow><label><span>Sleeve</span><select value={selected.params.sleeve} onchange={e => changeContent('sleeve', e.currentTarget)}>
                <option value="none">None</option><option value="normal">Normal</option><option value="premium">Premium</option>
              </select></label><HelpTip label="About sleeve capacity">Only changes the card thickness used to estimate how many cards fit. Card width, height, drawer dimensions and connections stay the same. Identification-label allowances are separate.</HelpTip></HelpRow>
            <div class="capacityReadout">
              <span id="shelf-card-capacity-label">Estimated capacity</span>
              <output aria-labelledby="shelf-card-capacity-label" aria-live="polite"><strong>{resolved.valid ? previewCapacity : '—'}</strong> cards</output>
            </div>
          </div>
        </section></details>{/if}
        {#if !resolved.valid}<section role="alert">{#each resolved.errors as error}<p>{error}</p>{/each}</section>{/if}
        {@render advancedSystemSettings()}
        <ShelfManufacturingEditor module={selected} {cards} mode="joints" onedit={showSelectedModule} />
        <details open={systemEditing}><summary>Construction details</summary><section>
          {#if systemEditing}
          <div class="fieldGrid">
            {#each manufacturing as field}
              <label>{field.label} (mm)<input type="number" min={field.min} max={field.max} step="0.1" value={selected.params[field.key]} onchange={e => numeric(field.key, e.currentTarget)} /></label>
            {/each}
            <label>Roof thickness (mm)<input type="number" min="1.2" max="10" step="0.1" value={selected.params.roofThickness ?? selected.params.shellThickness} onchange={e => numeric('roofThickness', e.currentTarget)} /></label>
            <label>Socket backing (mm)<input type="number" min="1" max="3" step="0.1" value={selected.params.socketWebThickness ?? 1.2} onchange={e => numeric('socketWebThickness', e.currentTarget)} /></label>
            <label>Handle clearance / face (mm)<input type="number" min="0.08" max="0.5" step="0.01" value={selected.params.handleClearance ?? 0.25} onchange={e => numeric('handleClearance', e.currentTarget)} /></label>
          </div>
          <label class="checkField"><input type="checkbox" checked={selected.params.handleRetention === true} onchange={e => updateShelfModule(selected.id, { handleRetention: e.currentTarget.checked })} /> Printed handle retention clip</label>
          <HelpRow><button onclick={() => updateShelfModule(selected.id, { shellThickness: 3.6, roofThickness: 3.6, socketWebThickness: 1, handleClearance: 0.12, handleRetention: true, drawerFloor: 2, bottomTracks: false, drawerWall: 2, slidingClearance: 0.5, cardClearance: 1, headroom: 1 })}>Trial 3.6 + handle fit</button><HelpTip label="About reinforced trial">Trial walls/roof: 3.6 mm, minimum socket backing: 1 mm. Drawer floor and side walls 2 mm, without bottom tracks. Floor thickening from 1.7 to 2 mm adds 0.3 mm to shell height while preserving useful space and clearances; update frame snapshots explicitly. Handle clearance 0.12 mm per face with rear retention clip. Shelf preview starts at 1.5 mm margin per face for this trial. Flat-floor sliding and loaded strength need physical testing.</HelpTip></HelpRow>
          <label class="checkField"><input type="checkbox" checked={selected.params.stackingEnabled !== false} onchange={e => updateShelfModule(selected.id, { stackingEnabled: e.currentTarget.checked })} /> Dovetail module connections</label>
          {/if}
          <div class="dimensionSummary">
          <HelpRow><strong>Shell</strong><HelpTip label="About drawer capture">
            {#if resolved.compactPair}
              The lower drawer sits on the shell floor or bearing tracks. The upper drawer slides on the two side rails.
            {:else if resolved.fullHeightWalls}
              The full-height profile omits the capture lips inside the shell. The drawer rests on {resolved.bottomTracks ? 'the bottom tracks' : 'its floor or shelf'}. Support the drawer as you pull it out.
            {:else}
              Two rectangular rails inside the shell have flat upper and lower bearing faces, retaining their full root thickness through the tip. Their undersides sit 2 mm above the existing drawer side walls. They start behind the tall frontal transition, allowing free extraction without extra ledges on the drawer. The upper faces reserve a bearing surface for a future tier; sustained load still needs physical testing. {resolved.bottomTracks ? 'Bottom tracks carry the current drawer weight.' : 'The drawer rests directly on the flat shell floor.'} Support depends on remaining overlap; support the drawer near full extraction. Rails grow from the back wall when printed on the rear.
            {/if}
          </HelpTip></HelpRow>
            <DimensionReadout label="Side and back thickness" size={[resolved.shellSkin]} />
            <DimensionReadout label="Roof thickness" size={[resolved.roofThickness]} />
            <DimensionReadout label="Floor and left side thickness" size={[resolved.panelThickness]} />
            {#if resolved.stacking}<DimensionReadout label="Material behind connector socket" size={[resolved.socketWeb]} />{/if}
            {#if !resolved.fullHeightWalls}
              <DimensionReadout label="Drawer guide clearance" size={[resolved.lipClearance]} />
              <DimensionReadout label="Drawer guide thickness" size={[resolved.lipRootThickness]} />
            {/if}
          </div>
          <div class="dimensionSummary">
            <strong>Drawer</strong>
            <DimensionReadout label="Wall thickness" size={[resolved.drawerWall]} />
            <DimensionReadout label="Floor thickness" size={[selected.params.drawerFloor]} />
            <DimensionReadout label="Sliding clearance per side" size={[selected.params.slidingClearance]} />
            <DimensionReadout label="Minimum card clearance per side" size={[selected.params.cardClearance]} />
            <DimensionReadout label="Minimum space above cards" size={[selected.params.headroom]} />
            <DimensionReadout label="Front reinforcement thickness" size={[resolved.frontThickness]} />
            <DimensionReadout label="Drawer support" value={resolved.bottomTracks ? 'Bearing tracks' : 'Flat shell floor'} />
            {#if resolved.bottomTracks}<DimensionReadout label="Bearing track · width × height" size={[resolved.trackWidth, resolved.trackHeight]} />{/if}
            {#if !resolved.labelWindow}<DimensionReadout label="Closed front thickness" size={[Math.min(resolved.frontThickness, Math.max(resolved.drawerWall, resolved.labelFaceWall))]} />{/if}
          </div>
          {#if systemEditing}<HelpRow><button disabled={!resolved.bottomTracks} onclick={transferBottomTracks}>Transfer bottom tracks to drawer floor</button><HelpTip label="About floor thickness transfer">Removes the bottom tracks and transfers their height to the drawer floor. Export both shell and drawer; older shells with tracks are incompatible.</HelpTip></HelpRow>{/if}
          <div class="dimensionSummary">
          <HelpRow><strong>Handle</strong><HelpTip label="About handle mounting">The {resolved.handleTongueThickness.toFixed(1)} mm front tongue enters the {resolved.labelSlotDepth.toFixed(1)} mm label channel, with at least {resolved.handleClearance.toFixed(2)} mm clearance on each face. A 2.4 mm rear tongue wraps the continuous solid backing; both tongues are {resolved.handleDrop.toFixed(1)} mm deep and the upper bridge remains 2.4 mm thick. The backing supports the bridge after 0.25 mm downward travel and transmits pull/push forces; the card stays at least 0.6 mm below the seated handle. {resolved.handleRetention ? 'A rear spring tongue engages a shallow pocket in the drawer backing to resist accidental lifting. Its ramp allows removal by lifting with elastic deflection; print and test this trial clip before loading.' : 'No upward snap latch is fitted.'} Side walls remain intact. Remove the handle before changing the label. Print upside down on its flat top. Previous shell/frame pitches are not interchangeable.</HelpTip></HelpRow>
            <DimensionReadout label="Mounting clearance per face" size={[resolved.handleClearance]} />
            <DimensionReadout label="Handle drop" size={[resolved.handleDrop]} />
            <DimensionReadout label="Space between label and handle" size={[resolved.drawerHeight - resolved.handleDrop - 0.25 - resolved.labelZ - resolved.labelHeight]} />
            <DimensionReadout label="Handle retention clip" value={resolved.handleRetention ? 'Fitted' : 'Not fitted'} />
            {#if resolved.labelWindow}
              <DimensionReadout label="Front label support thickness" size={[resolved.labelFaceWall]} />
              <DimensionReadout label="Back label support thickness" size={[resolved.labelBackWall]} />
            {/if}
          </div>
          <div class="dimensionSummary">
          <HelpRow><strong>Connections</strong><HelpTip label="About stacking">Male dovetails are above and right when looking into the front; sockets are below and left, keeping the left exterior free of projections beside a wall. Rails stop 10 mm before the front; sockets open at the back. The blind end stops the female module moving backwards; forward movement can undo assembly. As agreed, no rear lock is fitted for this first trial. The undercut resists pulling modules directly apart vertically or sideways. These connections are not certified for unsupported arrangements.</HelpTip></HelpRow>
            <DimensionReadout label="Module connections" value={resolved.stacking ? 'Dovetail' : 'None'} />
            <DimensionReadout label="Shell rear sliding lock" value="Not fitted" />
          </div>
          {#if resolved.stacking}<p class="printReview">Shells can slide forwards to disconnect.</p>{/if}
        </section></details>
        {@render moduleExportPanel()}
        <ShelfManufacturingEditor module={selected} {cards} model={manufacturingModel} mode="exports" onpreview={id => { openingView = false; showProjectPreview = false; manufacturingPart = id; print = true; shelfFit = false; }} />
        {#if !manufacturingModel && !selected.params.manufacturing?.split}
        <details><summary>Export parts</summary><section>
          <div class="fieldGrid">
            {#each ['shell', 'drawer', 'handle'] as part}
              <div class="partExport"><strong>{part === 'shell' ? 'Shell' : part === 'drawer' ? 'Drawer' : 'Handle'}</strong><div>
                <button disabled={!resolved.valid || busy || (selected.params.manufacturing?.split && part !== 'handle')} onclick={() => download(part as ShelfPartId, 'stl')}>STL</button>
                <button disabled={!resolved.valid || busy || (selected.params.manufacturing?.split && part !== 'handle')} onclick={() => download(part as ShelfPartId, '3mf')}>3MF</button>
              </div></div>
            {/each}
          </div>
          <HelpRow><span>Print orientation</span><HelpTip label="About print orientation">Shell: rear face down, opening up; lips and rails grow from the rear wall. Drawer: flat floor down, wide frontal base on the bed, card slot and handle seat open upwards. Handle: flat upper face down, U legs and finger lip growing from the bed without a suspended bridge. Preview and exports share transforms and Z=0. Parts are separated, not packed onto a specific printer bed. Slicing and physical validation remain required.</HelpTip></HelpRow>
          {#if exportError}<p role="alert">{exportError}</p>{/if}
        </section></details>
        {/if}
      {/if}
      {@render resetModule()}
      </details>
      {/if}
    </aside>
  </Pane>
</PaneGroup>

<style>
  .moduleView { height: 100%; }
  .overviewHidden { visibility: hidden; }
  .shelfReference { margin-top: 0.5rem; min-width: 0; font-size: 0.8rem; }
  .shelfReference small { display: block; margin-top: 0.25rem; color: var(--fgMuted); }
  :global(.shelfPanes) { flex: 1; min-height: 0; }
  :global(.shelfResizer) { width: 5px; background: var(--contrastLow); }
  .shelfView { height: 100%; display: flex; flex-direction: column; }
  .viewerBody { position: relative; flex: 1; min-height: 0; }
  .modelCanvas { height: 100%; }
  .modelHidden { visibility: hidden; }
  .moduleList { position: absolute; z-index: 5; top: 1rem; left: 1rem; display: flex; flex-direction: column; gap: 0.4rem; max-width: 13rem; padding: 0.75rem; background: var(--bg); border: var(--borderThin); border-radius: 0.5rem; }
  button, input, select { font: inherit; color: var(--fg); }
  button { padding: 0.4rem 0.65rem; background: var(--contrastLow); border: var(--borderThin); border-radius: 0.3rem; cursor: pointer; }
  button.active { border-color: var(--fgPrimary); }
  .moduleRow { display:flex; gap:0.3rem; }
  .moduleName { flex:1; min-width:0; text-align:left; overflow-wrap:anywhere; }
  .removePrompt { display:flex; flex-direction:column; gap:0.4rem; font-size:0.8rem; }
  .removePrompt div { display:flex; gap:0.4rem; }
  button:disabled { opacity: 0.4; cursor: default; }
  .shelfEditor { height: 100%; overflow-y: auto; background: var(--bg); font-size: max(16px, 1rem); line-height: 1.45; }
  header { padding: 1rem; border-bottom: var(--borderThin); }
  .editorNavigation { background: var(--bg); }
  .viewNavigation { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; width: min(30rem, 100%); box-sizing: border-box; padding: 0.5rem 1rem; flex-shrink: 0; }
  .viewNavigation button { min-width: 0; overflow-wrap: anywhere; }
  h2 { font-size: 1.35rem; line-height: 1.2; margin: 0.35rem 0 0; }
  small { color: var(--fgMuted); }
  section { padding: 0.85rem 1rem; display: flex; flex-direction: column; gap: 0.8rem; }
  details { border-bottom: var(--borderThin); }
  .shelfEditor :global(summary) { display: list-item; list-style: disclosure-closed inside; padding: 0.8rem 1rem; font-weight: 650; cursor: pointer; background: var(--contrastLow); }
  .shelfEditor :global(details[open] > summary) { list-style-type: disclosure-open; }
  .shelfEditor :global(summary::marker) { color: var(--fgPrimary); }
  .shelfEditor :global(summary:hover) { color: var(--fgPrimary); }
  label { display: flex; flex-direction: column; gap: 0.35rem; min-width: 0; }
  .checkField { flex-direction: row; align-items: center; }
  .checkField input, .previewControls input[type='checkbox'] { appearance: auto; position: static; opacity: 1; width: 1rem; height: 1rem; margin: 0; flex: 0 0 auto; accent-color: #9fb8d5; }
  input:not([type='checkbox'], [type='range']), select { width: 100%; min-width: 0; box-sizing: border-box; border: var(--borderThin); border-radius: 0.4rem; min-height: 2.5rem; padding: 0.45rem 0.6rem; background: var(--inputBg); }
  select { appearance: auto; cursor: pointer; }
  .shelfEditor input[type='color'] { height: var(--ui-control, 2.5rem); min-height: var(--ui-control, 2.5rem); padding: 0.15rem; }
  .fieldGrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
  .jointDesignField { display: grid; gap: 0.35rem; }
  .sleeveCapacity { align-items: end; padding: 0.75rem; border: var(--borderThin); border-radius: var(--ui-radius, 0.4rem); }
  .capacityReadout { display: flex; flex-direction: column; justify-content: space-between; align-self: stretch; gap: 0.35rem; min-width: 0; text-align: center; }
  .capacityReadout output { display: flex; align-items: center; justify-content: center; gap: 0.35em; min-height: var(--ui-control, 2.5rem); font-variant-numeric: tabular-nums; }
  output { display: block; font-size: 0.9375em; }
  .previewControls { position: absolute; bottom: 1rem; left: 50%; transform: translateX(-50%); display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.6rem; width: max-content; max-width: calc(100% - 2rem); box-sizing: border-box; padding: 0.75rem; background: var(--bg); border: var(--borderThin); border-radius: 0.5rem; font-size: 0.9375rem; }
  .previewControls label { flex-direction: row; align-items: center; white-space: nowrap; }
  .emptyState { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .partExport { display: flex; flex-direction: column; gap: 0.5rem; }
  .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  .printReview { font-size: 0.75rem; margin: 0; color: #edc68c; line-height: 1.5; }
  [role='alert'] { color: #ef987d; }
</style>
