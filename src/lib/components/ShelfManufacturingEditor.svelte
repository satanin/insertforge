<script lang="ts">
  import type { CardSize } from '$lib/types/project';
  import { upperShelfDrawerParams, type ShelfDrawerModule } from '$lib/models/shelfStorage';
  import { defaultShelfManufacturing, resolveShelfManufacturing, shelfManufacturingSets, type ShelfManufacturingSettings, type createShelfManufacturing } from '$lib/models/shelfManufacturing';
  import { updateShelfModule } from '$lib/stores/project.svelte';
  import { exportShelfManufacturing } from '$lib/utils/exportShelfModule';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import DimensionReadout from './DimensionReadout.svelte';
  let { module, cards, model = null, onpreview = () => {}, onedit, mode = 'exports' }: { module: ShelfDrawerModule; cards: CardSize[]; onedit?: (id: string) => void;
    model?: ReturnType<typeof createShelfManufacturing> | null; onpreview?: (id: string) => void; mode?: 'setup' | 'exports' } = $props();
  const plan = $derived(resolveShelfManufacturing(module.params, cards));
  const upperPlan = $derived(plan.resolved.drawerUnits > 1 && module.params.upperDrawer && module.params.separateDrawerSettings !== false
    ? resolveShelfManufacturing(upperShelfDrawerParams(module.params), cards) : null);
  const settings = $derived(plan.settings);
  let busy = $state(false), error = $state('');
  const exportSets = $derived(model ? shelfManufacturingSets(model) : []);
  function update(key: keyof ShelfManufacturingSettings, value: number | boolean) {
    const updateError = updateShelfModule(module.id, { manufacturing: { ...settings, [key]: value } });
    if (!updateError) onedit?.(module.id);
  }
  async function download(id: string, format: 'stl' | '3mf') {
    busy = true; error = '';
    try { await exportShelfManufacturing(module, cards, id, format); }
    catch (e) { error = e instanceof Error ? e.message : 'Export failed.'; }
    finally { busy = false; }
  }
</script>

