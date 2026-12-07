<script lang="ts">
  import { T } from '@threlte/core';
  import * as THREE from 'three';
  import { COUNTER_MATERIAL, SLEEVE_MATERIAL, INNER_CARD_MATERIAL } from '$lib/three/materials';

  interface Props {
    // Shape type
    shape: 'square' | 'rectangle' | 'roundedRectangle' | 'circle' | 'hex' | 'triangle';
    cornerRadius?: number;
    // Position
    posX: number;
    posY: number;
    posZ: number;
    // Dimensions
    width: number;
    length: number;
    thickness: number;
    // Appearance
    color: string;
    // Shape-specific
    hexPointyTop?: boolean;
    triangleGeometry?: THREE.BufferGeometry | null;
    // Orientation for edge-loaded
    isEdgeLoaded?: boolean;
    edgeOrientation?: 'lengthwise' | 'crosswise';
    standingHeight?: number;
    edgeTiltAngle?: number;
    // Top-loaded specific
    slopeAngle?: number;
    rowAssignment?: 'front' | 'back';
    // Sleeved card support
    isSleevedCard?: boolean;
    innerWidth?: number;
    innerLength?: number;
    sleeveColor?: string;
    innerCardColor?: string;
  }

  let {
    shape,
    cornerRadius,
    posX,
    posY,
    posZ,
    width,
    length,
    thickness,
    color,
    hexPointyTop = false,
    triangleGeometry,
    isEdgeLoaded = false,
    edgeOrientation = 'lengthwise',
    standingHeight,
    edgeTiltAngle = 0,
    slopeAngle = 0,
    rowAssignment,
    isSleevedCard = false,
    innerWidth,
    innerLength,
    sleeveColor,
    innerCardColor
  }: Props = $props();

  // Calculate effective standing height for edge-loaded counters
  const effectiveHeight = $derived(standingHeight ?? width);
  const previewEdgeTilt = $derived(-edgeTiltAngle);
  const roundedGeometry = $derived.by(() => {
    if (shape !== 'roundedRectangle') return null;
    const w = isEdgeLoaded ? length : width;
    const h = isEdgeLoaded ? effectiveHeight : length;
    const r = Math.max(0, Math.min(cornerRadius ?? Math.min(w, h) / 2, Math.min(w, h) / 2));
    const outline = new THREE.Shape();
    outline.moveTo(-w / 2 + r, -h / 2);
    outline.lineTo(w / 2 - r, -h / 2);
    if (r > 0) outline.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false);
    outline.lineTo(w / 2, h / 2 - r);
    if (r > 0) outline.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false);
    outline.lineTo(-w / 2 + r, h / 2);
    if (r > 0) outline.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false);
    outline.lineTo(-w / 2, -h / 2 + r);
    if (r > 0) outline.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
    const geometry = new THREE.ExtrudeGeometry(outline, { depth: thickness, bevelEnabled: false, curveSegments: 16 });
    geometry.translate(0, 0, -thickness / 2);
    return geometry;
  });
  $effect(() => {
    const geometry = roundedGeometry;
    return () => geometry?.dispose();
  });
</script>

