<script lang="ts">
  import type { Snippet } from 'svelte';
  import { PaneGroup, Pane, PaneResizer } from 'paneforge';
  import '../shelfControls.css';
  let {
    canvas,
    inspector,
    navigation,
    isMobile = false
  }: { canvas: Snippet; inspector: Snippet; navigation?: Snippet; isMobile?: boolean } = $props();
</script>

<PaneGroup direction={isMobile ? 'vertical' : 'horizontal'} class="shelfPanes customWorkspacePanes">
  <Pane defaultSize={75} minSize={30}><div class="canvas">{@render navigation?.()}{@render canvas()}</div></Pane>
  <PaneResizer class="customWorkspaceResizer" />
  <Pane defaultSize={25} minSize={20}>{@render inspector()}</Pane>
</PaneGroup>

<style>
  :global(.customWorkspacePanes) {
    flex: 1;
    min-height: 0;
    min-width: 0;
  }
  :global(.customWorkspaceResizer) {
    width: 5px;
    background: var(--contrastLow);
  }
  .canvas {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-width: 0;
    min-height: 0;
    overflow: auto;
  }
</style>
