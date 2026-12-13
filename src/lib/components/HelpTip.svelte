<script lang="ts">
  import type { Snippet } from 'svelte';
  import { autoUpdate, computePosition, flip, shift, offset, type Placement } from '@floating-ui/dom';
  import { interfaceUi } from '$lib/stores/interface.svelte';

  let {
    label = 'Help',
    children,
    placement = 'left-start',
    passive = false
  }: { label?: string; children: Snippet; placement?: Placement; passive?: boolean } = $props();
  const id = $props.id();
  let trigger = $state<HTMLButtonElement>();
  let wrapper: HTMLSpanElement;
  let actionTrigger = $state<HTMLElement | null>(null);
  let popup: HTMLDivElement;
  let open = $state(false);
  let pinned = $state(false);
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  const activeTrigger = $derived(actionTrigger ?? trigger);

  function show() {
    clearTimeout(closeTimer);
    open = true;
  }
  function close() {
    clearTimeout(closeTimer);
    open = false;
    pinned = false;
  }
  function leave() {
    clearTimeout(closeTimer);
    if (!pinned)
      closeTimer = setTimeout(() => {
        open = false;
      }, 150);
  }

  $effect(() => {
    if (!wrapper || interfaceUi.mode !== 'modern') {
      actionTrigger = null;
      return;
    }
    const parent = wrapper.parentElement;
    const action = parent?.classList.contains('helpRow')
      ? parent.querySelector<HTMLButtonElement>(':scope > button')
      : null;
    actionTrigger = action;
    if (!action) return;
    action.setAttribute('aria-describedby', id);
    let touchTimer: ReturnType<typeof setTimeout> | undefined;
    let suppressClick = false;
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') show();
    };
    const touch = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return;
      touchTimer = setTimeout(() => {
        suppressClick = true;
        pinned = true;
        show();
      }, 500);
    };
    const release = () => clearTimeout(touchTimer);
    const click = (event: MouseEvent) => {
      if (suppressClick) {
        event.preventDefault();
        event.stopImmediatePropagation();
        suppressClick = false;
      }
    };
    action.addEventListener('pointerenter', enter);
    action.addEventListener('pointerleave', leave);
    action.addEventListener('focus', show);
    action.addEventListener('blur', leave);
    action.addEventListener('pointerdown', touch);
    action.addEventListener('pointerup', release);
    action.addEventListener('pointercancel', release);
    action.addEventListener('click', click, true);
    return () => {
      clearTimeout(touchTimer);
      action.removeAttribute('aria-describedby');
      action.removeEventListener('pointerenter', enter);
      action.removeEventListener('pointerleave', leave);
      action.removeEventListener('focus', show);
      action.removeEventListener('blur', leave);
      action.removeEventListener('pointerdown', touch);
      action.removeEventListener('pointerup', release);
      action.removeEventListener('pointercancel', release);
      action.removeEventListener('click', click, true);
    };
  });

  $effect(() => {
    if (!open || !activeTrigger || !popup) return;
    popup.style.visibility = 'hidden';
    popup.showPopover();
    const update = () => {
      void computePosition(activeTrigger, popup, {
        strategy: 'fixed',
        placement,
        middleware: [
          offset(placement === 'left-start' ? 0 : 8),
          flip({ padding: 12 }),
          shift({ padding: 12, crossAxis: true })
        ]
      }).then(({ x, y }) => {
        popup.style.left = `${x}px`;
        popup.style.top = `${y}px`;
        popup.style.visibility = 'visible';
      });
    };
    const cleanup = autoUpdate(activeTrigger, popup, update);
    const outside = (event: PointerEvent) => {
      if (!activeTrigger.contains(event.target as Node) && !popup.contains(event.target as Node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      cleanup();
      popup.hidePopover();
      clearTimeout(closeTimer);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  });
</script>

<span bind:this={wrapper} class="helpTip" class:helpTipAttached={!!actionTrigger}>
  <button
    bind:this={trigger}
    hidden={!!actionTrigger}
    type="button"
    class="helpTipButton"
    aria-label={label}
    aria-expanded={open}
    aria-controls={id}
    aria-describedby={open ? id : undefined}
    onpointerenter={(event) => {
      if (event.pointerType !== 'touch') show();
    }}
    onpointerleave={leave}
    onfocus={show}
    onblur={leave}
    onclick={() => {
      if (pinned) close();
      else {
        pinned = true;
        show();
      }
    }}
  >
    ?
  </button>
  <div
    bind:this={popup}
    {id}
    class="helpTipContent"
    class:passiveHelp={passive && !pinned}
    popover="manual"
    role="tooltip"
    onpointerenter={show}
    onpointerleave={leave}
  >
    {@render children()}
  </div>
</span>

<style>
  .passiveHelp {
    pointer-events: none;
  }
  .helpTip {
    display: inline-flex;
    vertical-align: middle;
    width: fit-content;
  }
  .helpTipAttached {
    display: contents;
  }
  .helpTipButton[hidden] {
    display: none;
  }
  .helpTipButton {
    display: inline-grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 1px solid var(--inputBorder, #aab8cc);
    border-radius: 50%;
    background: var(--inputBg, #f5f7fb);
    color: var(--fg, #172b45);
    font: 600 0.875rem/1 sans-serif;
    cursor: help;
  }
  .helpTipButton:hover,
  .helpTipButton[aria-expanded='true'] {
    border-color: var(--modernAccent, #4169a0);
  }
  .helpTipButton:focus-visible {
    outline: 2px solid var(--modernAccent, #4169a0);
    outline-offset: 2px;
  }
  .helpTipContent {
    position: fixed;
    inset: auto;
    margin: 0;
    box-sizing: border-box;
    width: min(22rem, calc(100vw - 24px));
    max-height: min(28rem, calc(100dvh - 24px));
    overflow: auto;
    padding: 0.85rem 1rem;
    border: 1px solid var(--inputBorder, #aab8cc);
    border-radius: 0.5rem;
    background: var(--bg, #fff);
    color: var(--fg, #172b45);
    box-shadow: 0 6px 24px #0003;
    font-size: 0.875rem;
    font-weight: 400;
    line-height: 1.5;
    text-align: left;
    white-space: normal;
  }
  @media (pointer: coarse) {
    .helpTipButton {
      width: 2.25rem;
      height: 2.25rem;
    }
  }
</style>
