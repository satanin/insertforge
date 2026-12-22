<script lang="ts">
  import HelpRow from './HelpRow.svelte';
  import HelpTip from './HelpTip.svelte';
  import { LABEL_FONTS, type LabelFontId } from '$lib/models/labelFontCatalog';
  let { outlinesOnly = false, value = 'legacy', onchange, label = 'Label font', text = 'Game label · ÁÉÑ' }: {
    outlinesOnly?: boolean; value?: LabelFontId; onchange: (font: LabelFontId) => void; label?: string; text?: string;
  } = $props();
  const selected = $derived(LABEL_FONTS.find(font => font.id === value) ?? LABEL_FONTS[0]);
</script>

<div class="fontPicker">
  <label>
    <HelpRow><span>{label}</span><HelpTip label={`About ${label.toLowerCase()}`}>{#if !outlinesOnly}Classic preserves the original uppercase stroke geometry. Other fonts use{:else}These fonts use{/if} their actual letter contours and preserve letter case. Changing font can change text length and automatic label size. Check fine strokes, serifs and small holes in the slicer, especially at small sizes. Missing characters produce an error rather than being replaced.</HelpTip></HelpRow>
    <select aria-label={label} {value} onchange={event => onchange(event.currentTarget.value as LabelFontId)}>
      {#each LABEL_FONTS.filter(font => !outlinesOnly || font.id !== 'legacy') as font}<option value={font.id}>{font.name}</option>{/each}
    </select>
  </label>
  {#if value !== 'legacy'}<div class="fontSample" aria-label={`${label} preview`} style:font-family={selected.family}>{text || 'Game label · ÁÉÑ'}</div>{/if}
</div>

<style>
  @font-face { font-family: 'InsertForge Anton'; src: url('/fonts/labels/Anton-Regular.ttf') format('truetype'); font-display: swap; }
  @font-face { font-family: 'InsertForge Lilita'; src: url('/fonts/labels/LilitaOne-Regular.ttf') format('truetype'); font-display: swap; }
  @font-face { font-family: 'InsertForge Almendra'; src: url('/fonts/labels/Almendra-Bold.ttf') format('truetype'); font-weight: 400; font-display: swap; }
  @font-face { font-family: 'InsertForge Cinzel Black'; src: url('/fonts/labels/Cinzel-Black.ttf') format('truetype'); font-display: swap; }
  @font-face { font-family: 'InsertForge Audiowide'; src: url('/fonts/labels/Audiowide-Regular.ttf') format('truetype'); font-display: swap; }
  .fontPicker, label { display: flex; flex-direction: column; gap: var(--ui-gap); min-width: 0; }
  select { width: 100%; }
  .fontSample { min-width: 0; overflow-wrap: anywhere; color: var(--fg); border: var(--borderThin); border-radius: var(--ui-radius); padding: var(--ui-gap); background: var(--inputBg); }
</style>
