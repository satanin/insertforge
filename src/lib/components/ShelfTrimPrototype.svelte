<script lang="ts">
  import jscad from '@jscad/modeling';
  import { DEFAULT_SHELF_TRIM_COLOR, shelfPartRgb } from '$lib/models/shelfStorage';
  import type { BufferGeometry } from 'three';
  import { createShelfTrim, createShelfTrimHook, planShelfTrimSections, MIN_TRIM_WIDTH, type TrimSide } from '$lib/models/shelfTrim';
  import { defaultShelfManufacturing, fitShelfPrint, type ShelfManufacturingSettings } from '$lib/models/shelfManufacturing';
  import { buildShelfTrimExport, buildShelfTrimHookExport, buildShelfTrimSetExport, placeShelfTrimPlate } from '$lib/utils/exportShelfTrim';
  import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import DimensionReadout from './DimensionReadout.svelte';
  import { createShelfTopTrim, type ShelfTopTrim } from '$lib/models/shelfTopTrim';
  import { buildShelfTopTrimExport } from '$lib/utils/exportShelfTrim';
  import { createShelfBottomSupport, createShelfBottomKey, type ShelfBottomSupport } from '$lib/models/shelfBottomSupport';
  import { buildShelfBottomSupportExport } from '$lib/utils/exportShelfTrim';
  let { trims, rowHeight, settings = defaultShelfManufacturing, topTrims = [], topTrimError = '', bottomSupports = [], bottomSupportError = '', colour = DEFAULT_SHELF_TRIM_COLOR }: {
    trims: { side: string; width: number; height: number }[]; rowHeight: number; settings?: ShelfManufacturingSettings;
    topTrims?: ShelfTopTrim[]; topTrimError?: string;
    bottomSupports?: ShelfBottomSupport[]; bottomSupportError?: string;
    colour?: string;
  } = $props();
  let dialog: HTMLDialogElement;
  let opened = $state(false);
  let mode = $state<'sample' | 'row' | 'complete' | 'hook' | 'top' | 'bottom'>('complete');
  let busy = $state(false), error = $state('');
  const hasSideTrims = $derived(trims.length === 2);

  function openTrims() {
    mode = hasSideTrims ? 'complete' : trims.length ? 'row' : topTrims.length ? 'top' : 'bottom';
    error = '';
    opened = true;
    dialog.showModal();
  }
  const plan = $derived.by(() => {
    try {
      if (mode === 'bottom') {
        const pieces = bottomSupports.map(piece => {
          const fitted = fitShelfPrint(createShelfBottomSupport(piece), settings);
          return { id: `bottom-${piece.position}-${piece.index + 1}`, side: 'left' as TrimSide, width: piece.width, length: piece.width, section: '', extraction: false,
            label: `Bottom ${piece.position} ${piece.index + 1} · 5 mm level`, ...fitted, geometry: fitted.printGeometry };
        });
        const key = fitShelfPrint(createShelfBottomKey(), settings);
        if (pieces.length) pieces.push({ id: 'hook', side: 'left', width: 0, length: 125, section: '', extraction: false,
          label: 'Bottom key V2 · 2.8 × 9 mm blade', ...key, geometry: key.printGeometry });
        return { error: bottomSupportError, pieces: placeShelfTrimPlate(pieces, settings) };
      }
      if (mode === 'top') {
        const pieces = topTrims.map(piece => {
          const fitted = fitShelfPrint(createShelfTopTrim(piece), settings);
          return { id: `top-${piece.index + 1}`, side: 'left' as TrimSide, width: piece.width, length: piece.width, section: '', extraction: false,
            label: `Top ${piece.index + 1} · left to right`, ...fitted, geometry: fitted.printGeometry };
        });
        return { error: topTrimError, pieces: placeShelfTrimPlate(pieces, settings) };
      }
      if (mode === 'hook') {
        const fitted = fitShelfPrint(createShelfTrimHook(), settings);
        return { error: '', pieces: [{ id: 'hook', side: 'left' as TrimSide, width: 0, length: 125, section: '', extraction: false,
          label: 'Removable extraction hook · prototype', ...fitted, geometry: fitted.printGeometry }] };
      }
      const sections = mode === 'complete' && trims.length ? planShelfTrimSections(trims[0].height, rowHeight)
        : [{ id: '', index: 0, length: mode === 'sample' ? 40 : rowHeight, extraction: false }];
      const pieces = sections.flatMap(section => trims.filter(trim => rowHeight >= 40).map(trim => {
        const side = trim.side as TrimSide;
        const extraction = mode === 'complete' && section.extraction && side === 'left';
        const fitted = fitShelfPrint(createShelfTrim(trim.width, section.length, side, rowHeight, extraction), settings);
        return { id: `${side}-${section.id}`, side, width: trim.width, length: section.length, section: section.id, extraction,
          label: `${side === 'left' ? 'Left · male' : trim.width < MIN_TRIM_WIDTH ? 'Right · open-back trim prototype' : 'Right · female'}${section.id ? ` · ${section.id}` : ''}${extraction ? ' · extraction port' : ''}`,
          ...fitted, geometry: fitted.printGeometry };
      }));
      if (mode === 'complete') {
        const fitted = fitShelfPrint(createShelfTrimHook(), settings);
        pieces.push({ id: 'hook', side: 'left', width: 0, length: 125, section: '', extraction: false,
          label: 'Finger hook · 24 mm opening', ...fitted, geometry: fitted.printGeometry });
        return { error: '', pieces: placeShelfTrimPlate(pieces, settings) };
      }
      return { error: '', pieces };
    } catch (e) { return { error: e instanceof Error ? e.message : 'Could not generate trim sections.', pieces: [] }; }
  });
  const pieces = $derived(plan.pieces);
  const cellWidth = $derived(Math.max(40, ...pieces.map(piece => piece.size[0])) + 10);
  const cellDepth = $derived(Math.max(35, ...pieces.map(piece => piece.size[1])) + 10);
  const previewColumns = $derived(Math.min(6, Math.max(1, pieces.length)));
  const previewWidth = $derived(mode === 'complete' || mode === 'top' || mode === 'bottom' ? settings.bedWidth : cellWidth * previewColumns);
  const previewDepth = $derived(mode === 'complete' || mode === 'top' || mode === 'bottom' ? settings.bedDepth : cellDepth * Math.max(1, Math.ceil(pieces.length / previewColumns)));
  let geometry = $state<BufferGeometry | null>(null);
  $effect(() => {
    if (!opened) return;
    if (!pieces.length) { geometry = null; return; }
    const next = jscadToBufferGeometry(jscad.geometries.geom3.create(pieces.flatMap((piece, index) => {
      const moved = mode === 'complete' || mode === 'top' || mode === 'bottom' ? piece.geometry : jscad.transforms.translate([(index % previewColumns) * cellWidth, Math.floor(index / previewColumns) * cellDepth, 0], piece.geometry);
      return jscad.geometries.geom3.toPolygons(moved).map(polygon => ({ ...polygon, color: [...shelfPartRgb(colour, DEFAULT_SHELF_TRIM_COLOR), 1] as [number, number, number, number] }));
    })));
    geometry = next;
    return () => next.dispose();
  });
  async function download(id: string) {
    const piece = pieces.find(piece => piece.id === id);
    if (!piece || !piece.fits) return;
    busy = true; error = '';
    try {
      const result = id === 'hook' ? await buildShelfTrimHookExport(settings)
        : await buildShelfTrimExport(piece.width, piece.length, piece.side, rowHeight, settings, piece.section, piece.extraction);
      const url = URL.createObjectURL(result.blob), link = document.createElement('a');
      link.href = url; link.download = result.filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { error = e instanceof Error ? e.message : 'Could not export trim.'; }
    finally { busy = false; }
  }
  async function downloadComplete() {
    busy = true; error = '';
    try {
      const result = await buildShelfTrimSetExport(trims, rowHeight, settings);
      const url = URL.createObjectURL(result.blob), link = document.createElement('a');
      link.href = url; link.download = result.filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { error = e instanceof Error ? e.message : 'Could not export trim set.'; }
    finally { busy = false; }
  }
  async function downloadTop() {
    busy = true; error = '';
    try {
      const result = await buildShelfTopTrimExport(topTrims, settings);
      const url = URL.createObjectURL(result.blob), link = document.createElement('a');
      link.href = url; link.download = result.filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { error = e instanceof Error ? e.message : 'Could not export top trims.'; }
    finally { busy = false; }
  }
  async function downloadBottom() {
    busy = true; error = '';
    try {
      const result = await buildShelfBottomSupportExport(bottomSupports, settings);
      const url = URL.createObjectURL(result.blob), link = document.createElement('a');
      link.href = url; link.download = result.filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { error = e instanceof Error ? e.message : 'Could not export bottom supports.'; }
    finally { busy = false; }
  }
</script>

<button disabled={!trims.length && !topTrims.length && !bottomSupports.length} onclick={openTrims}>{hasSideTrims ? 'Inspect / print side trims' : 'Inspect / print trims and supports'}</button>
<dialog bind:this={dialog} onclose={() => opened = false} aria-labelledby="trim-title">
  <header><h2 id="trim-title">{hasSideTrims ? 'Side trims · print prototype' : 'Trims and supports'}</h2><button onclick={() => dialog.close()}>Close</button></header>
  {#if opened}
    <div class="controls">
      <div class="actions" role="group" aria-label="Trim test length">
        {#if hasSideTrims}
          <button aria-pressed={mode === 'complete'} onclick={() => mode = 'complete'}>Complete side trims</button>
          <button aria-pressed={mode === 'hook'} onclick={() => mode = 'hook'}>Extraction hook</button>
        {/if}
        {#if trims.length}
          <button aria-pressed={mode === 'sample'} onclick={() => mode = 'sample'}>40 mm dovetail sample</button>
          <button aria-pressed={mode === 'row'} onclick={() => mode = 'row'}>One row · {rowHeight.toFixed(2)} mm</button>
        {/if}
        <button aria-pressed={mode === 'top'} onclick={() => mode = 'top'}>Top trims</button>
        {#if bottomSupports.length || !topTrims.some(trim => trim.openBack)}
          <button aria-pressed={mode === 'bottom'} onclick={() => mode = 'bottom'}>Bottom supports</button>
        {/if}
      </div>
      <HelpRow><span>{mode === 'hook' ? 'Finger hook · 24 mm opening · print flat' : mode === 'bottom' ? 'Bottom · rear end down · vertical male rails' : mode === 'top' ? 'Top · front end down · vertical roof sockets' : 'Left · rear end down / Right · front end down'}</span><HelpTip label="About trim testing">Print male bottom supports and left side trims on their rear end; female right/top trims print on their closed front end. Hook prints flat. Parts retain existing shell joint profiles. Bottom supports replace top covers in the measured 8 mm-clearance test and all insert from the rear. Side section numbers run bottom to top; top covers run left to right. Each accessory set has its own one-plate export. Strength and extraction still need physical testing.</HelpTip></HelpRow>
      {#if mode === 'bottom'}
        <HelpRow><span>Bottom V2 · 5 mm level · reinforced 0.9 mm port walls</span><HelpTip label="About bottom supports">Height stays 5 mm, preserving the validated fit. Front walls around the through-port increase from 0.3 to 0.9 mm; the port is now 20 × 3.2 mm. Use the included dedicated bottom key: its blade is 2.8 × 9 mm, preserving cross-sectional area while allowing thicker walls. The old V7 side key no longer fits. Insert horizontally, shift 8 mm right and pull; push back, shift left and withdraw to release. Rear supports are unchanged; their 0.2 mm tape recesses must be filled flush for retention. Remove top trims. Supports insert from rear; fronts align with shell fronts and rears with shell rears. Test empty first. General opening view remains unraised.</HelpTip></HelpRow>
      {:else if mode === 'top' && topTrims.some(trim => trim.openBack)}
        <output>Top trims · 2.4 mm · open socket behind the front. Test fit on loose shells.</output>
      {:else if mode === 'top'}
        <HelpRow><span>Top V2 · two halves · physical fit +2 mm</span><HelpTip label="About top trims">Two equal covers, numbered left to right, each with two roof sockets in the reference layout. Height is 2 mm greater than V1 after the physical test left about 3 mm of free space. Socket positions are unchanged. This is a test correction for the measured furniture, not a change to the nominal 335 mm reference; in that nominal opening this taller prototype exceeds the available height. The central seam is 0.2 mm. Front face on bed, sockets vertical and open upwards. Fit on loose shells first. These covers slide out forwards and are not extraction handles. Side and top sets export separately.</HelpTip></HelpRow>
      {:else if hasSideTrims}<output>Left · insert from rear. Right · insert from front. Test on a loose shell.</output>
      {:else}<output>Right trim · print on the closed front and test the open socket on a loose shell.</output>{/if}
      {#if mode === 'complete' || mode === 'hook'}
        <HelpRow><span>V7 · rounded hook · V6 through-slot · central left only</span><HelpTip label="About removable extraction hook">The 4.4 × 16 mm slot passes through the entire 35 mm depth. The V7 hook adds a 2 mm inner root fillet and rounded outer corners. Insert until the toe clears the rear by 5 mm, lower 7 mm to leave room for the fillet, then pull against the actual rear face. Push back, raise 7 mm and withdraw to release. Shaft 4 × 6 mm, rear toe 8 mm deep, handle 8 mm thick, finger opening 24 mm. V6 trims are unchanged and compatible; only the hook needs reprinting. Right trims cannot transmit a forward pull. Test the empty shelf first; strength is unvalidated.</HelpTip></HelpRow>
      {/if}
      {#if plan.error}<p role="alert">{plan.error}</p>{/if}
      {#if mode === 'complete'}<button class="shelfPrimary" disabled={busy || !!plan.error || !pieces.length || pieces.some(piece => !piece.fits)} onclick={downloadComplete}>{busy ? 'Preparing print files…' : 'Download all parts · one plate · 3MF'}</button>{/if}
      {#if mode === 'top'}<button class="shelfPrimary" disabled={busy || !!plan.error || !pieces.length || pieces.some(piece => !piece.fits)} onclick={downloadTop}>{busy ? 'Preparing print files…' : 'Download top trims · one plate · 3MF'}</button>{/if}
      {#if mode === 'bottom'}<button class="shelfPrimary" disabled={busy || !!plan.error || !pieces.length || pieces.some(piece => !piece.fits)} onclick={downloadBottom}>{busy ? 'Preparing print files…' : 'Download bottom supports · one plate · 3MF'}</button>{/if}
    </div>
    <div class="preview">
      {#await import('./TrayViewer.svelte') then { default: TrayViewer }}
        <TrayViewer {geometry} selectedTrayId="side-trim-prototype" gameContainerWidth={previewWidth} gameContainerDepth={previewDepth} gameContainerHeight={35} gameContainerHeightIsAuto={false} selectionType="tray" hidePrintBed={true} />
      {/await}
    </div>
    <div class="parts">
      {#each pieces as piece (piece.id)}
        <section aria-label={`${piece.id} trim export`}>
          <DimensionReadout label={`${piece.label} · print dimensions`} size={piece.size} />
          {#if mode !== 'top' && mode !== 'bottom'}<button class="shelfPrimary" disabled={busy || !piece.fits} onclick={() => download(piece.id)}>Download {piece.id === 'hook' ? 'hook' : `${piece.side}${piece.section ? ` · ${piece.section}` : ''}`} · 3MF</button>{/if}
          {#if !piece.fits}<p role="alert">Exceeds the selected drawer's print volume.</p>{/if}
        </section>
      {/each}
    </div>
    {#if error}<p role="alert">{error}</p>{/if}
  {/if}
</dialog>

<style>
  dialog { width: min(65rem, calc(100vw - 2rem)); max-height: calc(100dvh - 2rem); padding: 1rem; overflow: auto; color: var(--fg); background: var(--bg); border: var(--borderThin); border-radius: 0.65rem; }
  dialog::backdrop { background: #0009; }
  header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
  h2 { font-size: 1.1rem; margin: 0; }
  .controls { display: grid; gap: 0.75rem; margin: 1rem 0; }
  .actions, .parts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
  .actions > button:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .preview { height: min(45vh, 26rem); min-height: 260px; position: relative; }
  section { display: grid; gap: 0.75rem; padding: 0.75rem; border: var(--borderThin); }
  button { font: inherit; color: var(--fg); background: var(--inputBg); border: var(--borderThin); border-radius: 0.35rem; min-height: var(--ui-control, 36px); padding: 0.4rem 0.65rem; cursor: pointer; }
  button[aria-pressed='true'] { border-color: var(--fgPrimary); background: var(--contrastLow); }
  .controls .actions button[aria-pressed='true'] { background: var(--ui-accent, #2563eb); color: var(--ui-accent-text, #fff); }
  button:disabled { opacity: 0.5; cursor: default; }
  @media (max-width: 600px) { .parts, .actions { grid-template-columns: 1fr; } }
</style>
