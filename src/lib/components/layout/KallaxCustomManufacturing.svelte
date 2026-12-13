<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import CustomWorkspaceFrame from './CustomWorkspaceFrame.svelte';
  import CustomWorkspaceInspector from './CustomWorkspaceInspector.svelte';
  import CustomPrintSetup from './CustomPrintSetup.svelte';
  import { BufferGeometry, EdgesGeometry, Float32BufferAttribute } from 'three';
  import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
  import { type CustomPrintVolume, type KallaxCustomDesigner } from '$lib/models/kallaxCustomDesigner';
  import type { CustomPrintSource } from '$lib/models/kallaxCustomManufacturing';
  import type { CustomExportRequest } from '$lib/utils/exportKallaxCustom';
  import customProcesses from '$lib/data/bambuKallaxCustomProcesses.json';
  import type { Project } from '$lib/types/project';
  import TrayViewer from '../TrayViewer.svelte';
  import HelpRow from '../HelpRow.svelte';
  import HelpTip from '../HelpTip.svelte';
  import DimensionReadout from '../DimensionReadout.svelte';
  import CustomDesignerWarnings from './CustomDesignerWarnings.svelte';
  let {
    data,
    navigation,
    onSave,
    project,
    isMobile = false
  }: {
    data: KallaxCustomDesigner;
    navigation?: Snippet;
    onSave: (volume?: CustomPrintVolume) => string | null;
    project: Project;
    isMobile?: boolean;
  } = $props();
  let loading = $state(true),
    buildError = $state(''),
    warnings = $state<string[]>([]),
    sources = $state<CustomPrintSource[]>([]),
    plates = $state(0),
    plate = $state('-1');
  let meshes = $state<{ id: string; kind: string; plateIndex: number; geometry: BufferGeometry }[]>([]);
  let shellFilter = $state('all'),
    kindFilter = $state('all');
  let selectedPiece = $state('');
  let partsOpen = $state(false);
  let selectionOutline = $state<BufferGeometry | null>(null);
  let pieces = $state<
    {
      id: string;
      name: string;
      kind: string;
      size: [number, number, number];
      fits: boolean;
      orientation: string;
      plateIndex: number;
      ownerShellId: string;
      sourceId: string;
    }[]
  >([]);
  let geometry = $state<BufferGeometry | null>(null),
    viewWidth = $state(1),
    viewDepth = $state(1);
  let worker: Worker | null = null;
  let exporting = $state(false),
    exportError = $state('');
  const projectFits = $derived(pieces.length > 0 && pieces.every((p) => p.fits));
  function download(request: CustomExportRequest) {
    if (!worker || loading || exporting) return;
    exporting = true;
    exportError = '';
    worker.postMessage({ type: 'export', request, project: JSON.parse(JSON.stringify(project)) });
  }
  const displayed = $derived(pieces.filter((p) => plate === '-1' || p.plateIndex === Number(plate)));
  const shellChoices = $derived(
    [...new Set(pieces.map((p) => p.ownerShellId))].map((id) => ({
      id,
      name: pieces.find((p) => p.ownerShellId === id && p.kind === 'shell')?.name.split(' · ')[0] ?? 'Shell'
    }))
  );
  const filtered = $derived(
    displayed.filter(
      (p) =>
        (shellFilter === 'all' || p.ownerShellId === shellFilter) && (kindFilter === 'all' || p.kind === kindFilter)
    )
  );
  const footprints = $derived(
    meshes
      .filter((m) => m.kind !== 'bed')
      .map((m) => {
        m.geometry.computeBoundingBox();
        const box = m.geometry.boundingBox!;
        return {
          id: m.id,
          plateIndex: m.plateIndex,
          x: box.min.x - m.plateIndex * ((data.manufacturing?.bedWidth ?? 0) + 20),
          y: box.min.y,
          width: box.max.x - box.min.x,
          depth: box.max.y - box.min.y,
          kind: m.kind
        };
      })
  );
  const plateFits = $derived(plate !== '-1' && displayed.length > 0 && displayed.every((p) => p.fits));
  const sceneWidth = $derived(
    data.manufacturing
      ? plate === '-1'
        ? Math.max(1, plates) * (data.manufacturing.bedWidth + 20)
        : data.manufacturing.bedWidth
      : viewWidth
  );
  onMount(() => {
    worker = new Worker(new URL('../../workers/kallaxCustomManufacturing.worker.ts', import.meta.url), {
      type: 'module'
    });
    worker.onmessage = ({ data: result }) => {
      if (result.type === 'export-result') {
        exporting = false;
        if (result.error) {
          exportError = result.error;
          return;
        }
        const url = URL.createObjectURL(
          new Blob([result.buffer], { type: result.filename.endsWith('.stl') ? 'model/stl' : 'model/3mf' })
        );
        const link = document.createElement('a');
        link.href = url;
        link.download = result.filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
      loading = false;
      if (result.error) {
        buildError = result.error;
        return;
      }
      pieces = result.pieces;
      sources = result.sources;
      warnings = result.warnings;
      plates = result.plates;
      viewWidth = result.width;
      viewDepth = result.depth;
      meshes = result.meshes.map(
        (m: {
          id: string;
          kind: string;
          plateIndex: number;
          position: Float32Array;
          normal: Float32Array;
          color: Float32Array;
        }) => {
          const geometry = new BufferGeometry();
          geometry.setAttribute('position', new Float32BufferAttribute(m.position, 3));
          geometry.setAttribute('normal', new Float32BufferAttribute(m.normal, 3));
          geometry.setAttribute('color', new Float32BufferAttribute(m.color, 3));
          return { id: m.id, kind: m.kind, plateIndex: m.plateIndex, geometry };
        }
      );
    };
    worker.onerror = () => {
      if (exporting) {
        exporting = false;
        exportError = 'Unable to export. Return to the layout and try again.';
        return;
      }
      loading = false;
      buildError = 'Unable to prepare manufacturing. Return to the layout and try again.';
    };
    worker.postMessage({ type: 'prepare', document: JSON.parse(JSON.stringify(data)) });
    return () => {
      worker?.terminate();
      worker = null;
      for (const mesh of meshes) mesh.geometry.dispose();
    };
  });
  $effect(() => {
    const offset = data.manufacturing && plate !== '-1' ? Number(plate) * (data.manufacturing.bedWidth + 20) : 0;
    const copies = meshes
      .filter(
        (m) =>
          (plate === '-1' || m.plateIndex === Number(plate)) &&
          (m.kind === 'bed' || filtered.some((p) => p.id === m.id))
      )
      .map((m) => m.geometry.clone().translate(-offset, 0, 0));
    const merged = copies.length ? mergeGeometries(copies) : null;
    for (const copy of copies) copy.dispose();
    geometry = merged;
    return () => merged?.dispose();
  });
  $effect(() => {
    const mesh = meshes.find(
      (m) => m.id === selectedPiece && m.plateIndex === Number(plate) && filtered.some((p) => p.id === m.id)
    );
    const offset = data.manufacturing ? Number(plate) * (data.manufacturing.bedWidth + 20) : 0;
    const outline = mesh ? new EdgesGeometry(mesh.geometry).translate(-offset, 0, 0) : null;
    selectionOutline = outline;
    return () => outline?.dispose();
  });
</script>

<section class="manufacturing" aria-label="Kallax manufacturing preview">
  <CustomWorkspaceFrame {isMobile} {navigation}>
    {#snippet inspector()}
      <CustomWorkspaceInspector
        label="Manufacturing properties"
        opening={[data.layout.width, data.layout.height, data.depth]}
        projectName={project.name}
        scope={!data.manufacturing ? 'Complete parts' : plate === '-1' ? 'All plates' : `Plate ${Number(plate) + 1}`}
        printOpen={true}
        projectOpen={true}
        print={printSettings}
        project={projectExport}
        selection={selectedPlate}
      />
      {#snippet printSettings()}<CustomPrintSetup
          volume={data.manufacturing}
          {onSave}
          disabled={loading || exporting}
        />{/snippet}
      {#snippet projectExport()}
        <details open>
          <summary>Print plates</summary>
          <div class="sectionBody">
            <HelpRow>
              <span>Parts and plates</span>
              <HelpTip label="About manufacturing exports">
                Individual STL buttons are in Export parts. STL keeps the support face and moves the piece to the
                origin. 3MF preserves each plate's placement, including section keys. Shells and their keys use
                {customProcesses.shell.name}; drawers and their keys use {customProcesses.drawer.name}. Removable
                inserts use Bambu 0.28 Extra Draft. Mixed files apply these settings per object. Select one plate for
                Export plate; apply print limits for plate exports. Oversized pieces cannot be exported. The bed grid is
                never included. Choose your actual printer and filament in the slicer; new cuts and joints still need
                slicer and physical testing.
              </HelpTip>
            </HelpRow>
            <div class="actions" data-ui-actions>
              <button
                disabled={loading || !!buildError || exporting || !data.manufacturing || !projectFits || plates > 36}
                onclick={() => download({ format: '3mf' })}
              >
                Export project · 3MF
              </button>
            </div>
            {#if plates > 36}<p>Project export supports up to 36 plates. Export individual plates instead.</p>{/if}
            {#if exporting}<output aria-live="polite" aria-label="Export status">Preparing export…</output>{/if}
            {#if exportError}<p role="alert">{exportError}</p>{/if}
          </div>
        </details>{/snippet}
      {#snippet selectedPlate()}<div class="sectionBody">
          {#if buildError}<p role="alert">{buildError}</p>{/if}
          <output aria-live="polite" aria-label="Manufacturing status">
            {loading
              ? 'Preparing manufacturing…'
              : buildError
                ? 'Manufacturing unavailable'
                : data.manufacturing
                  ? `${plates} plates · ${pieces.filter((p) => p.kind === 'shell' || p.kind === 'drawer').length} sections · ${pieces.filter((p) => p.kind === 'key').length} section keys${pieces.some((p) => p.kind === 'divider') ? ` · ${pieces.filter((p) => p.kind === 'divider').length} removable dividers` : ''}`
                  : 'Print volume not configured · complete parts'}
          </output>
          {#if data.manufacturing && !loading}<label>
              Print plate
              <select bind:value={plate}>
                <option value="-1">All plates</option>
                {#each Array(plates) as _, index}<option value={String(index)}>Plate {index + 1}</option>{/each}
              </select>
            </label>
            <div class="actions" data-ui-actions>
              <button
                disabled={plate === '-1' || Number(plate) === 0}
                onclick={() => (plate = String(Number(plate) - 1))}
              >
                Previous plate
              </button>
              <button
                disabled={!plates || Number(plate) >= plates - 1}
                onclick={() => (plate = String(Number(plate) + 1))}
              >
                Next plate
              </button>
            </div>
            <output aria-live="polite" aria-label="Visible print plates">
              {plate === '-1' ? `Showing all ${plates} plates` : `Showing plate ${Number(plate) + 1} of ${plates}`}
            </output>
          {/if}

          <CustomDesignerWarnings
            {warnings}
            label="Manufacturing warnings"
            onInspect={(number) => {
              shellFilter = shellChoices.find((shell) => shell.name === `Shell ${number}`)?.id ?? 'all';
              kindFilter = 'all';
              partsOpen = true;
            }}
          />
          <div class="sectionBody actions" data-ui-actions>
            <button
              disabled={loading || !!buildError || exporting || !data.manufacturing || !plateFits}
              onclick={() => download({ format: '3mf', plateIndex: Number(plate) })}
            >
              Export plate · 3MF
            </button>
          </div>
        </div>
        <details>
          <summary>Cut summary</summary>
          <div class="sectionBody">
            {#each sources as source}<div class="summary">
                <strong>{source.name}</strong>
                <div>{source.sections} sections · {source.keys} section keys</div>
                {#if source.cuts.some((c) => c.length)}<div>
                    Cuts X/Y/Z · {source.cuts.map((c) => c.length).join(' / ')}
                  </div>{/if}
                <div class="dimensionSummary">
                  {#each source.cuts as positions, axis}{#each positions as position, index}<DimensionReadout
                        label={`${['X', 'Y', 'Z'][axis]} cut ${index + 1}`}
                        size={[position]}
                      />{/each}{/each}
                </div>
              </div>{/each}
          </div>
        </details>
        <details bind:open={partsOpen}>
          <summary>Export parts · {displayed.length}</summary>
          <div class="sectionBody">
            <HelpRow>
              <span>Inspection filters</span>
              <HelpTip label="About part inspection filters">
                Filters only change the inspection view. Export plate includes all objects on that plate; Export project
                includes every plate. Each STL button exports its named piece only.
              </HelpTip>
            </HelpRow>
            <div class="fields">
              <label>
                Shell
                <select bind:value={shellFilter}>
                  <option value="all">All shells</option>
                  {#each shellChoices as shell}<option value={shell.id}>{shell.name}</option>{/each}
                </select>
              </label>
              <label>
                Part type
                <select bind:value={kindFilter}>
                  <option value="all">All types</option>
                  <option value="shell">Shell sections</option>
                  <option value="drawer">Drawer sections</option>
                  <option value="divider">Removable dividers</option>
                  <option value="key">Section keys</option>
                </select>
              </label>
            </div>
            <output aria-live="polite">{filtered.length} of {displayed.length} parts</output>
            {#each filtered as piece (piece.id)}<div class="summary">
                <strong>{piece.name}</strong>
                <button
                  aria-pressed={selectedPiece === piece.id}
                  onclick={() => {
                    selectedPiece = piece.id;
                    plate = String(piece.plateIndex);
                  }}
                >
                  Inspect on plate {piece.plateIndex + 1}
                </button>
                <span>{piece.orientation}{!piece.fits ? ' · DOES NOT FIT' : ''}</span>
                <div class="dimensionSummary">
                  <DimensionReadout label="Print width" size={[piece.size[0]]} /><DimensionReadout
                    label="Print depth"
                    size={[piece.size[1]]}
                  /><DimensionReadout label="Print height" size={[piece.size[2]]} />
                </div>
                <div class="actions" data-ui-actions>
                  <button
                    aria-label={`Export ${piece.name} STL`}
                    disabled={loading || !!buildError || exporting || !piece.fits}
                    onclick={() => download({ format: 'stl', pieceId: piece.id })}
                  >
                    STL
                  </button>
                </div>
              </div>{/each}
          </div>
        </details>
      {/snippet}
    {/snippet}
    {#snippet canvas()}
      <div class="viewer">
        {#if !loading && !buildError && data.manufacturing && plate === '-1'}
          <HelpRow>
            <span>Plate footprints</span>
            <HelpTip label="About the plate overview">
              Cards show the top-view bounding footprints of each piece, not their solid shapes. Blue is shell, orange
              drawer and green insert or key. Filters fade unrelated footprints. Open a card to inspect the actual 3D
              pieces on that plate.
            </HelpTip>
          </HelpRow>
          <div class="plateOverview" aria-label="Print plate overview">
            {#each Array(plates) as _, index}
              <button class="plateCard" aria-label={`View plate ${index + 1}`} onclick={() => (plate = String(index))}>
                <strong>Plate {index + 1}</strong>
                <svg viewBox={`0 0 ${data.manufacturing.bedWidth} ${data.manufacturing.bedDepth}`} aria-hidden="true">
                  <rect class="bed" width={data.manufacturing.bedWidth} height={data.manufacturing.bedDepth} />
                  {#each footprints.filter((p) => p.plateIndex === index) as p}<rect
                      class={p.kind}
                      x={p.x}
                      y={data.manufacturing.bedDepth - p.y - p.depth}
                      width={p.width}
                      height={p.depth}
                      opacity={filtered.some((piece) => piece.id === p.id) ? 1 : 0.15}
                    />{/each}
                </svg>
                <span>
                  {pieces.filter((p) => p.plateIndex === index).length} parts{pieces.some(
                    (p) => p.plateIndex === index && !p.fits
                  )
                    ? ' · Does not fit'
                    : ''}
                </span>
              </button>
            {/each}
          </div>
        {:else if !loading && !buildError}<TrayViewer
            {selectionOutline}
            {geometry}
            gameContainerWidth={sceneWidth}
            gameContainerDepth={data.manufacturing?.bedDepth ?? viewDepth}
            gameContainerHeight={data.manufacturing?.buildHeight ?? 0}
            hidePrintBed={true}
          />{/if}
      </div>
    {/snippet}
  </CustomWorkspaceFrame>
</section>

<style>
  .manufacturing {
    display: flex;
    flex: 1;
    min-height: 0;
    min-width: 0;
  }
  .sectionBody {
    display: grid;
    gap: var(--ui-space);
    padding: var(--ui-space);
  }

  .actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ui-gap, var(--size-2));
    margin-block: var(--ui-space, var(--size-4));
  }
  label {
    display: grid;
    gap: var(--ui-gap, var(--size-2));
    min-width: 0;
  }
  select,
  button {
    width: 100%;
    min-width: 0;
  }
  summary {
    display: flex;
    gap: var(--ui-gap, var(--size-2));
    cursor: pointer;
    padding-block: var(--ui-space, var(--size-4));
    list-style: none;
    border-bottom: var(--borderThin);
  }
  summary::before {
    content: '▸';
  }
  details[open] > summary::before {
    content: '▾';
  }
  .summary {
    display: grid;
    gap: var(--ui-gap, var(--size-2));
    padding-block: var(--ui-space, var(--size-4));
    border-bottom: var(--borderThin);
  }
  .dimensionSummary {
    display: grid;
    gap: var(--ui-gap, var(--size-2));
  }
  .actions:has(> button:only-child) {
    grid-template-columns: 1fr;
  }
  .viewer {
    flex: 1;
    min-height: 20rem;
    min-width: 0;
    overflow: auto;
  }
  .plateOverview {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
    gap: var(--ui-space);
    padding: var(--ui-space);
  }
  .plateCard {
    display: grid;
    gap: var(--ui-gap);
    padding: var(--ui-space);
    text-align: left;
    background: var(--inputBg);
    color: var(--fg);
    border: var(--borderThin);
    border-radius: var(--ui-radius);
  }
  .plateCard svg {
    width: 100%;
    max-height: 16rem;
  }
  .plateCard .bed {
    fill: var(--contrastLow);
    stroke: var(--fgMuted);
    stroke-width: 1;
  }
  .plateCard .shell {
    fill: #6ba1c7;
  }
  .plateCard .drawer {
    fill: #efa854;
  }
  .plateCard .key,
  .plateCard .divider {
    fill: #4dcc66;
  }
</style>
