<script lang="ts">
  import { onDestroy, type Snippet } from 'svelte';
  import { BufferGeometry, EdgesGeometry, Float32BufferAttribute } from 'three';
  import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
  import CustomWorkspaceFrame from './CustomWorkspaceFrame.svelte';
  import CustomWorkspaceInspector from './CustomWorkspaceInspector.svelte';
  import CustomPrintSetup from './CustomPrintSetup.svelte';
  import DimensionReadout from '../DimensionReadout.svelte';
  import type { CustomPrintVolume, KallaxCustomDesigner } from '$lib/models/kallaxCustomDesigner';
  import HelpRow from '../HelpRow.svelte';
  import HelpTip from '../HelpTip.svelte';
  import TrayViewer from '../TrayViewer.svelte';
  import KallaxDovetailLayout from './KallaxDovetailLayout.svelte';
  import CustomDesignerWarnings from './CustomDesignerWarnings.svelte';
  import type { DovetailLayout } from '$lib/models/kallaxCustomDovetails';
  let {
    data,
    navigation,
    projectName,
    isMobile = false,
    onSave,
    editing,
    onSelectPart,
    selectedShellId,
    selectedDrawerId,
    onLayout,
    onManufacturing
  }: {
    data: KallaxCustomDesigner;
    navigation?: Snippet;
    projectName?: string;
    isMobile?: boolean;
    onSave: (volume?: CustomPrintVolume) => string | null;
    editing?: Snippet<[Snippet?]>;
    onSelectPart?: (shellId: string, drawerId?: string) => void;
    selectedShellId?: string;
    selectedDrawerId?: string;
    onLayout: () => void;
    onManufacturing: () => void;
  } = $props();
  let parts = $state<
    {
      id: string;
      ownerDrawerId?: string;
      kind: string;
      ownerShellId: string;
      geometry: BufferGeometry;
      compartments: number;
      dividerNormal?: 'x' | 'y';
    }[]
  >([]);
  let dividerView = $state('all');
  let focusShell = $state('');
  const orderedShells = $derived([...data.layout.regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x));
  const compartmentCount = $derived(parts.reduce((sum, part) => sum + part.compartments, 0));
  const removableCount = $derived(parts.filter((p) => p.kind === 'divider').length);
  let showDividers = $state(true),
    dividerLift = $state(0);
  let dovetails = $state<DovetailLayout | null>(null);
  let warnings = $state<string[]>([]);
  let error = $state(''),
    loading = $state(true),
    extraction = $state(0),
    shells = $state(true),
    drawers = $state(true);
  let geometry = $state<BufferGeometry | null>(null);
  let inspectionEdges = $state<BufferGeometry | null>(null);
  let faceRanges: { end: number; shellId: string; drawerId?: string }[] = [];
  $effect(() => {
    const snapshot = JSON.parse(JSON.stringify(data));
    const worker = new Worker(new URL('../../workers/kallaxCustomPreview.worker.ts', import.meta.url), {
      type: 'module'
    });
    worker.onmessage = ({ data: result }) => {
      loading = false;
      if (result.error) {
        error = result.error;
        return;
      }
      warnings = result.warnings ?? [];
      error = '';
      for (const part of parts) part.geometry.dispose();
      dovetails = result.dovetails;
      parts = result.parts.map(
        (part: {
          kind: string;
          id: string;
          ownerDrawerId?: string;
          ownerShellId: string;
          compartments: number;
          dividerNormal?: 'x' | 'y';
          position: Float32Array;
          normal: Float32Array;
          color: Float32Array;
        }) => {
          const geometry = new BufferGeometry();
          geometry.setAttribute('position', new Float32BufferAttribute(part.position, 3));
          geometry.setAttribute('normal', new Float32BufferAttribute(part.normal, 3));
          geometry.setAttribute('color', new Float32BufferAttribute(part.color, 3));
          return {
            kind: part.kind,
            id: part.id,
            ownerDrawerId: part.ownerDrawerId,
            ownerShellId: part.ownerShellId,
            geometry,
            compartments: part.compartments,
            dividerNormal: part.dividerNormal
          };
        }
      );
    };
    worker.onerror = () => {
      loading = false;
      error = 'Unable to generate basic preview. Return to the 2D layout and try again.';
    };
    worker.postMessage(snapshot);
    return () => {
      worker.terminate();
    };
  });
  onDestroy(() => {
    for (const part of parts) part.geometry.dispose();
  });
  $effect(() => {
    let faces = 0;
    const ranges: typeof faceRanges = [];
    const copies = parts
      .filter(
        (p) =>
          (!focusShell || p.ownerShellId === focusShell) &&
          (p.kind === 'shell'
            ? shells
            : p.kind === 'divider'
              ? showDividers && (dividerView === 'all' || p.dividerNormal === dividerView)
              : drawers)
      )
      .map((p) => {
        const copy = p.geometry.clone();
        if (p.kind !== 'shell') copy.translate(0, (-extraction * data.depth) / 100, 0);
        if (p.kind === 'divider') copy.translate(0, 0, (dividerLift * data.layout.height) / 100);
        faces += (copy.index?.count ?? copy.getAttribute('position').count) / 3;
        ranges.push({ end: faces, shellId: p.ownerShellId, drawerId: p.kind === 'drawer' ? p.id : p.ownerDrawerId });
        return copy;
      });
    const merged = copies.length ? mergeGeometries(copies) : null;
    for (const copy of copies) copy.dispose();
    geometry = merged;
    faceRanges = ranges;
    const edges = merged && focusShell && shells ? new EdgesGeometry(merged, 15) : null;
    inspectionEdges = edges;
    return () => {
      merged?.dispose();
      edges?.dispose();
    };
  });
  function pickFace(face: number) {
    const part = faceRanges.find((range) => face < range.end);
    if (part) onSelectPart?.(part.shellId, part.drawerId);
  }
  let selectedEdges = $state<BufferGeometry | null>(null);
  $effect(() => {
    const copies = parts
      .filter(
        (part) =>
          (!focusShell || part.ownerShellId === focusShell) &&
          (selectedDrawerId
            ? part.id === selectedDrawerId ||
              (part.kind === 'drawer' &&
                part.ownerShellId === selectedShellId &&
                !data.interiors?.levels.some((level) => level.id === selectedDrawerId.split('/')[0]))
            : part.kind === 'shell' && part.ownerShellId === selectedShellId) &&
          (part.kind === 'shell' ? shells : drawers)
      )
      .map((part) => {
        const copy = part.geometry.clone();
        if (part.kind !== 'shell') copy.translate(0, (-extraction * data.depth) / 100, 0);
        return copy;
      });
    const merged = copies.length ? mergeGeometries(copies) : null;
    const edges = merged ? new EdgesGeometry(merged, 15) : null;
    for (const copy of copies) copy.dispose();
    merged?.dispose();
    selectedEdges = edges;
    return () => edges?.dispose();
  });
