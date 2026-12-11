import { getCounterTrayDimensions } from '$lib/models/box';
import type { CounterTrayParams } from '$lib/models/counterTray';
import { arrangeLayerContents } from '$lib/models/layer';
import type { Layer, ManualLooseTrayPlacement, Project } from '$lib/types/project';
import { assertCounterTrayBounds } from './counterTrayBounds';
import { getProjectCardSizes } from './projectCards';
import { assertPrinterBed } from './printerBed';

export interface CounterSpaceFit {
  params: CounterTrayParams;
  message: string;
  warning?: boolean;
  manualPlacement?: ManualLooseTrayPlacement;
}
type Rect = { x: number; y: number; dimensions: { width: number; depth: number } };
const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.dimensions.width - 1e-6 &&
  a.x + a.dimensions.width > b.x + 1e-6 &&
  a.y < b.y + b.dimensions.depth - 1e-6 &&
  a.y + a.dimensions.depth > b.y + 1e-6;

/** Probe row layouts against the whole layer without changing exterior overrides or other pieces. */
export function fitCounterTraySpace(project: Project, trayId: string, params: CounterTrayParams): CounterSpaceFit {
  const layer = project.layers.find((l) => l.looseTrays.some((t) => t.id === trayId && t.type === 'counter'));
  if (!layer) {
    assertCounterTrayBounds(params, project.counterShapes);
    assertPrinterBed(getCounterTrayDimensions(params, project.counterShapes), project.globalSettings);
    return { params, message: '' };
  }
  const settings = project.globalSettings ?? {
    gameContainerWidth: params.gameContainerWidth,
    gameContainerDepth: params.gameContainerDepth
  };
  const options = { ...settings, cardSizes: getProjectCardSizes(project), counterShapes: project.counterShapes };
  const inside = (p: Rect) =>
    p.x >= -1e-6 &&
    p.y >= -1e-6 &&
    p.x + p.dimensions.width <= settings.gameContainerWidth + 1e-6 &&
    p.y + p.dimensions.depth <= settings.gameContainerDepth + 1e-6;
  const pieces = (layout: ReturnType<typeof arrangeLayerContents>) => [
    ...layout.boxes,
    ...layout.looseTrays,
    ...layout.boards.filter((p) => p.board.id.startsWith('layered-box-'))
  ];

  const attempt = (candidate: CounterTrayParams): ManualLooseTrayPlacement | null | false => {
    assertCounterTrayBounds(candidate, project.counterShapes);
    let candidateLayer: Layer = {
      ...layer,
      looseTrays: layer.looseTrays.map((t) =>
        t.id === trayId && t.type === 'counter' ? { ...t, params: candidate } : t
      )
    };
    let layout = arrangeLayerContents(candidateLayer, options);
    let added: ManualLooseTrayPlacement | null = null;
    if (layer.manualLayout && !layer.manualLayout.looseTrays.some((p) => p.trayId === trayId)) {
      const occupied = pieces(layout).filter((p) => !('tray' in p && p.tray.id === trayId));
      const dims = getCounterTrayDimensions(candidate, project.counterShapes);
      const tray = layer.looseTrays.find((t) => t.id === trayId)!;
      const rotations =
        tray.rotationOverride === 0 || tray.rotationOverride === 90 ? [tray.rotationOverride] : ([0, 90] as const);
      for (const rotation of rotations) {
        const dimensions = rotation ? { width: dims.depth, depth: dims.width } : dims;
        for (const x of [0, ...occupied.map((p) => p.x + p.dimensions.width + 2)]) {
          for (const y of [0, ...occupied.map((p) => p.y + p.dimensions.depth + 2)]) {
            const rect = { x, y, dimensions };
            if (inside(rect) && !occupied.some((p) => overlaps(rect, p))) {
              added = { trayId, x, y, rotation: rotation as 0 | 90 };
              break;
            }
          }
          if (added) break;
        }
        if (added) break;
      }
      if (!added) return false;
      candidateLayer = {
        ...candidateLayer,
        manualLayout: { ...layer.manualLayout, looseTrays: [...layer.manualLayout.looseTrays, added] }
      };
      layout = arrangeLayerContents(candidateLayer, options);
    }
    if (!layout.looseTrays.some((p) => p.tray.id === trayId)) return false;
    const all = pieces(layout);
    if (all.some((p) => !inside(p)) || all.some((p, i) => all.slice(i + 1).some((other) => overlaps(p, other))))
      return false;
    return added;
  };

  const count = params.topLoadedStacks.length;
  const splits = [...new Set([count, Math.ceil(count / 2), 0, ...Array.from({ length: count }, (_, i) => i)])];
  const candidates: CounterTrayParams[] = [
    params,
    { ...params, topRowSplit: undefined },
    ...splits.map((topRowSplit) => ({ ...params, topRowSplit }))
  ];
  let boundsError = '';
  let passedBounds = false;
  let firstValid: CounterTrayParams | undefined;
  for (const candidate of candidates) {
    try {
      assertCounterTrayBounds(candidate, project.counterShapes);
      assertPrinterBed(getCounterTrayDimensions(candidate, project.counterShapes), project.globalSettings);
      passedBounds = true;
      firstValid ??= candidate;
    } catch (error) {
      boundsError ||= error instanceof Error ? error.message : 'Invalid token tray size.';
      continue;
    }
    const placement = attempt(candidate);
    if (placement === false) continue;
    return {
      params: candidate,
      message:
        candidate.topRowSplit !== params.topRowSplit
          ? 'Token rows rearranged to fit the available layer space. Fixed dimensions and quantities preserved.'
          : placement
            ? 'Token tray placed in the available layer space without moving other pieces.'
            : '',
      ...(placement ? { manualPlacement: placement } : {})
    };
  }
  if (!passedBounds) throw new Error(boundsError);
  let manualPlacement: ManualLooseTrayPlacement | undefined;
  if (layer.manualLayout && !layer.manualLayout.looseTrays.some((p) => p.trayId === trayId)) {
    const layout = arrangeLayerContents(layer, options);
    manualPlacement = {
      trayId,
      x: Math.max(settings.gameContainerWidth, ...pieces(layout).map((p) => p.x + p.dimensions.width)) + 2,
      y: 0,
      rotation: 0
    };
  }
  return {
    params: firstValid!,
    warning: true,
    message:
      'Layer space warning: content was kept, but one or more pieces extend outside the layer or overlap. Move or rotate pieces, or use another layer.',
    ...(manualPlacement ? { manualPlacement } : {})
  };
}

/** Commit only after the caller has accepted the geometry transaction. */
export function applyCounterSpacePlacement(project: Project, trayId: string, fit: CounterSpaceFit) {
  if (!fit.manualPlacement) return;
  const layer = project.layers.find((l) => l.looseTrays.some((t) => t.id === trayId));
  if (layer?.manualLayout && !layer.manualLayout.looseTrays.some((p) => p.trayId === trayId))
    layer.manualLayout.looseTrays.push(fit.manualPlacement);
}