{#if mode === 'setup'}
<details open class="shelfInspectorGroup" id="shelf-print-setup">
  <summary class="shelfGroupHeading">Print setup <span class="shelfScope">{module.name}</span></summary>
  <section>
    <HelpRow><label class="check"><input type="checkbox" checked={settings.split} onchange={e => update('split', e.currentTarget.checked)} /> Split to print volume</label><HelpTip label="About depth splitting">Splits the parts to fit the configured print volume. The assembled exterior stays the same. Sections export separately. The bed margin leaves room for a brim.</HelpTip></HelpRow>
    <div class="grid">
      {#each [{ key: 'bedWidth', label: 'Bed width', min: 50, max: 2000 }, { key: 'bedDepth', label: 'Bed depth', min: 50, max: 2000 }, { key: 'buildHeight', label: 'Usable build height', min: 40, max: 2000 }, { key: 'margin', label: 'Bed margin / edge', min: 0, max: 30 }] as field}
        <label>{field.label} (mm)<input type="number" min={field.min} max={field.max} value={settings[field.key as keyof typeof defaultShelfManufacturing]} onchange={e => update(field.key as keyof ShelfManufacturingSettings, e.currentTarget.valueAsNumber)} /></label>
      {/each}
    </div>
  </section>
    {#if settings.split}
    <section>
      <div class="dimensionSummary">
        <DimensionReadout label="Shell sections" value={String(plan.shellCount)} />
        <DimensionReadout label="Drawer sections" value={String(upperPlan ? (plan.drawerCuts.length + upperPlan.drawerCuts.length + 2) * plan.resolved.drawerUnits / 2 : plan.drawerCount)} />
      </div>
    </section>
      <details><summary>Drawer joint details</summary><section>
      {#if plan.hybrid || upperPlan?.hybrid}
        <HelpRow><strong>Floor keys</strong><HelpTip label="About floor joining keys">Adds two keys per drawer seam, inserted from inside the drawer, downward. Their heads stop 0.1 mm below the interior floor surface, preserving the sliding surface and card space. Key seats occupy full-thickness floor lanes with at least 1.5 mm material beyond the head pocket; the overlap continues between these lanes. A 2 mm floor leaves a 1.1 mm-deep shoulder after the 0.9 mm seat. Do not place this seat inside a thin lap tongue. Stops do not latch against outward removal; friction or the tested glued assembly must still be checked physically. The front section prints floor down with the wide seats open upward; inspect both sections in the slicer before printing.</HelpTip></HelpRow>
        <div class="dimensionSummary">
          <DimensionReadout label="Side keys per drawer joint" value="4" />
          <DimensionReadout label="Floor keys per drawer joint" value="2" />
          <DimensionReadout label="Floor key seat shoulder" size={[module.params.drawerFloor - plan.keySeatDepth]} />
        </div>
      {/if}
      <label>Joint clearance / edge (mm)<input type="number" min="0.08" max="0.3" step="0.01" value={settings.jointClearance} onchange={e => update('jointClearance', e.currentTarget.valueAsNumber)} /></label>
      {#if plan.divider}
        <div class="dimensionSummary"><HelpRow><DimensionReadout label="Length occupied by fixed divider" size={[plan.dividerDepth + 2.4]} /><HelpTip label="About the divider dovetail">Both drawer sections print floor down. Lower the rear section into the front divider until seated and align the two floor faces. The drawer uses no separate keys. The shell still uses seated keys. Check the ramp in Bambu Studio and test fit and flex before loading.</HelpTip></HelpRow></div>
      {:else}
        <HelpRow><span>{plan.hybrid ? 'Floor lap + keys with insertion stops' : 'Flush double-dovetail keys'}</span><HelpTip label="About joining keys">Press the separate keys into paired pockets. Wall keys enter from outside and drawer floor keys from inside. Double dovetails resist longitudinal pull. Small ribs add friction but do not latch. Shell uses eight keys per seam. Drawer uses four side keys and two floor keys when enabled.</HelpTip></HelpRow>
      {/if}
      {#if plan.hybrid}<div class="dimensionSummary">
        <HelpRow><strong>Floor joint</strong><HelpTip label="About sample print assumptions">Trial dimensions target a 0.4 mm nozzle and 0.2 mm layers: a nominal 0.8 mm lip spans four layers when printed flat. With divider slots, the rear section prints floor down and its raised lap tongue needs local support review in the slicer. Without slots, it prints rear-end down. Check thin features and first-layer expansion. The 0.1 mm vertical gap and friction tips require a physical fit test.</HelpTip></HelpRow>
        <DimensionReadout label="Floor lip thickness" size={[plan.lapWeb]} />
        <DimensionReadout label="Vertical gap" size={[plan.lapGap]} />
        <DimensionReadout label="Joint overlap" size={[plan.lapLength]} />
        <DimensionReadout label="Key seat depth" size={[plan.keySeatDepth]} />
      </div>{/if}
      <HelpRow><span>Assembly</span><HelpTip label="About assembling split parts">Press the shell keys into place before connecting neighbouring modules. The tested shells hold firmly without glue. Drawer keys can take more effort to seat. For Lap and keys, glue the drawer sections as in the tested assembly.</HelpTip></HelpRow>
      </section></details>
    {/if}
    {#if plan.errors.length}<section>{#each plan.errors as message}<p role="alert">{message}</p>{/each}</section>{/if}
    {#if upperPlan?.errors.length}<section>{#each upperPlan.errors as message}<p role="alert">Upper drawer: {message}</p>{/each}</section>{/if}
</details>
{:else if model}
  <details open>
    <summary>Export parts</summary>
    <section>
      {#each exportSets as set (set.id)}
        <div class="part">
          <strong>{set.name}</strong>
          <div class="dimensionSummary">
            {#if set.part !== 'divider'}<DimensionReadout label="Assembled length" size={[module.params.depth]} />{/if}
            <DimensionReadout label="Print pieces" value={String(set.items.reduce((total, item) => total + item.quantity, 0))} />
            {#if set.part !== 'divider'}<DimensionReadout label="Joining keys" value={String(set.pieces.filter(piece => piece.key).length)} />{/if}
            {#each set.items as item}
              <DimensionReadout label={item.name} size={item.assembledSize} />
            {/each}
            {#if set.plates > 1}<DimensionReadout label="Plate arrangement" value={`${set.plates} plates in the slicer`} />{/if}
          </div>
          {#if !set.fits}<output class="oversize">Exceeds print volume</output>{/if}
          <div class="actions">
            <button onclick={() => onpreview(set.id)}>View set</button>
            <button disabled={!set.fits || busy} onclick={() => download(set.id, '3mf')}>Download 3MF</button>
          </div>
          {#if set.part === 'drawer'}
            {#if (plan.rearDrawerFloorDown && plan.drawerCuts.length) || (upperPlan?.rearDrawerFloorDown && upperPlan.drawerCuts.length)}
              <output class="oversize">Slotted rear sections print floor down. Check local supports under the raised floor overlap before printing.</output>
            {/if}
            <HelpRow><button disabled={busy} onclick={() => download('closed-front-fit-test', '3mf')}>Closed front fit test · 3MF</button><HelpTip label="About the front fit test">Exports the closed front at full height with 25 mm of floor and side walls. Includes the real handle socket, clip pocket and sloping reinforcement. Print floor down and try one of your existing handles.</HelpTip></HelpRow>
          {/if}
        </div>
      {/each}
      {#if plan.divider && module.params.depth === 390 && plan.drawerCuts.length === 1}
        <HelpRow><button disabled={busy} onclick={() => download('divider-rear-replacement-380', '3mf')}>Rear replacement for 380 mm shell · 3MF</button><HelpTip label="About rear replacement">For the front section already printed from this 390 mm drawer. Keeps its joint position and shortens the rear section by 10 mm. Use both original print settings and original joint clearance.</HelpTip></HelpRow>
      {/if}
      {#if error}<p role="alert">{error}</p>{/if}
    </section>
  </details>
{/if}

<style>
  details { border-bottom: var(--borderThin); }
  section { padding: 0.85rem 1rem; display: flex; flex-direction: column; gap: 0.8rem; }
  .grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 0.75rem; }
  label { display: flex; flex-direction: column; gap: 0.35rem; min-width: 0; }
  .check { flex-direction: row; align-items: center; }
  .check input { appearance: auto; position: static; opacity: 1; width: 1rem; height: 1rem; margin: 0; }
  input[type='number'] { width: 100%; box-sizing: border-box; border: var(--borderThin); border-radius: 0.3rem; padding: 0.4rem; background: var(--inputBg); color: var(--fg); font: inherit; }
  button { font: inherit; color: var(--fg); padding: 0.4rem 0.65rem; background: var(--contrastLow); border: var(--borderThin); border-radius: 0.3rem; cursor: pointer; }
  button:disabled { opacity: 0.4; cursor: default; }
  .part { display: flex; flex-direction: column; gap: 0.4rem; border-top: var(--borderThin); padding-top: 0.65rem; }
  .actions { display: flex; flex-wrap: wrap; gap: 0.4rem; }
  output { font-size: 0.9375em; }
  .oversize { color: #ef987d; }
  [role='alert'] { color: #ef987d; margin: 0; }
</style>
