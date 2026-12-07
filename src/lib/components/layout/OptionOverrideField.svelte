<script lang="ts">
  let {
    label,
    globalValue,
    customValue,
    min = 0.1,
    onChange
  }: {
    label: string;
    globalValue: number;
    customValue?: number;
    min?: number;
    onChange: (value: number | undefined) => void;
  } = $props();
</script>

<div class="overrideField">
  <label class="overrideToggle">
    <input
      type="checkbox"
      checked={customValue !== undefined}
      aria-label={`Customize ${label}`}
      onchange={(event) => {
        onChange(event.currentTarget.checked ? globalValue : undefined);
        event.currentTarget.checked = customValue !== undefined;
      }}
    />
    {label}
  </label>
  <output>
    {customValue === undefined ? 'Global' : 'Custom'} · global
    <span>{globalValue.toFixed(2)} mm</span>
  </output>
  <input
    aria-label={`Selected ${label}`}
    type="number"
    {min}
    max="100"
    step="0.1"
    disabled={customValue === undefined}
    value={customValue ?? globalValue}
    onchange={(event) => {
      onChange(event.currentTarget.valueAsNumber);
      event.currentTarget.value = String(customValue ?? globalValue);
    }}
  />
  {#if customValue !== undefined}<button onclick={() => onChange(undefined)}>Use global · {label}</button>{/if}
</div>

<style>
  .overrideField {
    display: grid;
    gap: var(--ui-gap, var(--size-2));
    min-width: 0;
  }
  .overrideToggle {
    display: flex;
    align-items: center;
    gap: var(--ui-gap, var(--size-2));
  }
  .overrideToggle input {
    appearance: auto;
    opacity: 1;
    position: static;
    width: 1rem;
    height: 1rem;
    margin: 0;
    flex: 0 0 auto;
  }
  output {
    color: var(--fgMuted);
    font-size: var(--ui-meta, 1rem);
  }
  output span {
    white-space: nowrap;
  }
  input[type='number'],
  button {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    font: inherit;
    color: var(--fg);
    background: var(--inputBg);
    min-height: var(--ui-control, 2.5rem);
    padding: var(--ui-gap, var(--size-2));
    border: var(--borderThin);
    border-radius: var(--ui-radius, var(--radius-2));
  }
  button {
    cursor: pointer;
  }
</style>
