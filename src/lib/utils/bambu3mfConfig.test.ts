import { expect, it } from 'vitest';
import { bambuPlateConfiguration } from './bambu3mfConfig';
import { defaultShelfManufacturing } from '$lib/models/shelfManufacturing';
import base from '$lib/data/bambu3mfDefaults.json';
import kallaxProcesses from '$lib/data/bambuKallaxProcesses.json';

it('embeds the versioned shell and drawer process while retaining the printer envelope', () => {
  const config = bambuPlateConfiguration({ ...defaultShelfManufacturing, margin: 3 }, 'shell');
  expect(config.print_settings_id).toBe('Insertforge Kallax Shell v0.1');
  expect(config.wall_loops).toBe('2');
  expect(config.sparse_infill_pattern).toBe('zig-zag');
  expect(config.sparse_infill_density).toBe('5%');
  expect(config.top_surface_speed).toEqual(['200']);
  expect(config.outer_wall_speed).toEqual(['200']);
  expect(config.inner_wall_speed).toEqual(['200']);
  expect(config.brim_width).toBe('2.8');
  expect(config.brim_type).toBe('auto_brim');
  expect(config.machine_start_gcode).toBe(base.machine_start_gcode);
  expect(config.filament_settings_id).toEqual(['Generic PLA']);
  expect(kallaxProcesses.shell.version).toBe('0.1');
  const drawer = bambuPlateConfiguration(defaultShelfManufacturing, 'drawer');
  expect(drawer.print_settings_id).toBe('Insertforge Kallax Drawer v0.1');
  expect(drawer.top_shell_layers).toBe('3');
  expect(drawer.bottom_shell_layers).toBe('3');
  expect(drawer.top_surface_speed).toEqual(['150']);
});

it('uses one Extra Draft process regardless of legacy preferences, preserving machine motion limits and G-code', () => {
  const standard = bambuPlateConfiguration(defaultShelfManufacturing);
  const draft = bambuPlateConfiguration({ ...defaultShelfManufacturing, bambuProcess: 'draft' });
  expect(standard.layer_height).toBe('0.28');
  expect(bambuPlateConfiguration({ ...defaultShelfManufacturing, bambuProcess: 'standard' })).toEqual(standard);
  expect(draft).toEqual(standard);
  expect(standard.default_acceleration).toEqual(['10000']);
  expect(draft.default_acceleration).toEqual(['10000']);
  expect(standard.outer_wall_speed).toEqual(['200']);
  expect(draft.inner_wall_speed).toEqual(['200']);
  expect(standard.machine_start_gcode).toBe(draft.machine_start_gcode);
  expect(standard.machine_start_gcode).toBe(base.machine_start_gcode);
  expect(standard.machine_max_acceleration_x).toEqual(base.machine_max_acceleration_x);
  expect(standard.nozzle_diameter).toEqual(['0.4']);
  expect(standard.inherits_group).toEqual(['0.28mm Extra Draft @BBL X1C', '', '']);
});
