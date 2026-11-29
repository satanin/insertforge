import { expect, it } from 'vitest';
import { bambuPlateConfiguration } from './bambu3mfConfig';
import { defaultShelfManufacturing } from '$lib/models/shelfManufacturing';
import base from '$lib/data/bambu3mfDefaults.json';

it('uses Bambu standard/draft process settings without overriding machine motion limits or G-code', () => {
  const standard = bambuPlateConfiguration(defaultShelfManufacturing);
  const draft = bambuPlateConfiguration({ ...defaultShelfManufacturing, bambuProcess: 'draft' });
  expect(standard.layer_height).toBe('0.2');
  expect(draft.layer_height).toBe('0.28');
  expect(standard.default_acceleration).toEqual(['10000']);
  expect(draft.default_acceleration).toEqual(['10000']);
  expect(standard.outer_wall_speed).toEqual(['200']);
  expect(draft.inner_wall_speed).toEqual(['200']);
  expect(standard.machine_start_gcode).toBe(draft.machine_start_gcode);
  expect(standard.machine_start_gcode).toBe(base.machine_start_gcode);
  expect(standard.machine_max_acceleration_x).toEqual(base.machine_max_acceleration_x);
  expect(standard.nozzle_diameter).toEqual(['0.4']);
  expect(standard.inherits_group).toEqual(['', '', '']);
});
