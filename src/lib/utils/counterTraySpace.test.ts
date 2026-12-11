import { createCounterTray, defaultParams, getCounterPositions } from '$lib/models/counterTray';
import type { CounterTray, Project } from '$lib/types/project';
import jscad from '@jscad/modeling';
import { describe, expect, it } from 'vitest';
import { fitCounterStacksToProject } from './counterStackHeight';
import { applyCounterSpacePlacement } from './counterTraySpace';

function fixture(manual: boolean, placed = true): Project {
  const blocker: CounterTray = {
    id: 'blocker',
    name: 'Existing',
    type: 'counter',
    color: '#000',
    rotationOverride: 0,
    params: {
      ...defaultParams,
      topLoadedStacks: [],
      edgeLoadedStacks: [],
      trayWidthOverride: 300,
      trayDepthOverride: 70,
      trayHeightOverride: 10
    }
  };
  const target: CounterTray = {
    id: 'target',
    name: 'Tokens',
    type: 'counter',
    color: '#000',
    rotationOverride: 0,
    params: { ...defaultParams, topLoadedStacks: [['token', 30, 'Health']], edgeLoadedStacks: [] }
  };
  return {
    schemaVersion: 3,
    appVersion: 'test',
    name: 'Space',
    selectedLayerId: 'layer',
    selectedBoxId: null,
    selectedTrayId: 'target',
    counterShapes: [{ id: 'token', name: 'Token', baseShape: 'circle', width: 20, length: 20, thickness: 2 }],
    cardSizes: [],
    globalSettings: { gameContainerWidth: 300, gameContainerDepth: 100, gameContainerHeight: 13 },
    layers: [
      {
        id: 'layer',
        name: 'Layer',
        boxes: [],
        boards: [],
        layeredBoxes: [],
        looseTrays: [blocker, target],
        ...(manual
          ? {
              manualLayout: {
                boxes: [],
                looseTrays: [
                  { trayId: 'blocker', x: 0, y: 0, rotation: 0 },
                  ...(placed ? [{ trayId: 'target', x: 0, y: 72, rotation: 0 as const }] : [])
                ]
              }
            }
          : {})
      }
    ]
  };
}
const target = (project: Project) => project.layers[0].looseTrays.find((t) => t.id === 'target') as CounterTray;

describe('counter tray layer space', () => {
  it.each([false, true])('tries one row after height splitting when two rows do not fit (manual=%s)', (manual) => {
    const project = fixture(manual);
    const before = JSON.stringify(project);
    const fit = fitCounterStacksToProject(project, 'target', target(project).params);
    expect(fit.warning).not.toBe(true);
    expect(fit.params.topLoadedStacks.map((s) => s[1])).toEqual([5, 5, 5, 5, 5, 5]);
    expect(getCounterPositions(fit.params, project.counterShapes).every((s) => s.rowAssignment === 'front')).toBe(true);
    expect(fit.params.trayDepthOverride).toBeUndefined();
    expect(fit.params.trayWidthOverride).toBe(0);
    expect(fit.message).toContain('rows rearranged');
    expect(JSON.stringify(project)).toBe(before);
    const body = createCounterTray(fit.params, project.counterShapes, undefined, undefined, undefined, false);
    const [min, max] = jscad.measurements.measureBoundingBox(body);
    expect(max[1] - min[1]).toBeCloseTo(24.6);
  });
  it('also searches row layouts when no height split is needed', () => {
    const project = fixture(true);
    const params = {
      ...target(project).params,
      topLoadedStacks: Array.from({ length: 6 }, () => ['token', 5] as [string, number])
    };
    const fit = fitCounterStacksToProject(project, 'target', params);
    expect(fit.warning).not.toBe(true);
    expect(fit.params.topRowSplit).toBe(6);
  });
  it('finds a free position for an unplaced tray without moving existing manual pieces', () => {
    const project = fixture(true, false);
    const blocker = { ...project.layers[0].manualLayout!.looseTrays[0] };
    const fit = fitCounterStacksToProject(project, 'target', target(project).params);
    expect(fit.warning).not.toBe(true);
    expect(fit.manualPlacement).toMatchObject({ trayId: 'target', x: 0, y: 72 });
    applyCounterSpacePlacement(project, 'target', fit);
    expect(project.layers[0].manualLayout!.looseTrays[0]).toEqual(blocker);
    expect(project.layers[0].manualLayout!.looseTrays).toHaveLength(2);
  });
  it('keeps content with a warning and an outside position when the manual layer has no free space', () => {
    const project = fixture(true, false);
    const blocker = project.layers[0].looseTrays[0] as CounterTray;
    blocker.params.trayDepthOverride = 90;
    const fit = fitCounterStacksToProject(project, 'target', target(project).params);
    expect(fit.warning).toBe(true);
    expect(fit.message).toContain('Layer space warning:');
    expect(fit.params.topLoadedStacks.reduce((sum, s) => sum + s[1], 0)).toBe(30);
    expect(fit.manualPlacement!.x).toBeGreaterThan(300);
  });
  it('warns about the layer while preserving a fixed exterior, but rejects content exceeding that exterior', () => {
    const project = fixture(true);
    const params = { ...target(project).params, trayDepthOverride: 60 };
    const fit = fitCounterStacksToProject(project, 'target', params);
    expect(fit.warning).toBe(true);
    expect(fit.params.trayDepthOverride).toBe(60);
    expect(() => fitCounterStacksToProject(project, 'target', { ...params, trayWidthOverride: 10 })).toThrow('Width:');
  });
});
