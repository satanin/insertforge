<script lang="ts">
  import LabelFontPicker from '../LabelFontPicker.svelte';
  import HelpRow from '$lib/components/HelpRow.svelte';
  import HelpTip from '$lib/components/HelpTip.svelte';
  import CardSleeveControl from '../CardSleeveControl.svelte';
  import EditorSection from '../EditorSection.svelte';
  import QuantityInput from '../QuantityInput.svelte';
  import type { CardStorageTray } from '$lib/types/project';
  import { getCardSizes, updateCardStorageParams } from '$lib/stores/project.svelte';
  import {
    DEFAULT_STORAGE_DIVIDER_COLOR,
    getCardStorageCornerMargin,
    getCardStorageAccessDepthPercent,
    lidTextColor,
    minimumCardStorageLidWallThickness,
    resolveCardStorage,
    type CardStorageParams,
    type StorageDivider
  } from '$lib/models/cardStorageTray';
  import {
    ColorPicker,
    ColorPickerSwatch,
    FormControl,
    Input,
    InputCheckbox,
    InputSlider,
    Popover
  } from '@tableslayer/ui';
  import OuterCornerControls from './OuterCornerControls.svelte';
  let { tray }: { tray: CardStorageTray } = $props();
  let result = $derived(resolveCardStorage(tray.params, getCardSizes()));
  let snap = $derived(tray.params.snapBox);
  function updateSnap(values: Partial<NonNullable<CardStorageParams['snapBox']>>) {
    if (snap) update('snapBox', { ...snap, ...values });
  }
  let upright = $derived(!tray.params.lid && tray.params.cardAngleMode === 'upright');
  let cutoutDepth = $derived(getCardStorageAccessDepthPercent(tray.params));
  let previousCutout = $state<{ trayId: string; depth: number }>();

  function setCutoutDepth(depth: number) {
    if (depth === 0 && cutoutDepth > 0) previousCutout = { trayId: tray.id, depth: cutoutDepth };
    updateCardStorageParams(tray.id, { ...tray.params, cardAccessDepthPercent: depth, cardAccessCutouts: depth > 0 });
  }
  let selectedPart = $state('all');
  let exportError = $state('');
  let busy = $state(false);
  $effect(() => {
    const exists =
      ['all', 'body', 'dividers'].includes(selectedPart) ||
      (selectedPart === 'lid' && tray.params.lid) ||
      tray.params.dividers.some((d) => d.id === selectedPart);
    if (!exists) selectedPart = 'all';
  });
  function update<K extends keyof CardStorageParams>(key: K, value: CardStorageParams[K]) {
    updateCardStorageParams(tray.id, {
      ...tray.params,
      [key]: value,
      ...(key === 'cardSizeId' ? { cardThicknessOverride: undefined } : {})
    });
  }
  function setClosure(lid: boolean) {
    updateCardStorageParams(tray.id, {
      ...tray.params,
      lid,
      ...(lid ? { cardAngleMode: 'fit' as const } : {}),
      wallThickness: lid
        ? Math.max(tray.params.wallThickness, minimumCardStorageLidWallThickness(tray.params.lidClearance))
        : tray.params.wallThickness
    });
  }
  function editDivider(id: string, values: Partial<StorageDivider>) {
    update(
      'dividers',
      tray.params.dividers.map((d) => (d.id === id ? { ...d, ...values } : d))
    );
  }
  function dividerColor(divider?: StorageDivider) {
    return divider?.color ?? tray.params.dividerColor ?? DEFAULT_STORAGE_DIVIDER_COLOR;
  }
  function move(id: string, direction: number) {
    const dividers = [...tray.params.dividers];
    const i = dividers.findIndex((d) => d.id === id),
      j = i + direction;
    if (j < 0 || j >= dividers.length) return;
    [dividers[i], dividers[j]] = [dividers[j], dividers[i]];
    update('dividers', dividers);
  }
  async function download(format: 'stl' | '3mf') {
    busy = true;
    exportError = '';
    try {
      const { exportCardStorage } = await import('$lib/utils/exportCardStorage');
      await exportCardStorage(tray, getCardSizes(), selectedPart, format);
    } catch (error) {
      exportError = error instanceof Error ? error.message : String(error);
    } finally {
      busy = false;
    }
  }
</script>

