import type { CounterTrayParams, TopLoadedStackDef } from '$lib/models/counterTray';
import { calculateLayerHeight } from '$lib/models/layer';
import type { CounterShape, Project } from '$lib/types/project';
import { getCounterRequiredDimensions } from './counterTrayBounds';
import { getProjectCardSizes } from './projectCards';

/** Only permit deletion/decrement of existing stacks, with all other settings unchanged. */
export function isCounterContentReduction(previous: CounterTrayParams, next: CounterTrayParams): boolean {
  const { topLoadedStacks: oldTop, edgeLoadedStacks: oldEdge, ...oldSettings } = previous;
  const { topLoadedStacks: newTop, edgeLoadedStacks: newEdge, ...newSettings } = next;
  if (JSON.stringify(oldSettings) !== JSON.stringify(newSettings)) return false;
  const subset = (before: readonly (readonly unknown[])[], after: readonly (readonly unknown[])[]) => {
    let index = 0;
    for (const stack of after) {
      if (!Number.isSafeInteger(stack[1]) || (stack[1] as number) < 1) return false;
      const signature = (s: readonly unknown[]) => JSON.stringify([s[0], ...s.slice(2)]);
      while (index < before.length &&
        (signature(before[index]) !== signature(stack) || (before[index][1] as number) < (stack[1] as number))) index++;
      if (index === before.length) return false;
      index++;
    }
    return true;
  };
  return subset(oldTop, newTop) && subset(oldEdge, newEdge) &&
    [...oldTop, ...oldEdge].reduce((n, s) => n + s[1], 0) >
    [...newTop, ...newEdge].reduce((n, s) => n + s[1], 0);
}

/** A partial cleanup must remain possible even if the remaining content still exceeds limits. */
export function fitCounterEdit(project: Project, trayId: string, previous: CounterTrayParams, next: CounterTrayParams) {
  if (isCounterContentReduction(previous, next)) return { params: next, message: '' };
  return fitCounterStacksToProject(project, trayId, next);
}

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

import { fitCounterTraySpace } from './counterTraySpace';

/** Only explicit edits opt in; saved pieces are never rearranged on opening. */
export function fitCounterStacksToProject(project: Project, trayId: string, params: CounterTrayParams) {
  const maximum = project.globalSettings?.gameContainerHeight;
  const fixedHeight = params.trayHeightOverride && params.trayHeightOverride > 0 ? params.trayHeightOverride : Infinity;
  const layer = project.layers.find((l) => l.looseTrays.some((t) => t.id === trayId && t.type === 'counter'));
  const cardSizes = getProjectCardSizes(project);
  const otherLayersHeight = layer
    ? project.layers
        .filter((l) => l.id !== layer.id)
        .reduce((sum, l) => sum + calculateLayerHeight(l, { cardSizes, counterShapes: project.counterShapes }), 0)
    : 0;
  const boardHeight = Math.max(0, ...(layer?.boards ?? []).map((b) => b.height));
  const projectHeight =
    layer && maximum != null && Number.isFinite(maximum) ? maximum - otherLayersHeight - boardHeight : Infinity;
  if (Number.isFinite(fixedHeight) && fixedHeight > projectHeight + 1e-6)
    throw new Error(`The fixed tray height exceeds the available project height (${projectHeight.toFixed(2)} mm).`);
  const availableHeight = Math.min(fixedHeight, projectHeight);
  let nextParams = params;
  let message = '';
  if (getCounterRequiredDimensions(params, project.counterShapes).height > availableHeight + 1e-6) {
    const result = splitCounterStacks(params, project.counterShapes, availableHeight);
    nextParams = result.params;
    if (result.splitCount)
      message = `${result.splitCount} token stack(s) divided into ${result.resultingStacks} balanced stacks to fit the available height (${availableHeight.toFixed(1)} mm). All quantities preserved.`;
  }
  let space: ReturnType<typeof fitCounterTraySpace>;
  try {
    space = fitCounterTraySpace(project, trayId, nextParams);
  } catch (error) {
    if (!message) throw error;
    const reason = error instanceof Error ? error.message : 'Token tray does not fit.';
    throw new Error(`${message} ${reason} Increase the project height, reduce other layers' height, or split the content into another tray.`);
  }
  return { ...space, message: [message, space.message].filter(Boolean).join(' ') };
}
