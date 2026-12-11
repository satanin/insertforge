<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ConfirmActionButton } from '@tableslayer/ui';
  import { getProject, applyShelfProjectOptions, resetShelfDefaults } from '$lib/stores/project.svelte';
  import { defaultShelfDrawerParams, STANDARD_SHELF_DEPTH, DEFAULT_SHELF_DRAWER_COLOR, DEFAULT_SHELF_SHELL_COLOR, DEFAULT_SHELF_TRIM_COLOR } from '$lib/models/shelfStorage';
  import { KALLAX_REFERENCE } from '$lib/models/shelfReference';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import DimensionReadout from './DimensionReadout.svelte';
  import ShelfJointDesignPicker from './ShelfJointDesignPicker.svelte';
  import { SHELF_DRAWER_COLUMNS, SHELF_DRAWER_ROWS, shelfDrawerFootprint } from '$lib/models/shelfDrawerNames';
  import { upperShelfDrawerParams } from '$lib/models/shelfStorage';
  let { projectExport, projectFiles, open = $bindable(false) }: { projectExport?: Snippet; projectFiles?: Snippet; open?: boolean } = $props();
  const project = $derived(getProject());
  const drawers = $derived((project.shelfModules ?? []).filter(module => module.type === 'card-drawer'));
  const depth = $derived(project.shelfOptions?.depth ?? drawers[0]?.params.depth ?? defaultShelfDrawerParams.depth);
  const labelWindow = $derived(project.shelfOptions?.labelWindow ?? (drawers[0]?.params.labelWindow !== false));
  const openShellBack = $derived(project.shelfOptions?.openShellBack ?? false);
  const mixedShellBacks = $derived(drawers.some(module => (module.params.openShellBack === true) !== openShellBack));
  const jointStyle = $derived(project.shelfOptions?.jointStyle ?? drawers[0]?.params.manufacturing?.jointStyle ?? 'divider-dovetail');
  const mixedJointStyles = $derived(drawers.flatMap(({ params }) => [
    params.manufacturing?.jointStyle ?? 'divider-dovetail',
    ...(params.rows === 2 && params.stackedDrawers ? [upperShelfDrawerParams(params).manufacturing?.jointStyle ?? 'divider-dovetail'] : [])
  ]).some(style => style !== jointStyle));
  let error = $state(''), message = $state('');
  let resetProjectRevision = $state(0);
  const customCount = $derived(drawers.filter(module => module.customSettings?.depth || module.customSettings?.labelWindow).length);
  const mixedDepth = $derived(new Set(drawers.map(module => module.params.depth)).size > 1);
  const mixedWindows = $derived(new Set(drawers.map(module => module.params.labelWindow !== false)).size > 1);
  const colourFields = [
    { key: 'shellColor', label: 'Shell colour', fallback: DEFAULT_SHELF_SHELL_COLOR },
    { key: 'drawerColor', label: 'Drawer colour', fallback: DEFAULT_SHELF_DRAWER_COLOR },
    { key: 'handleColor', label: 'Handle colour', fallback: '#df9756' },
    { key: 'trimColor', label: 'Trims colour', fallback: DEFAULT_SHELF_TRIM_COLOR }
  ] as const;
  const mixedColours = $derived(colourFields.some(field => field.key !== 'trimColor' && new Set(drawers.map(module => module.params[field.key as 'shellColor' | 'drawerColor' | 'handleColor'] ?? field.fallback)).size > 1));
  function apply(options: Partial<import('$lib/types/project').ShelfProjectOptions>) {
    const result = applyShelfProjectOptions(options);
    error = result.error;
    message = error ? '' : Object.keys(options).length === 1 && 'trimColor' in options ? 'Updated project trims.' : `Updated ${result.count} drawers.`;
  }
</script>

