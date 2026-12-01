<script lang="ts">
  import type { ShelfFrameModule, ShelfFrameParams } from '$lib/models/shelfStorage';
  import { resolveShelfFrame } from '$lib/models/shelfFrame';
  import { getProject, updateShelfFrame, syncShelfFrames } from '$lib/stores/project.svelte';
  import { exportShelfModule } from '$lib/utils/exportShelfModule';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import DimensionReadout from './DimensionReadout.svelte';
  let { module, onedit }: { module: ShelfFrameModule; onedit?: () => void } = $props();
  const r = $derived(resolveShelfFrame(module.params));
  let busy = $state(false), error = $state('');
  let sourceId = $state('');
  const drawers = $derived((getProject().shelfModules ?? []).filter(m => m.type === 'card-drawer'));
  const source = $derived(drawers.find(m => m.id === sourceId) ?? drawers[0]);
  const fields = [
    { key: 'columns', label: 'Columns', min: 1, max: 8, step: 1 },
    { key: 'rows', label: 'Rows', min: 1, max: 8, step: 1 },
    { key: 'depth', label: 'Depth (mm)', min: 45, max: 1000, step: 1 },
    { key: 'wall', label: 'Frame wall (mm)', min: 6, max: 30, step: 0.5 }
  ] as const;
  function change(params: Partial<ShelfFrameParams>, name?: string) {
    updateShelfFrame(module.id, params, name);
    onedit?.();
  }
  async function download(format: 'stl' | '3mf') {
    busy = true; error = '';
    try { await exportShelfModule(module, [], 'shell', format); }
    catch (e) { error = e instanceof Error ? e.message : 'Export failed'; }
    finally { busy = false; }
  }
</script>
<section>
  <label>Name<input value={module.name} onchange={e => change({}, e.currentTarget.value)} /></label>
  <h3>Dimensions</h3>
  <div class="grid">{#each fields as field}
    <label>{field.label}<input type="number" min={field.min} max={field.max} step={field.step} value={module.params[field.key]} onchange={e => change({ [field.key]: e.currentTarget.valueAsNumber })} /></label>
  {/each}</div>
  <div class="dimensionSummary"><DimensionReadout label="System cell · width × height" size={[module.params.pitchWidth, module.params.pitchHeight]} /></div>
  <label>Reference drawer<select value={source?.id ?? ''} onchange={e => sourceId = e.currentTarget.value} disabled={!drawers.length}>
    {#each drawers as drawer}<option value={drawer.id}>{drawer.name}</option>{/each}
  </select></label>
  <HelpRow><button disabled={!source} onclick={() => {
    error = source && syncShelfFrames(source.id, module.id) ? '' : 'Choose a valid drawer with dovetail connections enabled.';
    if (!error) onedit?.();
  }}>Update from reference drawer</button><HelpTip label="About frame compatibility">Copies cell pitch and depth from the reference drawer now, retaining this frame's columns, rows and wall thickness. Later drawer changes do not resize saved frames automatically. Connections stay aligned to each cell. Male above/right, female below/left. Assemble by sliding from the rear; allow access behind the composition.</HelpTip></HelpRow>
  {#if r.valid}
    <div class="dimensionSummary">
      <DimensionReadout label="Exterior · width × depth × height" size={[r.width, r.depth, r.height]} />
      <DimensionReadout label="Clear opening · width × height" size={[r.openingWidth, r.openingHeight]} />
    </div>
    <h3>Manufacturing</h3>
    <HelpRow><span>One-piece frame</span><HelpTip label="About frame printing">Print on its rear rim with the opening pointing upwards. Preview and exports share orientation and sit at Z=0. Check the complete footprint including connectors against your printer bed. Split printing is not implemented yet. Thick frame walls form the load path around the opening; support for loaded drawers above still needs physical testing.</HelpTip></HelpRow>
    <div class="dimensionSummary">
      <DimensionReadout label="Print footprint · width × depth" size={[r.width, r.height]} />
      <DimensionReadout label="Print height" size={[r.depth]} />
    </div>
    <div class="grid"><button disabled={busy} onclick={() => download('stl')}>Frame STL</button><button disabled={busy} onclick={() => download('3mf')}>Frame 3MF</button></div>
  {:else}{#each r.errors as message}<p role="alert">{message}</p>{/each}{/if}
  <p class="status">Prototype · dovetail fit and structural load pending physical validation.</p>
  {#if error}<p role="alert">{error}</p>{/if}
</section>
<style>
  section { padding:1rem; display:flex; flex-direction:column; gap:0.85rem; } h3 { margin:0.5rem 0 0; font-size:1.05rem; } label { display:flex; flex-direction:column; gap:0.35rem; min-width:0; } .grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0.75rem; }
  input, select, button { width:100%; box-sizing:border-box; min-width:0; min-height:2.5rem; font:inherit; color:var(--fg); background:var(--inputBg); border:var(--borderThin); padding:0.45rem 0.6rem; border-radius:0.4rem; }
  select { appearance:auto; }
  button, select { cursor:pointer; }
  .status { font-size:0.9375rem; }
  .status { color:var(--fgMuted); } [role='alert'] { color:#ef987d; }
</style>
