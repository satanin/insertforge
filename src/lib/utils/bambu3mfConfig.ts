import base from '$lib/data/bambu3mfDefaults.json';
import processes from '$lib/data/bambu3mfProcesses.json';
import kallaxProcesses from '$lib/data/bambuKallaxProcesses.json';
import type { ShelfManufacturingSettings } from '$lib/models/shelfManufacturing';
interface BambuProcessProfile {
  name: string;
  version: string;
  settings: Record<string, string | string[]>;
}
export interface BambuProcessProfiles {
  shell: BambuProcessProfile;
  drawer: BambuProcessProfile;
  base?: BambuProcessProfile;
}

/** Keep the existing neutral printer/filament envelope, replacing the slow generic
 * process with the official Bambu standard-nozzle process. Never copy a local
 * machine's G-code, temperature, calibration or user profile into a download. */
export function bambuPlateConfiguration(settings: ShelfManufacturingSettings, part?: 'shell' | 'drawer' | 'divider', profiles: BambuProcessProfiles = kallaxProcesses) {
  // Extra Draft remains the common base. Shell/drawer projects use the
  // versioned process reviewed with the user; legacy preferences are ignored.
  const native = processes.profiles.draft;
  const profile = part === 'divider' ? undefined : part ? profiles[part] : profiles.base;
  return {
    ...base,
    ...native.settings,
    ...(profile ? {
      ...profile.settings,
      brim_width: String(Math.max(0, Math.min(Number(profile.settings.brim_width), settings.margin - 0.2)))
    } : {}),
    ...(settings.bambuBrimWidth !== undefined ? {
      brim_type: 'outer_only',
      brim_width: String(Math.max(0, Math.min(settings.bambuBrimWidth, settings.margin - 0.2))),
      brim_object_gap: '0.1'
    } : {}),
    printable_area: ['0x0', `${settings.bedWidth}x0`, `${settings.bedWidth}x${settings.bedDepth}`, `0x${settings.bedDepth}`],
    printable_height: String(settings.buildHeight), bed_exclude_area: [], print_sequence: 'by layer',
    printer_settings_id: 'InsertForge print volume', printer_model: '', printer_variant: '0.4',
    // An external process based on the native preset, not a falsely identified
    // installed preset or a restriction to one machine. Select the real printer
    // and filament in the slicer as with existing plate files.
    print_settings_id: profile?.name ?? 'InsertForge · Bambu 0.28 Extra Draft',
    print_compatible_printers: [],
    filament_settings_id: ['Generic PLA'],
    inherits_group: [native.name, '', ''],
    different_settings_to_system: [[...new Set([
      ...Object.keys(native.settings), ...Object.keys(profile?.settings ?? {}), 'brim_type', 'brim_width', 'brim_object_gap'
    ])].sort().join(';'), '', ''],
    nozzle_diameter: ['0.4'], filament_colour: ['#A8B9C8'], filament_type: ['PLA']
  };
}

/** Bambu Studio discovers named project processes through this separate preset,
 * in addition to the flattened project configuration. Keep machine/filament
 * options out of the process so choosing the real printer remains independent. */
export function bambuEmbeddedProcess(settings: ShelfManufacturingSettings, part?: 'shell' | 'drawer' | 'divider', profiles: BambuProcessProfiles = kallaxProcesses) {
  const config = bambuPlateConfiguration(settings, part, profiles);
  const profile = part === 'divider' ? undefined : part ? profiles[part] : profiles.base;
  const keys = new Set([...Object.keys(processes.profiles.draft.settings),
    ...Object.keys(profile?.settings ?? {}), 'brim_type', 'brim_width', 'brim_object_gap']);
  return {
    ...Object.fromEntries([...keys].map(key => [key, config[key as keyof typeof config]])),
    name: config.print_settings_id, print_settings_id: config.print_settings_id,
    type: 'process', from: 'project', version: '2.6.1.55', inherits: processes.profiles.draft.name,
    compatible_printers: [], compatible_printers_condition: ''
  };
}
