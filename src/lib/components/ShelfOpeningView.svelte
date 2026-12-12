<script lang="ts">
  import { SHELF_DRAWER_COLUMNS, SHELF_DRAWER_ROWS, shelfDrawerFootprint } from '$lib/models/shelfDrawerNames';
  import { getProject, selectShelfModule, addShelfModule, canAddShelfModule, removeShelfModule, populateKallaxOpening, shelfMergeNeighbours, convertShelfDrawers, canMergeShelfDrawerAbove, mergeShelfDrawerAbove } from '$lib/stores/project.svelte';
  import { getProjectCardSizes } from '$lib/utils/projectCards';
  import { layoutShelfOpening } from '$lib/models/shelfLayout';
  import { KALLAX_REFERENCE } from '$lib/models/shelfReference';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import { createShelfOpeningBuilder, type OpeningFaceRange } from '$lib/models/shelfOpeningGeometry';
  import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';
  import { BufferGeometry, Float32BufferAttribute, EdgesGeometry } from 'three';
  import ShelfTrimPrototype from './ShelfTrimPrototype.svelte';
  import { resolveShelfDrawer, DEFAULT_SHELF_TRIM_COLOR } from '$lib/models/shelfStorage';
  import { defaultShelfManufacturing, getShelfPrintVolume } from '$lib/models/shelfManufacturing';
  import { planShelfTopTrims } from '$lib/models/shelfTopTrim';
  import { planShelfBottomSupports } from '$lib/models/shelfBottomSupport';
  let { onOpenModule, onSelectModule }: { onOpenModule: () => void; onSelectModule: (id: string) => void } = $props();
  const project = $derived(getProject());
  const trimColor = $derived(project.shelfOptions?.trimColor ?? DEFAULT_SHELF_TRIM_COLOR);
  const modules = $derived(project.shelfModules ?? []);
  const layout = $derived(layoutShelfOpening(modules, getProjectCardSizes(project)));
  const topTrimPlan = $derived(planShelfTopTrims(modules, getProjectCardSizes(project)));
  const bottomSupportPlan = $derived(planShelfBottomSupports(modules, getProjectCardSizes(project)));
  const selected = $derived(modules.find(module => module.id === project.selectedShelfModuleId));
  const referenceDrawer = $derived(modules.find(module => module.type === 'card-drawer'));
  const referenceDimensions = $derived(referenceDrawer?.type === 'card-drawer'
    ? resolveShelfDrawer(referenceDrawer.params, getProjectCardSizes(project))
    : undefined);
  const trimRowHeight = $derived(referenceDimensions?.cellHeight ?? 0);
  const topRailClearance = $derived(layout.placed.length
    ? Math.min(...layout.placed.map(module => module.y)) - (referenceDimensions?.stackKeyHeight ?? 0)
    : undefined);
  const trimPrintSettings = $derived({ ...defaultShelfManufacturing, ...getShelfPrintVolume(project) });
  const mergeNeighbours = $derived(selected ? shelfMergeNeighbours(selected.id) : []);
  const mergeCandidates = $derived(mergeNeighbours.filter(item => !item.differences.length));
  const canMergeAbove = $derived(selected ? canMergeShelfDrawerAbove(selected.id) : false);
  const selectedPlaced = $derived(layout.placed.find(module => module.id === selected?.id));
  const canAddSingle = $derived(canAddShelfModule(1));
  const canAddDouble = $derived(canAddShelfModule(2));
  let conversionError = $state('');
  function convert(neighbourId?: string) {
    if (!selected) return;
    conversionError = convertShelfDrawers(selected.id, neighbourId) ? '' : 'Could not convert these drawers. Check their positions and settings.';
    removing = false;
  }
  function mergeAbove() {
    if (!selected) return;
    conversionError = mergeShelfDrawerAbove(selected.id) ? '' : 'Could not merge with the row above.';
    removing = false;
  }
  let removing = $state(false);
  let view = $state<'2d' | '3d'>('3d');
  let alignment = $state<'front' | 'rear'>('rear');
  let showTrims = $state(true);
  let drawerOpening = $state(0);
  $effect(() => { selected?.id; drawerOpening = 0; });
  let geometry = $state<BufferGeometry | null>(null);
  let selectionOutline = $state<BufferGeometry | null>(null);
  const buildOpening = createShelfOpeningBuilder();
  let geometryError = $state('');
  let faceRanges = $state<OpeningFaceRange[]>([]);
  $effect(() => {
    if (view !== '3d') return;
    let next: BufferGeometry | null = null;
    try {
      const ranges: OpeningFaceRange[] = [];
      const opening = selected ? { moduleId: selected.id, fraction: drawerOpening / 100 } : undefined;
      next = jscadToBufferGeometry(buildOpening(modules, getProjectCardSizes(project), ranges, alignment, showTrims, trimColor, opening));
      faceRanges = ranges;
      geometryError = '';
    } catch (error) { geometryError = error instanceof Error ? error.message : 'Could not generate opening preview.'; }
    geometry = next;
    return () => next?.dispose();
  });
  $effect(() => {
    const range = faceRanges.find(range => range.id === selected?.id);
    if (!geometry || !range) { selectionOutline = null; return; }
    const source = new BufferGeometry();
    source.setAttribute('position', new Float32BufferAttribute(geometry.getAttribute('position').array.slice(range.start * 9, range.end * 9), 3));
    const edges = new EdgesGeometry(source, 25);
    source.dispose();
    selectionOutline = edges;
    return () => edges.dispose();
  });
  function selectFace(face: number) {
    const range = faceRanges.find(range => face >= range.start && face < range.end);
    if (range) { removing = false; onSelectModule(range.id); }
  }
