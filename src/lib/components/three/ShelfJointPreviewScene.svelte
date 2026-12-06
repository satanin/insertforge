<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import jscad from '@jscad/modeling';
  import { Box3, Vector3, DoubleSide, type Group } from 'three';
  import { createShelfManufacturing, defaultShelfManufacturing } from '$lib/models/shelfManufacturing';
  import { defaultShelfDrawerParams } from '$lib/models/shelfStorage';
  import { DEFAULT_CARD_SIZE_IDS } from '$lib/models/counterTray';
  import { DEFAULT_CARD_SIZES } from '$lib/stores/project.svelte';
  import { jscadToBufferGeometry } from '$lib/utils/jscadToThree';
  import SceneLighting from './SceneLighting.svelte';
  let { jointStyle }: { jointStyle: 'divider-dovetail' | 'lap-keys' | 'seated-keys' } = $props();
  let rotatingGroup = $state<Group>();
  useTask(delta => {
    if (rotatingGroup) rotatingGroup.rotation.y += delta * 0.4;
  });

  // Representative geometry uses the production joints; it never edits project parameters.
  const pieces = $derived.by(() => {
    const model = createShelfManufacturing({ ...defaultShelfDrawerParams, cardSizeId: DEFAULT_CARD_SIZE_IDS.standard, depth: 380, bottomTracks: false,
      manufacturing: { ...defaultShelfManufacturing, split: true, jointStyle } }, DEFAULT_CARD_SIZES);
    const seam = model.drawerCuts[0];
    const clip = jscad.primitives.cuboid({ size: [model.resolved.drawerWidth + 4, 56, model.resolved.drawerHeight + 4],
      center: [model.resolved.drawerWidth / 2, seam, model.resolved.drawerHeight / 2] });
    const geometries = model.assembly.filter(piece => piece.owner === 'drawer').map(piece => {
      let shape = jscad.booleans.intersect(piece.geometry, clip);
      const isKey = piece.part === 'key';
      shape = jscad.transforms.translate(isKey ? [-5, 0, 8] : piece.section === 1 ? [0, 12, jointStyle === 'divider-dovetail' ? 10 : 0] : [0, -6, 0], shape);
      return { geometry: jscadToBufferGeometry(shape), color: isKey ? '#efab48' : piece.section === 0 ? '#759dbb' : '#d9a15f' };
    });
    const bounds = new Box3();
    for (const piece of geometries) { piece.geometry.computeBoundingBox(); if (piece.geometry.boundingBox) bounds.union(piece.geometry.boundingBox); }
    const center = bounds.getCenter(new Vector3());
    const size = bounds.getSize(new Vector3());
    const scale = 40 / Math.max(size.x, size.y, size.z);
    for (const piece of geometries) piece.geometry.translate(-center.x, -center.y, -center.z);
    return { geometries, scale };
  });
  $effect(() => {
    const geometries = pieces.geometries;
    return () => { for (const piece of geometries) piece.geometry.dispose(); };
  });
</script>

<T.PerspectiveCamera makeDefault position={[48, 40, 56]} fov={38} oncreate={camera => camera.lookAt(0, 0, 0)} />
<SceneLighting preset="default" />
<T.Group bind:ref={rotatingGroup}>
  <T.Group rotation.x={-Math.PI / 2} scale={pieces.scale}>
    {#each pieces.geometries as piece}
      <T.Mesh geometry={piece.geometry}><T.MeshStandardMaterial color={piece.color} roughness={0.7} side={DoubleSide} /></T.Mesh>
    {/each}
  </T.Group>
</T.Group>
