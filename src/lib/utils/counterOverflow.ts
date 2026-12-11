import type { CounterTrayParams, EdgeLoadedStackDef, TopLoadedStackDef } from '$lib/models/counterTray';
import type { CounterTray, InventoryAssignment, Project } from '$lib/types/project';
import { fitCounterStacksToProject } from './counterStackHeight';
import { applyCounterSpacePlacement } from './counterTraySpace';

/** Preview a transfer on an isolated project; callers commit only after all checks pass. */
export function distributeCounterOverflow(
  project: Project,
  sourceId: string,
  desired: CounterTrayParams,
  newId: string,
  assignments?: InventoryAssignment[]
) {
  const layer = project.layers.find((l) => l.looseTrays.some((t) => t.id === sourceId && t.type === 'counter'));
  const source = layer?.looseTrays.find((t) => t.id === sourceId) as CounterTray | undefined;
  if (!layer || !source) throw new Error('Moving excess content is currently available for loose Counter Trays.');
  const overflowTop: TopLoadedStackDef[] = [];
  const overflowEdge: EdgeLoadedStackDef[] = [];
  let accepted: CounterTrayParams = { ...desired, topLoadedStacks: [], edgeLoadedStacks: [] };
  fitCounterStacksToProject(project, sourceId, accepted); // Even an empty tray must respect its limits.
  function retain(stack: TopLoadedStackDef | EdgeLoadedStackDef, edge: boolean): number {
    const attempt = (count: number) =>
      fitCounterStacksToProject(
        project,
        sourceId,
        edge
          ? {
              ...accepted,
              edgeLoadedStacks: [
                ...accepted.edgeLoadedStacks,
                [stack[0], count, stack[2], stack[3]] as EdgeLoadedStackDef
              ]
            }
          : {
              ...accepted,
              topLoadedStacks: [...accepted.topLoadedStacks, [stack[0], count, stack[2]] as TopLoadedStackDef]
            }
      ).params;
    try {
      accepted = attempt(stack[1]);
      return 0;
    } catch {
      /* Find the quantity that still fits. */
    }
    let low = 0;
    let high = stack[1] - 1;
    let best = accepted;
    while (low < high) {
      const count = Math.ceil((low + high) / 2);
      try {
        best = attempt(count);
        low = count;
      } catch {
        high = count - 1;
      }
    }
    accepted = best;
    return stack[1] - low;
  }
  for (const stack of desired.topLoadedStacks) {
    const moved = retain(stack, false);
    if (moved) overflowTop.push([stack[0], moved, stack[2]]);
  }
  for (const stack of desired.edgeLoadedStacks) {
    const moved = retain(stack, true);
    if (moved) overflowEdge.push([stack[0], moved, stack[2], stack[3]]);
  }
  if (!overflowTop.length && !overflowEdge.length)
    throw new Error('All of this content fits. Apply it to the current tray.');
  const destination: CounterTray = {
    ...source,
    id: newId,
    name: `${source.name} · overflow`,
    inventoryAssignments: [],
    params: {
      ...desired,
      trayWidthOverride: 0,
      trayDepthOverride: 0,
      trayHeightOverride: 0,
      topLoadedStacks: overflowTop,
      edgeLoadedStacks: overflowEdge
    }
  };
  source.params = accepted;
  const fittedSource = fitCounterStacksToProject(project, sourceId, source.params);
  source.params = fittedSource.params;
  applyCounterSpacePlacement(project, sourceId, fittedSource);
  layer.looseTrays.push(destination);
  const fittedDestination = fitCounterStacksToProject(project, newId, destination.params);
  destination.params = fittedDestination.params;
  applyCounterSpacePlacement(project, newId, fittedDestination);
  const content = assignments ?? source.inventoryAssignments ?? [];
  if (content.length) {
    // Each destination owns its snapshots so it can later be reapplied or split again.
    for (const assignment of content) {
      const prefix = `inventory-shape-${sourceId}-${assignment.groupId}-`;
      const remap = (id: string) => {
        if (!id.startsWith(prefix)) return id;
        const nextId = `inventory-shape-${newId}-${assignment.groupId}-${id.slice(prefix.length)}`;
        const shape = project.counterShapes.find((s) => s.id === id);
        if (!shape) throw new Error('The inventory token snapshot is missing.');
        if (!project.counterShapes.some((s) => s.id === nextId)) project.counterShapes.push({ ...shape, id: nextId });
        return nextId;
      };
      destination.params.topLoadedStacks = destination.params.topLoadedStacks.map(([id, count, label]) => [
        remap(id),
        count,
        label
      ]);
      destination.params.edgeLoadedStacks = destination.params.edgeLoadedStacks.map(
        ([id, count, orientation, label]) => [remap(id), count, orientation, label]
      );
    }
    const quantity = (params: CounterTrayParams, groupId: string, ownerId: string) =>
      [...params.topLoadedStacks, ...params.edgeLoadedStacks]
        .filter((s) => s[0].startsWith(`inventory-shape-${ownerId}-${groupId}-`))
        .reduce((sum, s) => sum + s[1], 0);
    const sourceAssignments: InventoryAssignment[] = [];
    const destinationAssignments: InventoryAssignment[] = [];
    for (const a of content) {
      const kept = quantity(source.params, a.groupId, sourceId);
      const moved = quantity(destination.params, a.groupId, newId);
      if (kept + moved !== a.quantity)
        throw new Error(
          'Manual stack quantities differ from the inventory assignments. Reapply inventory content before moving it.'
        );
      if (kept) sourceAssignments.push({ ...a, quantity: kept });
      if (moved) destinationAssignments.push({ ...a, quantity: moved });
    }
    const assigned = content.reduce((sum, a) => sum + a.quantity, 0);
    const total = [
      ...source.params.topLoadedStacks,
      ...source.params.edgeLoadedStacks,
      ...destination.params.topLoadedStacks,
      ...destination.params.edgeLoadedStacks
    ].reduce((sum, s) => sum + s[1], 0);
    if (assigned !== total)
      throw new Error(
        'Some manual stacks have no inventory assignment. Use manual configuration or reapply inventory before moving content.'
      );
    source.inventoryAssignments = sourceAssignments;
    destination.inventoryAssignments = destinationAssignments;
  }
  return { destination, message: [fittedSource.message, fittedDestination.message].filter(Boolean).join(' ') };
}