<details bind:open class="projectOptions shelfInspectorGroup" id="shelf-project-options">
  <summary class="shelfGroupHeading">Project</summary>
  <div class="optionsBody">
    <div class="shelfLengthField">
      <div class="shelfLengthHeader">
        <HelpRow><label for="project-drawer-length">Module length · without handle (mm)</label><HelpTip label="About project module length">Exterior shell length, excluding the handle. Changing this updates every single and double drawer module, including custom lengths, and sets the length for new modules. Default restores {STANDARD_SHELF_DEPTH} mm for all drawer modules. Existing walls, sliding clearances, manufacturing joints and front alignment are preserved. Frame snapshots keep their saved dimensions.</HelpTip></HelpRow>
        <button title={`Reset all drawer lengths to ${STANDARD_SHELF_DEPTH} mm`} disabled={depth === STANDARD_SHELF_DEPTH && drawers.every(module => module.params.depth === STANDARD_SHELF_DEPTH && !module.customSettings?.depth)} onclick={() => apply({ depth: STANDARD_SHELF_DEPTH })}>Default</button>
      </div>
      <input id="project-drawer-length" type="number" min="45" max="1000" step="1" value={depth} onchange={event => apply({ depth: event.currentTarget.valueAsNumber })} />
    </div>
    <div class="dimensionSummary">
      <DimensionReadout label="Drawers" value={String(drawers.length)} />
      {#each SHELF_DRAWER_ROWS as rows}
        {#each SHELF_DRAWER_COLUMNS as columns}
          {@const count = drawers.filter(({ params }) => (params.columns ?? 1) === columns && (params.rows ?? 1) === rows).length}
          {#if count}<DimensionReadout label={`Drawer ${shelfDrawerFootprint(columns, rows)}`} value={String(count)} />{/if}
        {/each}
      {/each}
    </div>
  </div>
  {@render projectExport?.()}
  <details>
    <summary>Options</summary>
    <div class="optionsBody">
    {#key resetProjectRevision}
    <ConfirmActionButton action={() => {
      error = resetShelfDefaults();
      message = error ? '' : 'Project settings restored.';
      resetProjectRevision += 1;
    }} actionButtonText="Reset project" portal=".appContainer">
      {#snippet trigger({ triggerProps })}
        <button type="button" {...triggerProps}>Reset project to default values</button>
      {/snippet}
      {#snippet actionMessage()}<p>Restore the project and all module settings? Modules keep their names, footprints and saved positions.</p>{/snippet}
    </ConfirmActionButton>
    {/key}
    <div class="jointDesignField">
      <HelpRow><span>Drawer joint design</span><HelpTip label="About project drawer joints">Choose the joint for all drawers when split for printing, including both drawers in a shared shell. A drawer can then use a different joint in Selected module.</HelpTip></HelpRow>
      <ShelfJointDesignPicker value={jointStyle} onchange={style => { if (style !== 'keys') apply({ jointStyle: style }); }} />
      {#if mixedJointStyles}<output>Some drawers use a different joint.</output>{/if}
    </div>
    <HelpRow><label class="check"><input type="checkbox" checked={labelWindow} onchange={event => apply({ labelWindow: event.currentTarget.checked })} /> Identification window</label><HelpTip label="About project identification windows">Changing this enables or closes the identification windows on every drawer, including custom window options, and sets the default for new drawers. Double drawers retain their one/two window setting and handle width. Drawer geometry, exports and both previews update together.</HelpTip></HelpRow>
    <HelpRow><label class="check"><input type="checkbox" checked={openShellBack} indeterminate={mixedShellBacks} onchange={event => apply({ openShellBack: event.currentTarget.checked })} /> Open shell back</label><HelpTip label="About opening all shell backs">Applies to all drawer shells and sets the default for new modules. You can still change individual shells in Selected module.</HelpTip></HelpRow>
    <details class="shelfNestedDisclosure">
      <summary>Project colours</summary>
      <div class="colourBody">
    <HelpRow><span>All modules</span><HelpTip label="About project colours">Shell, drawer and handle colours apply to all drawers and become defaults for new ones. Colours beside a module's name change only that module; changing a project colour replaces that colour on every drawer. Trims share one project colour. Dimensions and connections stay unchanged.</HelpTip></HelpRow>
    <div class="colourGrid">
      {#each colourFields as field}
        <label>{field.label}<input type="color" value={project.shelfOptions?.[field.key] ?? field.fallback} onchange={e => apply({ [field.key]: e.currentTarget.value })} /></label>
      {/each}
    </div>
    {#if mixedColours}<output>Current drawers use different colours.</output>{/if}
      </div>
    </details>
    {#if mixedDepth || mixedWindows}<output>Current drawers have different {mixedDepth && mixedWindows ? 'lengths and window options' : mixedDepth ? 'lengths' : 'window options'}.</output>{/if}
    {#if customCount}<output>{customCount} customised drawer(s). Changing a project option replaces that option on every drawer.</output>{/if}
    {#if (project.shelfModules ?? []).some(module => module.type === 'open-frame')}<output>Open frames keep their saved dimensions.</output>{/if}
    {#if depth > KALLAX_REFERENCE.depth}<output class="notice">Requested shell length exceeds the {KALLAX_REFERENCE.depth} mm reference opening depth by {(depth - KALLAX_REFERENCE.depth).toFixed(1)} mm.</output>{/if}
    {#if error}<p role="alert">{error}</p>{/if}
    {#if message}<output>{message}</output>{/if}
  </div>
  </details>
  {#if projectFiles}
    <details><summary>Project files</summary><div class="optionsBody">{@render projectFiles()}</div></details>
  {/if}
</details>

<style>
  .jointDesignField { display: grid; gap: 0.35rem; }
  .projectOptions { border-bottom: 2px solid var(--shelf-control-border); }
  .optionsBody { display: flex; flex-direction: column; gap: 0.75rem; padding: 1rem; }
  .colourBody { display: flex; flex-direction: column; gap: 0.75rem; padding: 0.85rem; }
  details { border-bottom: var(--borderThin); }
  label { display: flex; flex-direction: column; gap: 0.35rem; width: 100%; }
  .check { flex-direction: row; align-items: center; }
  input[type='number'] { width: 100%; box-sizing: border-box; background: var(--inputBg); color: var(--fg); font: inherit; min-height: 2.5rem; border-radius: 0.4rem; padding: 0.45rem 0.6rem; }
  input[type='checkbox'] { appearance: auto; position: static; opacity: 1; width: 1rem; height: 1rem; flex-shrink: 0; margin: 0; }
  .colourGrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-gap, 0.75rem); }
  input[type='color'] { width: 100%; box-sizing: border-box; height: var(--ui-control, 2.5rem); min-height: var(--ui-control, 2.5rem); padding: 0.15rem; background: var(--inputBg); border: var(--borderThin); border-radius: 0.4rem; }
  output, p { font-size: 0.85rem; margin: 0; }
  .notice, [role='alert'] { padding: 0.65rem; background: #fff3d9; color: #583108; border: 1px solid #a86817; border-radius: 0.35rem; }
</style>
