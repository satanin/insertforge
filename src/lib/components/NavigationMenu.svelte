<script lang="ts">
  import { getProjectCardSizes } from '$lib/utils/projectCards';
  import { interfaceUi } from '$lib/stores/interface.svelte';
  import { getMiniatureRackSlotCount } from '$lib/models/miniatureRack';
  import { resolveCardStorage } from '$lib/models/cardStorageTray';
  import { IconButton, Icon, ConfirmActionButton, Hr, Panel, Popover, Text, addToast } from '@tableslayer/ui';
  import { IconX, IconPackage, IconRuler, IconStack2, IconRectangle } from '@tabler/icons-svelte';
  import { computePosition, offset, flip, shift } from '@floating-ui/dom';
  import { tick } from 'svelte';
  import TrayTypePreview from './TrayTypePreview.svelte';
  import { inventoryUi } from '$lib/stores/inventoryUi.svelte';
  import {
    getProject,
    getSelectedBox,
    getSelectedBoard,
    getSelectedLayeredBox,
    getSelectedLayeredBoxLayer,
    getSelectedLayeredBoxSection,
    getSelectedTray,
    getSelectedLayer,
    selectBox,
    selectBoard,
    selectLayeredBox,
    selectLayeredBoxLayer,
    selectLayeredBoxSection,
    selectTray,
    selectLayer,
    addBox,
    addBoard,
    addLayeredBox,
    addSectionToLayeredBoxLayer,
    deleteLayerFromLayeredBox,
    deleteSectionFromLayeredBoxLayer,
    deleteBox,
    deleteLayeredBox,
    addTray,
    deleteTray,
    addLayer,
    deleteBoard,
    deleteLayer,
    addLooseTray,
    deleteLooseTray,
    getTrayLetterById,
    isCardTray,
    isCardDividerTray,
    isCardWellTray,
    isCupTray,
    isMiniatureRackTray,
    isTileTray,
    type Board,
    type Box,
    type Layer,
    type LayeredBox,
    type LayeredBoxLayer,
    type Tray,
    type TrayType
  } from '$lib/stores/project.svelte';
  import { countCups } from '$lib/types/cupLayout';
  import { countCells } from '$lib/types/cardWellLayout';

  type SelectionType = 'dimensions' | 'layer' | 'box' | 'tray' | 'board' | 'layeredBox' | 'layeredBoxLayer' | 'layeredBoxSection';
  type LayeredBoxInitialSectionType =
    | 'empty'
    | 'counter'
    | 'cardDraw'
    | 'cardDivider'
    | 'cardWell'
    | 'cup'
    | 'playerBoard';

  interface Props {
    selectionType: SelectionType;
    onSelectionChange: (type: SelectionType) => void;
    onExpandPanel: () => void;
    isMobile?: boolean;
  }

  let { selectionType, onSelectionChange, onExpandPanel, isMobile = false }: Props = $props();

  let project = $derived(getProject());
  let selectedLayer = $derived(getSelectedLayer());
  let selectedBox = $derived(getSelectedBox());
  let selectedBoard = $derived(getSelectedBoard());
  let selectedLayeredBox = $derived(getSelectedLayeredBox());
  let selectedLayeredBoxLayer = $derived(getSelectedLayeredBoxLayer());
  let selectedLayeredBoxSection = $derived(getSelectedLayeredBoxSection());
  let selectedTray = $derived(getSelectedTray());

  // Hover preview state
  let hoveredTrayType = $state<TrayType | null>(null);
  let hoverAnchorElement = $state<HTMLElement | null>(null);
  let previewElement = $state<HTMLElement | null>(null);
  let hoverTimeout: ReturnType<typeof setTimeout> | null = null;
  let previewStyles = $state('');

  function handleTrayTypeHover(trayType: TrayType, element: HTMLElement) {
    if (trayType === 'empty') {
      handleTrayTypeLeave();
      return;
    }
    hoverAnchorElement = element;
    if (hoverTimeout) clearTimeout(hoverTimeout);
    hoverTimeout = setTimeout(() => {
      hoveredTrayType = trayType;
    }, 150);
  }

  function handleTrayTypeLeave() {
    if (hoverTimeout) clearTimeout(hoverTimeout);
    hoverTimeout = null;
    hoveredTrayType = null;
  }

  // Position the preview popover using floating-ui
  $effect(() => {
    if (hoverAnchorElement && hoveredTrayType && previewElement) {
      tick().then(async () => {
        if (!hoverAnchorElement || !previewElement) return;
        const result = await computePosition(hoverAnchorElement, previewElement, {
          placement: 'right',
          middleware: [offset(8), flip(), shift({ padding: 8 })]
        });
        previewStyles = `left: ${result.x}px; top: ${result.y}px;`;
      });
    }
  });

  function handleDimensionsClick() {
    onSelectionChange('dimensions');
    onExpandPanel();
  }

  function handleLayerClick(layer: Layer) {
    selectLayer(layer.id);
    onSelectionChange('layer');
    onExpandPanel();
  }

  function handleBoxClick(box: Box) {
    selectBox(box.id);
    onSelectionChange('box');
    onExpandPanel();
  }

  function handleBoardClick(board: Board) {
    selectBoard(board.id);
    onSelectionChange('board');
    onExpandPanel();
  }

  function handleLayeredBoxClick(layeredBox: LayeredBox) {
    selectLayeredBox(layeredBox.id);
    onSelectionChange('layeredBox');
    onExpandPanel();
  }

  function handleLayeredBoxLayerClick(layeredBox: LayeredBox, layer: LayeredBoxLayer) {
    selectLayeredBoxLayer(layeredBox.id, layer.id);
    onSelectionChange('layeredBoxLayer');
    onExpandPanel();
  }

  function handleLayeredBoxSectionClick(layeredBox: LayeredBox, layer: LayeredBoxLayer, sectionId: string) {
    selectLayeredBoxSection(layeredBox.id, layer.id, sectionId);
    onSelectionChange('layeredBoxSection');
    onExpandPanel();
  }

  function handleTrayClick(tray: Tray, box: Box | null) {
    if (box) {
      selectBox(box.id);
    }
    selectTray(tray.id);
    onSelectionChange('tray');
    onExpandPanel();
  }

  function handleAddLayer() {
    addLayer();
    onSelectionChange('layer');
    onExpandPanel();
  }

  function handleAddBox(layerId: string, trayType: TrayType) {
    addBox(layerId, trayType);
    onSelectionChange(trayType === 'empty' ? 'box' : 'tray');
    onExpandPanel();
  }

  function handleAddBoard(layerId: string) {
    addBoard(layerId);
    onSelectionChange('board');
    onExpandPanel();
  }

  function handleAddLayeredBox(layerId: string) {
    addLayeredBox(layerId);
    onSelectionChange('layeredBox');
    onExpandPanel();
  }

  function handleLayeredBoxInitialTypeHover(trayType: LayeredBoxInitialSectionType, element: HTMLElement) {
    if (trayType === 'empty' || trayType === 'playerBoard') {
      handleTrayTypeLeave();
      return;
    }
    handleTrayTypeHover(trayType, element);
  }

  function handleAddLayeredBoxWithType(layerId: string, type: LayeredBoxInitialSectionType) {
    addLayeredBox(layerId, type === 'empty' ? undefined : type);
    onSelectionChange(type === 'empty' ? 'layeredBox' : 'layeredBoxSection');
    onExpandPanel();
  }

  function handleAddLayeredBoxSection(
    layeredBox: LayeredBox,
    layer: LayeredBoxLayer,
    type: 'counter' | 'cardDraw' | 'cardDivider' | 'cardWell' | 'cup' | 'playerBoard'
  ) {
    const result = addSectionToLayeredBoxLayer(layeredBox.id, layer.id, type);
    if (!result) {
      addToast({
        data: {
          title: 'Section does not fit',
          body: 'This layered box already has a fixed size, and the default section for this tray type does not fit inside it.',
          type: 'danger'
        }
      });
      return;
    }
    if (!result.fits) {
      addToast({
        data: {
          title: 'Section needs adjustment',
          body: 'The new section was added but does not currently fit in the available space. Edit its parameters or delete it.',
          type: 'danger'
        }
      });
    }
    onSelectionChange('layeredBoxSection');
    onExpandPanel();
  }

  function getLayeredBoxSectionTypeLabel(
    type: 'counter' | 'cardDraw' | 'cardDivider' | 'cardWell' | 'cup' | 'playerBoard'
  ): string {
    switch (type) {
      case 'counter':
        return 'counter';
      case 'cardDraw':
        return 'card draw';
      case 'cardDivider':
        return 'card divider';
      case 'cardWell':
        return 'cardWell';
      case 'cup':
        return 'cup';
      case 'playerBoard':
        return 'player board';
    }
  }

  function handleDeleteLayeredBoxLayer(layeredBox: LayeredBox, layer: LayeredBoxLayer) {
    deleteLayerFromLayeredBox(layeredBox.id, layer.id);
    onSelectionChange('layeredBoxLayer');
  }

  function handleDeleteLayeredBoxSection(layeredBox: LayeredBox, layer: LayeredBoxLayer, sectionId: string) {
    deleteSectionFromLayeredBoxLayer(layeredBox.id, layer.id, sectionId);
    onSelectionChange(layer.sections.length <= 1 ? 'layeredBoxLayer' : 'layeredBoxSection');
  }

  function handleAddTray(boxId: string, trayType: TrayType) {
    addTray(boxId, trayType);
    onSelectionChange('tray');
    onExpandPanel();
  }

  function handleAddLooseTray(layerId: string, trayType: TrayType) {
    addLooseTray(layerId, trayType);
    onSelectionChange('tray');
    onExpandPanel();
  }

  function handleDeleteLayer(layerId: string) {
    deleteLayer(layerId);
    // If we deleted the selected layer, switch to first layer
    if (selectedLayer?.id === layerId) {
      onSelectionChange('layer');
    }
  }

  function handleDeleteBox(boxId: string) {
    deleteBox(boxId);
    // If we deleted the selected box, switch to layer view
    if (selectedBox?.id === boxId) {
      onSelectionChange('layer');
    }
  }

  function handleDeleteBoard(boardId: string) {
    deleteBoard(boardId);
    if (selectedBoard?.id === boardId) {
      onSelectionChange('layer');
    }
  }

  function handleDeleteLayeredBox(layeredBoxId: string) {
    deleteLayeredBox(layeredBoxId);
    if (selectedLayeredBox?.id === layeredBoxId) {
      onSelectionChange('layer');
    }
  }

  function handleDeleteTray(boxId: string | null, trayId: string) {
    if (boxId) {
      deleteTray(boxId, trayId);
    } else {
      deleteLooseTray(trayId);
    }
    // If we deleted the selected tray, switch to layer view
    if (selectedTray?.id === trayId) {
      onSelectionChange('layer');
    }
  }

  function getTrayStats(tray: Tray): {
    stacks: number;
    counters: number;
    isCardTray: boolean;
    isCardDivider: boolean;
    isCardWell: boolean;
    isCupTray: boolean;
    isTileTray: boolean;
  } {
    if (isMiniatureRackTray(tray)) {
      return {
        stacks: getMiniatureRackSlotCount(tray.params),
        counters: getMiniatureRackSlotCount(tray.params),
        isCardTray: false,
        isCardDivider: false,
        isCardWell: false,
        isCupTray: false,
        isTileTray: false
      };
    }
    if (isCupTray(tray)) {
      const cupTotal = countCups(tray.params.layout);
      return {
        stacks: cupTotal,
        counters: cupTotal,
        isCardTray: false,
        isCardDivider: false,
        isCardWell: false,
        isCupTray: true,
        isTileTray: false
      };
    }
    if (isCardWellTray(tray)) {
      const cellTotal = countCells(tray.params.layout);
      const totalCards = tray.params.stacks.reduce((sum, s) => sum + s.count, 0);
      return {
        stacks: cellTotal,
        counters: totalCards,
        isCardTray: false,
        isCardDivider: false,
        isCardWell: true,
        isCupTray: false,
        isTileTray: false
      };
    }
    if (isCardDividerTray(tray)) {
      const totalCards = tray.params.stacks.reduce((sum, s) => sum + s.count, 0);
      return {
        stacks: tray.params.stacks.length,
        counters: totalCards,
        isCardTray: false,
        isCardDivider: true,
        isCardWell: false,
        isCupTray: false,
        isTileTray: false
      };
    }
    if (isCardTray(tray)) {
      return {
        stacks: 1,
        counters: tray.params.cardCount,
        isCardTray: true,
        isCardDivider: false,
        isCardWell: false,
        isCupTray: false,
        isTileTray: false
      };
    }
    if (isTileTray(tray)) {
      return {
        stacks: 1,
        counters: tray.params.count,
        isCardTray: false,
        isCardDivider: false,
        isCardWell: false,
        isCupTray: false,
        isTileTray: true
      };
    }
    if (tray.type === 'cardStorage') return { stacks: tray.params.dividers.length, counters: resolveCardStorage(tray.params, getProjectCardSizes(getProject())).capacity,
      isCardTray: true, isCardDivider: false, isCardWell: false, isCupTray: false, isTileTray: false };
    if (tray.type === 'dice') return { stacks: tray.params.count, counters: tray.params.count,
      isCardTray: false, isCardDivider: false, isCardWell: false, isCupTray: false, isTileTray: false };
    const topCount = tray.params.topLoadedStacks.reduce((sum, s) => sum + s[1], 0);
    const edgeCount = tray.params.edgeLoadedStacks.reduce((sum, s) => sum + s[1], 0);
    return {
      stacks: tray.params.topLoadedStacks.length + tray.params.edgeLoadedStacks.length,
      counters: topCount + edgeCount,
      isCardTray: false,
      isCardDivider: false,
      isCardWell: false,
      isCupTray: false,
      isTileTray: false
    };
  }