<div class="storageEditor">
  <EditorSection title="Content">
    <h3>{snap ? 'Snap Card Box' : 'Card Storage'}</h3>
    <label>
      Card size
      <select value={tray.params.cardSizeId} onchange={(e) => update('cardSizeId', e.currentTarget.value)}>
        {#each getCardSizes() as card}<option value={card.id}>{card.name}</option>{/each}
      </select>
    </label>
    <CardSleeveControl
      selection={tray.params}
      onChange={(value) => updateCardStorageParams(tray.id, { ...tray.params, ...value })}
    />
    <label>
      Orientation
      <select
        value={tray.params.orientation}
        onchange={(e) => update('orientation', e.currentTarget.value as 'vertical' | 'horizontal')}
      >
        <option value="horizontal">Landscape</option>
        <option value="vertical">Portrait</option>
      </select>
    </label>

    {#if tray.params.sizing === 'count'}
      <label>
        Number of cards <QuantityInput
          label="Number of cards"
          value={tray.params.count}
          onChange={(value) => update('count', value)}
        />
      </label>
    {/if}
  </EditorSection>

  <EditorSection title="Dimensions">
    <section class="section">
      <label>
        Size by
        <select
          value={tray.params.sizing}
          onchange={(e) => update('sizing', e.currentTarget.value as 'count' | 'length')}
        >
          <option value="count">Total card count</option>
          <option value="length">Exterior length</option>
        </select>
      </label>
      {#if tray.params.sizing === 'length'}
        <label>
          Exterior length (mm) <input
            type="number"
            min="1"
            step="1"
            value={tray.params.exteriorLength}
            onchange={(e) => update('exteriorLength', e.currentTarget.valueAsNumber)}
          />
        </label>
      {/if}
      {#if !snap}
        <HelpRow>
          <label>
            Card angle
            <select
              value={upright ? 'upright' : 'fit'}
              onchange={(e) => update('cardAngleMode', e.currentTarget.value === 'upright' ? 'upright' : 'fit')}
            >
              <option value="fit">Tilt to fit height</option>
              <option value="upright" disabled={tray.params.lid}>Upright (90°)</option>
            </select>
          </label>
          <HelpTip label="Help: Card angle">
            Upright mode requires an open tray. The height limit applies to the tray walls and cards can extend above
            them. Adding a lid switches back to Tilt to fit height.
          </HelpTip>
        </HelpRow>
      {/if}
      <label>
        {upright ? 'Maximum tray height (mm)' : 'Maximum total height (mm)'}
        <input
          type="number"
          min="1"
          step="1"
          placeholder="Auto"
          value={tray.params.maxHeight ?? ''}
          onchange={(e) => update('maxHeight', e.currentTarget.value === '' ? null : e.currentTarget.valueAsNumber)}
        />
      </label>
      <p class="summary">
        {result.width.toFixed(1)} × {result.depth.toFixed(1)} × {result.height.toFixed(1)} mm
        <br />
        Capacity: {result.capacity} cards
        {#if snap}
          <br />
          Base and lid · {result.wallHeight.toFixed(2)} mm each · 6 mm overlap
        {:else}
          · Tilt: {((result.angle * 180) / Math.PI).toFixed(1)}° from upright
        {/if}
        {#if result.cardOverhang > 0}
          <br />
          Cards extend {result.cardOverhang.toFixed(1)} mm above the tray walls.
        {/if}
      </p>
      {#each result.errors as error}<p class="error" role="alert">{error}</p>{/each}
    </section>
  </EditorSection>

  <EditorSection title="Manufacturing" open={false}>
    {#if snap}
      <p class="summary">Walls 3 mm · Floor 2 mm · Corner radius 2 mm</p>
      <div class="formGrid">
        <label>
          Card clearance (mm)
          <input
            type="number"
            min="0.2"
            step="0.1"
            value={tray.params.clearance}
            onchange={(e) => update('clearance', e.currentTarget.valueAsNumber)}
          />
        </label>
        <label>
          Joint gap per side (mm)
          <input
            type="number"
            min="0"
            max="0.4"
            step="0.05"
            value={snap.jointClearance}
            onchange={(e) => updateSnap({ jointClearance: e.currentTarget.valueAsNumber })}
          />
        </label>
      </div>
    {:else}
      <HelpRow>
        <InputCheckbox
          label="Front and rear card openings"
          checked={cutoutDepth > 0}
          onchange={(e) => {
            const restoredDepth = previousCutout?.trayId === tray.id ? previousCutout.depth : 100;
            setCutoutDepth(e.currentTarget.checked ? restoredDepth : 0);
          }}
        />
        <HelpTip label="Help: Front and rear card openings">
          Lower values leave more wall under both openings. At 0% the walls stay closed.
        </HelpTip>
      </HelpRow>
      <label for="storage-access-depth">Finger cutout depth · {cutoutDepth}%</label>
      <InputSlider
        id="storage-access-depth"
        hex="var(--fgMuted)"
        value={cutoutDepth}
        onchange={(e) => setCutoutDepth(e.currentTarget.valueAsNumber)}
      />
      <div class="cutoutDepthLimits" aria-hidden="true">
        <span>0%</span>
        <span>100%</span>
      </div>
      <HelpRow>
        <InputCheckbox
          label="Add tilted card support"
          checked={!upright && tray.params.addTiltSupport !== false}
          disabled={upright}
          onchange={(e) => update('addTiltSupport', e.currentTarget.checked)}
        />
        <HelpTip label="Help: Tilted card support">
          Adds a rear support when the maximum height requires the cards to tilt. Turning it off keeps the calculated
          tilt and tray dimensions.
        </HelpTip>
      </HelpRow>
      <div class="formGrid">
        <OuterCornerControls
          value={tray.params.outerCornerRadius}
          width={result.width}
          depth={result.depth}
          margin={getCardStorageCornerMargin(tray.params)}
          onchange={(value) => update('outerCornerRadius', value)}
        />
        {#each [['wallThickness', 'Wall'], ['floorThickness', 'Floor'], ['clearance', 'Card clearance'], ['dividerThickness', 'Divider thickness'], ['tabHeight', 'Tab height']] as [key, label]}
          <label>
            {label} (mm)
            <input
              type="number"
              min={key === 'wallThickness' && tray.params.lid
                ? minimumCardStorageLidWallThickness(tray.params.lidClearance)
                : 0.1}
              step="0.1"
              value={tray.params[key as keyof CardStorageParams] as number}
              onchange={(e) => update(key as keyof CardStorageParams, e.currentTarget.valueAsNumber)}
            />
          </label>
        {/each}
      </div>
    {/if}
  </EditorSection>

  <EditorSection title="Lid">
    <section class="section">
      {#if snap}
        <HelpRow>
          <label>
            Magnet pocket · Ø10 × 2 mm
            <select
              value={snap.magnetDepth}
              onchange={(e) => updateSnap({ magnetDepth: Number(e.currentTarget.value) as 0 | 1 | 2 })}
            >
              <option value={2}>Flush · 2 mm deep</option>
              <option value={1}>Stash · 1 mm deep</option>
              <option value={0}>No magnet</option>
            </select>
          </label>
          <HelpTip label="Help: Magnet pocket">
            The inside pocket holds a magnet for lifting the lid. Side catches close the box. Stash leaves 1 mm exposed
            above the cards. Test the press fit with your filament before printing a set.
          </HelpTip>
        </HelpRow>
        {#if snap.magnetDepth}
          <label>
            Pocket diameter (mm)
            <input
              type="number"
              min="9.8"
              max="10.4"
              step="0.05"
              value={snap.pocketDiameter}
              onchange={(e) => updateSnap({ pocketDiameter: e.currentTarget.valueAsNumber })}
            />
          </label>
        {/if}
        <p class="summary">Roof {snap.magnetDepth === 2 ? 3 : 2} mm · Print face down</p>
      {:else}
        <label>
          Closure
          <select
            value={tray.params.lid ? 'sliding' : 'none'}
            onchange={(e) => setClosure(e.currentTarget.value === 'sliding')}
          >
            <option value="none">No lid</option>
            <option value="sliding">Sliding lid (Box lock)</option>
          </select>
        </label>
      {/if}
      {#if tray.params.lid}
        <label>
          Lid text
          <input
            value={tray.params.lidText ?? 'Card Storage'}
            maxlength="100"
            placeholder="No text"
            onchange={(e) => update('lidText', e.currentTarget.value)}
          />
        </label>
        {#if snap}
          <LabelFontPicker
            outlinesOnly
            value={snap.font}
            text={tray.params.lidText ?? ''}
            label="Lid font"
            onchange={(font) => updateSnap({ font })}
          />
        {/if}
        <HelpRow>
          <label>
            Lid text mode
            <select
              value={tray.params.lidTextMode ?? 'emboss'}
              onchange={(e) => update('lidTextMode', e.currentTarget.value as 'emboss' | 'inlay')}
            >
              <option value="emboss">Engraved</option>
              <option value="inlay">Inlay (multicolour)</option>
            </select>
          </label>
          {#if snap}
            <HelpTip label="Help: Lid text">
              Long labels scale down to fit. Inlay adds a separate text body in 3MF.
            </HelpTip>
          {:else}
            <HelpTip label="Help: Sliding lid">
              Uses the Box sliding lock. The lid opens along the card-storage direction.
            </HelpTip>
          {/if}
        </HelpRow>
        {#if tray.params.lidTextMode === 'inlay'}
          {@const color = lidTextColor(tray.params)}
          <FormControl label="Label colour" name="lidTextColor">
            {#snippet start()}
              <Popover>
                {#snippet trigger()}<ColorPickerSwatch {color} />{/snippet}
                {#snippet content()}
                  <ColorPicker showOpacity={false} hex={color} onUpdate={data => update('lidTextColor', data.hex)} />
                {/snippet}
              </Popover>
            {/snippet}
            {#snippet input({ inputProps })}
              <Input {...inputProps} value={color} onchange={e => {
                const hex = e.currentTarget.value.trim();
                if (/^#[\da-f]{6}$/i.test(hex)) update('lidTextColor', hex);
                else e.currentTarget.value = color;
              }} />
            {/snippet}
          </FormControl>
        {/if}
      {/if}{#if tray.params.lid && !snap}<div class="formGrid">
          {#each [['lidThickness', 'Lid thickness'], ['lidClearance', 'Lid clearance']] as [key, label]}
            <label>
              {label} (mm)
              <input
                type="number"
                min={key === 'wallThickness' && tray.params.lid
                  ? minimumCardStorageLidWallThickness(tray.params.lidClearance)
                  : 0.1}
                step="0.1"
                value={tray.params[key as keyof CardStorageParams] as number}
                onchange={(e) => update(key as keyof CardStorageParams, e.currentTarget.valueAsNumber)}
              />
            </label>
          {/each}
        </div>{/if}
    </section>
  </EditorSection>

  {#if !snap}
    <EditorSection title="Removable dividers" summary={`${tray.params.dividers.length} dividers`}>
      <HelpRow>
        <h3>Removable dividers</h3>
        <HelpTip label="Help: Divider positions">
          Positions are illustrative. Move the printed dividers freely between cards.
        </HelpTip>
      </HelpRow>
      <FormControl label="Default divider colour" name="defaultDividerColor">
        {#snippet start()}
          <Popover>
            {#snippet trigger()}<ColorPickerSwatch color={dividerColor()} />{/snippet}
            {#snippet content()}
              <ColorPicker
                showOpacity={false}
                hex={dividerColor()}
                onUpdate={(colorData) => update('dividerColor', colorData.hex)}
              />
            {/snippet}
          </Popover>
        {/snippet}
        {#snippet input({ inputProps })}
          <Input
            {...inputProps}
            value={dividerColor()}
            oninput={(e) => update('dividerColor', e.currentTarget.value)}
          />
        {/snippet}
      </FormControl>

      {#each tray.params.dividers as divider, index (divider.id)}
        <fieldset>
          <legend>Divider {index + 1}</legend>
          <label>
            Label <input
              value={divider.label}
              placeholder="Blank divider"
              maxlength="100"
              onchange={(e) => editDivider(divider.id, { label: e.currentTarget.value })}
            />
          </label>
          <LabelFontPicker
            value={divider.font ?? 'legacy'}
            text={divider.label}
            label={`Divider ${index + 1} font`}
            onchange={(font) => editDivider(divider.id, { font })}
          />
          <label>
            Tab
            <select
              value={divider.tab}
              onchange={(e) => editDivider(divider.id, { tab: e.currentTarget.value as StorageDivider['tab'] })}
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
              <option value="full">Full width</option>
            </select>
          </label>
          <FormControl label="Colour" name={`dividerColor-${divider.id}`}>
            {#snippet start()}
              <Popover>
                {#snippet trigger()}<ColorPickerSwatch color={dividerColor(divider)} />{/snippet}
                {#snippet content()}
                  <ColorPicker
                    showOpacity={false}
                    hex={dividerColor(divider)}
                    onUpdate={(colorData) => editDivider(divider.id, { color: colorData.hex })}
                  />
                {/snippet}
              </Popover>
            {/snippet}
            {#snippet input({ inputProps })}
              <Input
                {...inputProps}
                value={dividerColor(divider)}
                oninput={(e) => editDivider(divider.id, { color: e.currentTarget.value })}
              />
            {/snippet}
          </FormControl>
          {#if divider.label.length > (divider.tab === 'full' ? 35 : 12)}<p class="hint">
              Long labels are scaled down. Check readability before printing.
            </p>{/if}
          <div class="actions">
            <button disabled={index === 0} onclick={() => move(divider.id, -1)} aria-label="Move divider up">↑</button>
            <button
              disabled={index === tray.params.dividers.length - 1}
              onclick={() => move(divider.id, 1)}
              aria-label="Move divider down"
            >
              ↓
            </button>
            <button
              onclick={() => update('dividers', [...tray.params.dividers, { ...divider, id: crypto.randomUUID() }])}
            >
              Duplicate
            </button>
            <button
              onclick={() => {
                update(
                  'dividers',
                  tray.params.dividers.filter((d) => d.id !== divider.id)
                );
                if (selectedPart === divider.id) selectedPart = 'all';
              }}
            >
              Remove
            </button>
          </div>
        </fieldset>
      {/each}
      <button
        onclick={() =>
          update('dividers', [
            ...tray.params.dividers,
            { id: crypto.randomUUID(), label: '', tab: 'left', color: dividerColor() }
          ])}
      >
        Add divider
      </button>
    </EditorSection>
  {/if}
  <EditorSection title="Export parts">
    <HelpRow>
      <h3>Export parts</h3>
      {#if snap}
        <HelpTip label="Help: Box export">
          3MF uses separate plates for the base and lid, with 0.16 mm layers and a 0.20 mm first layer for the inlay.
          Open as a project in Bambu Studio and check the printer and filaments. Use Engraved for visible text in STL.
        </HelpTip>
      {:else}
        <HelpTip label="Help: Divider export">
          Use 3MF to assign a separate colour to the text. Dividers export flat for printing.
        </HelpTip>
      {/if}
    </HelpRow>
    <label>
      Parts
      <select bind:value={selectedPart}>
        <option value="all">All parts</option>
        <option value="body">{snap ? 'Base only' : 'Tray only'}</option>
        {#if tray.params.lid}<option value="lid">Lid only</option>{/if}
        {#if !snap}<option value="dividers">All dividers</option>{/if}
        {#each tray.params.dividers as divider, index}<option value={divider.id}>
            Divider {index + 1}: {divider.label || 'Blank'}
          </option>{/each}
      </select>
    </label>
    <div class="actions">
      <button disabled={!result.valid || busy} onclick={() => download('stl')}>Export STL</button>
      <button disabled={!result.valid || busy} onclick={() => download('3mf')}>Export 3MF</button>
    </div>

    {#if exportError}<p class="error" role="alert">{exportError}</p>{/if}
  </EditorSection>
</div>

<style>
  .cutoutDepthLimits {
    display: flex;
    justify-content: space-between;
    color: var(--fgMuted);
    font-size: 0.75rem;
  }
  .storageEditor {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  :global(.appContainer:not(.ui-modern)) .storageEditor {
    gap: 0.85rem;
    padding: 1rem;
  }
  h3,
  p {
    margin: 0;
  }
  label {
    display: grid;
    gap: 0.3rem;
    font-size: 0.85rem;
  }
  input,
  select,
  button {
    color: var(--fg);
    background: var(--bg);
    border: 1px solid var(--border, #555);
    border-radius: 5px;
    padding: 0.45rem;
    min-width: 0;
  }
  button {
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  fieldset {
    display: grid;
    gap: 0.6rem;
    min-width: 0;
    border: 1px solid var(--border, #555);
    border-radius: 6px;
  }
  .actions {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }
  .hint,
  .summary {
    font-size: 0.8rem;
    color: var(--fgMuted);
    line-height: 1.5;
  }
  .error {
    color: #e87878;
    font-size: 0.85rem;
  }
</style>
