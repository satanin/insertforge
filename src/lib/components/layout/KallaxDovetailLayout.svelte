<script lang="ts">
  import type { KallaxCustomDesigner } from '$lib/models/kallaxCustomDesigner';
  import type { DovetailLayout } from '$lib/models/kallaxCustomDovetails';
  import HelpRow from '../HelpRow.svelte';
  import HelpTip from '../HelpTip.svelte';
  let { data, plan }: { data: KallaxCustomDesigner; plan: DovetailLayout } = $props();
  const regions = $derived([...data.layout.regions].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x));
  const span = $derived(Math.max(data.layout.width, data.layout.height));
  const name = (id: string) => `Shell ${regions.findIndex((r) => r.id === id) + 1}`;
</script>

<details class="jointLayout">
  <summary>
    Dovetail positions · {plan.contacts.filter((c) => c.available).length}
    {plan.geometryApplied ? 'applied' : 'planned'}
  </summary>
  <div class="body">
    <div>
      <HelpRow>
        <strong>Front contact map · {plan.geometryApplied ? 'generated joints' : 'placement only'}</strong>
        <HelpTip label="About dovetail positions">
          Front view uses X/Z; Z is measured upward from the bottom. Each touching pair gets one matching male/female
          rail centred on their actual overlap. A large shell can have several connections on one face when it touches
          several smaller shells. Male: top/right; female: bottom/left. The current Shelf profile and socket clearance
          are preserved, with at least 1 mm backing. The rails run from 10 mm behind the front to the back. These
          contacts use symmetric end reserves, so the centre maximises clearance at both ends. A contact shorter than
          the required profile and reserves has no valid position within those reserves. The markers locate the
          generated pairs. Use Shell view and hide drawers to inspect the male rails and female sockets separately.
          Assemble female shells first, then slide their males in from the rear; the original front stops remain intact.
        </HelpTip>
      </HelpRow>
      <svg
        viewBox={`-3 -3 ${data.layout.width + 6} ${data.layout.height + 6}`}
        role="img"
        aria-label="Dovetail contact position map"
      >
        {#each regions as region, index (region.id)}
          <rect class:empty={data.emptyShellIds?.includes(region.id)} {...region.rect}>
            <title>{data.emptyShellIds?.includes(region.id) ? 'Empty space' : 'Shell'} {index + 1}</title>
          </rect>
          <text
            x={region.rect.x + region.rect.width / 2}
            y={region.rect.y + region.rect.height / 2}
            font-size={span / 12}
            text-anchor="middle"
          >
            {data.emptyShellIds?.includes(region.id) ? '–' : index + 1}
          </text>
        {/each}
        {#each plan.contacts as contact}
          <circle class:unavailable={!contact.available} cx={contact.x} cy={contact.y} r={span / 70}>
            <title>
              {name(contact.maleId)} male → {name(contact.femaleId)} female · {contact.reason ??
                'Centred on shared contact'}
            </title>
          </circle>
        {/each}
      </svg>
    </div>
    <div class="pairs">
      <ul aria-label="Dovetail contact pairs">
        {#each plan.contacts as contact}
          <li>
            {name(contact.maleId)} male → {name(contact.femaleId)} female · {contact.axis === 'x'
              ? 'side'
              : 'top/bottom'} ·
            {contact.available ? `x ${contact.x.toFixed(1)}, z ${contact.z.toFixed(1)} mm` : contact.reason}
          </li>
        {/each}
        {#if !plan.contacts.length}<li>No shared faces.</li>{/if}
      </ul>
      {#if plan.assemblyOrder?.length}<div aria-label="Rear insertion order">
          <strong>Rear insertion order</strong>
          <div>{plan.assemblyOrder.map(name).join(' → ')}</div>
        </div>{/if}
    </div>
  </div>
</details>

<style>
  rect.empty {
    fill: none;
    stroke-dasharray: 3 2;
  }
  .jointLayout {
    border-block: var(--borderThin);
    flex: 0 0 auto;
  }
  summary {
    display: flex;
    align-items: center;
    gap: var(--ui-gap, var(--size-2));
    padding: var(--ui-space, var(--size-4));
    cursor: pointer;
    list-style: none;
  }
  summary::before {
    content: '▸';
  }
  .jointLayout[open] > summary::before {
    content: '▾';
  }
  .body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--ui-space, var(--size-4));
    padding: var(--ui-space, var(--size-4));
    max-height: 18rem;
    overflow: auto;
  }
  svg {
    display: block;
    width: 100%;
    height: 12rem;
    margin-block: var(--ui-gap, var(--size-2));
  }
  rect {
    fill: var(--contrastLow);
    stroke: var(--fgMuted);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  text {
    fill: var(--fg);
  }
  circle {
    fill: var(--ui-accent, var(--fgPrimary));
    stroke: var(--fg);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  circle.unavailable {
    fill: var(--fgMuted);
  }
  ul {
    margin: 0;
    padding-inline-start: var(--ui-space, var(--size-4));
  }
  .pairs {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space, var(--size-4));
  }
  @media (max-width: 700px) {
    .body {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
