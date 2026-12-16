import { describe, expect, it } from 'vitest';
import { createNewProject, getProject, setGameMatTube, switchWorkspace } from './project.svelte';
import { exportProjectToJson, importProjectFromJson } from '$lib/utils/storage';

describe('Game Mat Tube workspace', () => {
  it('round-trips the tube and parks it independently from inserts', () => {
    createNewProject('game-mat-tube', 'My playmat');
    expect(getProject().layers).toEqual([]);
    const params = { ...getProject().gameMatTube!, matLength: 650, wall: 4.5, surfacePattern: true, labelEnabled: true };
    expect(setGameMatTube(params)).toBeNull();
    const saved = importProjectFromJson(exportProjectToJson(getProject()));
    expect(saved.projectType).toBe('game-mat-tube');
    expect(saved.gameMatTube).toEqual(params);
    expect(setGameMatTube({ ...params, bedWidth: 120, matDiameter: 150 })).toMatch(/usable bed/);
    expect(getProject().gameMatTube).toEqual(params);
    createNewProject('insert', 'Cards');
    switchWorkspace('game-mat-tube');
    expect(getProject().name).toBe('My playmat');
    expect(getProject().gameMatTube).toEqual(params);
  });
});