</script>

<section class="openingView" aria-label="KALLAX opening layout">
  <header>
    <HelpRow><h2>KALLAX opening</h2><HelpTip label="About the opening layout">3D shows the actual assembled shells, drawers and handles. Rotate and zoom to inspect them; click a drawer to select it. The 2D layout is a front schematic with clickable drawers, identification windows and handle colours. Shell bodies are centred horizontally for equal visible side spaces, with 1.5 mm bottom fitting margin. The right connector occupies part of its side space, within the trim socket. Adding or removing a drawer repacks the opening. Furniture boards and prototype trims are excluded from project exports. Measure your furniture before printing.</HelpTip></HelpRow>
    <span>{KALLAX_REFERENCE.width} × {layout.openingHeight} mm · depth {KALLAX_REFERENCE.depth} mm</span>
    <div class="actions" role="group" aria-label="Opening view">
      <button aria-pressed={view === '2d'} onclick={() => view = '2d'}>2D layout</button>
      <button aria-pressed={view === '3d'} onclick={() => view = '3d'}>3D opening</button>
    </div>
    {#if view === '3d'}
      <label class="drawerOpeningControl">Open drawer
        <input type="range" aria-label="Open drawer" min="0" max="70" step="1" bind:value={drawerOpening} disabled={!selectedPlaced} />
        <output>{selectedPlaced ? drawerOpening : 0}%</output>
      </label>
    {/if}
    <details class="viewOptions">
      <summary>View options</summary>
      <div class="viewOptionsBody">
        {#if view === '3d'}
          <div class="alignmentControl">
            <HelpRow><strong>Alignment</strong><HelpTip label="About assembly alignment">View placement only. Front aligned places the shell fronts at the opening. Rear aligned moves the whole assembly until the longest shell is 1.5 mm from the rear. Every drawer keeps the same frontal plane, including custom lengths. Changing project length in rear view reveals the free space in front. Parts, joints and exports are unchanged.</HelpTip></HelpRow>
            <div class="actions" role="group" aria-label="Assembly alignment">
              <button aria-pressed={alignment === 'front'} onclick={() => alignment = 'front'}>Front aligned</button>
              <button aria-pressed={alignment === 'rear'} onclick={() => alignment = 'rear'}>Rear aligned</button>
            </div>
          </div>
        {/if}
        <HelpRow><button aria-pressed={showTrims} onclick={() => showTrims = !showTrims}>Show trims</button><HelpTip label="About prototype side trims">V2 trims have equal visible body widths and fronts flush with the shells. They attach to existing dovetails: male on the left, female on the right. Carriers extend 35 mm behind the front, leaving 0.5 mm clearance from furniture. Inspect / print side trims offers individual 3MF samples with insertion instructions. Project exports exclude these prototypes. Physical fit of V2 still needs testing.</HelpTip></HelpRow>
        <ShelfTrimPrototype trims={layout.trims} rowHeight={trimRowHeight} settings={trimPrintSettings} topTrims={topTrimPlan.pieces} topTrimError={topTrimPlan.error} bottomSupports={bottomSupportPlan.pieces} bottomSupportError={bottomSupportPlan.error} colour={trimColor} />
        {#if layout.placed.length}
          <output>Front side space · {Math.abs(layout.sideGap - layout.rightSideGap) < 0.01
            ? `${layout.sideGap.toFixed(1)} mm each`
            : `${layout.sideGap.toFixed(1)} mm left · ${layout.rightSideGap.toFixed(1)} mm right, including connector`}</output>
        {/if}
        {#if topRailClearance !== undefined}
          <output>Above roof connectors · {topRailClearance.toFixed(2)} mm in reference opening</output>
        {/if}
      </div>
    </details>
  </header>
  <div class="drawing">
    <div class="openingCanvas" class:hidden={view !== '3d'}>
      {#await import('./TrayViewer.svelte') then { default: TrayViewer }}
        <TrayViewer {geometry} {selectionOutline} onMeshFaceClick={selectFace} selectedTrayId="kallax-opening" gameContainerWidth={370} gameContainerDepth={390} gameContainerHeight={367} gameContainerHeightIsAuto={false} cameraPosition={[550, 420, 1100]} cameraLookAt={[0, 167.5, 195]} selectionType="tray" hidePrintBed={true} />
      {/await}
    </div>
    {#if view === '2d'}
    <svg viewBox={`-15 -15 365 ${layout.openingHeight + 30}`} role="group" aria-label="Front view of the KALLAX opening">
      <rect x="-9" y="-9" width="353" height={layout.openingHeight + 18} fill="#b8ab94" />
      <rect width="335" height={layout.openingHeight} fill="var(--contrastLow)" />
      {#each layout.placed as module (module.id)}
        <g role="button" tabindex="0" aria-label={`Select ${module.name}`} aria-pressed={module.id === selected?.id}
          onclick={() => { removing = false; onSelectModule(module.id); }}
          onkeydown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); removing = false; onSelectModule(module.id); } }}
          class:selected={module.id === selected?.id}>
          <title>{module.name} · {module.width.toFixed(1)} × {module.height.toFixed(1)} mm</title>
          <rect class="shell" x={module.x} y={module.y} width={module.width} height={module.height} fill={module.shellColor} stroke="#263744" stroke-width="1" />
          {#each module.faces as face, tier}
          {@const top = module.y + (face.front?.top ?? tier * module.height / module.drawerUnits + 5)}
          <rect class="drawerFace" x={module.x + 4} y={top} width={module.width - 8} height={face.front?.height ?? module.height / module.drawerUnits - 9} rx="1" fill={face.drawerColor} />
          {#if face.labelWindow}
            {#each Array(face.labelWindows) as _, index}
              <rect aria-label="Identification window" x={module.x + 10 + index * (module.width - 16) / face.labelWindows} y={top + 19}
                width={(module.width - 16) / face.labelWindows - 4} height={module.height / module.rows - 54} rx="1" fill="#d9c7a7" />
            {/each}
          {/if}
          <rect x={module.x + (face.wideHandle ? 7 : module.width * 0.18)} y={top + 3} width={face.wideHandle ? module.width - 14 : module.width * 0.64} height="12" rx="1" fill={face.color} />
          {/each}
          <text x={module.x + module.width / 2} y={module.y + module.height / 2 + 8} text-anchor="middle" fill="#e8f0f5" font-size="8">{shelfDrawerFootprint(module.columns, module.rows)}</text>
          <text x={module.x + module.width / 2} y={module.y + module.height / 2 + 20} text-anchor="middle" fill="#e8f0f5" font-size="6">{modules.findIndex(item => item.id === module.id) + 1}</text>
          {#if module.id === selected?.id}
            <rect class="selectionOutline" x={module.x + 1.5} y={module.y + 1.5} width={module.width - 3} height={module.height - 3} rx="1" />
          {/if}
        </g>
      {/each}
      {#if showTrims}
        {#each layout.trims as trim}
          <rect aria-label={`${trim.side} prototype side trim`} x={trim.x} y={trim.y} width={trim.width} height={trim.height} fill={trimColor} />
        {/each}
        {#each topTrimPlan.pieces as trim}
          <rect aria-label={`Top prototype trim ${trim.index + 1}`} x={trim.x} y={layout.openingHeight - trim.z - trim.height} width={trim.width} height={trim.height} fill={trimColor} />
        {/each}
      {/if}
    </svg>
    {/if}
  </div>
  {#if geometryError}<p role="alert">{geometryError}</p>{/if}
  <footer>
    <output>{layout.placed.length} drawers in opening{#each SHELF_DRAWER_ROWS as rows}{#each SHELF_DRAWER_COLUMNS as columns}
      {@const count = layout.placed.filter(module => module.columns === columns && module.rows === rows).length}
      {#if count} · {count} × Drawer {shelfDrawerFootprint(columns, rows)}{/if}
    {/each}{/each}</output>
    {#if !modules.length}<button onclick={populateKallaxOpening}>Use default layout</button>{/if}
    {#each SHELF_DRAWER_ROWS as rows}
      <div class="drawerSizes" role="group" aria-label={`Add drawers · ${rows === 1 ? 'one row' : 'two rows'}`}>
        {#each SHELF_DRAWER_COLUMNS as columns}
          <button disabled={!canAddShelfModule(columns, rows)} onclick={() => {
            removing = false;
            addShelfModule(columns, true, rows);
          }}>+ Drawer {shelfDrawerFootprint(columns, rows)}</button>
        {/each}
      </div>
    {/each}
    {#if !canAddSingle && !canAddDouble}
      <output class="spaceStatus">No space for another drawer with the current settings. Delete a drawer to free cells.</output>
    {:else if !canAddDouble}
      <output class="spaceStatus">No two adjacent cells available for Drawer 2 × 1 with the current settings.</output>
    {/if}
    {#if selected}
      <div class="selectedActions">
        <strong class="actionLabel">Selected · {selected.name}</strong>
        <div class="actions">
          <button class="shelfPrimary" onclick={onOpenModule}>Inspect selected module</button>
          <button class="shelfDanger" onclick={() => removing = true}>Delete selected drawer</button>
        </div>
      </div>
    {/if}
    {#if removing && selected}
      <div class="deletePrompt" role="group" aria-label="Confirm drawer deletion"><strong>Delete {selected.name}?</strong><div class="actions"><button class="shelfDanger" onclick={() => { removeShelfModule(selected.id); removing = false; }}>Confirm delete</button><button onclick={() => removing = false}>Cancel</button></div></div>
    {/if}
    {#if selected?.type === 'card-drawer' && selectedPlaced?.rows === 1 && selectedPlaced.drawerUnits === 1}
      <HelpRow>
        <div class="actions">
          {#if selectedPlaced.columns > 1}
            <button onclick={() => convert()}>Split into {selectedPlaced.columns} × Drawer 1 × 1</button>
          {/if}
          {#if selectedPlaced.columns < 3}
            {#each mergeCandidates as neighbour}
              <button onclick={() => convert(neighbour.id)}>Merge with {neighbour.name}</button>
            {:else}
              <span>{mergeNeighbours.length ? 'Align the settings below to merge' : 'No compatible adjacent drawer in this row'}</span>
            {/each}
          {/if}
          {#if canMergeAbove}<button onclick={mergeAbove}>Merge with row above</button>{/if}
        </div>
        <HelpTip label="About splitting and merging drawers">Split creates single drawers with standard handles. Merge joins compatible drawers in the same row, up to three cells. Merge with row above uses the entire width above the selection and creates two drawers in one shared shell. Other modules stay in place.</HelpTip>
      </HelpRow>
      {#if selectedPlaced.columns < 3}
        {#each mergeNeighbours.filter(item => item.differences.length) as neighbour}
          <output class="mergeDifference">{neighbour.name} · {neighbour.differences.join(' · ')} (selected / neighbour)</output>
        {/each}
      {/if}
    {/if}
    {#if conversionError}<p role="alert">{conversionError}</p>{/if}
    {#if layout.unplaced.length}
      <section class="unplacedList" aria-label="Modules outside the opening">
        <strong>⚠ Outside the opening · {layout.unplaced.length}</strong>
        {#each layout.unplaced as module}
          <div class="unplaced">
            <div><strong>{module.name}</strong><span>{module.reason}</span></div>
            <div class="actions"><button onclick={() => { onSelectModule(module.id); removing = false; }}>Select</button><button class="shelfDanger" aria-label={`Delete ${module.name}`} onclick={() => { selectShelfModule(module.id); removing = true; }}>Delete</button></div>
          </div>
        {/each}
      </section>
    {/if}
  </footer>
</section>

<style>
  .openingView {
    position: absolute;
    inset: 0;
    z-index: 6;
    display: grid;
    grid-template-rows: auto minmax(240px, 1fr) minmax(clamp(14rem, 42%, 28rem), max-content);
    gap: 0.75rem;
    padding: 1.25rem;
    box-sizing: border-box;
    background: var(--bg);
    overflow: auto;
    scrollbar-gutter: stable;
  }
  header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }
  h2 { margin: 0; font-size: 1.1rem; }
  header span, output { color: var(--fgMuted); font-size: 0.85rem; }
  .drawing { position: relative; min-height: 240px; display: flex; justify-content: center; }
  .openingCanvas { position: absolute; inset: 0; }
  .hidden { visibility: hidden; }
  button[aria-pressed='true'] { border-color: var(--fgPrimary); }
  [role='alert'] { color: #ed987d; }
  svg { width: 100%; max-width: 680px; height: 100%; min-height: 240px; }
  g { cursor: pointer; outline: none; }
  g:hover .shell, g:focus-visible .shell, g.selected .shell { stroke: #79c7ff; stroke-width: 2.5; }
  g.selected .shell { stroke: #0866e8; }
  .selectionOutline { fill: none; stroke: #0866e8; stroke-width: 4; vector-effect: non-scaling-stroke; pointer-events: none; }
  text { pointer-events: none; }
  footer {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
    box-sizing: border-box;
    padding: 0.85rem;
    border: 1px solid var(--shelf-control-border);
    border-radius: 0.5rem;
    background: var(--bg);
  }
  footer > :global(*) { flex-shrink: 0; }
  .selectedActions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; border-top: var(--borderThin); padding-top: 0.65rem; }
  .actionLabel { font-size: 0.85rem; overflow-wrap: anywhere; }
  .actions { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem; }
  .drawerSizes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--ui-gap, 0.5rem); }
  .drawerSizes > button { min-width: 0; white-space: normal; }
  .drawerOpeningControl { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; font-size: 0.85rem; }
  .drawerOpeningControl input { width: 7.5rem; accent-color: var(--shelf-accent); }
  .drawerOpeningControl output { min-width: 3ch; text-align: end; }
  .viewOptions[open] { flex-basis: 100%; }
  .viewOptions summary { width: fit-content; padding: 0.45rem 0.65rem; color: var(--fg); background: var(--contrastLow); border: var(--borderThin); border-radius: 0.35rem; cursor: pointer; font-weight: 600; }
  .viewOptionsBody { display: flex; flex-wrap: wrap; align-items: center; gap: 0.65rem; padding-top: 0.65rem; }
  .alignmentControl { display: flex; flex-wrap: wrap; align-items: center; gap: 0.65rem; padding: 0.5rem 0.65rem; border: 1px solid var(--shelf-control-border); border-radius: 0.5rem; background: var(--inputBg); font-size: 0.85rem; }
  button { font: inherit; color: var(--fg); padding: 0.45rem 0.65rem; background: var(--contrastLow); border: var(--borderThin); border-radius: 0.35rem; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--fgPrimary); outline-offset: 2px; }
  .unplacedList, .deletePrompt { display: flex; flex-direction: column; gap: 0.65rem; padding: 0.85rem; color: #583108; background: #fff3d9; border: 1px solid #a86817; border-radius: 0.4rem; font-size: 0.9rem; }
  .unplaced { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.65rem; align-items: center; border-top: 1px solid #bfa477; padding-top: 0.65rem; }
  .unplaced > div:first-child { display: flex; flex-direction: column; gap: 0.25rem; }
  .spaceStatus { color: var(--fg); padding: 0.5rem 0.65rem; border-left: 3px solid var(--shelf-control-border); font-size: 0.85rem; }
  .mergeDifference { color: var(--fg); font-size: 0.85rem; }
</style>
