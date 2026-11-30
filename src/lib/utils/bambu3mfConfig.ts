import base from '$lib/data/bambu3mfDefaults.json';
import processes from '$lib/data/bambu3mfProcesses.json';
import type { ShelfManufacturingSettings } from '$lib/models/shelfManufacturing';

/** Keep the existing neutral printer/filament envelope, replacing the slow generic
 * process with the official Bambu standard-nozzle process. Never copy a local
 * machine's G-code, temperature, calibration or user profile into a download. */
export function bambuPlateConfiguration(settings: ShelfManufacturingSettings) {
  // One neutral starting process; process choices belong in the slicer. Ignore
  // legacy saved preferences so all exports consistently use Extra Draft.
  const native = processes.profiles.draft;
  return {
    ...base,
    ...native.settings,
    ...(settings.bambuBrimWidth !== undefined ? {
      brim_type: 'outer_only',
      brim_width: String(settings.bambuBrimWidth),
      brim_object_gap: '0.1'
    } : {}),
    printable_area: ['0x0', `${settings.bedWidth}x0`, `${settings.bedWidth}x${settings.bedDepth}`, `0x${settings.bedDepth}`],
    printable_height: String(settings.buildHeight), bed_exclude_area: [], print_sequence: 'by layer',
    printer_settings_id: 'InsertForge print volume', printer_model: '', printer_variant: '0.4',
    // An external process based on the native preset, not a falsely identified
    // installed preset or a restriction to one machine. Select the real printer
    // and filament in the slicer as with existing plate files.
    print_settings_id: 'InsertForge · Bambu 0.28 Extra Draft',
    print_compatible_printers: [],
    filament_settings_id: ['Generic PLA'],
    inherits_group: ['', '', ''], different_settings_to_system: ['', '', ''],
    nozzle_diameter: ['0.4'], filament_colour: ['#A8B9C8'], filament_type: ['PLA']
  };
}