</script>

{#if interfaceUi.mode === 'modern' && !isMobile}
  <button class="projectNavigationToggle" type="button" aria-expanded={interfaceUi.projectOpen} aria-controls="project-navigation" onclick={() => interfaceUi.projectOpen = !interfaceUi.projectOpen}>Project {interfaceUi.projectOpen ? '▴' : '▾'}</button>
{/if}
<div id="project-navigation" hidden={interfaceUi.mode === 'modern' && !isMobile && !interfaceUi.projectOpen}>
<Panel class="navMenu {isMobile ? 'navMenu--mobile' : ''} {interfaceUi.mode === 'modern' ? 'navMenu--modern' : ''}">
  <button class="navItem navItem--dimensions" onclick={() => inventoryUi.open = true}>
    <span class="navItemIcon"><Icon Icon={IconPackage} size="1rem" /></span>
    Game components ({project.inventory?.length ?? 0})
  </button>
  <!-- Dimensions (Globals) -->
  <button
    class="navItem navItem--dimensions {selectionType === 'dimensions' ? 'navItem--selected' : ''}"
    onclick={handleDimensionsClick}
  >
    <span class="navItemIcon">
      <Icon Icon={IconRuler} size="1rem" />
    </span>
    Project & dimensions
  </button>
  <Hr />

  <!-- Layers, Boxes, and Trays -->
  <div class="navTree">
    {#each project.layers as layer (layer.id)}
      {@const isLayerSelected = selectedLayer?.id === layer.id && selectionType === 'layer'}
      {@const totalItems = layer.boxes.length + layer.layeredBoxes.length + layer.looseTrays.length + layer.boards.length}

      <div class="navLayerGroup">
        <!-- Layer Item -->
        <button
          class="navItem navItem--layer {isLayerSelected ? 'navItem--selected' : ''}"
          onclick={() => handleLayerClick(layer)}
        >
          <span class="navItemIcon">
            <Icon Icon={IconStack2} size="1rem" />
          </span>
          <span class="navItemLabel">
            {layer.name}
          </span>
          {#if project.layers.length > 1}
            <span
              class="navItemDelete"
              role="none"
              onclick={(e) => e.stopPropagation()}
              onkeydown={(e) => e.stopPropagation()}
            >
              <ConfirmActionButton
                action={() => handleDeleteLayer(layer.id)}
                actionButtonText="Delete layer"
                positioning={{ placement: 'right' }}
                portal=".appContainer"
              >
                {#snippet trigger({ triggerProps })}
                  <IconButton {...triggerProps} size="sm" variant="ghost" title="Delete layer">
                    <Icon Icon={IconX} size="1rem" color="var(--fgMuted)" />
                  </IconButton>
                {/snippet}
                {#snippet actionMessage()}
                  <p>Delete this layer and all its contents?</p>
                {/snippet}
              </ConfirmActionButton>
            </span>
          {/if}
        </button>

        <!-- Content within Layer -->
        <div class="navLayerContent">
          <!-- Boxes within Layer -->
          {#each layer.boxes as box (box.id)}
            {@const isBoxSelected = selectedBox?.id === box.id && selectionType === 'box'}

            <div class="navBoxGroup">
              <!-- Box Item -->
              <button
                class="navItem navItem--box {isBoxSelected ? 'navItem--selected' : ''}"
                onclick={() => handleBoxClick(box)}
              >
                <span class="navItemIcon">
                  <Icon Icon={IconPackage} size="1rem" />
                </span>
                <span class="navItemLabel">
                  {box.name}
                </span>
                <span
                  class="navItemDelete"
                  role="none"
                  onclick={(e) => e.stopPropagation()}
                  onkeydown={(e) => e.stopPropagation()}
                >
                  <ConfirmActionButton
                    action={() => handleDeleteBox(box.id)}
                    actionButtonText="Delete box"
                    positioning={{ placement: 'right' }}
                    portal=".appContainer"
                  >
                    {#snippet trigger({ triggerProps })}
                      <IconButton {...triggerProps} size="sm" variant="ghost" title="Delete box">
                        <Icon Icon={IconX} size="1rem" color="var(--fgMuted)" />
                      </IconButton>
                    {/snippet}
                    {#snippet actionMessage()}
                      <p>Delete this box and all its trays?</p>
                    {/snippet}
                  </ConfirmActionButton>
                </span>
              </button>

              <!-- Trays within Box -->
              <div class="navTrayList">
                {#each box.trays as tray (tray.id)}
                  {@const isTraySelected = selectedTray?.id === tray.id && selectionType === 'tray'}
                  {@const letter = getTrayLetterById(project.layers, tray.id)}
                  {@const stats = getTrayStats(tray)}

                  <button
                    class="navItem navItem--tray {isTraySelected ? 'navItem--selected' : ''}"
                    onclick={() => handleTrayClick(tray, box)}
                    title="{tray.name} ({letter}: {tray.type === 'dice' ? stats.counters + ' dice' : stats.isCardTray
                      ? stats.counters + ' cards'
                      : stats.isCardDivider
                        ? stats.counters + ' cards/' + stats.stacks + 's'
                        : stats.isCardWell
                          ? stats.counters + ' cards/' + stats.stacks + 'c'
                          : stats.isTileTray
                            ? stats.counters + ' tiles'
                          : stats.isCupTray
                            ? stats.stacks + ' cups'
                            : stats.counters + 'c in ' + stats.stacks + 's'})"
                  >
                    <span class="navItemLabel">
                      <span class="trayLetter">{letter}</span>
                      {tray.name}
                    </span>
                    <span
                      class="navItemDelete"
                      role="none"
                      onclick={(e) => e.stopPropagation()}
                      onkeydown={(e) => e.stopPropagation()}
                    >
                      <ConfirmActionButton
                        action={() => handleDeleteTray(box.id, tray.id)}
                        actionButtonText="Delete tray"
                        positioning={{ placement: 'right' }}
                        portal=".appContainer"
                      >
                        {#snippet trigger({ triggerProps })}
                          <IconButton {...triggerProps} size="sm" variant="ghost" title="Delete tray">
                            <Icon Icon={IconX} size="1rem" color="var(--fgMuted)" />
                          </IconButton>
                        {/snippet}
                        {#snippet actionMessage()}
                          <p>Delete this tray?</p>
                        {/snippet}
                      </ConfirmActionButton>
                    </span>
                  </button>
                {/each}

                <!-- Add Tray Button with Popover -->
                <Popover
                  positioning={{ placement: 'right-start' }}
                  portal=".appContainer"
                  contentClass="trayTypePopover"
                >
                  {#snippet trigger()}
                    <button class="navItem navItem--add navItem--tray">
                      <span class="addIcon">+</span>
                      <span class="addLabel">Add tray</span>
                    </button>
                  {/snippet}
                  {#snippet content({ contentProps })}
                    <button
                      class="trayTypeOption"
                      onclick={() => {
                        handleAddTray(box.id, 'counter');
                        contentProps.close();
                      }}
                      onmouseenter={(e) => handleTrayTypeHover('counter', e.currentTarget)}
                      onmouseleave={handleTrayTypeLeave}
                    >
                      <Text weight={500}>Counters</Text>
                      <Text size="0.75rem" color="var(--fgMuted)">Stacks of geometric tokens</Text>
                    </button>
                    <button
                      class="trayTypeOption"
                      onclick={() => {
                        handleAddTray(box.id, 'cardDraw');
                        contentProps.close();
                      }}
                      onmouseenter={(e) => handleTrayTypeHover('cardDraw', e.currentTarget)}
                      onmouseleave={handleTrayTypeLeave}
                    >
                      <Text weight={500}>Card draw</Text>
                      <Text size="0.75rem" color="var(--fgMuted)">Single stack of cards, draw from top</Text>
                    </button>
                    <button
                      class="trayTypeOption"
                      onclick={() => {
                        handleAddTray(box.id, 'cardDivider');
                        contentProps.close();
                      }}
                      onmouseenter={(e) => handleTrayTypeHover('cardDivider', e.currentTarget)}
                      onmouseleave={handleTrayTypeLeave}
                    >
                      <Text weight={500}>Card divider</Text>
                      <Text size="0.75rem" color="var(--fgMuted)">Divided stacks of cards, divided by walls</Text>
                    </button>
                    <button
                      class="trayTypeOption"
                      onclick={() => {
                        handleAddTray(box.id, 'cardWell');
                        contentProps.close();
                      }}
                      onmouseenter={(e) => handleTrayTypeHover('cardWell', e.currentTarget)}
                      onmouseleave={handleTrayTypeLeave}
                    >
                      <Text weight={500}>Card well</Text>
                      <Text size="0.75rem" color="var(--fgMuted)">Flat stacks of cards</Text>
                    </button>
                    <button
                      class="trayTypeOption"
                      onclick={() => {
                        handleAddTray(box.id, 'cup');
                        contentProps.close();
                      }}
                      onmouseenter={(e) => handleTrayTypeHover('cup', e.currentTarget)}
                      onmouseleave={handleTrayTypeLeave}
                    >
                      <Text weight={500}>Cups</Text>
                      <Text size="0.75rem" color="var(--fgMuted)">Segmented cups for loose objects</Text>
                    </button>
                  {/snippet}
                </Popover>
              </div>
            </div>
          {/each}

          <!-- Layered Boxes within Layer -->
          {#each layer.layeredBoxes as layeredBox (layeredBox.id)}
            {@const isLayeredBoxSelected = selectedLayeredBox?.id === layeredBox.id && selectionType === 'layeredBox'}

            <div class="navBoxGroup">
              <button
                class="navItem navItem--box {isLayeredBoxSelected ? 'navItem--selected' : ''}"
                onclick={() => handleLayeredBoxClick(layeredBox)}
              >
                <span class="navItemIcon">
                  <Icon Icon={IconPackage} size="1rem" />
                </span>
                <span class="navItemLabel">
                  {layeredBox.name}
                  <span class="looseBadge">layered</span>
                </span>
                <span
                  class="navItemDelete"
                  role="none"
                  onclick={(e) => e.stopPropagation()}
                  onkeydown={(e) => e.stopPropagation()}
                >
                  <ConfirmActionButton
                    action={() => handleDeleteLayeredBox(layeredBox.id)}
                    actionButtonText="Delete layered box"
                    positioning={{ placement: 'right' }}
                    portal=".appContainer"
                  >
                    {#snippet trigger({ triggerProps })}
                      <IconButton {...triggerProps} size="sm" variant="ghost" title="Delete layered box">
                        <Icon Icon={IconX} size="1rem" color="var(--fgMuted)" />
                      </IconButton>
                    {/snippet}
                    {#snippet actionMessage()}
                      <p>Delete this layered box?</p>
                    {/snippet}
                  </ConfirmActionButton>
                </span>
              </button>

              <div class="navTrayList">
                {#each layeredBox.layers as layeredBoxLayer (layeredBoxLayer.id)}
                  {@const isLayeredBoxLayerSelected = selectedLayeredBoxLayer?.id === layeredBoxLayer.id && selectionType === 'layeredBoxLayer'}
                  <button
                    class="navItem navItem--tray {isLayeredBoxLayerSelected ? 'navItem--selected' : ''}"
                    onclick={() => handleLayeredBoxLayerClick(layeredBox, layeredBoxLayer)}
                  >
                    <span class="navItemLabel">
                      <span class="trayLetter">L</span>
                      {layeredBoxLayer.name}
                    </span>
                    {#if layeredBox.layers.length > 1}
                      <span
                        class="navItemDelete"
                        role="none"
                        onclick={(e) => e.stopPropagation()}
                        onkeydown={(e) => e.stopPropagation()}
                      >
                        <ConfirmActionButton
                          action={() => handleDeleteLayeredBoxLayer(layeredBox, layeredBoxLayer)}
                          actionButtonText="Delete internal layer"
                          positioning={{ placement: 'right' }}
                          portal=".appContainer"
                        >
                          {#snippet trigger({ triggerProps })}
                            <IconButton {...triggerProps} size="sm" variant="ghost" title="Delete internal layer">
                              <Icon Icon={IconX} size="1rem" color="var(--fgMuted)" />
                            </IconButton>
                          {/snippet}
                          {#snippet actionMessage()}
                            <p>Delete this internal layer?</p>
                          {/snippet}
                        </ConfirmActionButton>
                      </span>
                    {/if}
                  </button>

                  {#each layeredBoxLayer.sections as section (section.id)}
                    {@const isLayeredBoxSectionSelected = selectedLayeredBoxSection?.id === section.id && selectionType === 'layeredBoxSection'}
                    <button
                      class="navItem navItem--looseTray {isLayeredBoxSectionSelected ? 'navItem--selected' : ''}"
                      onclick={() => handleLayeredBoxSectionClick(layeredBox, layeredBoxLayer, section.id)}
                    >
                      <span class="navItemLabel">
                        <span class="trayLetter">S</span>
                        {section.name}
                        <span class="looseBadge">{getLayeredBoxSectionTypeLabel(section.type)}</span>
                      </span>
                      <span
                        class="navItemDelete"
                        role="none"
                        onclick={(e) => e.stopPropagation()}
                        onkeydown={(e) => e.stopPropagation()}
                      >
                        <ConfirmActionButton
                          action={() => handleDeleteLayeredBoxSection(layeredBox, layeredBoxLayer, section.id)}
                          actionButtonText="Delete section"
                          positioning={{ placement: 'right' }}
                          portal=".appContainer"
                        >
                          {#snippet trigger({ triggerProps })}
                            <IconButton {...triggerProps} size="sm" variant="ghost" title="Delete section">
                              <Icon Icon={IconX} size="1rem" color="var(--fgMuted)" />
                            </IconButton>
                          {/snippet}
                          {#snippet actionMessage()}
                            <p>Delete this section?</p>
                          {/snippet}
                        </ConfirmActionButton>
                      </span>
                    </button>
                  {/each}

                  <Popover
                    positioning={{ placement: 'right-start' }}
                    portal=".appContainer"
                    contentClass="trayTypePopover"
                  >
                    {#snippet trigger()}
                      <button class="navItem navItem--add navItem--tray">
                        <span class="addIcon">+</span>
                        <span class="addLabel">Add tray</span>
                      </button>
                    {/snippet}
                    {#snippet content({ contentProps })}
                      <button
                        class="trayTypeOption"
                        onclick={() => {
                          handleAddLayeredBoxSection(layeredBox, layeredBoxLayer, 'counter');
                          contentProps.close();
                        }}
                      >
                        <Text weight={500}>Counter tray</Text>
                        <Text size="0.75rem" color="var(--fgMuted)">Section for tokens and counters</Text>
                      </button>
                      <button
                        class="trayTypeOption"
                        onclick={() => {
                          handleAddLayeredBoxSection(layeredBox, layeredBoxLayer, 'cardDraw');
                          contentProps.close();
                        }}
                      >
                        <Text weight={500}>Card draw</Text>
                        <Text size="0.75rem" color="var(--fgMuted)">Section for a single sloped card stack</Text>
                      </button>
                      <button
                        class="trayTypeOption"
                        onclick={() => {
                          handleAddLayeredBoxSection(layeredBox, layeredBoxLayer, 'cardDivider');
                          contentProps.close();
                        }}
                      >
                        <Text weight={500}>Card divider</Text>
                        <Text size="0.75rem" color="var(--fgMuted)">Section for divided standing card stacks</Text>
                      </button>
                      <button
                        class="trayTypeOption"
                        onclick={() => {
                          handleAddLayeredBoxSection(layeredBox, layeredBoxLayer, 'cardWell');
                          contentProps.close();
                        }}
                      >
                        <Text weight={500}>Card well</Text>
                        <Text size="0.75rem" color="var(--fgMuted)">Section for flat stacks of cards</Text>
                      </button>
                      <button
                        class="trayTypeOption"
                        onclick={() => {
                          handleAddLayeredBoxSection(layeredBox, layeredBoxLayer, 'cup');
                          contentProps.close();
                        }}
                      >
                        <Text weight={500}>Cup tray</Text>
                        <Text size="0.75rem" color="var(--fgMuted)">Section for loose components in cups</Text>
                      </button>
                      <button
                        class="trayTypeOption"
                        onclick={() => {
                          handleAddLayeredBoxSection(layeredBox, layeredBoxLayer, 'playerBoard');
                          contentProps.close();
                        }}
                      >
                        <Text weight={500}>Player board</Text>
                        <Text size="0.75rem" color="var(--fgMuted)">Section for oversized player boards</Text>
                      </button>
                    {/snippet}
                  </Popover>
                {/each}
              </div>
            </div>
          {/each}

          <!-- Loose Trays within Layer -->
          {#each layer.looseTrays as tray (tray.id)}
            {@const isTraySelected = selectedTray?.id === tray.id && selectionType === 'tray'}
            {@const letter = getTrayLetterById(project.layers, tray.id)}
            {@const stats = getTrayStats(tray)}

            <button
              class="navItem navItem--looseTray {isTraySelected ? 'navItem--selected' : ''}"
              onclick={() => handleTrayClick(tray, null)}
              title="{tray.name} (Loose {letter}: {tray.type === 'dice' ? stats.counters + ' dice' : stats.isCardTray
                ? stats.counters + ' cards'
                : stats.isCardDivider
                  ? stats.counters + ' cards/' + stats.stacks + 's'
                  : stats.isCardWell
                    ? stats.counters + ' cards/' + stats.stacks + 'c'
                    : stats.isTileTray
                      ? stats.counters + ' tiles'
                    : stats.isCupTray
                      ? stats.stacks + ' cups'
                      : isMiniatureRackTray(tray)
                        ? stats.stacks + ' slots'
                      : stats.counters + 'c in ' + stats.stacks + 's'})"
            >
              <span class="navItemLabel">
                <span class="trayLetter">{letter}</span>
                {tray.name}
                <span class="looseBadge">loose</span>
              </span>
              <span
                class="navItemDelete"
                role="none"
                onclick={(e) => e.stopPropagation()}
                onkeydown={(e) => e.stopPropagation()}
              >
                <ConfirmActionButton
                  action={() => handleDeleteTray(null, tray.id)}
                  actionButtonText="Delete tray"
                  positioning={{ placement: 'right' }}
                  portal=".appContainer"
                >
                  {#snippet trigger({ triggerProps })}
                    <IconButton {...triggerProps} size="sm" variant="ghost" title="Delete tray">
                      <Icon Icon={IconX} size="1rem" color="var(--fgMuted)" />
                    </IconButton>
                  {/snippet}
                  {#snippet actionMessage()}
                    <p>Delete this loose tray?</p>
                  {/snippet}
                </ConfirmActionButton>
              </span>
            </button>
          {/each}

          {#each layer.boards as board (board.id)}
            {@const isBoardSelected = selectedBoard?.id === board.id && selectionType === 'board'}
            <button
              class="navItem navItem--looseTray {isBoardSelected ? 'navItem--selected' : ''}"
              onclick={() => handleBoardClick(board)}
              title="{board.name} ({board.width} × {board.depth} × {board.height}mm)"
            >
              <span class="navItemLabel">
                <span class="navItemIcon">
                  <Icon Icon={IconRectangle} size="1rem" />
                </span>
                {board.name}
                <span class="looseBadge">board</span>
              </span>
              <span
                class="navItemDelete"
                role="none"
                onclick={(e) => e.stopPropagation()}
                onkeydown={(e) => e.stopPropagation()}
              >
                <ConfirmActionButton
                  action={() => handleDeleteBoard(board.id)}
                  actionButtonText="Delete board"
                  positioning={{ placement: 'right' }}
                  portal=".appContainer"
                >
                  {#snippet trigger({ triggerProps })}
                    <IconButton {...triggerProps} size="sm" variant="ghost" title="Delete board">
                      <Icon Icon={IconX} size="1rem" color="var(--fgMuted)" />
                    </IconButton>
                  {/snippet}
                  {#snippet actionMessage()}
                    <p>Delete this board?</p>
                  {/snippet}
                </ConfirmActionButton>
              </span>
            </button>
          {/each}

          <!-- Add Box Button with Popover -->
          <Popover positioning={{ placement: 'right-start' }} portal=".appContainer" contentClass="trayTypePopover">
            {#snippet trigger()}
              <button class="navItem navItem--add navItem--box">
                <span class="addIcon">+</span>
                <span class="addLabel">Add box</span>
              </button>
            {/snippet}
            {#snippet content({ contentProps })}
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddBox(layer.id, 'empty');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('empty', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Empty box</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Empty container with default editable dimensions</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddBox(layer.id, 'counter');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('counter', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Counters</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Stacks of geometric tokens</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddBox(layer.id, 'cardDraw');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('cardDraw', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Card draw</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Single stack of cards, draw from top</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddBox(layer.id, 'cardDivider');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('cardDivider', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Card divider</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Divided stacks of cards, divided by walls</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddBox(layer.id, 'cardWell');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('cardWell', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Card well</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Flat stacks of cards</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddBox(layer.id, 'cup');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('cup', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Cup tray</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Bowl-shaped cups for dice and tokens</Text>
              </button>
            {/snippet}
          </Popover>

          <button class="navItem navItem--add navItem--looseTray" onclick={() => handleAddBoard(layer.id)}>
            <span class="addIcon">+</span>
            <span class="addLabel">Add board</span>
          </button>

          <Popover positioning={{ placement: 'right-start' }} portal=".appContainer" contentClass="trayTypePopover">
            {#snippet trigger()}
              <button class="navItem navItem--add navItem--box">
                <span class="addIcon">+</span>
                <span class="addLabel">Add layered box</span>
              </button>
            {/snippet}
            {#snippet content({ contentProps })}
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLayeredBoxWithType(layer.id, 'empty');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleLayeredBoxInitialTypeHover('empty', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Empty layered box</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Empty box with one internal layer ready to edit</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLayeredBoxWithType(layer.id, 'counter');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleLayeredBoxInitialTypeHover('counter', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Counters</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Create the first internal layer with a counter tray</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLayeredBoxWithType(layer.id, 'cardDraw');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleLayeredBoxInitialTypeHover('cardDraw', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Card draw</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Create the first internal layer with a card draw tray</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLayeredBoxWithType(layer.id, 'cardDivider');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleLayeredBoxInitialTypeHover('cardDivider', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Card divider</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Create the first internal layer with a card divider tray</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLayeredBoxWithType(layer.id, 'cardWell');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleLayeredBoxInitialTypeHover('cardWell', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Card well</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Create the first internal layer with a card well tray</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLayeredBoxWithType(layer.id, 'cup');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleLayeredBoxInitialTypeHover('cup', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Cup tray</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Create the first internal layer with a cup tray</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLayeredBoxWithType(layer.id, 'playerBoard');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleLayeredBoxInitialTypeHover('playerBoard', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Player board</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Create the first internal layer with a player board tray</Text>
              </button>
            {/snippet}
          </Popover>

          <!-- Add Loose Tray Button with Popover -->
          <Popover positioning={{ placement: 'right-start' }} portal=".appContainer" contentClass="trayTypePopover">
            {#snippet trigger()}
              <button class="navItem navItem--add navItem--looseTray">
                <span class="addIcon">+</span>
                <span class="addLabel">Add loose tray</span>
              </button>
            {/snippet}
            {#snippet content({ contentProps })}
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'cardStorage');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('cardStorage', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Card Storage</Text>
                <Text size="0.75rem" color="var(--fgMuted)">One cavity with removable, labelled dividers</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'snapCardBox');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('snapCardBox', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Snap Card Box <span class="experimentalBadge">Experimental</span></Text>
                <Text size="0.75rem" color="var(--fgMuted)">Two halves, labelled lid and optional Ø10 × 2 mm magnet</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'dice');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('dice', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Dice Tray <span class="experimentalBadge">Experimental</span></Text>
                <Text size="0.75rem" color="var(--fgMuted)">Individual pockets or a shared dice compartment</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'miniatureRack');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('miniatureRack', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Miniature rack</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Vertical rails for miniature bases</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'miniatureTray');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('miniatureTray', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Miniature tray <span class="experimentalBadge">Experimental</span></Text>
                <Text size="0.75rem" color="var(--fgMuted)">Stackable tray with individual base sockets</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'counter');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('counter', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Counters</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Stacks of geometric tokens</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'tile');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('tile', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Tile tray</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Single stack of larger tiles in a square tray</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'cardDraw');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('cardDraw', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Card draw</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Single stack of cards, draw from top</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'cardDivider');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('cardDivider', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Card divider</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Divided stacks of cards, divided by walls</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'cardWell');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('cardWell', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Card well</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Flat stacks of cards</Text>
              </button>
              <button
                class="trayTypeOption"
                onclick={() => {
                  handleAddLooseTray(layer.id, 'cup');
                  contentProps.close();
                }}
                onmouseenter={(e) => handleTrayTypeHover('cup', e.currentTarget)}
                onmouseleave={handleTrayTypeLeave}
              >
                <Text weight={500}>Cup tray</Text>
                <Text size="0.75rem" color="var(--fgMuted)">Bowl-shaped cups for dice and tokens</Text>
              </button>
            {/snippet}
          </Popover>
        </div>
        <Hr />
      </div>
    {/each}

    <!-- Add Layer Button -->
    <button class="navItem navItem--add" onclick={handleAddLayer}>
      <span class="addIcon">+</span>
      <span class="addLabel">Add layer</span>
    </button>
  </div>
</Panel>

<!-- Tray type preview popover -->
{#if hoveredTrayType && hoverAnchorElement}
  <div bind:this={previewElement} class="popContent trayTypePreviewPopover" style={previewStyles}>
    <TrayTypePreview trayType={hoveredTrayType} />
  </div>
{/if}

</div>

<style>
  .experimentalBadge { display: inline-block; margin-left: 0.35rem; padding: 0.1rem 0.35rem; border: 1px solid #d99522; border-radius: 0.25rem; background: rgb(217 149 34 / 12%); color: var(--fg); font-size: 0.65rem; font-weight: 600; vertical-align: middle; }
  :global(.navMenu) {
    position: fixed;
    top: 4rem;
    left: 1.5rem;
    z-index: 100;
    display: flex;
    flex-direction: column;
    padding: 0;
    min-width: 12rem;
    max-width: 16rem;
    max-height: calc(100vh - 8rem);
    overflow-y: auto;
  }

  .navItem {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2rem;
    padding: 0 0.5rem;
    font-size: 0.875rem;
    background: transparent;
    border: none;
    color: var(--fg);
    cursor: pointer;
    text-align: left;
    width: 100%;
  }

  .navItem:hover {
    background: var(--contrastLow);
  }

  .navItem--selected {
    background: var(--contrastMedium);
    box-shadow: inset 3px 0 0 var(--fgPrimary);
  }

  .navItem--add {
    color: var(--fgMuted);
  }

  .navItem--add:hover {
    color: var(--fg);
  }

  .navItemIcon,
  .trayLetter,
  .addIcon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 1rem;
    color: var(--fgMuted);
    font-family: var(--font-mono);
    font-size: 0.625rem;
  }

  .navItemIcon {
    width: 1.25rem;
  }

  .navItemLabel {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .navItemDelete {
    opacity: 0;
  }

  .navItem:hover .navItemDelete {
    opacity: 1;
  }

  .navTree {
    display: flex;
    flex-direction: column;
  }

  .navLayerGroup {
    display: flex;
    flex-direction: column;
  }

  .navLayerContent {
    display: flex;
    flex-direction: column;

    .navItem--box,
    .navItem--looseTray {
      padding-left: 1.5rem;
    }

    .navItem--add.navItem--box,
    .navItem--add.navItem--looseTray {
      padding-left: 1.5rem;
    }
  }

  .navBoxGroup {
    display: flex;
    flex-direction: column;
  }

  .navTrayList {
    display: flex;
    flex-direction: column;

    .navItem {
      padding-left: 3rem;
    }
  }

  .looseBadge {
    font-size: 0.625rem;
    padding: 0.125rem 0.25rem;
    background: var(--contrastLow);
    border-radius: 2px;
    color: var(--fgMuted);
    margin-left: 0.25rem;
  }

  .addLabel {
    flex: 1;
  }

  /* Mobile styles - inline nav panel, not fixed */
  :global(.navMenu--mobile) {
    position: relative;
    top: auto;
    left: auto;
    max-width: none;
    max-height: none;
    border-radius: 0;
    overflow-y: auto;
    flex: 1;
    min-height: 0;
  }

  /* Tray type popover */
  :global(.popContent.trayTypePopover) {
    display: flex;
    flex-direction: column;
    min-width: 14rem;
    padding: 0 !important;
    background: var(--contrastLowest) !important;
  }

  :global(.trayTypeOption) {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    padding: 0.5rem 1rem;
    border: none;
    border-radius: 0;
    background: transparent;
    cursor: pointer;
    text-align: left;
    transition: background 0.15s ease;
  }

  :global(.trayTypeOption:not(:last-child)) {
    border-bottom: var(--borderThin);
  }

  :global(.trayTypeOption:hover) {
    background: var(--contrastLow);
  }

  :global(.trayTypePreviewPopover) {
    position: fixed;
    z-index: 1100;
    pointer-events: none;
    background: var(--contrastLowest);
    border: var(--borderThin);
    overflow: hidden;
  }
</style>
