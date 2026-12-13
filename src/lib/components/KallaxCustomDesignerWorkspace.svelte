<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import CustomWorkspaceFrame from './layout/CustomWorkspaceFrame.svelte';
  import CustomWorkspaceInspector from './layout/CustomWorkspaceInspector.svelte';
  import CustomPrintSetup from './layout/CustomPrintSetup.svelte';
  import { CUSTOM_PROJECT_TEMPLATES, applyCustomProjectTemplate } from '$lib/models/kallaxCustomTemplates';
  import { CUSTOM_SYSTEM_PRESETS } from '$lib/models/kallaxCustomSystemPresets';
  import {
    CUSTOM_PRESETS_KEY,
    decodeCustomPresets,
    encodeCustomPresets,
    addCustomPreset,
    presetName,
    type CustomProjectPreset
  } from '$lib/models/kallaxCustomPresets';
  let { isMobile = false }: { isMobile?: boolean } = $props();
  let printOpen = $state(false),
    projectOpen = $state(false),
    selectionOpen = $state(true);
  import { flushPendingSave } from '$lib/stores/saveManager';
  import {
    getProject,
    setCustomDesigner,
    updateProjectName,
    saveProjectNow,
    importProject
  } from '$lib/stores/project.svelte';
  import { exportProjectToJson, importProjectFromJson } from '$lib/utils/storage';
  import { sanitizeExportName } from '$lib/utils/exportNames';
  import {
    configureRegion,
    mergeRegions,
    splitRegion,
    usefulRect,
    type LayoutResult,
    type Partition
  } from '$lib/layout/partition';
  import { createHistory, recordHistory, redoHistory, undoHistory } from '$lib/layout/history';
  import { moveRegionBoundary, regionBoundaries, setRegionUsefulSize } from '$lib/layout/boundaries';
  import {
    boundaryAlignments,
    alignmentSnapCandidates,
    boundaryCenters,
    ALIGNMENT_NOTICE_MM,
    alignmentDistance,
    ALIGNMENT_MAGNET_MM
  } from '$lib/layout/boundaryAlignment';
  import { MERGE_ALIGNMENT_THRESHOLD_MM, proposeMergeAlignment } from '$lib/layout/mergeAlignment';
  import {
    parseCustomDesigner,
    setCompartmentDividerHeight,
    setCompartmentDividerMode,
    effectiveDrawerOptions,
    compartmentUsefulHeight,
    MIN_CUSTOM_DIVIDER_HEIGHT,
    setDrawerFrontMode,
    setCompatibleDrawerFrontMode,
    effectiveDrawerFrontMode,
    CUSTOM_DRAWER_FRONT_PRESETS,
    type DrawerFrontMode,
    setShellEmpty,
    deleteShell,
    shellRemovalOptions,
    type ShellAbsorbSide,
    setCustomPrintVolume,
    type CustomPrintVolume,
    childLevel,
    enterInterior,
    levelLayout,
    replaceLevelLayout,
    reflowInteriors,
    removeInterior,
    setIndividualOption,
    inheritIndividualOptions,
    defaultInteriorOptions,
    type ShellOptions,
    type DrawerOptions,
    resizeCustomDesigner,
    wallInsets,
    type KallaxCustomDesigner
  } from '$lib/models/kallaxCustomDesigner';
  import DimensionReadout from './DimensionReadout.svelte';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import RegionLayoutCanvas from './layout/RegionLayoutCanvas.svelte';
  import OptionOverrideField from './layout/OptionOverrideField.svelte';
  import { REMOVABLE_DIVIDER } from '$lib/models/kallaxCustomRemovablePlan';
  import LayoutLocationPreview from './layout/LayoutLocationPreview.svelte';
  let alignmentMagnet = $state(false);
  function toggleAlignmentMagnet(enabled: boolean) {
    alignmentMagnet = enabled;
    try {
      localStorage.setItem('insertforge-custom-alignment-magnet', String(enabled));
    } catch {
      /* Optional browser preference. */
    }
  }

  onMount(() => {
    try {
      if (import.meta.env.DEV) {
        customPresets = decodeCustomPresets(localStorage.getItem(CUSTOM_PRESETS_KEY));
        presetsReady = true;
      }
    } catch (e) {
      templateError = `Cannot read saved presets: ${e instanceof Error ? e.message : 'browser storage unavailable'}`;
    }
    try {
      alignmentMagnet = localStorage.getItem('insertforge-custom-alignment-magnet') === 'true';
    } catch {
      /* Keep the default. */
    }
    window.addEventListener('beforeunload', flushPendingSave);
    window.addEventListener('pagehide', flushPendingSave);
    return () => {
      window.removeEventListener('beforeunload', flushPendingSave);
      window.removeEventListener('pagehide', flushPendingSave);
    };
  });

  const project = $derived(getProject());
  // Opening an unconfigured interior is navigation; persist it only with an edit.
  let navigationDraft = $state<KallaxCustomDesigner | null>(null);
  const designer = $derived(navigationDraft ?? project.customDesigner!);
  let previewSnapshot = $state<KallaxCustomDesigner | null>(null);
  let manufacturingSnapshot = $state<KallaxCustomDesigner | null>(null);
  let activeId = $state<string | null>(null);
  let dragBaseline = $state<KallaxCustomDesigner | null>(null);
  let draft = $state<KallaxCustomDesigner | null>(null);
  const visible = $derived(draft ?? designer);
  const activeLevel = $derived(visible.interiors?.levels.find((l) => l.id === activeId));
  const currentLayout = $derived(activeLevel?.layout ?? visible.layout);
  const itemName = $derived(
    activeLevel?.kind === 'compartments' ? 'Compartment' : activeLevel?.kind === 'drawers' ? 'Drawer' : 'Shell'
  );
  const depthView = $derived(activeLevel?.kind === 'compartments');
  const availableDividerHeight = $derived(
    activeLevel?.kind === 'compartments' ? compartmentUsefulHeight(visible, activeLevel.id) : 0
  );
  const dividerOptions = $derived(
    activeLevel?.kind === 'compartments'
      ? effectiveDrawerOptions(visible, activeLevel.parentLevelId!, activeLevel.parentRegionId)
      : undefined
  );
  function dividerType(mode: 'fixed' | 'removable') {
    if (!activeLevel || activeLevel.kind !== 'compartments') return;
    try {
      save(setCompartmentDividerMode(designer, activeLevel.id, mode));
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid divider type.';
    }
  }
  function dividerHeight(height?: number) {
    if (!activeLevel || activeLevel.kind !== 'compartments') return;
    try {
      save(setCompartmentDividerHeight(designer, activeLevel.id, height));
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid divider height.';
    }
  }
  const boundaries = $derived(regionBoundaries(currentLayout));
  const alignmentNotices = $derived(boundaryAlignments(boundaries));
  const alignmentOffsets = $derived(alignmentNotices.filter((notice) => !notice.aligned));
  const centerNotices = $derived(
    boundaryCenters(currentLayout, boundaries).filter((center) => Math.abs(center.delta) <= ALIGNMENT_NOTICE_MM)
  );
  const parentLevel = $derived(
    activeLevel?.parentLevelId ? visible.interiors?.levels.find((l) => l.id === activeLevel.parentLevelId) : undefined
  );
  $effect(() => {
    if (activeId && !designer.interiors?.levels.some((l) => l.id === activeId)) {
      activeId = null;
      selectedIds = [];
    }
  });
  let selectedIds = $state<string[]>([]);
  let multiple = $state(false);
  let error = $state('');
  let frontError = $state('');
  let frontErrorIndividual = $state(false);
  let rejectedFrontMode = $state<DrawerFrontMode | undefined>();
  let frontAppliedNotice = $state('');
  function applyCompatibleFronts() {
    if (!rejectedFrontMode) return;
    try {
      const result = setCompatibleDrawerFrontMode(designer, rejectedFrontMode);
      save(result.designer);
      if (error) {
        frontError = error;
        return;
      }
      frontAppliedNotice = `Applied to compatible drawers. Plain front kept for: ${result.skipped.join('; ')}. Existing individual choices preserved.`;
      rejectedFrontMode = undefined;
    } catch (e) {
      frontError = e instanceof Error ? e.message : 'Unable to apply compatible fronts.';
    }
  }
  const projectName = $derived(getProject().name);
  let projectError = $state('');
  let templateId = $state('four');
  let templateError = $state('');
  let customPresets = $state<CustomProjectPreset[]>([]);
  let presetsReady = $state(false);
  let customPresetName = $state('');
  let presetNotice = $state('');
  let presetFileInput = $state<HTMLInputElement>();
  const selectedPreset = $derived(
    CUSTOM_SYSTEM_PRESETS.find((preset) => `system:${preset.id}` === templateId) ??
      (import.meta.env.DEV ? customPresets.find((preset) => `user:${preset.id}` === templateId) : undefined)
  );
  function writePresets(next: CustomProjectPreset[]) {
    if (!import.meta.env.DEV) throw new Error('Preset authoring is available only in local development.');
    if (!presetsReady) throw new Error('Preset storage is unavailable. Existing presets have not been changed.');
    localStorage.setItem(CUSTOM_PRESETS_KEY, encodeCustomPresets(next));
    customPresets = next;
  }
  function storeCurrentPreset() {
    templateError = '';
    presetNotice = '';
    try {
      const id = crypto.randomUUID();
      writePresets(
        addCustomPreset(customPresets, id, customPresetName || projectName, parseCustomDesigner(project.customDesigner))
      );
      templateId = `user:${id}`;
      customPresetName = selectedPreset?.name ?? customPresetName;
      presetNotice = 'Preset saved in this browser.';
    } catch (e) {
      templateError = e instanceof Error ? e.message : 'Unable to save preset.';
    }
  }
  function renamePreset() {
    if (!import.meta.env.DEV || !selectedPreset || !templateId.startsWith('user:')) return;
    templateError = '';
    presetNotice = '';
    try {
      const id = selectedPreset.id,
        name = presetName(customPresetName);
      writePresets(customPresets.map((preset) => (preset.id === id ? { ...preset, name } : preset)));
      presetNotice = 'Preset renamed.';
    } catch (e) {
      templateError = e instanceof Error ? e.message : 'Unable to rename preset.';
    }
  }
  function deletePreset() {
    if (
      !import.meta.env.DEV ||
      !selectedPreset ||
      !templateId.startsWith('user:') ||
      !window.confirm(`Delete preset “${selectedPreset.name}” from this browser? The open project will not change.`)
    )
      return;
    templateError = '';
    presetNotice = '';
    try {
      writePresets(customPresets.filter((preset) => preset.id !== selectedPreset!.id));
      templateId = 'four';
      customPresetName = '';
      presetNotice = 'Preset deleted; the open project is unchanged.';
    } catch (e) {
      templateError = e instanceof Error ? e.message : 'Unable to delete preset.';
    }
  }
  async function importPreset(event: Event) {
    if (!import.meta.env.DEV) return;
    const input = event.currentTarget as HTMLInputElement,
      file = input.files?.[0];
    if (!file) return;
    templateError = '';
    presetNotice = '';
    try {
      const imported = importProjectFromJson(await file.text());
      if (imported.projectType !== 'kallax-custom' || !imported.customDesigner)
        throw new Error('Choose a Kallax Custom Designer project JSON.');
      const base = presetName(imported.name || file.name.replace(/\.json$/i, ''));
      let name = base,
        suffix = 2;
      while (customPresets.some((preset) => preset.name.toLowerCase() === name.toLowerCase()))
        name = `${base.slice(0, 110)} (${suffix++})`;
      const id = crypto.randomUUID();
      writePresets(addCustomPreset(customPresets, id, name, imported.customDesigner));
      templateId = `user:${id}`;
      customPresetName = name;
      presetNotice = 'Project imported as a preset. The open project is unchanged.';
    } catch (e) {
      templateError = e instanceof Error ? e.message : 'Unable to import preset.';
    } finally {
      input.value = '';
    }
  }
  function exportSystemPresetDraft() {
    if (!import.meta.env.DEV || !selectedPreset) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(selectedPreset, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeExportName(selectedPreset.name)}.preset.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function loadTemplate() {
    templateError = '';
    presetNotice = '';
    try {
      const next = selectedPreset
        ? parseCustomDesigner(selectedPreset.designer)
        : applyCustomProjectTemplate(designer, templateId);
      if (
        !window.confirm(
          selectedPreset
            ? `Load preset “${selectedPreset.name}”? This replaces the complete designer configuration, including opening dimensions, drawers, interiors, fronts and print setup, with its saved values. The project name stays unchanged. Undo restores the current configuration.`
            : 'Replace this project layout and its drawers with the selected template? Opening dimensions, common depth, wall settings and print setup are kept. Individual settings and interiors are replaced; fronts start plain. Undo restores the previous design.'
        )
      )
        return;
      activeId = null;
      navigationDraft = null;
      save(next, []);
      templateError = error;
    } catch (e) {
      templateError = e instanceof Error ? e.message : 'Unable to load template.';
    }
  }
  let projectFileInput: HTMLInputElement;
  function renameProject(value: string) {
    const name = value.trim();
    if (!name) {
      projectError = 'Project name cannot be empty.';
      return;
    }
    updateProjectName(name);
    projectError = '';
  }
  function saveNamedProject() {
    saveProjectNow();
    const url = URL.createObjectURL(new Blob([exportProjectToJson(getProject())], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeExportName(projectName)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function openNamedProject(event: Event) {
    const input = event.currentTarget as HTMLInputElement,
      file = input.files?.[0];
    if (!file) return;
    try {
      const project = importProjectFromJson(await file.text());
      if (project.projectType !== 'kallax-custom' || !project.customDesigner)
        throw new Error('Choose a Kallax Custom Designer project JSON.');
      const next = parseCustomDesigner(project.customDesigner);
      importProject(project);
      navigationDraft = null;
      saveProjectNow();
      activeId = null;
      selectedIds = [];
      previewSnapshot = null;
      manufacturingSnapshot = null;
      history = createHistory(next);
      error = '';
      projectError = '';
    } catch (e) {
      projectError = e instanceof Error ? e.message : 'Unable to open project.';
    } finally {
      input.value = '';
    }
  }
  let history = $state(createHistory(parseCustomDesigner(getProject().customDesigner)));
  const regions = $derived([...currentLayout.regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x));
  const regionLabels = $derived(
    Object.fromEntries(
      regions.map((r, index) => [
        r.id,
        `${!activeLevel && designer.emptyShellIds?.includes(r.id) ? 'Empty space' : activeLevel?.openIds.includes(r.id) ? 'Open space' : itemName} ${index + 1}`
      ])
    )
  );
  const shellLevel = $derived(parentLevel ?? activeLevel);
  const contextTitle = $derived(
    activeLevel
      ? depthView && parentLevel
        ? `${levelTitle(parentLevel)} / ${levelTitle(activeLevel)} · Compartments`
        : `${levelTitle(activeLevel)} · Drawers`
      : 'Kallax opening · Shells'
  );
  const selected = $derived(selectedIds.length === 1 ? regions.find((r) => r.id === selectedIds[0]) : undefined);
  const useful = $derived(selected ? usefulRect(selected) : undefined);
  const removalOptions = $derived(!activeLevel && selected ? shellRemovalOptions(designer, selected.id) : []);
  const showFillSide = $derived(!activeLevel && !!selected && removalOptions.length > 1);
  const showRestoreShell = $derived(!activeLevel && !!selected && !!designer.emptyShellIds?.includes(selected.id));
  let absorbSide = $state('auto');
  function removeShellRegion() {
    if (!selected || activeLevel) return;
    try {
      const side = removalOptions.some((o) => o.side === absorbSide) ? (absorbSide as ShellAbsorbSide) : undefined;
      const next = deleteShell(designer, selected.id, side);
      save(next, [
        next.layout.regions.find((r) => removalOptions.some((o) => o.ids.includes(r.id)))?.id ??
          next.layout.regions[0].id
      ]);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Cannot delete this shell.';
    }
  }
  const individualFields = $derived(
    activeLevel?.kind === 'compartments'
      ? []
      : activeLevel
        ? [
            ['drawerWall', 'Drawer wall'],
            ['drawerFloor', 'Drawer floor'],
            ['clearance', 'Drawer clearance'],
            ['dividerThickness', 'Compartment divider']
          ]
        : [
            ['wallThickness', 'Shell wall'],
            ['shelfThickness', 'Shelf / partition']
          ]
  );
  const individual = $derived(
    selected
      ? activeLevel
        ? designer.overrides?.drawers.find((r) => r.levelId === activeId && r.regionId === selected.id)
        : designer.overrides?.shells.find((r) => r.regionId === selected.id)
      : undefined
  );
  const frontLabels: Record<DrawerFrontMode, string> = {
    plain: 'Plain front',
    'finger-opening': 'Finger opening',
    'top-notch': 'Top finger notch',
    'integrated-pull': 'Integrated pull'
  };
  const individualFront = $derived(
    activeLevel?.kind === 'drawers' && selected
      ? designer.drawerFronts?.overrides.find((r) => r.levelId === activeId && r.regionId === selected.id)?.mode
      : undefined
  );
  const currentFront = $derived(
    activeLevel?.kind === 'drawers' && selected ? effectiveDrawerFrontMode(designer, activeId!, selected.id) : 'plain'
  );
  const individualCount = $derived(
    individualFields.filter(([key]) => customValue(key) !== undefined).length + (individualFront ? 1 : 0)
  );
  function frontMode(mode: DrawerFrontMode | undefined, individual = false) {
    frontError = '';
    rejectedFrontMode = undefined;
    frontAppliedNotice = '';
    frontErrorIndividual = individual;
    error = '';
    try {
      save(
        setDrawerFrontMode(
          designer,
          mode,
          individual && selected && activeId ? { levelId: activeId, regionId: selected.id } : undefined
        )
      );
      frontError = error;
      error = '';
    } catch (e) {
      frontError = e instanceof Error ? e.message : 'Invalid drawer front.';
    }
    if (frontError && !individual && mode && mode !== 'plain') rejectedFrontMode = mode;
  }

  function select(id: string, add: boolean) {
    selectionOpen = true;
    error = '';
    frontError = '';
    selectedIds = add
      ? selectedIds.includes(id)
        ? selectedIds.filter((value) => value !== id)
        : [...selectedIds, id]
      : [id];
  }
  function save(next: KallaxCustomDesigner, nextSelection = selectedIds) {
    frontError = '';
    frontAppliedNotice = '';
    if (JSON.stringify(next) === JSON.stringify(parseCustomDesigner(project.customDesigner))) {
      error = '';
      return;
    }
    const message = setCustomDesigner(next);
    if (message) {
      error = message;
      return;
    }
    history = recordHistory(history, parseCustomDesigner(next));
    navigationDraft = null;
    if (previewSnapshot) previewSnapshot = parseCustomDesigner(next);
    selectedIds = nextSelection.filter((id) => levelLayout(next, activeId)?.regions.some((r) => r.id === id));
    error = '';
  }
  function printSetup(volume?: CustomPrintVolume): string | null {
    try {
      const next = setCustomPrintVolume(designer, volume);
      save(next);
      if (error) return error;
      if (manufacturingSnapshot) manufacturingSnapshot = next;
      if (previewSnapshot) previewSnapshot = { ...previewSnapshot, manufacturing: next.manufacturing };
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'Invalid print setup.';
    }
  }
  function apply(
    result: LayoutResult,
    ids = selectedIds,
    source = designer,
    replaced?: { oldIds: string[]; newIds: string[] }
  ) {
    if (!result.ok) {
      error = result.issues[0].message;
      return;
    }
    try {
      const inherited = replaced
        ? inheritIndividualOptions(source, activeId, replaced.oldIds, replaced.newIds)
        : source;
      save(replaceLevelLayout(inherited, activeId, result.layout), ids);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid interior layout.';
    }
  }
  function split(axis: 'x' | 'y') {
    if (!selected) return;
    if (!activeLevel && designer.emptyShellIds?.includes(selected.id)) {
      error = 'Restore the shell before splitting its region.';
      return;
    }
    const firstId = crypto.randomUUID(),
      secondId = crypto.randomUUID();
    apply(
      splitRegion(currentLayout, {
        regionId: selected.id,
        axis,
        gap: 0,
        firstId,
        secondId,
        separatorId: crypto.randomUUID(),
        first: {
          constraints: {
            minUsefulWidth: selected.constraints.minUsefulWidth ?? 1,
            minUsefulHeight: selected.constraints.minUsefulHeight ?? 1
          }
        },
        second: {
          constraints: {
            minUsefulWidth: selected.constraints.minUsefulWidth ?? 1,
            minUsefulHeight: selected.constraints.minUsefulHeight ?? 1
          }
        }
      }),
      [firstId],
      activeLevel?.openIds.includes(selected.id)
        ? withOpenIds([...activeLevel.openIds.filter((id) => id !== selected.id), firstId, secondId])
        : designer,
      { oldIds: [selected.id], newIds: [firstId, secondId] }
    );
  }
  function merge() {
    if (!activeLevel && selectedIds.some((id) => designer.emptyShellIds?.includes(id))) {
      error = 'Restore empty shells before merging their regions.';
      return;
    }
    const id = crypto.randomUUID();
    const openCount = selectedIds.filter((id) => activeLevel?.openIds.includes(id)).length;
    if (openCount && openCount !== selectedIds.length) {
      error = 'Merge drawers or open spaces separately. Change their type explicitly first.';
      return;
    }
    const replacement = {
      id,
      insets: wallInsets(0),
      constraints: {
        minUsefulWidth: Math.max(
          ...regions.filter((r) => selectedIds.includes(r.id)).map((r) => r.constraints.minUsefulWidth ?? 1)
        ),
        minUsefulHeight: Math.max(
          ...regions.filter((r) => selectedIds.includes(r.id)).map((r) => r.constraints.minUsefulHeight ?? 1)
        )
      }
    };
    const result = mergeRegions(currentLayout, selectedIds, replacement);
    let source = openCount
      ? withOpenIds([...activeLevel!.openIds.filter((id) => !selectedIds.includes(id)), id])
      : designer;
    const proposal = !result.ok ? proposeMergeAlignment(currentLayout, selectedIds, replacement) : null;
    const mergeResult = proposal ? { ok: true as const, layout: proposal.layout } : result;
    if (mergeResult.ok) {
      const interiors =
        source.interiors?.levels.filter(
          (level) => level.parentLevelId === activeId && selectedIds.includes(level.parentRegionId)
        ) ?? [];
      if (interiors.length) {
        if (
          !window.confirm(
            `Merge ${selectedIds.length} selected regions? This will remove their interior layouts, including nested drawers, compartments and their individual settings. A layout can exist even without visible divisions. The merged region will start with a default interior. Other regions are unchanged. Undo restores the original regions and interiors.`
          )
        ) {
          error = '';
          return;
        }
        try {
          for (const interior of interiors) source = removeInterior(source, interior.id);
        } catch (e) {
          error = e instanceof Error ? e.message : 'Unable to remove interiors for merging.';
          return;
        }
      }
    }
    apply(mergeResult, [id], source, {
      oldIds: selectedIds,
      newIds: [id]
    });
  }
  function lock(axis: 'width' | 'height', enabled: boolean) {
    if (!selected || !useful) return;
    apply(
      configureRegion(currentLayout, selected.id, {
        constraints:
          axis === 'width'
            ? { lockedUsefulWidth: enabled ? useful.width : undefined }
            : { lockedUsefulHeight: enabled ? useful.height : undefined }
      })
    );
  }
  function minimum(axis: 'width' | 'height', value: number) {
    if (!selected) return;
    apply(
      configureRegion(currentLayout, selected.id, {
        constraints: axis === 'width' ? { minUsefulWidth: value } : { minUsefulHeight: value }
      })
    );
  }
  function settings(field: 'width' | 'height' | 'depth' | 'wallThickness', value: number) {
    try {
      let next = designer;
      if (field === 'width' || field === 'height')
        next = resizeCustomDesigner(
          designer,
          field === 'width' ? value : designer.layout.width,
          field === 'height' ? value : designer.layout.height
        );
      else if (field === 'depth') next = reflowInteriors({ ...designer, depth: value });
      else {
        const layout: Partition = {
          ...designer.layout,
          regions: designer.layout.regions.map((r) => ({ ...r, insets: wallInsets(value) }))
        };
        next = reflowInteriors({ ...designer, wallThickness: value, layout });
      }
      save(next);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid dimensions.';
    }
  }
  function restore(direction: 'undo' | 'redo') {
    const trail: NonNullable<typeof activeLevel>[] = [];
    let cursor = activeLevel;
    while (cursor) {
      trail.unshift(cursor);
      cursor = designer.interiors?.levels.find((level) => level.id === cursor?.parentLevelId);
    }
    const next = direction === 'undo' ? undoHistory(history) : redoHistory(history);
    const message = setCustomDesigner(next.present);
    if (message) {
      error = message;
      return;
    }
    history = next;
    if (previewSnapshot) previewSnapshot = parseCustomDesigner(next.present);
    frontError = '';
    frontAppliedNotice = '';
    rejectedFrontMode = undefined;
    // Keep browsing a default interior after undoing its first actual edit.
    let browsing = next.present;
    let restoredId: string | null = null;
    for (const level of trail) {
      try {
        browsing = enterInterior(browsing, level.parentLevelId, level.parentRegionId, level.id);
        restoredId = level.id;
      } catch {
        break;
      }
    }
    navigationDraft = browsing === next.present ? null : browsing;
    activeId = restoredId;
    selectedIds = selectedIds.filter((id) =>
      (browsing.interiors?.levels.find((l) => l.id === activeId)?.layout ?? browsing.layout).regions.some(
        (r) => r.id === id
      )
    );
    error = '';
  }
  function beginDrag() {
    dragBaseline = parseCustomDesigner(designer);
    draft = dragBaseline;
    error = '';
  }
  function previewDrag(boundaryId: string, delta: number, input: 'pointer' | 'keyboard' = 'pointer') {
    if (!dragBaseline) return;
    if (alignmentMagnet && input === 'pointer') {
      const layout = levelLayout(dragBaseline, activeId);
      for (const snap of alignmentSnapCandidates(layout, boundaryId, delta)) {
        const snapped = moveRegionBoundary(layout, boundaryId, snap);
        if (!snapped.ok) continue;
        try {
          draft = replaceLevelLayout(dragBaseline, activeId, snapped.layout);
          error = '';
          return;
        } catch {
          /* A nested lock can reject a snap; retain the normal movement. */
        }
      }
    }
    const result = moveRegionBoundary(levelLayout(dragBaseline, activeId), boundaryId, delta, true);
    if (result.ok) {
      try {
        draft = replaceLevelLayout(dragBaseline, activeId, result.layout);
        error = '';
      } catch (e) {
        error = e instanceof Error ? e.message : 'Interior constraints prevent this move.';
      }
    } else error = result.issues[0].message;
  }
  function finishDrag(cancel: boolean) {
    const next = draft;
    const constraintError = error;
    draft = null;
    dragBaseline = null;
    if (!cancel && next) {
      save(next);
      if (constraintError) error = constraintError;
    } else error = '';
  }
  function resizeUseful(axis: 'x' | 'y', target: number) {
    if (selected) apply(setRegionUsefulSize(currentLayout, selected.id, axis, target));
  }
  function hasBoundary(axis: 'x' | 'y') {
    return (
      selected &&
      boundaries.some((b) => b.axis === axis && (b.beforeIds.includes(selected.id) || b.afterIds.includes(selected.id)))
    );
  }
  function navigate(id: string | null) {
    if (id === null || project.customDesigner?.interiors?.levels.some((level) => level.id === id))
      navigationDraft = null;
    activeId = id;
    selectedIds = [];
    multiple = false;
    error = '';
  }
  function selectPreviewPart(shellId: string, drawerId?: string) {
    navigationDraft = null;
    if (drawerId) {
      let level = childLevel(designer, null, shellId);
      const implicit = !level;
      if (!level) {
        const draft = enterInterior(designer, null, shellId, crypto.randomUUID());
        level = childLevel(draft, null, shellId)!;
        navigationDraft = draft;
      }
      activeId = level.id;
      const region = implicit
        ? level.layout.regions[0]
        : level.layout.regions.find((region) => `${level!.id}/${region.id}` === drawerId);
      if (region) select(region.id, false);
    } else {
      activeId = null;
      select(shellId, false);
    }
    multiple = false;
    printOpen = false;
    projectOpen = false;
    selectionOpen = true;
  }
  function levelTitle(level: NonNullable<typeof activeLevel>) {
    const items = [...levelLayout(visible, level.parentLevelId).regions].sort(
      (a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x
    );
    return `${level.kind === 'drawers' ? 'Shell' : 'Drawer'} ${items.findIndex((r) => r.id === level.parentRegionId) + 1}`;
  }
  function enter() {
    if (!selected) return;
    try {
      const existing = childLevel(designer, activeId, selected.id),
        id = existing?.id ?? crypto.randomUUID();
      if (!existing) {
        const next = enterInterior(designer, activeId, selected.id, id);
        navigationDraft = next;
      }
      navigate(id);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not open interior.';
    }
  }
  function removeSelectedInterior() {
    if (!selected) return;
    const child = childLevel(designer, activeId, selected.id);
    if (child) save(removeInterior(designer, child.id));
  }
  function interiorOption(key: keyof import('$lib/models/kallaxCustomDesigner').InteriorOptions, value: number) {
    try {
      save(
        reflowInteriors({
          ...designer,
          interiors: { ...designer.interiors!, options: { ...designer.interiors!.options, [key]: value } }
        })
      );
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid interior settings.';
    }
  }
  function openRegion(open: boolean) {
    if (!selected || !activeLevel) return;
    try {
      save(
        reflowInteriors({
          ...designer,
          interiors: {
            ...designer.interiors!,
            levels: designer.interiors!.levels.map((l) =>
              l.id === activeId
                ? { ...l, openIds: open ? [...l.openIds, selected.id] : l.openIds.filter((id) => id !== selected.id) }
                : l
            )
          }
        })
      );
    } catch (e) {
      error = e instanceof Error ? e.message : 'Remove the interior first.';
    }
  }
  function withOpenIds(openIds: string[]): KallaxCustomDesigner {
    return {
      ...designer,
      interiors: {
        ...designer.interiors!,
        levels: designer.interiors!.levels.map((l) => (l.id === activeId ? { ...l, openIds } : l))
      }
    };
  }
  function individualOption(key: string, value: number | undefined) {
    if (!selected) return;
    try {
      save(
        setIndividualOption(designer, activeId, selected.id, key as keyof ShellOptions | keyof DrawerOptions, value)
      );
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid individual setting.';
    }
  }
  function globalValue(key: string): number {
    return key === 'wallThickness'
      ? designer.wallThickness
      : (designer.interiors?.options ?? defaultInteriorOptions)[key as keyof typeof defaultInteriorOptions];
  }
  function customValue(key: string): number | undefined {
    return individual ? (individual as unknown as Record<string, number | undefined>)[key] : undefined;
  }
</script>

<section class="customDesigner" aria-label="Kallax Custom Designer workspace">
  {#snippet workspaceNavigation()}
    <header class="viewHeader">
      <nav class="breadcrumbs" aria-label="Designer view">
        <button
          aria-pressed={!previewSnapshot && !manufacturingSnapshot}
          onclick={() => {
            previewSnapshot = null;
            manufacturingSnapshot = null;
          }}
        >
          2D layout
        </button>
        <button
          aria-pressed={!!previewSnapshot}
          disabled={!!dragBaseline}
          onclick={() => {
            manufacturingSnapshot = null;
            previewSnapshot = parseCustomDesigner(project.customDesigner);
          }}
        >
          Preview 3D
        </button>
        <button
          aria-pressed={!!manufacturingSnapshot}
          disabled={!!dragBaseline}
          onclick={() => {
            previewSnapshot = null;
            manufacturingSnapshot = parseCustomDesigner(project.customDesigner);
          }}
        >
          Manufacturing
        </button>
      </nav>
      <div class="history" data-ui-actions>
        <button
          onclick={() => restore('undo')}
          disabled={!!manufacturingSnapshot || !!dragBaseline || !history.past.length}
        >
          Undo
        </button>
        <button
          onclick={() => restore('redo')}
          disabled={!!manufacturingSnapshot || !!dragBaseline || !history.future.length}
        >
          Redo
        </button>
      </div>
    </header>
  {/snippet}

  {#if previewSnapshot}
    {#await import('./layout/KallaxCustomPreview.svelte') then { default: Preview }}
      <Preview
        navigation={workspaceNavigation}
        {projectName}
        data={previewSnapshot}
        editing={editorInspector}
        onSelectPart={selectPreviewPart}
        selectedShellId={activeLevel?.kind === 'drawers'
          ? activeLevel.parentRegionId
          : !activeLevel
            ? selected?.id
            : undefined}
        selectedDrawerId={activeLevel?.kind === 'drawers' && selected ? `${activeLevel.id}/${selected.id}` : undefined}
        {isMobile}
        onSave={printSetup}
        onLayout={() => {
          previewSnapshot = null;
          projectOpen = true;
          printOpen = false;
        }}
        onManufacturing={() => {
          previewSnapshot = null;
          manufacturingSnapshot = parseCustomDesigner(project.customDesigner);
        }}
      />
    {/await}
  {/if}
  {#if manufacturingSnapshot}{#key JSON.stringify(manufacturingSnapshot)}
      {#await import('./layout/KallaxCustomManufacturing.svelte') then { default: Manufacturing }}
        <Manufacturing
          navigation={workspaceNavigation}
          data={manufacturingSnapshot}
          onSave={printSetup}
          project={getProject()}
          {isMobile}
        />
      {/await}
    {/key}{/if}
  <div class="editor" class:previewHidden={!!previewSnapshot || !!manufacturingSnapshot}>
    <CustomWorkspaceFrame {isMobile} navigation={workspaceNavigation}>
      {#snippet canvas()}
        {#if activeLevel}
          <nav class="breadcrumbs" aria-label="Layout levels">
            <button disabled={!!dragBaseline} onclick={() => navigate(null)}>Kallax</button>
            {#if activeLevel}
              <span aria-hidden="true">›</span>
              <button disabled={!!dragBaseline} onclick={() => navigate(parentLevel?.id ?? activeLevel.id)}>
                {levelTitle(parentLevel ?? activeLevel)}
              </button>
              {#if depthView}<span aria-hidden="true">›</span>
                <button disabled={!!dragBaseline} onclick={() => navigate(activeLevel.id)}>
                  {levelTitle(activeLevel)}
                </button>{/if}
            {/if}
          </nav>{/if}
        <div class="drawing">
          <div class="viewContext" aria-label="Current editing context">
            {#if shellLevel}<LayoutLocationPreview
                layout={visible.layout}
                shellId={shellLevel.parentRegionId}
                drawers={parentLevel?.layout}
                drawerId={activeLevel?.parentRegionId}
                label={contextTitle}
              />{/if}
            <div>
              <h2>{contextTitle}</h2>
              <span class="scope viewPlane">
                {depthView ? 'Top view · width × depth' : 'Front view · width × height'}
              </span>
            </div>
          </div>
          <div class="canvasStage">
            <RegionLayoutCanvas
              layout={currentLayout}
              {selectedIds}
              {multiple}
              onSelect={select}
              onBegin={beginDrag}
              onPreview={previewDrag}
              onFinish={finishDrag}
              {regionLabels}
              emptyIds={activeLevel ? [] : (designer.emptyShellIds ?? [])}
              {depthView}
            />
          </div>
          <div class="drawingLegend">
            <span>
              <i class="reservedSwatch"></i>
              Construction reserve
            </span>
            <span>
              <i class="usefulSwatch"></i>
              Useful space
            </span>
            <HelpTip label="About diagram regions">
              The border reserves walls and any applicable clearances. The labelled inner dimensions are useful space.
              Front views show width and height; compartment plans show width and depth. The small overview outlines the
              shell or drawer currently being edited. Select a region to read all its dimensions in the inspector.
            </HelpTip>
          </div>
          <output class="count">
            {#if activeLevel?.kind === 'drawers'}{regions.length - activeLevel.openIds.length} drawers · {activeLevel
                .openIds.length} open spaces{:else if !activeLevel}{regions.length -
                (designer.emptyShellIds?.length ?? 0)} shells · {designer.emptyShellIds?.length ?? 0} empty spaces{:else}{regions.length}
              {itemName.toLowerCase()}{regions.length === 1 ? '' : 's'}{/if} · {selectedIds.length} selected
          </output>
          <section class="layoutToolbar" aria-label="Layout actions">
            <div class="alignmentOptions">
              <HelpRow>
                <label class="check">
                  <input
                    type="checkbox"
                    checked={alignmentMagnet}
                    onchange={(event) => toggleAlignmentMagnet(event.currentTarget.checked)}
                  />
                  Alignment magnet · {ALIGNMENT_MAGNET_MM} mm
                </label>
                <HelpTip placement="top" label="About alignment magnet">
                  When enabled, dragging snaps to continuing separators or the 50% center when less than {ALIGNMENT_MAGNET_MM}
                  mm away, if size limits and nested locks allow it. The center divides the rectangular space occupied by
                  the adjacent regions into equal allocated halves; wall reserves can make useful sizes different. Arrow keys
                  keep exact movements. This browser preference is outside the project. Green ✓ means aligned; amber Δ shows
                  an offset of up to 5 mm. With the magnet off, guides never move a wall.
                </HelpTip>
              </HelpRow>
              <output class="alignmentStatus" aria-label="Alignment status" aria-live="polite">
                {#each ['x', 'y'] as axis}
                  {@const count = alignmentNotices.filter((notice) => notice.axis === axis && notice.aligned).length}
                  {#if count}<span class="aligned">
                      ✓ {axis === 'x' ? 'X' : depthView ? 'Y' : 'Z'} · Aligned{count > 1 ? ` ×${count}` : ''}
                    </span>{/if}
                {/each}
                {#each alignmentOffsets.slice(0, 3) as notice}<span class="offset">
                    Δ {notice.axis === 'x' ? 'X' : depthView ? 'Y' : 'Z'} · {alignmentDistance(notice.delta)} offset
                  </span>{/each}
                {#if alignmentOffsets.length > 3}<span class="offset">
                    +{alignmentOffsets.length - 3} offsets
                  </span>{/if}
                {#each ['x', 'y'] as axis}
                  {@const count = centerNotices.filter(
                    (center) => center.boundary.axis === axis && center.centered
                  ).length}
                  {#if count}<span class="aligned">
                      50% {axis === 'x' ? 'X' : depthView ? 'Y' : 'Z'} · Centered{count > 1 ? ` ×${count}` : ''}
                    </span>{/if}
                {/each}
                {#each centerNotices.filter((center) => !center.centered).slice(0, 2) as center}<span class="offset">
                    50% {center.boundary.axis === 'x' ? 'X' : depthView ? 'Y' : 'Z'} · {alignmentDistance(center.delta)} from
                    center
                  </span>{/each}
                {#if !alignmentNotices.length && !centerNotices.length}<span>No nearby alignment</span>{/if}
              </output>
            </div>
            <output aria-live="polite">
              {selected
                ? `Selected · ${regionLabels[selected.id]}`
                : selectedIds.length
                  ? `${selectedIds.length} selected`
                  : `Select a ${itemName.toLowerCase()}`}
            </output>
            <div class="layoutTools" data-ui-actions>
              <HelpRow>
                <button disabled={!!dragBaseline || !selected} onclick={() => split('x')}>Split vertically</button>
                <HelpTip placement="top" passive label="About splitting vertically">
                  Divides the selected region into two side-by-side regions. Its existing size limits and locks still
                  apply.
                </HelpTip>
              </HelpRow>
              <HelpRow>
                <button disabled={!!dragBaseline || !selected} onclick={() => split('y')}>Split horizontally</button>
                <HelpTip placement="top" passive label="About splitting horizontally">
                  Divides the selected region into two regions above and below each other in this view. Compartment
                  layouts use a top view.
                </HelpTip>
              </HelpRow>
              <HelpRow>
                <button disabled={!!dragBaseline || selectedIds.length < 2} onclick={() => merge()}>
                  Merge selected
                </button>
                <HelpTip placement="top" passive label="About merging regions">
                  Select multiple regions using Shift-click or Select multiple in the inspector. They must form a
                  rectangle. Adjustments below {MERGE_ALIGNMENT_THRESHOLD_MM} mm align automatically when locks allow it.
                  Undo restores the previous layout.
                </HelpTip>
              </HelpRow>
              {#if !activeLevel}
                <HelpRow>
                  <button
                    class="shelfDanger"
                    disabled={!!dragBaseline || !selected || regions.length === 1}
                    onclick={removeShellRegion}
                  >
                    {selected && designer.emptyShellIds?.includes(selected.id) ? 'Remove empty space' : 'Delete shell'}
                  </button>
                  <HelpTip placement="top" passive label="About deleting a shell">
                    Delete shell removes the selected region and its drawers. Neighbours from the chosen side expand to
                    fill its space, keeping their own settings and size locks. Undo restores the layout and contents. A
                    complete rectangular side is required; the last region cannot be deleted.
                  </HelpTip>
                </HelpRow>
              {/if}
            </div>
            <div class="shellContextOptions" class:bothShellOptions={showFillSide && showRestoreShell}>
              <label class="fillSideSlot" class:optionHidden={!showFillSide} inert={!showFillSide}>
                Fill space from
                <select disabled={!!dragBaseline || !showFillSide} bind:value={absorbSide}>
                  <option value="auto">Automatic</option>
                  {#each removalOptions as option}<option value={option.side}>
                      {{ left: 'Left', right: 'Right', top: 'Above', bottom: 'Below' }[option.side]}
                    </option>{/each}
                </select>
              </label>
              {#if showRestoreShell}
                <div class="restoreShellSlot actions" data-ui-actions>
                  <button
                    disabled={!!dragBaseline}
                    onclick={() => {
                      if (selected) save(setShellEmpty(designer, selected.id, false));
                    }}
                  >
                    Restore shell
                  </button>
                </div>
              {/if}
            </div>
          </section>
        </div>
      {/snippet}
      {#snippet inspector()}{@render editorInspector()}{/snippet}
    </CustomWorkspaceFrame>
  </div>
</section>
{#snippet editorInspector(viewControls?: Snippet)}
  <fieldset disabled={!!dragBaseline}>
    <CustomWorkspaceInspector
      label={previewSnapshot ? 'Preview properties' : 'Layout properties'}
      scope={selected
        ? `${activeLevel ? `${levelTitle(activeLevel)} / ` : ''}${regionLabels[selected.id]}`
        : `${itemName} layout · ${selectedIds.length} selected`}
      opening={[designer.layout.width, designer.layout.height, designer.depth]}
      {projectName}
      bind:printOpen
      bind:projectOpen
      bind:selectionOpen
      print={printInspector}
      project={projectInspector}
      selection={selectedPanel}
    />
  </fieldset>
  {#snippet selectedPanel()}
    {@render selectionInspector()}
    {#if viewControls}{@render viewControls()}{/if}
  {/snippet}
  {#snippet printInspector()}
    {#key JSON.stringify(designer.manufacturing)}<CustomPrintSetup
        volume={designer.manufacturing}
        onSave={printSetup}
        disabled={!!dragBaseline}
      />{/key}
  {/snippet}
  {#snippet projectInspector()}
    <details>
      <summary>Project templates</summary>
      <div class="sectionBody">
        <HelpRow>
          <span>Starting layout</span>
          <HelpTip label="About project templates">
            System presets are curated projects included with the application. Loading restores their exact saved
            dimensions, drawers, interiors, fronts and print setup after confirmation. Undo restores the previous
            configuration. The published app only loads these presets.
            {#if import.meta.env.DEV}
              Save current as preset stores the complete designer configuration in this browser, including dimensions,
              drawers, interiors, fronts and print setup. Personal presets restore those exact values; loading is
              confirmed and undoable. Import preset reads a saved Custom Designer project JSON without opening or
              replacing the current project. Presets are local to this browser; keep project JSON copies for backup or
              another device. Rename and Delete affect only local drafts. Export preset downloads a reviewed draft as
              JSON for inclusion in the repository catalog; it does not publish it.
            {/if}
            Each built-in template creates independent shells with one configured drawer per shell at the current opening
            size. Loading a built-in template replaces the layout and individual options after confirmation, keeping common
            dimensions, wall settings and printer setup. Fronts start plain. Undo restores the previous project layout.
          </HelpTip>
        </HelpRow>
        <label>
          Project template
          <select
            value={templateId}
            onchange={(event) => {
              templateId = event.currentTarget.value;
              customPresetName = selectedPreset?.name ?? '';
              presetNotice = '';
            }}
          >
            <optgroup label="Built-in templates">
              {#each CUSTOM_PROJECT_TEMPLATES as template}<option value={template.id}>{template.label}</option>{/each}
            </optgroup>
            {#if CUSTOM_SYSTEM_PRESETS.length}<optgroup label="System presets">
                {#each CUSTOM_SYSTEM_PRESETS as preset (preset.id)}<option value={`system:${preset.id}`}>
                    {preset.name}
                  </option>{/each}
              </optgroup>{/if}
            {#if import.meta.env.DEV && customPresets.length}<optgroup label="Local drafts · development">
                {#each customPresets as preset (preset.id)}<option value={`user:${preset.id}`}>
                    {preset.name}
                  </option>{/each}
              </optgroup>{/if}
          </select>
        </label>
        <button onclick={loadTemplate}>Load template</button>
        {#if import.meta.env.DEV}
          <label>
            Preset name
            <input maxlength="120" bind:value={customPresetName} placeholder={projectName} />
          </label>
          <div class="actions" data-ui-actions>
            <button disabled={!presetsReady} onclick={storeCurrentPreset}>Save current as preset</button>
            <button disabled={!presetsReady} onclick={() => presetFileInput?.click()}>Import preset · JSON</button>
          </div>
          {#if selectedPreset && templateId.startsWith('user:')}<div class="actions" data-ui-actions>
              <button disabled={!presetsReady} onclick={renamePreset}>Rename preset</button>
              <button disabled={!presetsReady} class="shelfDanger" onclick={deletePreset}>Delete preset</button>
            </div>{/if}
          {#if selectedPreset}<button onclick={exportSystemPresetDraft}>Export preset · JSON</button>{/if}
          <input
            hidden
            type="file"
            accept=".json,application/json"
            bind:this={presetFileInput}
            onchange={importPreset}
            aria-label="Import preset from project JSON"
          />
          {#if presetNotice}<p role="status">{presetNotice}</p>{/if}
        {/if}
        {#if templateError}<p role="alert">{templateError}</p>{/if}
      </div>
    </details>
    <details>
      <summary>Project files</summary>
      <div class="sectionBody">
        <HelpRow>
          <span>Project file</span>
          <HelpTip label="About saving projects">
            The project name is saved in JSON and used in STL/3MF filenames. Save project JSON keeps the complete
            editable project for later. The same snapshot is embedded in 3MF exports; use JSON to reopen in this editor.
            Process profile names remain independent of the project name.
          </HelpTip>
        </HelpRow>
        <label>
          Project name
          <input
            type="text"
            maxlength="120"
            value={projectName}
            onchange={(event) => {
              renameProject(event.currentTarget.value);
              event.currentTarget.value = projectName;
            }}
          />
        </label>
        <div class="actions" data-ui-actions>
          <button onclick={saveNamedProject}>Save project · JSON</button>
          <button onclick={() => projectFileInput.click()}>Open project · JSON</button>
        </div>
        <input
          hidden
          type="file"
          accept=".json,application/json"
          bind:this={projectFileInput}
          onchange={openNamedProject}
          aria-label="Open Custom Designer project file"
        />
        {#if projectError}<p role="alert">{projectError}</p>{/if}
      </div>
    </details>

    <details>
      <summary>Options</summary>
      <div class="sectionBody">
        <details class="shelfNestedDisclosure">
          <summary>Drawer fronts</summary>
          <div class="sectionBody">
            <HelpRow>
              <span>Integrated front</span>
              <HelpTip label="About drawer fronts">
                Plain front preserves the original drawer. Finger opening cuts a centred 42 × 18 mm hole, leaving at
                least 4 mm above and below it. Top finger notch lowers the centre of the upper edge by 14 mm across 42
                mm, with rounded lower corners, no projecting grip and no bridge roof. It needs a front at least 58 × 24
                mm; the side corners remain full height. Compact integrated pull is 34 mm wide with a 12 mm projection,
                a top-open finger pocket (28 × 7 mm, 6 mm deep), rounded lip and 45° underside when printed floor down.
                All three need a front at least 58 mm wide, walls 2 mm and floor 1.6 mm; minimum front height is 26 mm
                for the opening or 32 mm for the pull. Too-small drawers reject the change, without shrinking content.
                These are prototype margins, pending slicer and strength checks; the finger opening has a bridge. Front
                remains integrated in the body, inset by the drawer clearance. Independent fronts are optional and
                deferred.
              </HelpTip>
            </HelpRow>
            <label>
              Default drawer front
              <select
                value={designer.drawerFronts?.defaultMode ?? 'plain'}
                aria-invalid={!!frontError && !frontErrorIndividual}
                aria-describedby={frontError && !frontErrorIndividual ? 'globalFrontError' : undefined}
                onchange={(event) => {
                  frontMode(event.currentTarget.value as DrawerFrontMode);
                  event.currentTarget.value = designer.drawerFronts?.defaultMode ?? 'plain';
                }}
              >
                {#each Object.entries(frontLabels) as [mode, label]}<option value={mode}>{label}</option>{/each}
              </select>
            </label>
            {#if frontError && !frontErrorIndividual}
              <p id="globalFrontError" role="alert">{frontError}</p>
              {#if rejectedFrontMode}
                <button onclick={applyCompatibleFronts}>
                  Apply {frontLabels[rejectedFrontMode]} to compatible drawers
                </button>
              {/if}
            {/if}
            {#if frontAppliedNotice}<p role="status">{frontAppliedNotice}</p>{/if}
            {#if designer.drawerFronts?.defaultMode && designer.drawerFronts.defaultMode !== 'plain'}
              <div class="dimensionSummary">
                <DimensionReadout
                  label="Projection beyond drawer front"
                  size={[CUSTOM_DRAWER_FRONT_PRESETS[designer.drawerFronts.defaultMode].projection]}
                />
              </div>
            {/if}
          </div>
        </details>
        {#if designer.interiors}
          <details class="shelfNestedDisclosure">
            <summary>Global interior options</summary>
            <div class="sectionBody">
              <HelpRow>
                <span>2D construction reserves · mm</span>
                <HelpTip label="About interior reserves">
                  Shelf walls are shared: each neighbouring region reserves half the thickness. Drawers reserve side
                  walls, floor and clearance, with an open top. Compartment depth subtracts one rear shell wall, two
                  clearances and two drawer walls from Common depth. Integrated fronts and optional pulls preserve this
                  useful space. Changing a parent explicitly redistributes its interiors; incompatible useful locks
                  reject the change. These are editable 2D trial values, not a validated print interface.
                </HelpTip>
              </HelpRow>
              {#each [['shelfThickness', 'Shelf / partition thickness'], ['drawerWall', 'Drawer wall'], ['drawerFloor', 'Drawer floor'], ['clearance', 'Drawer clearance per side'], ['dividerThickness', 'Compartment divider']] as [key, label]}
                <label>
                  {label}
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={designer.interiors.options[key as keyof typeof designer.interiors.options]}
                    onchange={(event) => {
                      interiorOption(key as keyof typeof designer.interiors.options, event.currentTarget.valueAsNumber);
                      event.currentTarget.value = String(
                        designer.interiors!.options[key as keyof typeof designer.interiors.options]
                      );
                    }}
                  />
                </label>
              {/each}
            </div>
          </details>
        {/if}
        <details class="shelfNestedDisclosure">
          <summary>Opening dimensions</summary>
          <div class="sectionBody">
            <HelpRow>
              <span>Available opening · mm</span>
              <HelpTip label="About opening dimensions">
                Starts from the shared nominal KALLAX reference. Enter your measured opening. Changing its size
                redistributes shell proportions; locked useful dimensions must still fit.
              </HelpTip>
            </HelpRow>
            <div class="fields">
              <label>
                Width
                <input
                  aria-label="Opening width"
                  type="number"
                  min="1"
                  max="10000"
                  step="0.1"
                  value={designer.layout.width}
                  onchange={(event) => {
                    settings('width', event.currentTarget.valueAsNumber);
                    event.currentTarget.value = String(designer.layout.width);
                  }}
                />
              </label>
              <label>
                Height
                <input
                  aria-label="Opening height"
                  type="number"
                  min="1"
                  max="10000"
                  step="0.1"
                  value={designer.layout.height}
                  onchange={(event) => {
                    settings('height', event.currentTarget.valueAsNumber);
                    event.currentTarget.value = String(designer.layout.height);
                  }}
                />
              </label>
            </div>
            <label>
              Common depth · mm
              <input
                type="number"
                min="1"
                max="10000"
                step="0.1"
                value={designer.depth}
                onchange={(event) => {
                  settings('depth', event.currentTarget.valueAsNumber);
                  event.currentTarget.value = String(designer.depth);
                }}
              />
            </label>
          </div>
        </details>
        <details class="shelfNestedDisclosure">
          <summary>Global shell options</summary>
          <div class="sectionBody">
            <HelpRow>
              <span>Independent shell walls</span>
              <HelpTip label="About shell walls">
                Each shell has its own exterior walls. Adjacent shells keep both walls. The initial 3.6 mm comes from
                the current modular trial; it is not a validated manufacturing profile for this designer. The drawing
                shows allocated and useful dimensions.
              </HelpTip>
            </HelpRow>
            <label>
              Wall thickness · mm
              <input
                type="number"
                min="0.1"
                max="100"
                step="0.1"
                value={designer.wallThickness}
                onchange={(event) => {
                  settings('wallThickness', event.currentTarget.valueAsNumber);
                  event.currentTarget.value = String(designer.wallThickness);
                }}
              />
            </label>
          </div>
        </details>
      </div>
    </details>

    <details>
      <summary>Print plates</summary>
      <div class="sectionBody">
        <button
          onclick={() => {
            previewSnapshot = null;
            manufacturingSnapshot = parseCustomDesigner(project.customDesigner);
          }}
        >
          Preview plates and export
        </button>
      </div>
    </details>
  {/snippet}
  {#snippet dividerInspector()}
    {#if activeLevel?.kind === 'compartments'}
      <details open>
        <summary>Dividers</summary>
        <div class="sectionBody">
          <HelpRow>
            <span>Dividers in this drawer</span>
            <HelpTip label="About divider height">
              Height is measured above the drawer's interior floor and applies to all dividers in this drawer. Full
              height follows the available height; a custom value stays fixed in millimetres. Shortening dividers keeps
              the floor, exterior walls and compartment layout unchanged. A parent resize that cannot contain the custom
              height is rejected. The minimum is a design margin, not strength validation.
            </HelpTip>
          </HelpRow>
          <label>
            Divider type
            <select
              value={activeLevel.dividerMode ?? 'fixed'}
              onchange={(event) => {
                dividerType(event.currentTarget.value as 'fixed' | 'removable');
                event.currentTarget.value = activeLevel?.dividerMode ?? 'fixed';
              }}
            >
              <option value="fixed">Fixed</option>
              <option value="removable">Removable · slotted</option>
            </select>
          </label>
          {#if activeLevel.dividerMode === 'removable' && dividerOptions}
            <HelpRow>
              <span>Removable prototype</span>
              <HelpTip label="About removable dividers">
                Inserts use floor/wall grooves within the existing divider reserves. Clearance is 0.2 mm per side.
                Install lengthwise panels first, then cross panels, using half-lap slots at T/cross junctions. Wall
                grooves stay open to the top, even with short panels. Panels sit on the groove floor and stop 0.2 mm
                below the nominal height. Walls and floor need at least 2 mm, leaving 1.2 mm backing with 0.8 mm
                grooves. Strength and fit need physical testing. Manufacture panels flat; oversized panels remain whole
                with an explicit warning.
              </HelpTip>
            </HelpRow>
            <div class="dimensionSummary">
              <DimensionReadout
                label="Insert thickness"
                size={[dividerOptions.dividerThickness - 2 * REMOVABLE_DIVIDER.clearance]}
              />
              <DimensionReadout label="Slot depth" size={[REMOVABLE_DIVIDER.slotDepth]} />
              <DimensionReadout
                label="Minimum floor backing"
                size={[dividerOptions.drawerFloor - REMOVABLE_DIVIDER.slotDepth]}
              />
              <DimensionReadout
                label="Minimum wall backing"
                size={[dividerOptions.drawerWall - REMOVABLE_DIVIDER.slotDepth]}
              />
            </div>
          {/if}
          <label>
            Divider height mode
            <select
              value={activeLevel.dividerHeight === undefined ? 'full' : 'custom'}
              onchange={(event) => {
                dividerHeight(
                  event.currentTarget.value === 'full'
                    ? undefined
                    : Math.max(MIN_CUSTOM_DIVIDER_HEIGHT, Math.min(20, Math.floor(availableDividerHeight * 10) / 10))
                );
                event.currentTarget.value = activeLevel?.dividerHeight === undefined ? 'full' : 'custom';
              }}
            >
              <option value="full">Full height</option>
              <option value="custom">Custom height</option>
            </select>
          </label>
          {#if activeLevel.dividerHeight !== undefined}<label>
              Divider height · mm
              <input
                type="number"
                min={activeLevel.dividerMode === 'removable'
                  ? REMOVABLE_DIVIDER.minimumHeight
                  : MIN_CUSTOM_DIVIDER_HEIGHT}
                max={availableDividerHeight}
                step="0.1"
                value={activeLevel.dividerHeight}
                onchange={(event) => {
                  dividerHeight(event.currentTarget.valueAsNumber);
                  event.currentTarget.value = String(activeLevel?.dividerHeight ?? '');
                }}
              />
            </label>{/if}
          <div class="dimensionSummary">
            <DimensionReadout label="Available internal height" size={[availableDividerHeight]} /><DimensionReadout
              label="Effective divider height"
              size={[
                (activeLevel.dividerHeight ?? availableDividerHeight) -
                  (activeLevel.dividerMode === 'removable' ? REMOVABLE_DIVIDER.clearance : 0)
              ]}
            />
          </div>
          {#if error}<p role="alert">{error}</p>{/if}
        </div>
      </details>
    {/if}
  {/snippet}
  {#snippet selectionInspector()}
    <details open>
      <summary>Layout</summary>
      <div class="sectionBody">
        <HelpRow>
          <label class="check">
            <input type="checkbox" bind:checked={multiple} />
            Select multiple
          </label>
          <HelpTip label="About selecting regions">
            Click a region or use its list button. Enable Select multiple to add or remove regions from the selection.
            Shift-click also selects multiple regions. Merge is available when the selected regions form a rectangle.
            Misaligned walls are aligned automatically when the adjustment is less than
            {MERGE_ALIGNMENT_THRESHOLD_MM} mm and size locks allow it. Undo restores alignment and merge together.
          </HelpTip>
        </HelpRow>
        <div class="regionList" aria-label={`${itemName} selection`}>
          {#each regions as region, index (region.id)}
            <button aria-pressed={selectedIds.includes(region.id)} onclick={() => select(region.id, multiple)}>
              {regionLabels[region.id]}
            </button>
          {/each}
        </div>
        {#if selected && useful}
          {#if !depthView}
            <div data-ui-actions class="actions">
              <button
                disabled={activeLevel?.openIds.includes(selected.id) ||
                  (!activeLevel && designer.emptyShellIds?.includes(selected.id))}
                onclick={enter}
              >
                {activeLevel ? 'Edit compartments' : 'Edit drawers'}
              </button>
            </div>
          {/if}
          {#if individualFields.length && !activeLevel?.openIds.includes(selected.id) && (activeLevel || !designer.emptyShellIds?.includes(selected.id))}
            <details class="individualDisclosure">
              <summary>
                <span class="disclosureTitle">Individual {activeLevel ? 'drawer' : 'shell'} options</span>
                <span class="disclosureStatus">
                  {individualCount ? `${individualCount} custom` : 'All global'}
                </span>
              </summary>
              <div class="sectionBody">
                <HelpRow>
                  <span>Global or custom per parameter</span>
                  <HelpTip label="About individual options">
                    Enable a custom value only for the selected item. Other parameters keep following their global
                    values. Use global removes that exception. Changes are rejected if useful locks or interior
                    dimensions cannot fit. Depth always remains common. Splitting copies explicit exceptions; merging
                    different exceptions requires matching them or restoring global values first.
                  </HelpTip>
                </HelpRow>
                {#if activeLevel?.kind === 'drawers'}
                  <label>
                    Drawer front
                    <select
                      value={individualFront ?? 'global'}
                      aria-invalid={!!frontError && frontErrorIndividual}
                      aria-describedby={frontError && frontErrorIndividual ? 'individualFrontError' : undefined}
                      onchange={(event) => {
                        frontMode(
                          event.currentTarget.value === 'global'
                            ? undefined
                            : (event.currentTarget.value as DrawerFrontMode),
                          true
                        );
                        event.currentTarget.value = individualFront ?? 'global';
                      }}
                    >
                      <option value="global">
                        Use global · {frontLabels[designer.drawerFronts?.defaultMode ?? 'plain']}
                      </option>
                      {#each Object.entries(frontLabels) as [mode, label]}<option value={mode}>
                          {label}
                        </option>{/each}
                    </select>
                  </label>
                  {#if frontError && frontErrorIndividual}
                    <p id="individualFrontError" role="alert">{frontError}</p>
                  {/if}
                  <div class="dimensionSummary">
                    <DimensionReadout
                      label="Projection beyond drawer front"
                      size={[CUSTOM_DRAWER_FRONT_PRESETS[currentFront].projection]}
                    />
                  </div>
                {/if}
                {#each individualFields as [key, label]}
                  <OptionOverrideField
                    {label}
                    globalValue={globalValue(key)}
                    customValue={customValue(key)}
                    min={key === 'clearance' ? 0 : 0.1}
                    onChange={(value) => individualOption(key, value)}
                  />
                {/each}
              </div>
            </details>
          {/if}
          {#if activeLevel?.kind === 'drawers'}<label class="check">
              <input
                type="checkbox"
                checked={activeLevel.openIds.includes(selected.id)}
                onchange={(event) => {
                  openRegion(event.currentTarget.checked);
                  event.currentTarget.checked = activeLevel!.openIds.includes(selected!.id);
                }}
              />
              Open space · no drawer
            </label>{/if}
          {#if !depthView}
            {#if childLevel(designer, activeId, selected.id)}<HelpRow>
                <button onclick={removeSelectedInterior}>
                  {activeLevel ? 'Reset compartments' : 'Reset drawer layout'}
                </button>
                <HelpTip label="About resetting the interior">
                  Removes the interior distribution and its individual settings. The selected region stays in place.
                  Undo restores the layout.
                </HelpTip>
              </HelpRow>{/if}
          {/if}
          <div class="dimensionSummary">
            <DimensionReadout label={activeLevel ? 'Allocated width' : 'Outer width'} size={[selected.rect.width]} />
            <DimensionReadout
              label={depthView ? 'Allocated depth' : activeLevel ? 'Allocated height' : 'Outer height'}
              size={[selected.rect.height]}
            />
          </div>
          <HelpRow>
            <span>Useful dimensions · mm</span>
            <HelpTip label="About resizing regions">
              Drag an internal separator or enter the useful inner size. Wall thickness is included in the calculation.
              Exact sizes adjust the right or bottom edge first, otherwise the left or top edge when it can fit.
              Connected neighbours share the adjustment. The opening never grows. Dimensions spanning the whole current
              space are changed in its parent layout (Opening dimensions at Kallax level). An impossible exact size is
              rejected; dragging stops at its valid limit.
            </HelpTip>
          </HelpRow>
          <div class="fields">
            <label>
              Useful width
              <input
                type="number"
                step="0.01"
                min={selected.constraints.minUsefulWidth ?? 1}
                value={Number(useful.width.toFixed(2))}
                title={selected.constraints.lockedUsefulWidth !== undefined
                  ? 'Width is locked. Unlock it below to resize.'
                  : !hasBoundary('x')
                    ? 'This region fills the available width. Resize it in the parent layout.'
                    : 'Useful width in millimetres'}
                disabled={!hasBoundary('x') || selected.constraints.lockedUsefulWidth !== undefined}
                onchange={(event) => {
                  resizeUseful('x', event.currentTarget.valueAsNumber);
                  event.currentTarget.value = String(Number((useful?.width ?? 0).toFixed(2)));
                }}
              />
            </label>
            <label>
              Useful {depthView ? 'depth' : 'height'}
              <input
                type="number"
                step="0.01"
                min={selected.constraints.minUsefulHeight ?? 1}
                value={Number(useful.height.toFixed(2))}
                title={selected.constraints.lockedUsefulHeight !== undefined
                  ? 'This dimension is locked. Unlock it below to resize.'
                  : !hasBoundary('y')
                    ? 'This region fills the available space. Resize it in the parent layout.'
                    : 'Useful dimension in millimetres'}
                disabled={!hasBoundary('y') || selected.constraints.lockedUsefulHeight !== undefined}
                onchange={(event) => {
                  resizeUseful('y', event.currentTarget.valueAsNumber);
                  event.currentTarget.value = String(Number((useful?.height ?? 0).toFixed(2)));
                }}
              />
            </label>
          </div>
          <HelpRow>
            <span>Minimum useful dimensions · mm</span>
            <HelpTip label="About minimum useful dimensions">
              Minimum sizes limit resizing without fixing the current size. A larger minimum is rejected if the region
              cannot fit it. Splitting copies both minima to each new region; merging keeps the largest minimum on each
              axis. Parent dimensions and wall changes must also respect these limits. Locks additionally fix the
              current useful size.
            </HelpTip>
          </HelpRow>
          <div class="fields">
            <label>
              Minimum useful width
              <input
                type="number"
                step="0.1"
                min="0.01"
                value={selected.constraints.minUsefulWidth ?? 1}
                onchange={(event) => {
                  minimum('width', event.currentTarget.valueAsNumber);
                  event.currentTarget.value = String(selected?.constraints.minUsefulWidth ?? 1);
                }}
              />
            </label>
            <label>
              Minimum useful {depthView ? 'depth' : 'height'}
              <input
                type="number"
                step="0.1"
                min="0.01"
                value={selected.constraints.minUsefulHeight ?? 1}
                onchange={(event) => {
                  minimum('height', event.currentTarget.valueAsNumber);
                  event.currentTarget.value = String(selected?.constraints.minUsefulHeight ?? 1);
                }}
              />
            </label>
          </div>
          <HelpRow>
            <span>Lock useful dimensions</span>
            <HelpTip label="About useful dimension locks">
              A lock fixes the inner space, without growing the shell. Unlock a region before splitting or merging it.
              Changes to opening size or wall thickness are rejected if they would alter a locked useful dimension.
            </HelpTip>
          </HelpRow>
          <div class="fields">
            <label class="check">
              <input
                type="checkbox"
                checked={selected.constraints.lockedUsefulWidth !== undefined}
                onchange={(event) => lock('width', event.currentTarget.checked)}
              />
              Lock width
            </label>
            <label class="check">
              <input
                type="checkbox"
                checked={selected.constraints.lockedUsefulHeight !== undefined}
                onchange={(event) => lock('height', event.currentTarget.checked)}
              />
              Lock {depthView ? 'depth' : 'height'}
            </label>
          </div>
        {/if}
        {#if error && activeLevel?.kind !== 'compartments'}<p role="alert">{error}</p>{/if}
      </div>
    </details>
    {@render dividerInspector()}
  {/snippet}
{/snippet}

<style>
  .customDesigner {
    display: flex;
    flex: 1;
    width: 100%;
    min-width: 0;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    color: var(--fg);
    background: var(--bg);
    font-size: var(--ui-font, 1rem);
  }
  .breadcrumbs {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--ui-gap, var(--size-2));
    padding: var(--ui-gap, var(--size-2)) var(--ui-space, var(--size-4));
    border-bottom: var(--borderThin);
  }
  .breadcrumbs button {
    width: auto;
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
    height: 100%;
  }
  .viewHeader {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space, var(--size-4));
    padding: var(--ui-space, var(--size-4));
    border-bottom: var(--borderThin);
  }
  .scope,
  .count {
    color: var(--fgMuted);
    font-size: var(--ui-meta, var(--fontSize-1));
  }
  .editor {
    display: flex;
    flex: 1;
    min-height: 0;
    flex-direction: column;
  }
  .editor.previewHidden {
    display: none;
  }
  .drawing {
    flex: 1;
    display: flex;
    flex-direction: column;
    position: relative;
    min-width: 0;
    min-height: 0;
    padding: var(--ui-space, var(--size-4));
  }
  .viewContext {
    display: flex;
    align-items: center;
    gap: var(--ui-space, var(--size-4));
    flex: 0 0 auto;
  }
  .viewContext h2 {
    margin: 0 0 var(--ui-gap, var(--size-2));
    font-size: var(--ui-font, 1rem);
  }
  .viewPlane {
    font-weight: 600;
    color: var(--fg);
  }
  .canvasStage {
    flex: 1;
    min-height: 0;
  }
  .canvasStage :global(.regionCanvas) {
    min-height: 0;
  }
  .drawingLegend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--ui-space, var(--size-4));
    color: var(--fgMuted);
    font-size: var(--ui-meta, 1rem);
    padding-block: var(--ui-gap, var(--size-2));
  }
  .drawingLegend > span {
    display: flex;
    align-items: center;
    gap: var(--ui-gap, var(--size-2));
  }
  .drawingLegend i {
    display: inline-block;
    width: 1em;
    height: 1em;
    border: 1px solid var(--fgMuted);
  }
  .reservedSwatch {
    background: var(--contrastMedium);
  }
  .usefulSwatch {
    background: var(--contrastEmpty);
  }
  .count {
    display: block;
    flex: 0 0 auto;
  }
  .layoutToolbar {
    flex: 0 0 auto;
    display: grid;
    gap: var(--ui-gap);
    margin-top: var(--ui-gap);
    padding: var(--ui-space);
    border: var(--borderThin);
    border-radius: var(--ui-radius);
    background: var(--bg);
  }
  .shellContextOptions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ui-gap);
    align-items: end;
  }
  .fillSideSlot,
  .restoreShellSlot {
    grid-row: 1;
    grid-column: 1 / -1;
  }
  .fillSideSlot {
    white-space: nowrap;
  }
  .bothShellOptions .fillSideSlot {
    grid-column: 1;
  }
  .bothShellOptions .restoreShellSlot {
    grid-column: 2;
  }
  .optionHidden {
    visibility: hidden;
    pointer-events: none;
  }
  .alignmentOptions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ui-gap);
  }
  .alignmentStatus {
    display: flex;
    flex-wrap: wrap;
    flex: 1 1 16rem;
    min-width: 0;
    min-height: var(--ui-control, 2.5rem);
    max-height: var(--ui-control, 2.5rem);
    overflow: auto;
    gap: var(--ui-gap);
    font-variant-numeric: tabular-nums;
  }
  .alignmentStatus > span {
    padding: 0.2rem 0.5rem;
    border-radius: var(--ui-radius);
  }
  .aligned {
    color: var(--ui-success-text, #248254);
    background: var(--ui-success-bg, var(--contrastLow));
  }
  .offset {
    color: var(--ui-warning-text, #bd7d15);
    background: var(--ui-warning-bg, var(--contrastLow));
  }
  .layoutTools {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ui-gap);
  }
  .layoutTools :global(.helpRow > button) {
    height: 100%;
  }
  .layoutTools :global(.helpRow:last-child:nth-child(odd)) {
    grid-column: 1 / -1;
  }
  summary {
    display: flex;
    align-items: center;
    gap: var(--ui-gap, var(--size-2));
    list-style: none;
    padding: var(--ui-space, var(--size-4));
    border-bottom: var(--borderThin);
    cursor: pointer;
    font-weight: 600;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary::marker {
    content: '';
  }
  summary::before {
    content: '▸';
    flex: 0 0 1em;
    color: var(--fgPrimary);
    text-align: center;
  }
  details[open] > summary::before {
    content: '▾';
  }
  summary:focus-visible {
    outline: 3px solid var(--ui-accent, var(--fgPrimary));
    outline-offset: -3px;
  }
  .individualDisclosure {
    border-bottom: var(--borderThin);
    border-radius: 0;
    overflow: clip;
  }
  .customDesigner .individualDisclosure > summary {
    display: grid;
    grid-template-columns: 1em minmax(0, 1fr);
    row-gap: 0.25rem;
    background: transparent;
  }
  .individualDisclosure > summary::before {
    grid-column: 1;
    grid-row: 1 / span 2;
  }
  .disclosureTitle,
  .disclosureStatus {
    grid-column: 2;
    min-width: 0;
  }
  .disclosureStatus {
    font-size: var(--ui-meta, 1rem);
    color: var(--fgMuted);
    font-weight: 400;
  }
  .sectionBody {
    display: grid;
    gap: var(--ui-space, var(--size-4));
    padding: var(--ui-space, var(--size-4));
  }
  .fields,
  .actions,
  .history,
  .regionList {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ui-gap, var(--size-2));
  }
  .regionList:has(> button:only-child),
  .actions:has(> button:only-child) {
    grid-template-columns: 1fr;
  }
  .viewHeader .history {
    width: 12rem;
    min-width: 12rem;
    flex: 0 0 auto;
  }
  label {
    display: grid;
    gap: var(--ui-gap, var(--size-2));
    min-width: 0;
  }
  .check {
    display: flex;
    align-items: center;
    gap: var(--ui-gap, var(--size-2));
  }
  .check input[type='checkbox'] {
    appearance: auto;
    position: static;
    opacity: 1;
    width: 1rem;
    height: 1rem;
    margin: 0;
    flex: 0 0 auto;
  }
  input:not([type='checkbox']),
  button {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    min-height: var(--ui-control, 2.5rem);
    font: inherit;
    color: var(--fg);
    background: var(--inputBg);
    border: var(--borderThin);
    border-radius: var(--ui-radius, var(--radius-2));
    padding: var(--ui-gap, var(--size-2));
  }
  button {
    cursor: pointer;
  }
  button:hover:not(:disabled) {
    background: var(--contrastLow);
  }
  button[aria-pressed='true'] {
    border-color: var(--ui-accent, var(--fgPrimary));
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .dimensionSummary {
    display: grid;
    gap: var(--ui-gap, var(--size-2));
    padding: var(--ui-space, var(--size-4));
    background: var(--contrastLow);
    border-radius: var(--ui-radius, var(--radius-2));
  }
  [role='alert'] {
    margin: 0;
    color: var(--ui-danger, var(--fg));
  }
  @media (max-width: 768px) {
    .customDesigner {
      overflow-y: auto;
    }
    .viewHeader {
      flex-wrap: wrap;
    }
  }
  .viewHeader {
    padding: var(--ui-gap) var(--ui-space);
    flex: 0 0 auto;
  }
  .viewHeader .breadcrumbs {
    padding: 0;
    border: 0;
  }
</style>