</script>

<section class="preview" aria-label="Basic Kallax 3D preview">
  <CustomWorkspaceFrame {isMobile} {navigation}>
    {#snippet inspector()}
      {#if editing}
        {@render editing(assemblyControls)}
      {:else}
        <CustomWorkspaceInspector
          label="Preview properties"
          opening={[data.layout.width, data.layout.height, data.depth]}
          {projectName}
          scope={focusShell ? `Shell ${orderedShells.findIndex((shell) => shell.id === focusShell) + 1}` : 'Assembly'}
          print={printSettings}
          project={projectOptions}
          selection={assemblyControls}
        />
      {/if}
      {#snippet printSettings()}<CustomPrintSetup volume={data.manufacturing} {onSave} />{/snippet}
      {#snippet projectOptions()}
        <div class="projectBody">
          <div class="dimensionSummary">
            <DimensionReadout label="Opening width" size={[data.layout.width]} />
            <DimensionReadout label="Opening height" size={[data.layout.height]} />
            <DimensionReadout label="Common depth" size={[data.depth]} />
          </div>
          <div class="actions" data-ui-actions>
            <button onclick={onLayout}>Edit project options</button>
            <button onclick={onManufacturing}>Preview plates and export</button>
          </div>
        </div>
      {/snippet}
      {#snippet assemblyControls()}
        <div class="controls">
          <HelpRow>
            <strong>Basic assembly</strong>
            <HelpTip label="About basic 3D preview">
              Neighbouring shells use different blue shades to distinguish their boundaries, including the complete
              backs. Each shell has full-depth shelves and starts with one drawer, even before editing its layout. Only
              regions explicitly marked Open space have no drawer. Orange drawers have flat compartment floors and an
              open top. Configured compartments form fixed dividers at the configured height or separate slotted
              inserts. These are use positions, not printing orientations. Drawer fronts may have a finger opening or an
              integrated pull. Guides, drawer retention and removable fronts are not generated yet. This preview does
              not validate strength or printability. Shell view isolates a shell and outlines its visible edges for
              inspection; hide drawers to inspect the dovetail rails and sockets. Counts refer to the whole project.
            </HelpTip>
          </HelpRow>
          <label>
            Shell view
            <select bind:value={focusShell}>
              <option value="">Assembly</option>
              {#each orderedShells as shell, index (shell.id)}{#if !data.emptyShellIds?.includes(shell.id)}<option
                    value={shell.id}
                  >
                    Shell {index + 1}
                  </option>{/if}{/each}
            </select>
          </label>
          <label>
            <input type="checkbox" bind:checked={shells} />
            Show shells
          </label>
          <label>
            <input type="checkbox" bind:checked={drawers} />
            Show drawers
          </label>
          <label>
            Drawer extraction · %
            <input type="range" min="0" max="100" step="5" bind:value={extraction} />
          </label>

          {#if removableCount}
            <label>
              Divider view
              <select bind:value={dividerView}>
                <option value="all">All inserts</option>
                {#if parts.some((p) => p.dividerNormal === 'x')}<option value="x">
                    Lengthwise
                  </option>{/if}{#if parts.some((p) => p.dividerNormal === 'y')}<option value="y">
                    Crosswise
                  </option>{/if}
              </select>
            </label>
            <label>
              <input type="checkbox" bind:checked={showDividers} />
              Show dividers
            </label>
            <label>
              Divider lift · %
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                bind:value={dividerLift}
                oninput={(event) => {
                  if (event.currentTarget.valueAsNumber > 0) extraction = 100;
                }}
              />
            </label>
            <HelpTip label="About removable divider assembly">
              Remove the drawer from its shell first. Insert the lengthwise panels with top-open notches, then the cross
              panels with bottom-open notches. Panels sit in the floor and wall grooves. Divider lift is an inspection
              view and moves the drawer fully outside its shell.
            </HelpTip>
          {/if}
        </div>
      {/snippet}
    {/snippet}
    {#snippet canvas()}
      {#if dovetails}<KallaxDovetailLayout {data} plan={dovetails} />{/if}
      <CustomDesignerWarnings
        {warnings}
        label="Dovetail placement limitations"
        onInspect={(number) => {
          focusShell = orderedShells[number - 1]?.id ?? '';
          shells = true;
          drawers = false;
        }}
      />
      {#if error}<p role="alert">{error}</p>{:else if geometry}
        <div class="viewer">
          <TrayViewer
            selectionOutline={selectedEdges ?? inspectionEdges}
            strongSelectionOutline={!!selectedEdges}
            onMeshFaceClick={pickFace}
            showRearView={true}
            {geometry}
            gameContainerWidth={data.layout.width}
            gameContainerDepth={data.depth * (1 + extraction / 100)}
            gameContainerHeight={data.layout.height * (1 + dividerLift / 100)}
            hidePrintBed={true}
          />
        </div>
      {/if}
      <div class="totals">
        <span>Project totals:</span>
        <output aria-label="3D project totals" aria-live="polite">
          {loading
            ? 'Generating basic 3D…'
            : error
              ? 'Preview unavailable'
              : `${parts.filter((p) => p.kind === 'shell').length} shells · ${parts.filter((p) => p.kind === 'drawer').length} drawers${compartmentCount ? ` · ${compartmentCount} compartments` : ''}${removableCount ? ` · ${removableCount} removable dividers` : ''}`}
        </output>
      </div>
    {/snippet}
  </CustomWorkspaceFrame>
</section>

<style>
  .preview {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .controls {
    display: grid;
    gap: var(--ui-space, var(--size-4));
    padding: var(--ui-space, var(--size-4));
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--ui-gap, var(--size-2));
  }
  input[type='checkbox'] {
    display: inline-block;
    appearance: auto;
    position: static;
    opacity: 1;
    margin: 0;
    flex: 0 0 auto;
    width: 1rem;
    height: 1rem;
  }
  input[type='range'] {
    appearance: auto;
    width: 10rem;
  }
  .viewer {
    flex: 1;
    min-height: 20rem;
  }
  p {
    padding: var(--ui-space, var(--size-4));
  }
  .projectBody {
    display: grid;
    gap: var(--ui-space);
    padding: var(--ui-space);
  }
  .controls label:not(:has(input[type='checkbox'])) {
    display: grid;
  }
  .controls input[type='range'] {
    width: 100%;
  }
  .actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ui-gap);
  }
  .actions button {
    width: 100%;
    min-width: 0;
  }
  .totals {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ui-gap);
    padding: var(--ui-space);
    color: var(--fgMuted);
  }
</style>
