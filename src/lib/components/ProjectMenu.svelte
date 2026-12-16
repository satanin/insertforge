<script lang="ts">
  import { tick } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import { createNewProject, getProject, importProject, saveProjectNow, switchWorkspace } from '$lib/stores/project.svelte';
  import { exportProjectToJson, importProjectFromJson, loadWorkspaceProject } from '$lib/utils/storage';
  import { sanitizeExportName } from '$lib/utils/exportNames';
  import type { ProjectType } from '$lib/types/project';
  import { KALLAX_CUSTOM_WORKSPACE_NAME } from '$lib/models/kallaxCustomDesigner';
  import { KALLAX_MODULAR_TESTED_OPENING_HEIGHT, KALLAX_MODULAR_WORKSPACE_NAME, KALLAX_REFERENCE } from '$lib/models/shelfReference';

  let dialog: HTMLDialogElement;
  let fileInput: HTMLInputElement;
  let type = $state<ProjectType>('insert');
  let name = $state('');
  let error = $state('');
  const project = $derived(getProject());
  const activeType = $derived(project.projectType ?? 'insert');
  const workspaceLabels = { insert: 'Box insert', 'shelf-storage': KALLAX_MODULAR_WORKSPACE_NAME, 'kallax-custom': KALLAX_CUSTOM_WORKSPACE_NAME, 'game-mat-tube': 'Game Mat Tube' };
  const workspaces = [
    { type: 'game-mat-tube', description: 'Test phase · Threaded storage tubes for rolled game mats, divided to fit your printer.' },
    { type: 'insert', description: 'Design layered inserts for cards, tokens, miniatures and boards.' },
    { type: 'shelf-storage', description: 'Build up a KALLAX opening with modular drawers.' },
    { type: 'kallax-custom', description: 'Test phase · Arrange independent shells. Fit, strength and printability are still being validated.' }
  ] as const;
  let projectNames = $state<Partial<Record<ProjectType, string>>>({});
  let newProjectOpen = $state(false);
  let shownOnEntry = false;
  const welcomeStorageKey = 'insertforge-project-welcome-seen';

  afterNavigate(async ({ to }) => {
    if (shownOnEntry || to?.route.id !== '/' || to.url.searchParams.get('hideUI') === '1') return;
    shownOnEntry = true;
    await tick();
    try {
      if (localStorage.getItem(welcomeStorageKey)) return;
      open();
      if (dialog.open) localStorage.setItem(welcomeStorageKey, 'true');
    } catch {
      // The manual Projects button stays available if browser storage is blocked.
    }
  });

  function open() {
    if (!dialog || dialog.open) return;
    type = activeType;
    name = '';
    error = '';
    newProjectOpen = false;
    projectNames = { [activeType]: project.name };
    for (const workspace of workspaces) {
      if (workspace.type === activeType) continue;
      try {
        projectNames[workspace.type] = loadWorkspaceProject(workspace.type)?.name;
      } catch (e) {
        error = e instanceof Error ? e.message : 'Could not read the saved workspace.';
      }
    }
    dialog.showModal();
  }
  function confirmReplacement(destination: ProjectType) {
    const existing = destination === activeType ? project.name : loadWorkspaceProject(destination)?.name;
    return existing === undefined || window.confirm(
      `Replace "${existing}" in ${workspaceLabels[destination]}? You can export that project as JSON to keep a copy.`
    );
  }
  function openWorkspace(workspaceType: ProjectType) {
    error = '';
    try {
      switchWorkspace(workspaceType);
      dialog.close();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not open the workspace.';
    }
  }
  function create(event: SubmitEvent) {
    event.preventDefault();
    error = '';
    try {
      if (!confirmReplacement(type)) return;
      createNewProject(type, name, true);
      dialog.close();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not create the project.';
    }
  }
  function download() {
    saveProjectNow();
    const url = URL.createObjectURL(new Blob([exportProjectToJson(project)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeExportName(project.name)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function load(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = importProjectFromJson(await file.text());
      if (!data) throw new Error('Invalid project JSON.');
      if (!confirmReplacement(data.projectType ?? 'insert')) return;
      importProject(data);
      saveProjectNow();
      dialog.close();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not open this project.';
    } finally {
      input.value = '';
    }
  }
</script>

<button class="projectMenuButton" onclick={open} title="Project menu">
  <span class="projectName">{project.name}</span>
  <span class="projectType">{workspaceLabels[activeType]}</span>
  <span aria-hidden="true">▾</span>
</button>

<dialog bind:this={dialog} aria-labelledby="project-menu-title">
    <header>
      <h2 id="project-menu-title">Projects</h2>
      <button type="button" aria-label="Close project menu" onclick={() => dialog.close()}>×</button>
    </header>
    <div class="workspaceChoices">
      {#each workspaces as workspace (workspace.type)}
        {@const label = workspaceLabels[workspace.type]}
        {@const savedName = projectNames[workspace.type]}
        <button class="workspaceCard" type="button" aria-label={`${savedName ? 'Continue' : 'Open'} ${label}`} aria-describedby={`workspace-description-${workspace.type}${savedName ? ` workspace-project-${workspace.type}` : ''}`} onclick={() => openWorkspace(workspace.type)}>
          <span class="preview" aria-hidden="true">
            <svg viewBox="0 0 160 110" aria-hidden="true" fill="var(--contrastLow)" stroke="var(--fgPrimary)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
              {#if workspace.type === 'game-mat-tube'}
                <g transform="rotate(25 80 55)">
                  <path d="M60 16 Q80 6 100 16 L100 94 Q80 104 60 94 Z" />
                  <ellipse cx="80" cy="16" rx="20" ry="6" fill="var(--inputBg)" />
                  <path d="M60 52 Q80 62 100 52 M60 57 Q80 67 100 57" fill="none" />
                </g>
              {:else if workspace.type === 'insert'}
                <rect x="30" y="8" width="100" height="94" rx="3" />
                <g fill="var(--inputBg)">
                  <rect x="36" y="14" width="39" height="53" rx="2" />
                  <rect x="81" y="14" width="43" height="24" rx="2" />
                  <rect x="81" y="44" width="43" height="23" rx="2" />
                  <rect x="36" y="73" width="88" height="23" rx="2" />
                </g>
                <path d="M42 22 H69 M42 28 H69 M42 34 H69 M91 84 H113" fill="none" />
              {:else if workspace.type === 'shelf-storage'}
                <rect x="30" y="8" width="100" height="94" rx="3" />
                <g fill="var(--inputBg)">
                  <rect x="36" y="14" width="41" height="24" rx="2" /><rect x="83" y="14" width="41" height="24" rx="2" />
                  <rect x="36" y="44" width="41" height="24" rx="2" /><rect x="83" y="44" width="41" height="24" rx="2" />
                  <rect x="36" y="74" width="41" height="22" rx="2" /><rect x="83" y="74" width="41" height="22" rx="2" />
                </g>
                <path d="M51 25 H62 M98 25 H109 M51 55 H62 M98 55 H109 M51 84 H62 M98 84 H109" fill="none" />
              {:else}
                <rect x="30" y="8" width="100" height="94" rx="3" />
                <g fill="var(--inputBg)">
                  <rect x="36" y="14" width="55" height="28" rx="2" /><rect x="36" y="48" width="55" height="26" rx="2" />
                  <rect x="97" y="14" width="27" height="60" rx="2" /><rect x="36" y="80" width="88" height="16" rx="2" />
                </g>
              {/if}
            </svg>
          </span>
          <span class="workspaceDetails">
            <strong>{label}</strong>
            <span class="description" id={`workspace-description-${workspace.type}`}>{workspace.description}</span>
            {#if workspace.type === 'shelf-storage'}<span class="description">Fitted opening · {KALLAX_REFERENCE.width} × {KALLAX_MODULAR_TESTED_OPENING_HEIGHT} × {KALLAX_REFERENCE.depth} mm</span>{/if}
            <span class="workspaceAction" id={`workspace-project-${workspace.type}`}>{savedName ? `Continue · ${savedName}` : 'Open workspace'}</span>
          </span>
        </button>
      {/each}
    </div>
    {#if error}<p role="alert">{error}</p>{/if}
    <footer>
      <details bind:open={newProjectOpen}>
        <summary>New project</summary>
        <form onsubmit={create}>
          <label>Workspace <select bind:value={type}>
            {#each workspaces as workspace (workspace.type)}
              <option value={workspace.type}>{workspaceLabels[workspace.type]}</option>
            {/each}
          </select></label>
          <label>Project name <input bind:value={name} placeholder="Optional" /></label>
          <button type="submit" class="primary">Create project</button>
        </form>
      </details>
      <div class="fileActions">
      <button type="button" onclick={download}>Export current JSON</button>
      <button type="button" onclick={() => fileInput.click()}>Open project JSON…</button>
      <input bind:this={fileInput} type="file" accept=".json,application/json" onchange={load} hidden />
      </div>
    </footer>
</dialog>

<style>
  button, input { font: inherit; }
  button { cursor: pointer; color: var(--fg); background: var(--contrastLow); border: var(--borderThin); border-radius: 0.35rem; padding: 0.45rem 0.65rem; }
  button:hover { background: var(--contrastMedium); }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--fgPrimary); outline-offset: 3px; }
  .projectMenuButton { display: flex; align-items: center; gap: 0.5rem; min-width: 0; font-size: 0.75rem; }
  .projectName { max-width: 10rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .projectType { color: var(--fgMuted); font-size: 0.7rem; }
  dialog { box-sizing: border-box; width: min(55rem, calc(100vw - 2rem)); max-height: calc(100dvh - 2rem); overflow: auto; padding: 1.25rem; color: var(--fg); background: var(--bg); border: var(--borderThin); border-radius: 0.65rem; }
  dialog::backdrop { background: rgb(0 0 0 / 60%); }
  form { display: flex; flex-direction: column; gap: 0.65rem; padding-top: 0.65rem; }
  header, footer, .fileActions { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
  header { justify-content: space-between; margin-bottom: 1rem; }
  h2 { margin: 0; font-size: 1.15rem; }
  form label { display: grid; gap: 0.35rem; font-size: 0.875rem; }
  form input, form select { font: inherit; width: 100%; box-sizing: border-box; color: var(--fg); background: var(--inputBg); border: var(--borderThin); border-radius: 0.35rem; padding: 0.5rem; }
  .workspaceChoices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 0.75rem; }
  .workspaceCard { display: grid; grid-template-columns: 5rem minmax(0, 1fr); align-items: stretch; gap: 0.75rem; min-width: 0; padding: 0.65rem; text-align: start; font-weight: 400; }
  .workspaceDetails { display: flex; flex-direction: column; gap: 0.45rem; min-width: 0; }
  .workspaceCard strong { font-size: 1rem; font-weight: 650; }
  .workspaceCard:hover { border-color: var(--fgPrimary); }
  .preview { display: block; height: 100%; min-height: 7rem; background: var(--inputBg); border-radius: 0.3rem; pointer-events: none; overflow: hidden; }
  .preview svg { display: block; width: 100%; height: 100%; }
  .description { font-size: var(--ui-meta, 0.85rem); line-height: 1.4; color: var(--fgMuted); }
  .workspaceAction { margin-top: auto; padding-top: 0.35rem; color: var(--fgPrimary); overflow-wrap: anywhere; }
  footer { justify-content: space-between; align-items: flex-start; border-top: var(--borderThin); padding-top: 1rem; margin-top: 1rem; }
  summary { padding: 0.45rem 0.25rem; cursor: pointer; }
  .primary { border-color: var(--fgPrimary); }
  @media (max-width: 1100px) { .projectMenuButton { flex-wrap: wrap; gap: 0.2rem; } .projectName { max-width: 7rem; } }
  @media (max-width: 768px) { .projectName { display: none; } .projectType { max-width: 7rem; } .workspaceCard { grid-template-columns: 5rem minmax(0, 1fr); } }
  @media (max-width: 540px) { .workspaceChoices { grid-template-columns: minmax(0, 1fr); } }
</style>
