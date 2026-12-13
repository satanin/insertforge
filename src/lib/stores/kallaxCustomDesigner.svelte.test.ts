import { splitRegion } from '$lib/layout/partition';
import { exportProjectToJson, importProjectFromJson } from '$lib/utils/storage';
import { describe, expect, it } from 'vitest';
import { createNewProject, getProject, initProject, setCustomDesigner, switchWorkspace } from './project.svelte';

describe('Custom Designer workspace isolation', () => {
  it('roundtrips its real project type without synthetic layers or conversion to insert', () => {
    createNewProject('kallax-custom', 'Custom shells');
    const data = getProject().customDesigner!;
    const split = splitRegion(data.layout, {
      regionId: 'shell-1',
      axis: 'x',
      gap: 0,
      firstId: 'left',
      secondId: 'right',
      separatorId: 's'
    });
    if (!split.ok) throw new Error('Split failed');
    expect(setCustomDesigner({ ...data, layout: split.layout })).toBeNull();
    const restored = importProjectFromJson(exportProjectToJson(getProject()));
    expect(restored.projectType).toBe('kallax-custom');
    expect(restored.layers).toEqual([]);
    expect(restored.globalSettings).toBeUndefined();
    expect(restored.customDesigner?.layout.regions.map((r) => r.id)).toEqual(['left', 'right']);
  });
  it('preserves insert and modular workspaces while parking edits awaiting autosave', () => {
    createNewProject('insert', 'My insert');
    const insertId = getProject().layers[0].id;
    createNewProject('shelf-storage', 'My modular');
    createNewProject('kallax-custom', 'My custom');
    expect(setCustomDesigner({ ...getProject().customDesigner!, depth: 350 })).toBeNull();
    switchWorkspace('insert');
    initProject();
    expect(getProject().name).toBe('My insert');
    expect(getProject().layers[0].id).toBe(insertId);
    switchWorkspace('shelf-storage');
    expect(getProject().name).toBe('My modular');
    switchWorkspace('kallax-custom');
    initProject();
    expect(getProject().name).toBe('My custom');
    expect(getProject().customDesigner?.depth).toBe(350);
  });
  it('rejects invalid updates/imports before replacing the current document', () => {
    createNewProject('kallax-custom');
    const before = exportProjectToJson(getProject());
    expect(setCustomDesigner({ ...getProject().customDesigner!, depth: -1 })).toBeTruthy();
    const invalid = JSON.parse(before);
    invalid.customDesigner.layout.regions[0].rect.width = -10;
    expect(() => importProjectFromJson(JSON.stringify(invalid))).toThrow();
    expect(exportProjectToJson(getProject())).toBe(before);
    createNewProject('insert');
    expect(setCustomDesigner(invalid.customDesigner)).toBe('Open Kallax Custom Designer first.');
  });
});
