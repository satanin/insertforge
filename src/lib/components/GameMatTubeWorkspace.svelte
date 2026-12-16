<script lang="ts">
  import LabelFontPicker from './LabelFontPicker.svelte';
  import { onMount } from 'svelte';
  import { Canvas } from '@threlte/core';
  import { InputCheckbox, ColorPicker, ColorPickerSwatch, FormControl, Input, Popover } from '@tableslayer/ui';
  import type { TubePreviewMesh } from '$lib/models/gameMatTube/previewMesh';
  import CustomWorkspaceFrame from './layout/CustomWorkspaceFrame.svelte';
  import CustomWorkspaceInspector from './layout/CustomWorkspaceInspector.svelte';
  import GameMatTubeScene from './three/GameMatTubeScene.svelte';
  import GameMatTubePresets from './GameMatTubePresets.svelte';
  import { applyTubePreset, tubeMatchesPreset, type GameMatTubePreset } from '$lib/models/gameMatTubePresets';
  import { TUBE_SYSTEM_PRESETS } from '$lib/models/gameMatTubeSystemPresets';
  import HelpTip from './HelpTip.svelte';
  import HelpRow from './HelpRow.svelte';
  import DimensionReadout from './DimensionReadout.svelte';
  import { defaultGameMatTube, prototypeGameMatTubeDefaults, layoutGameMatTubePrint, planGameMatTube, type GameMatTube, type GameMatTubeView } from '$lib/models/gameMatTube';
  import { ORIGINAL_TUBE_RANGES, RECOVERED_TUBE_RANGES, planOriginalGameMatTube } from '$lib/models/gameMatTubeOriginal';
  import { getProject, setGameMatTube, updateProjectName } from '$lib/stores/project.svelte';
  import { exportProjectToJson } from '$lib/utils/storage';
  import { sanitizeExportName } from '$lib/utils/exportNames';
  import { upgradeGameMatTubeToV3, upgradeGameMatTubeToV4 } from '$lib/models/gameMatTubeMigration';
  let { isMobile = false }: { isMobile?: boolean } = $props();
  let params = $state<GameMatTube>({ ...(getProject().gameMatTube?.version === 1 ? prototypeGameMatTubeDefaults : defaultGameMatTube), ...getProject().gameMatTube });
  const isOriginal = $derived(params.version !== 1);
  let backupJson = $state('');
  let generated = $state<GameMatTube | null>(null);
  let parts = $state.raw<TubePreviewMesh[]>([]);
  let assembledLabel = $state.raw<TubePreviewMesh | undefined>();
  let labelText = $state.raw<TubePreviewMesh | undefined>(), assembledText = $state.raw<TubePreviewMesh | undefined>();
  let generationMessage = $state('Generating…');
  let error = $state('');
  const uid = $props.id();
  let invalidField = $state<keyof GameMatTube>();
  let printOpen = $state(false), projectOpen = $state(false), selectionOpen = $state(false);
  let dimensionsOpen = $state(true), manufacturingOpen = $state(false), patternOpen = $state(false), labelOpen = $state(false);
  let exporting = $state(false);
  let busy = $state(false), selected = $state(0), plate = $state(0);
  let view = $state<GameMatTubeView>('print-bed');
  const plates = $derived(generated ? layoutGameMatTubePrint(generated) : []);
  const visiblePlate = $derived(Math.min(plate, Math.max(0, plates.length - 1)));
  let worker: Worker | undefined;
  let request = 0;
  const plan = $derived.by(() => { try { return planGameMatTube(params); } catch { return null; } });
  const originalPlan = $derived.by(() => { try { return isOriginal ? planOriginalGameMatTube(params) : null; } catch { return null; } });
  const generatedPlan = $derived(generated ? planGameMatTube(generated) : null);
  const selectedPart = $derived(generatedPlan?.parts[selected]);
  const fields: { key: keyof GameMatTube; label: string; min: number; max: number; step?: number }[] = [
    { key: 'matDiameter', label: 'Rolled mat diameter', min: 20, max: 300 },
    { key: 'matLength', label: 'Rolled mat length', min: 40, max: 3000 },
    { key: 'diameterClearance', label: 'Diameter clearance', min: 0, max: 20 },
    { key: 'lengthClearance', label: 'Length clearance', min: 0, max: 30 }
  ];
  const printerFields = [
    { key: 'bedWidth', label: 'Bed width', min: 60, max: 1000 },
    { key: 'bedDepth', label: 'Bed depth', min: 60, max: 1000 },
    { key: 'buildHeight', label: 'Build height', min: 60, max: 1000 },
    { key: 'margin', label: 'Bed margin / side', min: 0, max: 20 }
  ] as typeof fields;
  const frameFields = [
    { key: 'labelFrameDepth', label: 'Frame protrusion', min: 0.5, max: 1.2, step: 0.1 },
    { key: 'labelFrameBevel', label: 'Frame bevel parameter', min: 0.2, max: 4, step: 0.1 }
  ] as typeof fields;
  const textFields = [
    { key: 'labelTextHeight', label: 'Letter height', min: 2, max: 8, step: 0.5 },
    { key: 'labelTextDepth', label: 'Engraving depth', min: 0.1, max: 0.6, step: 0.1 }
  ] as typeof fields;
  const manufacturingFields = [
    { key: 'wall', label: 'Wall thickness', min: 4, max: 20 },
    { key: 'endWall', label: 'Closed end thickness', min: 2, max: 10 },
    { key: 'endBevel', label: 'Closed-end bevel', min: 0, max: 3 },
    { key: 'threadLength', label: 'Thread engagement', min: 20, max: 50 },
    { key: 'threadClearance', label: 'Diametral thread clearance', min: 0.1, max: 1, step: 0.05 },
    { key: 'minParts', label: 'Minimum sections', min: 2, max: 24, step: 1 }
  ] as typeof fields;
  const patternFields = [
    { key: 'patternDepth', label: 'Groove depth', min: 0.1, max: 0.4, step: 0.05 },
    { key: 'patternLanes', label: 'Pattern lanes', min: 16, max: 32, step: 1 }
  ] as typeof fields;
  const labelFields = [
    { key: 'labelWidth', label: 'Label width', min: 10, max: 18 },
    { key: 'labelLength', label: 'Requested label length', min: 12, max: 300 },
    { key: 'labelThickness', label: 'Label thickness', min: 0.8, max: 2, step: 0.1 },
    { key: 'labelClearance', label: 'Insertion clearance / side', min: 0.15, max: 0.5, step: 0.05 }
  ] as typeof fields;
  const originalPatternFields = [...patternFields,
    { key: 'patternAngle', label: 'Pattern angle', min: 10, max: 75 },
    { key: 'patternTwistGain', label: 'Twist gain', min: 0.5, max: 3 },
    { key: 'patternLineWidth', label: 'Pattern line width', min: 0.2, max: 3 }
  ] as typeof fields;
  const originalLabelFields = [
    { key: 'labelRailBite', label: 'Rail bite / side', min: 0.5, max: 2, step: 0.1 },
    { key: 'labelFaceRecess', label: 'Face recess', min: 0, max: 10 },
    { key: 'labelSnapHeight', label: 'Snap height', min: 0.05, max: 1, step: 0.05 },
    { key: 'labelSnapLength', label: 'Snap length', min: 0.4, max: 3 },
    { key: 'labelSnapOffset', label: 'Snap edge offset', min: 0.2, max: 5 },
    { key: 'labelSnapWidthFactor', label: 'Snap width factor', min: 0.3, max: 1, step: 0.05 },
    { key: 'labelEndClearance', label: 'Insertion end clearance', min: 0, max: 5 }
  ] as typeof fields;
  function fieldLabel(field: typeof fields[number]) {
    if (field.key === 'labelTextDepth' && params.labelTextMode === 'inlay') return 'Text depth';
    if (!isOriginal) return field.label;
    return ({ matDiameter: 'Inner diameter', matLength: 'Tube length', threadLength: 'Female thread length', patternDepth: 'Pattern depth parameter' } as Partial<Record<keyof GameMatTube, string>>)[field.key] ?? field.label;
  }
  function fieldUnit(key: keyof GameMatTube) {
    return ['minParts', 'patternLanes', 'patternTwistGain', 'labelSnapWidthFactor'].includes(key) ? '' : key === 'patternAngle' ? ' (°)' : ' (mm)';
  }
  function fieldLimits(field: typeof fields[number]) {
    if (!isOriginal) return [field.min, field.max];
    if (field.key === 'endBevel') return [0, (params.matDiameter + 2 * params.wall) / 4 - 0.01];
    if (field.key === 'labelTextDepth') return [0.1, Math.min(0.6, (params.labelThickness ?? 1) - 0.5)];
    const ranges = params.version === 4 ? RECOVERED_TUBE_RANGES : ORIGINAL_TUBE_RANGES;
    return ranges[field.key as keyof typeof ranges] ?? [field.min, field.max];
  }
  function generate() {
    const id = ++request;
    busy = false;
    exporting = false;
    error = setGameMatTube(params) ?? '';
    if (error) {
      if (invalidField) {
        if (printerFields.some(field => field.key === invalidField)) printOpen = true;
        else {
          projectOpen = true;
          if (fields.some(field => field.key === invalidField)) dimensionsOpen = true;
          if (manufacturingFields.some(field => field.key === invalidField)) manufacturingOpen = true;
          if (originalPatternFields.some(field => field.key === invalidField)) patternOpen = true;
          if (invalidField === 'labelText' || [...labelFields, ...originalLabelFields, ...frameFields, ...textFields].some(field => field.key === invalidField)) labelOpen = true;
        }
      }
      return;
    }
    invalidField = undefined;
    if (!worker) return;
    params = { ...getProject().gameMatTube! };
    busy = true;
    generationMessage = 'Generating…';
    worker.postMessage({ type: 'generate', id, params: $state.snapshot(params), project: $state.snapshot(getProject()) });
  }
  function change(key: keyof GameMatTube, value: number) {
    invalidField = key;
    params = { ...params, [key]: value };
    generate();
  }
  function toggle(key: 'surfacePattern' | 'labelEnabled' | 'labelSnapEnabled' | 'labelAutoLength', enabled: boolean) {
    params = { ...params, [key]: enabled };
    generate();
  }
  function changeLabelText(value: string) {
    invalidField = 'labelText';
    params = { ...params, labelText: value };
    generate();
  }
  function loadPreset(preset: GameMatTubePreset): string | null {
    try {
      const next = applyTubePreset(preset, getProject().gameMatTube ?? params);
      updateProjectName(preset.name);
      params = next; selected = plate = 0; view = 'print-bed'; invalidField = undefined;
      generate(); return error || null;
    } catch (e) { return e instanceof Error ? e.message : 'Could not load this preset.'; }
  }
  function changeTextMode(mode: GameMatTube['labelTextMode']) {
    params = { ...params, labelTextMode: mode }; generate();
  }
  function changeLabelColor(key: 'labelColor' | 'labelTextColor', value: string) {
    invalidField = key; params = { ...params, [key]: value }; generate();
  }
  function selectPart(index: number) {
    selected = index;
    selectionOpen = true;
    printOpen = projectOpen = false;
    const owner = plates.findIndex(parts => parts.some(part => part.index === index));
    if (owner >= 0) plate = owner;
  }
  function selectPlate(index: number) {
    plate = index;
    selected = plates[index]?.[0]?.index ?? selected;
  }
  function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function upgradeDraft(recovered = false) {
    let next: GameMatTube;
    try { next = recovered ? upgradeGameMatTubeToV4(params) : upgradeGameMatTubeToV3(params); }
    catch (e) { error = e instanceof Error ? e.message : 'The draft cannot be converted without changing dimensions.'; return; }
    const previous = exportProjectToJson(getProject());
    try {
      localStorage.setItem(`insertforge-game-mat-tube-v${params.version}-backup`, previous);
      localStorage.setItem('insertforge-game-mat-prototype-backup', previous);
    }
    catch { error = 'Export the current project JSON before replacing this draft; browser backup storage is unavailable.'; return; }
    backupJson = previous;
    params = next;
    selected = plate = 0;
    view = 'print-bed';
    generate();
  }
  function requestExport(type: 'export' | 'export-all' | 'export-plates', format?: 'stl' | '3mf') {
    if (!worker || exporting || busy || error) return;
    exporting = true;
    worker.postMessage({ type, id: request, index: selected, format });
  }
  onMount(() => {
    if (getProject().name === 'Game Mat Tube') {
      const preset = TUBE_SYSTEM_PRESETS.find(preset => tubeMatchesPreset(params, preset));
      if (preset) updateProjectName(preset.name);
    }
    try { backupJson = localStorage.getItem('insertforge-game-mat-prototype-backup') ?? ''; } catch { /* Optional draft recovery. */ }
    worker = new Worker(new URL('../workers/gameMatTube.worker.ts', import.meta.url), { type: 'module' });
    let receivedParts: TubePreviewMesh[] = [];
    worker.onmessage = ({ data }) => {
      // Apply every ordered worker delta, even when its request is stale. The
      // next delta is relative to that packet, not necessarily the displayed one.
      if (data.type === 'geometry') {
        if (data.parts) receivedParts = data.parts;
        else {
          const changed = new Map<number, TubePreviewMesh>(data.changedParts.map((part: { index: number; geometry: TubePreviewMesh }) => [part.index, part.geometry]));
          receivedParts = receivedParts.map((part, index) => changed.get(index) ?? part);
        }
      }
      if (data.id !== request) return;
      if (data.type === 'error') { error = data.error; busy = false; exporting = false; }
      if (data.type === 'progress') generationMessage = data.message;
      if (data.type === 'geometry') {
        parts = receivedParts;
        assembledLabel = data.assembledLabel; labelText = data.labelText; assembledText = data.assembledText; generated = data.params; busy = false; selected = Math.min(selected, parts.length - 1);
      }
      if (data.type === 'export') {
        exporting = false;
        download(new Blob([data.buffer]), data.filename ?? `${sanitizeExportName(getProject().name)}-${data.index === 'all' ? 'all-sections' : data.index + 1}.${data.format}`);
      }
    };
    worker.onerror = () => { error = 'Could not generate or export tube geometry.'; busy = false; exporting = false; };
    generate();
    return () => worker?.terminate();
  });
