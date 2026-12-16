<script lang="ts">
  import { onDestroy } from 'svelte';
  import { T } from '@threlte/core';
  import { OrbitControls } from '@threlte/extras';
  import type { TubePreviewMesh } from '$lib/models/gameMatTube/previewMesh';
  import { tubePreviewGeometry } from '$lib/utils/tubePreviewGeometry';
  import { gameMatTubePrintPose, layoutGameMatTubePrint, planGameMatTube, type GameMatTube, type GameMatTubeView } from '$lib/models/gameMatTube';
  import PrintBed from '../PrintBed.svelte';
  import SceneLighting from './SceneLighting.svelte';
  let { parts, params, view, selected, plate = 0, assembledLabel, labelText, assembledText }: { parts: TubePreviewMesh[]; params: GameMatTube; view: GameMatTubeView; selected: number; plate?: number; assembledLabel?: TubePreviewMesh; labelText?: TubePreviewMesh; assembledText?: TubePreviewMesh } = $props();
  const plan = $derived(planGameMatTube(params));
  const meshCache = new Map<TubePreviewMesh, ReturnType<typeof tubePreviewGeometry>>();
  const geometries = $derived(parts.map(solid => {
    let geometry = meshCache.get(solid);
    if (!geometry) { geometry = tubePreviewGeometry(solid); meshCache.set(solid, geometry); }
    return geometry;
  }));
  $effect(() => {
    const used = new Set(parts);
    for (const [solid, geometry] of meshCache) if (!used.has(solid)) { geometry.dispose(); meshCache.delete(solid); }
  });
  onDestroy(() => { for (const geometry of meshCache.values()) geometry.dispose(); meshCache.clear(); });
  const originalLabelGeometry = $derived(assembledLabel ? tubePreviewGeometry(assembledLabel) : null);
  $effect(() => { const geometry = originalLabelGeometry; return () => geometry?.dispose(); });
  const textGeometry = $derived(labelText ? tubePreviewGeometry(labelText) : null);
  const assembledTextGeometry = $derived(assembledText ? tubePreviewGeometry(assembledText) : null);
  $effect(() => { const geometry = textGeometry; return () => geometry?.dispose(); });
  $effect(() => { const geometry = assembledTextGeometry; return () => geometry?.dispose(); });
  const placements = $derived(layoutGameMatTubePrint(params));
  const assembled = $derived(view === 'assembled');
  const onBed = $derived(view === 'print-bed');
  const selectedLabel = $derived(plan.parts[selected]?.kind === 'label');
  const extent = $derived(assembled ? Math.max(plan.length, plan.outerDiameter * 3) : onBed ? Math.max(params.bedWidth, params.bedDepth, plan.height * 1.5) : selectedLabel && plan.label ? Math.max(plan.label.tagLength, plan.label.width) * 1.3 : Math.max(plan.height, plan.outerDiameter * 3));
  const target: [number, number, number] = $derived([0, onBed ? plan.height / 2 : 0, 0]);
</script>

<T.PerspectiveCamera makeDefault position={[extent * 1.2, extent * 0.9 + target[1], extent * 1.4]} fov={35} near={0.1} far={extent * 10}>
  <OrbitControls {target} />
</T.PerspectiveCamera>
<SceneLighting />
{#if onBed}
  <PrintBed width={params.bedWidth} depth={params.bedDepth} title={`Plate ${plate + 1} / ${placements.length}`} />
{/if}
{#each geometries as geometry, index}
  {@const placement = placements[plate]?.find(part => part.index === index)}
  {@const isLabel = plan.parts[index].kind === 'label'}
  {@const pose = view === 'section' && isLabel && params.version === 4 && params.labelText?.trim()
    ? { z: plan.parts[index].height, rotationX: Math.PI }
    : gameMatTubePrintPose(index, plan.count, plan.parts[index].height)}
  {#if assembled || (onBed ? placement : index === selected)}
    <T.Group rotation={[-Math.PI / 2, 0, 0]} position={onBed ? [placement!.x, 0, -placement!.y] : [0, assembled ? -plan.length / 2 : isLabel ? 0 : -plan.height / 2, 0]}>
      {#if assembled && isLabel && plan.label}
        {#if originalLabelGeometry}
          <T.Mesh geometry={originalLabelGeometry} position={[0, 0, plan.parts[plan.count - 1].assembledZ]}><T.MeshStandardMaterial color={params.labelColor ?? '#f0e2ba'} roughness={0.65} /></T.Mesh>
          {#if assembledTextGeometry}<T.Mesh geometry={assembledTextGeometry} position={[0, 0, plan.parts[plan.count - 1].assembledZ]}><T.MeshStandardMaterial color={params.labelTextColor ?? '#202020'} roughness={0.65} /></T.Mesh>{/if}
        {:else}
          <T.Group position={[plan.label.floorX + plan.label.thickness + plan.label.clearance, 0, plan.parts[plan.count - 1].assembledZ + plan.label.z0 + plan.label.tagLength / 2]} rotation.z={-Math.PI / 2}>
            <T.Mesh {geometry} rotation.x={Math.PI / 2}><T.MeshStandardMaterial color="#f0e2ba" roughness={0.65} /></T.Mesh>
          </T.Group>
        {/if}
      {:else}
        <T.Group position={[0, 0, assembled ? plan.parts[index].assembledZ : pose.z]} rotation.z={assembled ? 0 : view === 'section' && isLabel && params.labelText?.trim() ? Math.PI : (onBed ? placement : placements.flat().find(part => part.index === index))?.rotationZ ?? 0}>
          <T.Mesh {geometry} rotation={[assembled ? 0 : pose.rotationX, 0, 0]}>
            <T.MeshStandardMaterial color={isLabel ? params.labelColor ?? '#f0e2ba' : index % 2 ? '#cf9d63' : '#679bc2'} roughness={0.65} />
          </T.Mesh>
          {#if isLabel && textGeometry}<T.Mesh geometry={textGeometry} rotation={[assembled ? 0 : pose.rotationX, 0, 0]}><T.MeshStandardMaterial color={params.labelTextColor ?? '#202020'} roughness={0.65} /></T.Mesh>{/if}
        </T.Group>
      {/if}
    </T.Group>
  {/if}
{/each}
