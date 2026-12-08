import { getCounterTrayDimensions } from '$lib/models/box';
import type { CounterTrayParams, TopLoadedStackDef } from '$lib/models/counterTray';
import { arrangeLayerContents, calculateLayerHeight } from '$lib/models/layer';
import type { CounterShape, Project } from '$lib/types/project';
import { assertCounterTrayBounds, getCounterRequiredDimensions } from './counterTrayBounds';
import { getProjectCardSizes } from './projectCards';

/** Balance each overflowing stack without merging groups or changing token dimensions. */
export function splitCounterStacks(params: CounterTrayParams, shapes: CounterShape[], maxHeight: number) {
  let splitCount = 0;
  let resultingStacks = 0;
  const topLoadedStacks = params.topLoadedStacks.flatMap(([id, count, label]): TopLoadedStackDef[] => {
    const shape = shapes.find((s) => s.id === id) ?? shapes.find((s) => s.name === id);
    if (!shape) throw new Error('Cannot split this stack: its token format is missing.');
    if (!Number.isFinite(shape.thickness) || shape.thickness <= 0 || !Number.isSafeInteger(count) || count < 1)
      throw new Error('Token thickness and quantity must be positive before splitting stacks.');
    const capacity = Math.floor((maxHeight - params.floorThickness - params.rimHeight + 1e-7) / shape.thickness);
    if (capacity < 1) throw new Error('One token plus the tray floor and rim exceeds the available height.');
    if (count <= capacity) return [[id, count, label]];
    const stacks = Math.ceil(count / capacity);
    const base = Math.floor(count / stacks);
    const remainder = count % stacks;
    splitCount++;
    resultingStacks += stacks;
    return Array.from({ length: stacks }, (_, index) => [id, base + (index < remainder ? 1 : 0), label]);
  });
  const nextParams = splitCount ? { ...params, topLoadedStacks } : params;
  if (getCounterRequiredDimensions(nextParams, shapes).height > maxHeight + 1e-6)
    throw new Error(
      'The available height is too small for these tokens. Edge-loaded tokens cannot be shortened by splitting their quantity.'
    );
  return { params: nextParams, splitCount, resultingStacks };
}

/** Only explicit edits to loose counter trays opt in; saved pieces are never migrated. */
export function fitCounterStacksToProject(project: Project, trayId: string, params: CounterTrayParams) {
  const maximum = project.globalSettings?.gameContainerHeight;
  const fixedHeight = params.trayHeightOverride && params.trayHeightOverride > 0 ? params.trayHeightOverride : Infinity;
  const layer = project.layers.find((l) => l.looseTrays.some((t) => t.id === trayId && t.type === 'counter'));
  if ((maximum == null || !Number.isFinite(maximum) || !layer) && fixedHeight === Infinity) {
    assertCounterTrayBounds(params, project.counterShapes);
    return { params, message: '' };
  }
  const cardSizes = getProjectCardSizes(project);
  const otherLayersHeight = project.layers
    .filter((l) => layer && l.id !== layer.id)
    .reduce((sum, l) => sum + calculateLayerHeight(l, { cardSizes, counterShapes: project.counterShapes }), 0);
  // Match the project's height calculation: boards reserve space below layer contents.
  const boardHeight = Math.max(0, ...(layer?.boards ?? []).map((b) => b.height));
  const projectHeight = layer && maximum != null ? maximum - otherLayersHeight - boardHeight : Infinity;
  if (Number.isFinite(fixedHeight) && fixedHeight > projectHeight + 1e-6)
    throw new Error(`The fixed tray height exceeds the available project height (${projectHeight.toFixed(2)} mm).`);
  const availableHeight = Math.min(fixedHeight, projectHeight);
  if (getCounterRequiredDimensions(params, project.counterShapes).height <= availableHeight + 1e-6) {
    assertCounterTrayBounds(params, project.counterShapes);
    return { params, message: '' };
  }
  const result = splitCounterStacks(params, project.counterShapes, availableHeight);
  assertCounterTrayBounds(result.params, project.counterShapes);
  if (!result.splitCount) return { params, message: '' };
  const message = `${result.splitCount} token stack(s) divided into ${result.resultingStacks} balanced stacks to fit the available height (${availableHeight.toFixed(1)} mm). All quantities preserved.`;
  if (!layer) return { params: result.params, message };
  if (
    params.trayWidthOverride > 0 &&
    getCounterTrayDimensions({ ...result.params, trayWidthOverride: 0 }, project.counterShapes).width >
      params.trayWidthOverride + 1e-6
  )
    throw new Error(
      'Splitting the stacks would exceed this tray’s fixed width. Increase its width or use another tray.'
    );
  const candidateLayer = {
    ...layer,
    looseTrays: layer.looseTrays.map((t) =>
      t.id === trayId && t.type === 'counter' ? { ...t, params: result.params } : t
    )
  };
  const settings = project.globalSettings ?? {
    gameContainerWidth: params.gameContainerWidth,
    gameContainerDepth: params.gameContainerDepth
  };
  const arrangement = arrangeLayerContents(candidateLayer, {
    gameContainerWidth: settings.gameContainerWidth,
    gameContainerDepth: settings.gameContainerDepth,
    cardSizes,
    counterShapes: project.counterShapes
  });
  const placement = arrangement.looseTrays.find((p) => p.tray.id === trayId);
  if (!placement) throw new Error('Cannot place the split token stacks in this layer.');
  const right = placement.x + placement.dimensions.width;
  const back = placement.y + placement.dimensions.depth;
  const others = [...arrangement.boxes, ...arrangement.looseTrays.filter((p) => p.tray.id !== trayId)];
  const overlap = others.some(
    (p) =>
      placement.x < p.x + p.dimensions.width - 1e-6 &&
      right > p.x + 1e-6 &&
      placement.y < p.y + p.dimensions.depth - 1e-6 &&
      back > p.y + 1e-6
  );
  if (
    placement.x < -1e-6 ||
    placement.y < -1e-6 ||
    right > settings.gameContainerWidth + 1e-6 ||
    back > settings.gameContainerDepth + 1e-6 ||
    overlap
  )
    throw new Error(
      'Splitting the stacks would exceed the available width/depth or overlap another piece. Use another tray or adjust the layout.'
    );
  return { params: result.params, message };
}
