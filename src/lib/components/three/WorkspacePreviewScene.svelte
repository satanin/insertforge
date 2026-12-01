<script lang="ts">
  import { T } from '@threlte/core';
  import type { ProjectType } from '$lib/types/project';
  import { DEFAULT_CARD_SIZES } from '$lib/stores/project.svelte';
  import { DEFAULT_CARD_SIZE_IDS } from '$lib/models/counterTray';
  import { KALLAX_MODULAR_DRAWER_WALL, KALLAX_MODULAR_EXTRA_CAVITY_HEIGHT, KALLAX_MODULAR_EXTRA_CAVITY_WIDTH, KALLAX_MODULAR_TESTED_OPENING_HEIGHT, KALLAX_REFERENCE } from '$lib/models/shelfReference';
  import { createShelfOpeningBuilder } from '$lib/models/shelfOpeningGeometry';
  import { defaultShelfDrawerParams, type ShelfDrawerModule } from '$lib/models/shelfStorage';
  import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';
  import SceneLighting from './SceneLighting.svelte';

  let { type }: { type: ProjectType } = $props();
  const shelfGeometry = $derived.by(() => {
    if (type !== 'shelf-storage') return null;
    const modules: ShelfDrawerModule[] = Array.from({ length: 11 }, (_, index) => {
      const wide = index === 10;
      return {
        type: 'card-drawer',
        id: `sample-${index}`,
        name: `Drawer ${index + 1}`,
        params: {
          ...defaultShelfDrawerParams,
          cardSizeId: DEFAULT_CARD_SIZE_IDS.standard,
          sleeve: 'premium',
          shellThickness: 3.6,
          roofThickness: 3.6,
          socketWebThickness: 1,
          drawerWall: KALLAX_MODULAR_DRAWER_WALL,
          extraCavityWidth: KALLAX_MODULAR_EXTRA_CAVITY_WIDTH,
          extraCavityHeight: KALLAX_MODULAR_EXTRA_CAVITY_HEIGHT,
          bottomTracks: false,
          headroom: 1,
          handleClearance: 0.12,
          handleRetention: true,
          columns: wide ? 2 : 1,
          centerDivider: wide,
          wideHandle: wide,
          drawerColor: '#679bc2',
          shellColor: '#405b70',
          handleColor: '#d69c5c'
        }
      };
    });
    const solid = createShelfOpeningBuilder()(modules, DEFAULT_CARD_SIZES, undefined, 'front', false, undefined,
      { moduleId: 'sample-5', fraction: 0.32 });
    const { width, depth } = KALLAX_REFERENCE;
    return jscadToBufferGeometry(solid).translate(-width / 2, -depth / 2, -KALLAX_MODULAR_TESTED_OPENING_HEIGHT / 2).rotateX(-Math.PI / 2);
  });
  $effect(() => {
    const geometry = shelfGeometry;
    return () => geometry?.dispose();
  });
</script>

{#snippet block(size: [number, number, number], position: [number, number, number], color: string)}
  <T.Mesh {position}>
    <T.BoxGeometry args={size} />
    <T.MeshStandardMaterial {color} roughness={0.75} />
  </T.Mesh>
{/snippet}

{#snippet tray(width: number, depth: number, height: number, color: string)}
  {@render block([width, 3, depth], [0, 0, 0], color)}
  {#each [-1, 1] as side}
    {@render block([width, height, 2], [0, height / 2, side * (depth / 2 - 1)], color)}
    {@render block([2, height, depth - 4], [side * (width / 2 - 1), height / 2, 0], color)}
  {/each}
{/snippet}

{#snippet disc(radius: number, depth: number, position: [number, number, number], color: string)}
  <T.Mesh {position}>
    <T.CylinderGeometry args={[radius, radius, depth, 24]} />
    <T.MeshStandardMaterial {color} roughness={0.7} />
  </T.Mesh>
{/snippet}

<T.PerspectiveCamera makeDefault position={type === 'insert' ? [78, 162, 250] : [480, 340, 1120]} fov={30} oncreate={camera => camera.lookAt(0, 0, 0)} />
<SceneLighting preset="default" />

{#if type === 'insert'}
  <T.Group position={[-30, -22, 8]}>
    {@render tray(107, 89, 15, '#405668')}
    <T.Group position={[-24, 4, 0]}>
      {@render tray(51, 82, 9, '#679bc2')}
      {#each [-18, 19] as z}
        {@render block([40, 4, 30], [0, 4, z], '#f2e7cb')}
        {@render block([39, 3, 29], [0, 7, z], '#d9ac64')}
      {/each}
    </T.Group>
    <T.Group position={[25, 4, 0]}>
      {@render tray(43, 82, 9, '#648d81')}
      {@render block([41, 9, 2], [0, 5, 0], '#648d81')}
      {#each [-10, 10] as x}
        {#each [11, 25] as z}
          {@render disc(6, 4, [x, 5, z], '#e1ad61')}
        {/each}
      {/each}
      {#each [-10, 9] as x}
        {@render block([10, 10, 10], [x, 6, -19], '#da9576')}
      {/each}
    </T.Group>
  </T.Group>
  <T.Group position={[49, 15, -12]}>
    {@render tray(65, 53, 14, '#ae7659')}
    {#each [-20, 0, 20] as x}
      {@render disc(8, 2.5, [x, 3, 0], '#5e766f')}
      {@render disc(3, 11, [x, 9, 0], '#e5c199')}
      {@render disc(4, 4, [x, 16, 0], '#e5c199')}
    {/each}
  </T.Group>
  <T.Group position={[-35, 29, -35]}>
    {@render block([85, 3, 37], [0, 0, 0], '#a39379')}
    {@render block([82, 1, 34], [0, 2, 0], '#cfb993')}
    {#each [-24, -8, 8, 24] as x}
      {@render block([11, 1, 21], [x, 2.8, 0], '#829390')}
    {/each}
  </T.Group>
{:else if shelfGeometry}
  <T.Mesh geometry={shelfGeometry}>
    <T.MeshStandardMaterial vertexColors roughness={0.75} />
  </T.Mesh>
{/if}
