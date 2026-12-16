<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import HelpRow from '../HelpRow.svelte';
  import HelpTip from '../HelpTip.svelte';
  let {
    print,
    project,
    selection,
    scope,
    opening,
    projectName,
    title = 'Kallax Custom Designer',
    useProjectTitle = false,
    testPhase = true,
    headerExtra,
    notice,
    selectionTitle = 'Selected',
    selectionShortcut = 'Selection',
    label = 'Layout properties',
    printOpen = $bindable(false),
    projectOpen = $bindable(false),
    selectionOpen = $bindable(true)
  }: {
    print: Snippet;
    project: Snippet;
    selection: Snippet;
    scope: string;
    opening?: [number, number, number];
    projectName?: string;
    title?: string;
    useProjectTitle?: boolean;
    testPhase?: boolean;
    headerExtra?: Snippet;
    notice?: Snippet;
    selectionTitle?: string;
    selectionShortcut?: string;
    label?: string;
    printOpen?: boolean;
    projectOpen?: boolean;
    selectionOpen?: boolean;
  } = $props();
  const uid = $props.id();
  async function reveal(section: 'print' | 'project' | 'selection') {
    if (section === 'print') printOpen = true;
    if (section === 'project') projectOpen = true;
    if (section === 'selection') selectionOpen = true;
    await tick();
    document.getElementById(`${uid}-${section}`)?.querySelector('summary')?.scrollIntoView({ block: 'nearest' });
  }
</script>

<aside class="shelfEditor panelContent" aria-label={label}>
  <header class="editorNavigation">
    <h1>{useProjectTitle && projectName ? projectName : title}</h1>
    {#if testPhase}<p class="testPhase" role="note" aria-label="Custom Designer test phase">
      Test phase · Fit, strength and printability are still being validated.
    </p>{/if}
    {#if !useProjectTitle && projectName && projectName !== title}<div class="projectIdentity">{projectName}</div>{/if}
    {@render headerExtra?.()}
    {#if opening}<HelpRow>
        <small>Opening · {opening.map((value) => Number(value.toFixed(2))).join(' × ')} mm</small>
        <HelpTip label="About the project opening">
          Width × height × depth of the current project opening. Edit its dimensions in Project → Options → Opening
          dimensions.
        </HelpTip>
      </HelpRow>{/if}
  </header>
  {@render notice?.()}
  <nav class="inspectorShortcuts" aria-label="Inspector sections">
    <button aria-controls={`${uid}-print`} aria-expanded={printOpen} onclick={() => reveal('print')}>Print</button>
    <button aria-controls={`${uid}-project`} aria-expanded={projectOpen} onclick={() => reveal('project')}>
      Project
    </button>
    <button aria-controls={`${uid}-selection`} aria-expanded={selectionOpen} onclick={() => reveal('selection')}>
      {selectionShortcut}
    </button>
  </nav>
  <details class="shelfInspectorGroup" id={`${uid}-print`} bind:open={printOpen}>
    <summary class="shelfGroupHeading">
      Print setup <span class="shelfScope">Entire project</span>
    </summary>
    {@render print()}
  </details>
  <details class="shelfInspectorGroup" id={`${uid}-project`} bind:open={projectOpen}>
    <summary class="shelfGroupHeading">Project</summary>
    {@render project()}
  </details>
  <details class="shelfInspectorGroup" id={`${uid}-selection`} bind:open={selectionOpen}>
    <summary class="shelfGroupHeading shelfModuleHeading">
      {selectionTitle} <span class="shelfScope">{scope}</span>
    </summary>
    {@render selection()}
  </details>
</aside>

<style>
  .testPhase {
    margin: 0;
    padding: var(--ui-space, 0.625rem);
    border: 1px solid var(--ui-warning-text, var(--fgMuted));
    border-radius: var(--ui-radius, 0.25rem);
    background: var(--ui-warning-bg, var(--contrastLow));
    color: var(--ui-warning-text, var(--fg));
  }
  header {
    padding: var(--ui-space);
    border-bottom: var(--borderThin);
    display: grid;
    gap: var(--ui-gap);
  }
  h1 {
    font-size: var(--fontSize-2, 1.25rem);
    margin: 0;
  }
  small,
  .projectIdentity {
    color: var(--fgMuted);
    overflow-wrap: anywhere;
  }
  aside {
    height: 100%;
    min-width: 0;
    overflow: auto;
    border-left: var(--borderThin);
    background: var(--bg);
    font-size: var(--ui-font, 1rem);
  }
  summary {
    display: list-item;
    list-style: disclosure-closed inside;
    cursor: pointer;
  }
  details[open] > summary {
    list-style: disclosure-open inside;
  }
  button {
    font: inherit;
    min-width: 0;
  }
  aside :global(input:not([type='checkbox'], [type='range'], [type='color'])),
  aside :global(select) {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    font: inherit;
    color: var(--fg);
    border: var(--borderThin);
    border-radius: var(--ui-radius, 0.4rem);
    min-height: var(--ui-control, 2.5rem);
    padding: var(--ui-gap, 0.45rem);
    background: var(--inputBg);
  }
</style>