{#if roundedGeometry}
  <T.Mesh
    geometry={roundedGeometry}
    position.x={posX}
    position.y={posY}
    position.z={posZ}
    rotation.x={isEdgeLoaded ? previewEdgeTilt : -Math.PI / 2 + slopeAngle}
    rotation.y={isEdgeLoaded && edgeOrientation === 'lengthwise' ? Math.PI / 2 : 0}
  >
    <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
  </T.Mesh>
{:else if isEdgeLoaded}
  <!-- Edge-loaded counter (standing up) -->
  {#if edgeOrientation === 'lengthwise'}
    {#if shape === 'square' || shape === 'rectangle'}
      <T.Mesh position.x={posX} position.y={posY} position.z={posZ} rotation.x={previewEdgeTilt}>
        <T.BoxGeometry args={[thickness, effectiveHeight, length]} />
        <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
      </T.Mesh>
    {:else if shape === 'circle'}
      <T.Mesh position.x={posX} position.y={posY} position.z={posZ} rotation.z={Math.PI / 2}>
        <T.CylinderGeometry args={[width / 2, width / 2, thickness, 32]} />
        <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
      </T.Mesh>
    {:else if shape === 'hex'}
      <T.Mesh
        position.x={posX}
        position.y={posY}
        position.z={posZ}
        rotation.z={Math.PI / 2}
        rotation.x={hexPointyTop ? 0 : Math.PI / 6}
      >
        <T.CylinderGeometry args={[width / 2, width / 2, thickness, 6]} />
        <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
      </T.Mesh>
    {:else if shape === 'triangle' && triangleGeometry}
      <T.Mesh
        geometry={triangleGeometry}
        position.x={posX}
        position.y={posY}
        position.z={posZ}
        rotation.y={Math.PI / 2}
        rotation.x={Math.PI}
      >
        <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
      </T.Mesh>
    {/if}
  {:else}
    <!-- crosswise orientation -->
    {#if shape === 'square' || shape === 'rectangle'}
      <T.Mesh position.x={posX} position.y={posY} position.z={posZ} rotation.x={previewEdgeTilt}>
        <T.BoxGeometry args={[length, effectiveHeight, thickness]} />
        <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
      </T.Mesh>
    {:else if shape === 'circle'}
      <T.Mesh position.x={posX} position.y={posY} position.z={posZ} rotation.x={Math.PI / 2 + previewEdgeTilt}>
        <T.CylinderGeometry args={[width / 2, width / 2, thickness, 32]} />
        <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
      </T.Mesh>
    {:else if shape === 'hex'}
      <T.Mesh
        position.x={posX}
        position.y={posY}
        position.z={posZ}
        rotation.x={Math.PI / 2 + previewEdgeTilt}
        rotation.y={hexPointyTop ? 0 : Math.PI / 6}
      >
        <T.CylinderGeometry args={[width / 2, width / 2, thickness, 6]} />
        <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
      </T.Mesh>
    {:else if shape === 'triangle' && triangleGeometry}
      <T.Mesh
        geometry={triangleGeometry}
        position.x={posX}
        position.y={posY}
        position.z={posZ}
        rotation.x={Math.PI + previewEdgeTilt}
      >
        <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
      </T.Mesh>
    {/if}
  {/if}
{:else}
  <!-- Top-loaded counter (laying flat) -->
  {#if shape === 'square' || shape === 'rectangle'}
    {#if isSleevedCard && innerWidth && innerLength}
      <!-- Sleeved card: transparent sleeve with inner card -->
      <T.Mesh position.x={posX} position.y={posY} position.z={posZ} rotation.x={slopeAngle}>
        <T.BoxGeometry args={[width, thickness, length]} />
        <T.MeshStandardMaterial
          color={sleeveColor}
          transparent={SLEEVE_MATERIAL.transparent}
          opacity={SLEEVE_MATERIAL.opacity}
          roughness={SLEEVE_MATERIAL.roughness}
          metalness={SLEEVE_MATERIAL.metalness}
        />
      </T.Mesh>
      <T.Mesh position.x={posX} position.y={posY} position.z={posZ} rotation.x={slopeAngle}>
        <T.BoxGeometry args={[innerWidth, thickness * 0.6, innerLength]} />
        <T.MeshStandardMaterial
          color={innerCardColor}
          roughness={INNER_CARD_MATERIAL.roughness}
          metalness={INNER_CARD_MATERIAL.metalness}
        />
      </T.Mesh>
    {:else}
      <T.Mesh position.x={posX} position.y={posY} position.z={posZ} rotation.x={slopeAngle}>
        <T.BoxGeometry args={[width, thickness, length]} />
        <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
      </T.Mesh>
    {/if}
  {:else if shape === 'circle'}
    <T.Mesh position.x={posX} position.y={posY} position.z={posZ}>
      <T.CylinderGeometry args={[width / 2, width / 2, thickness, 32]} />
      <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
    </T.Mesh>
  {:else if shape === 'hex'}
    <T.Mesh position.x={posX} position.y={posY} position.z={posZ} rotation.y={hexPointyTop ? 0 : Math.PI / 6}>
      <T.CylinderGeometry args={[width / 2, width / 2, thickness, 6]} />
      <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
    </T.Mesh>
  {:else if shape === 'triangle' && triangleGeometry}
    {@const isBackRow = rowAssignment === 'back'}
    <T.Mesh
      geometry={triangleGeometry}
      position.x={posX}
      position.y={posY}
      position.z={posZ}
      rotation.x={-Math.PI / 2}
      rotation.y={Math.PI}
      rotation.z={isBackRow ? Math.PI : 0}
    >
      <T.MeshStandardMaterial {color} roughness={COUNTER_MATERIAL.roughness} metalness={COUNTER_MATERIAL.metalness} />
    </T.Mesh>
  {/if}
{/if}