</script>

{#snippet inputs(items: typeof fields)}
  <div class="fields">
    {#each items as field}
      <label>{fieldLabel(field)}{fieldUnit(field.key)}
        <input type="number" min={fieldLimits(field)[0]} max={fieldLimits(field)[1]} step={field.step ?? 0.5} aria-invalid={error && invalidField === field.key ? 'true' : undefined} aria-describedby={error && invalidField === field.key ? `${uid}-error` : undefined} value={typeof params[field.key] === 'number' ? params[field.key] as number : 0} onchange={e => change(field.key, e.currentTarget.valueAsNumber)} />
      </label>
    {/each}
  </div>
{/snippet}

<CustomWorkspaceFrame {isMobile}>
  {#snippet canvas()}
    <div class="toolbar">
      <div class="viewButtons" role="group" aria-label="View">
        <button aria-pressed={view === 'print-bed'} onclick={() => view = 'print-bed'}>Print bed</button>
        <button aria-pressed={view === 'assembled'} onclick={() => view = 'assembled'}>Assembled</button>
        <button aria-pressed={view === 'section'} onclick={() => view = 'section'}>Selected part</button>
      </div>
      <div class="plateControl" class:inactive={view !== 'print-bed'} aria-hidden={view !== 'print-bed'} inert={view !== 'print-bed'}>
        <label><HelpRow><span>Plate</span><HelpTip label="About separated parts">Sections are placed upright with 6 mm between footprints and the configured margin. The cap rests on its closed end, matching all exports. Choose another plate when needed.</HelpTip></HelpRow>
          <select aria-label="Plate" disabled={view !== 'print-bed'} value={String(visiblePlate)} onchange={e => selectPlate(Number(e.currentTarget.value))}>{#each plates as _, index}<option value={String(index)}>{index + 1} / {plates.length}</option>{/each}</select>
        </label>
      </div>
      <label class="partControl">Part <select value={String(selected)} onchange={e => selectPart(Number(e.currentTarget.value))}>{#each parts as _, index}<option value={String(index)}>{index + 1} · {generatedPlan?.parts[index]?.name ?? 'Section'}</option>{/each}</select></label>
    </div>
    <div class="generationStatus" role="status">{busy ? generationMessage : exporting ? 'Exporting…' : ''}</div>
    <div class="viewer">
      {#if generated}
        <Canvas><GameMatTubeScene {parts} {assembledLabel} {labelText} {assembledText} params={generated} {view} {selected} plate={visiblePlate} /></Canvas>
      {/if}
    </div>
  {/snippet}
  {#snippet inspector()}
    <CustomWorkspaceInspector title="Game Mat Tube" useProjectTitle={true} testPhase={false} label="Tube properties"
      projectName={getProject().name} scope={selectedPart?.name ?? 'No part selected'}
      selectionTitle="Selected part" selectionShortcut="Part"
      bind:printOpen bind:projectOpen bind:selectionOpen
      headerExtra={tubeIdentity} notice={tubeNotice} print={printInspector} project={projectInspector} selection={partInspector} />
  {/snippet}
</CustomWorkspaceFrame>

{#snippet tubeIdentity()}
  <GameMatTubePresets {params} onload={loadPreset} />
  <HelpRow>
    <small>{plan ? `Ø ${plan.outerDiameter.toFixed(2)} × ${plan.length.toFixed(2)} mm · ${plan.count} sections · v${params.version}` : 'Parametric mat storage'}</small>
    <HelpTip label="About the tube design">Outside diameter × assembled length. The original tested defaults, limits, thread profile, pattern and interchangeable label are preserved in the JSCAD model. OpenSCAD is the development reference. Manufacturing and export settings apply to the whole tube.</HelpTip>
  </HelpRow>
{/snippet}

{#snippet tubeNotice()}
  {#if params.version < 3}
    <section>
      <p class="warning">{params.version === 2 ? 'Previous OpenSCAD draft. Switch to JSCAD while preserving these parameters.' : 'Earlier JSCAD draft · Uses a different interface and leaves smooth bands around the socket and label.'}</p>
      <div class="actions"><button class="allSections" onclick={() => upgradeDraft()}>{params.version === 2 ? 'Use JSCAD with these parameters' : 'Upgrade to v3 · Keep dimensions'}</button></div>
      {#if params.version === 1}<HelpRow><span>Switch design</span><HelpTip label="About upgrading this draft">Saves a JSON copy first. Preserves effective bore, outside diameter, assembled length, section layout and existing options. The original v3 thread, label and pattern profiles replace the earlier approximation; the pattern depth parameter has a different effective cut. Configurations outside v3 limits are rejected without resizing.</HelpTip></HelpRow>{/if}
    </section>
  {/if}
  {#if params.version === 3}
    <section>
      <HelpRow><span>Recovered design · v4</span><HelpTip label="About the recovered design">Adds continuous pattern phase, a curved label frame and optional snap. Saves a copy before switching and preserves dimensions and existing options. Limits from the recovered source apply; values outside them are rejected. Comparison with printed parts is recorded separately from physical acceptance.</HelpTip></HelpRow>
      <div class="actions"><button onclick={() => upgradeDraft(true)}>Use recovered design · Keep dimensions</button></div>
    </section>
  {/if}
  {#if error}<section><p id={`${uid}-error`} role="alert" class="warning">{error}</p></section>{/if}
{/snippet}

{#snippet printInspector()}
  <section>
    <HelpRow><span>Print volume</span><HelpTip label="How sections fit the printer">Sections print upright. Build height determines their length; the outside diameter must fit both bed dimensions after margins. Closed ends face the bed for export.</HelpTip></HelpRow>
    {@render inputs(printerFields)}
    {#if plan}<div class="dimensionSummary">
      <DimensionReadout label="Sections" value={String(plan.count)} />
      <DimensionReadout label="Section height" value={`${plan.height.toFixed(2)} mm`} />
    </div>{/if}
  </section>
{/snippet}

{#snippet projectInspector()}
  <section>
    <label>Project name<input value={getProject().name} onchange={e => updateProjectName(e.currentTarget.value)} /></label>
  </section>
  <details bind:open={dimensionsOpen}>
    <summary>Dimensions</summary>
    <section>
      <HelpRow><span>{isOriginal ? 'Tube dimensions' : 'Content dimensions'}</span><HelpTip label="Measuring the mat">{#if isOriginal}Inner diameter and total assembled tube length. Closed ends are included; useful internal length is shown below. Leave room for the rolled mat when choosing these dimensions. No extra clearances are added.{:else}Measure the rolled mat without compressing it. Diameter and length clearances are added in this earlier draft.{/if}</HelpTip></HelpRow>
      {@render inputs(isOriginal ? fields.slice(0, 2) : fields)}
      {#if plan}<div class="dimensionSummary">
        <DimensionReadout label="Bore" value={`${plan.bore.toFixed(2)} mm`} />
        <DimensionReadout label="Outside diameter" value={`${plan.outerDiameter.toFixed(2)} mm`} />
        <DimensionReadout label="Assembled length" value={`${plan.length.toFixed(2)} mm`} />
        {#if originalPlan}<DimensionReadout label="Useful internal length" value={`${originalPlan.usefulLength.toFixed(2)} mm`} />{/if}
      </div>{/if}
    </section>
  </details>
  <details bind:open={manufacturingOpen}>
    <summary>Manufacturing</summary>
    <section>
      <HelpRow><span>Walls and threaded joints</span><HelpTip label="Thread design margins">{#if isOriginal}Original profile: pitch 10 mm, tooth angle 80°, female length 40 mm and male shortfall 5 mm by default. Neck overlap, shoulder blend and lead-in are preserved. Clearance is diametral.{:else}Earlier JSCAD approximation with different interface and design margins.{/if}</HelpTip></HelpRow>
      {@render inputs(isOriginal ? manufacturingFields.filter(field => field.key !== 'endWall') : manufacturingFields)}
      {#if plan}<div class="dimensionSummary">
        {#if isOriginal}<DimensionReadout label="Closed end thickness" value={`${params.endWall} mm`} /><DimensionReadout label="Male joint overlap" value={`${plan.overlap} mm`} />{/if}
        <DimensionReadout label="Socket backing" value={`${plan.femaleWall.toFixed(2)} mm`} />
      </div>{/if}
    </section>
  </details>
  <details bind:open={patternOpen}>
    <summary>Surface pattern</summary>
    <section>
      <HelpRow><InputCheckbox label="Surface pattern" checked={params.surfacePattern ?? false} onchange={e => toggle('surfacePattern', e.currentTarget.checked)} />
        <HelpTip label="About the exterior pattern">{#if isOriginal}Two crossed helical cutters with original width, angle and twist controls. The depth parameter is nominal: 0.2 produces about 0.5 mm radial cut. At least 16 lanes and 0.75 mm line width apply.{:else}Earlier approximation with smooth protected zones around socket and label.{/if}</HelpTip>
      </HelpRow>
      {#if params.surfacePattern}
        {@render inputs(isOriginal ? originalPatternFields : patternFields)}
        {#if originalPlan}<div class="dimensionSummary"><DimensionReadout label="Effective groove depth" value={`${originalPlan.effectivePatternDepth.toFixed(2)} mm`} /><DimensionReadout label="Effective lanes" value={String(originalPlan.effectivePatternLanes)} /></div>{/if}
      {/if}
    </section>
  </details>
  <details bind:open={labelOpen}>
    <summary>Label</summary>
    <section>
      <HelpRow><InputCheckbox label="Interchangeable label" checked={params.labelEnabled ?? false} onchange={e => toggle('labelEnabled', e.currentTarget.checked)} />
        <HelpTip label="About interchangeable labels">{#if isOriginal}Side rails, flat label, end chamfers and single triangular snap. Length is limited to 150 mm and available height. Below 5.5 mm wall the slot avoids the female zone; from 5.5 mm the original override permits a longer slot.{:else}Earlier draft with extra minimum rail-face and backing constraints.{/if}</HelpTip>
      </HelpRow>
      {#if params.labelEnabled}{@render inputs(labelFields.filter(field => !(params.version === 4 && params.labelAutoLength && field.key === 'labelLength')))}{/if}
      {#if params.version === 4 && params.labelEnabled}
        <HelpRow><InputCheckbox label="Automatic label length" checked={params.labelAutoLength ?? false} onchange={e => toggle('labelAutoLength', e.currentTarget.checked)} /><HelpTip label="About automatic label length">Fits the label, slot and frame to the text plus end margins. Width and rails remain explicit. Text that exceeds the available slot is rejected. Blank text uses your saved manual length; turning this off restores it.</HelpTip></HelpRow>
        <label><HelpRow><span>Label text</span><HelpTip label="About label text">Optional single-line text on the visible face, opposite the snap, with at least 0.5 mm backing. Classic preserves the original uppercase vector font and 0.8 mm strokes. Text stays inside the rail opening and clear of end chamfers. Two colour fills the engraving flush with a separate text body, grouped with the plate in 3MF. STL ZIP includes both bodies separately; a single plate STL keeps the engraving. Check first-layer lettering in the slicer.</HelpTip></HelpRow>
          <input aria-label="Label text" value={params.labelText ?? ''} maxlength="100" placeholder="Game name" aria-invalid={invalidField === 'labelText' && !!error} onchange={e => changeLabelText(e.currentTarget.value)} />
        </label>
        {#if params.labelText?.trim()}
          <LabelFontPicker value={params.labelFont ?? 'legacy'} text={params.labelText} onchange={font => { invalidField = 'labelText'; params = { ...params, labelFont: font }; generate(); }} />
          <label>Text style<select aria-label="Text style" value={params.labelTextMode ?? 'engraved'} onchange={e => changeTextMode(e.currentTarget.value as GameMatTube['labelTextMode'])}><option value="engraved">Engraved</option><option value="inlay">Two colour · Inlay</option></select></label>
          {@render inputs(textFields)}
          {#if params.labelTextMode === 'inlay'}
            {@render labelColour('labelColor', 'Label colour')}
            {@render labelColour('labelTextColor', 'Text colour')}
          {/if}
          <div class="actions"><button class="allSections" disabled={busy || !!error || !generatedPlan?.label} onclick={() => { selected = generatedPlan!.count; view = 'section'; }}>Preview label text</button></div>
        {/if}
        <InputCheckbox label="Label snap lock" checked={params.labelSnapEnabled ?? true} onchange={e => toggle('labelSnapEnabled', e.currentTarget.checked)} />
        {@render inputs(frameFields)}
      {/if}
      {#if isOriginal && params.labelEnabled}<details class="shelfNestedDisclosure"><summary>Fit and retention</summary><section>{@render inputs(originalLabelFields)}</section></details>{/if}
      {#if plan?.label}<div class="dimensionSummary">
        <DimensionReadout label="Effective label length" value={`${plan.label.tagLength.toFixed(2)} mm`} />
        {#if isOriginal}<DimensionReadout label="Slot starts above base" value={`${plan.label.z0.toFixed(2)} mm`} />{:else}<DimensionReadout label="Pocket backing" value={`${plan.label.backing.toFixed(2)} mm`} />{/if}
      </div>{/if}
    </section>
  </details>
  <details>
    <summary>Project files and exports</summary>
    <section>
      <div class="actions" data-ui-actions>
        <button class="allSections shelfPrimary" disabled={busy || exporting || !generated || !!error} onclick={() => requestExport('export-plates')}>Export all plates · 3MF</button>
      </div>
      <div class="actions" data-ui-actions>
        <button class="allSections" disabled={busy || exporting || !generated || !!error} onclick={() => requestExport('export-all')}>Export all parts · STL ZIP</button>
      </div>
      <div class="actions" data-ui-actions>
        <button class:allSections={!backupJson} onclick={() => download(new Blob([exportProjectToJson(getProject())], { type: 'application/json' }), `${sanitizeExportName(getProject().name)}.json`)}>Export project JSON</button>
        {#if backupJson}<button onclick={() => download(new Blob([backupJson], { type: 'application/json' }), 'game-mat-earlier-draft.json')}>Download previous draft</button>{/if}
      </div>
    </section>
  </details>
{/snippet}

{#snippet labelColour(key: 'labelColor' | 'labelTextColor', title: string)}
  {@const color = params[key] ?? (key === 'labelColor' ? '#f0e2ba' : '#202020')}
  <FormControl label={title} name={`${uid}-${key}`}>
    {#snippet start()}<Popover>{#snippet trigger()}<ColorPickerSwatch {color} />{/snippet}{#snippet content()}<ColorPicker showOpacity={false} hex={color} onUpdate={data => changeLabelColor(key, data.hex)} />{/snippet}</Popover>{/snippet}
    {#snippet input({inputProps})}<Input {...inputProps} value={color} onchange={e => changeLabelColor(key, e.currentTarget.value)} />{/snippet}
  </FormControl>
{/snippet}

{#snippet partInspector()}
  <section>
    {#if selectedPart && generatedPlan}
      <div class="dimensionSummary">
        <DimensionReadout label="Print height" value={`${selectedPart.height.toFixed(2)} mm`} />
        {#if selectedPart.kind === 'label' && generatedPlan.label}
          <DimensionReadout label="Width" value={`${generatedPlan.label.width.toFixed(2)} mm`} />
          <DimensionReadout label="Length" value={`${generatedPlan.label.tagLength.toFixed(2)} mm`} />
        {:else}
          <DimensionReadout label="Outside diameter" value={`${generatedPlan.outerDiameter.toFixed(2)} mm`} />
          <DimensionReadout label="Bore" value={`${generatedPlan.bore.toFixed(2)} mm`} />
        {/if}
      </div>
    {/if}
    <div class="actions" data-ui-actions>
      <button disabled={busy || exporting || !generated || !!error} onclick={() => requestExport('export', 'stl')}>Export part STL</button>
      <button disabled={busy || exporting || !generated || !!error} onclick={() => requestExport('export', '3mf')}>Export part 3MF</button>
    </div>
  </section>
{/snippet}

<style>
  .viewer { position: relative; flex: 1 1 0; min-height: 250px; min-width: 0; overflow: hidden; }
  .viewer :global(> div) { position: absolute; inset: 0; width: 100%; height: 100%; }
  .viewer :global(canvas) { display: block; }
  .toolbar { display: flex; flex-wrap: wrap; align-items: end; gap: var(--ui-gap); padding: var(--ui-space); }
  .viewButtons { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--ui-gap); flex: 1 1 23rem; }
  .viewButtons button { margin: 0; font: inherit; }
  .plateControl { flex: 0 0 6rem; }
  .plateControl.inactive { visibility: hidden; }
  .partControl { flex: 1 1 12rem; }
  .generationStatus { flex: 0 0 1.5rem; padding-inline: var(--ui-space); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--fgMuted); }
  section { display: grid; gap: var(--ui-space); padding: var(--ui-space); }
  .fields, .actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-gap); }
  .fields > label { grid-template-rows: 1fr auto; }
  .fields input[aria-invalid='true'] { border-color: var(--ui-danger, var(--ui-warning-text, var(--fg))); }
  label { display: grid; gap: var(--ui-gap); min-width: 0; }
  .toolbar select { width: 100%; box-sizing: border-box; min-width: 0; min-height: var(--ui-control); font: inherit; color: var(--fg); background: var(--inputBg); border: var(--borderThin); border-radius: var(--ui-radius); padding: var(--ui-gap); }
  .actions button { width: 100%; min-width: 0; font: inherit; }
  .warning { margin: 0; }
  .allSections { grid-column: 1 / -1; }
</style>
