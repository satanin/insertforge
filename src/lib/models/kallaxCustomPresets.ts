import { parseCustomDesigner, type KallaxCustomDesigner } from './kallaxCustomDesigner';

export const CUSTOM_PRESETS_KEY = 'insertforge-custom-project-presets-v1';
export interface CustomProjectPreset {
  id: string;
  name: string;
  designer: KallaxCustomDesigner;
}
export function presetName(value: string) {
  const name = value.trim();
  if (!name || name.length > 120) throw new Error('Choose a preset name between 1 and 120 characters.');
  return name;
}
export function decodeCustomPresets(raw: string | null): CustomProjectPreset[] {
  if (!raw) return [];
  const data = JSON.parse(raw);
  if (data.version !== 1 || !Array.isArray(data.presets) || data.presets.length > 50)
    throw new Error('Invalid Custom Designer preset library.');
  const presets: CustomProjectPreset[] = data.presets.map((row: CustomProjectPreset) => {
    if (!row || typeof row.id !== 'string' || !row.id || typeof row.name !== 'string')
      throw new Error('Invalid preset.');
    return { id: row.id, name: presetName(row.name), designer: parseCustomDesigner(row.designer) };
  });
  if (
    new Set(presets.map((preset) => preset.id)).size !== presets.length ||
    new Set(presets.map((preset) => preset.name.toLowerCase())).size !== presets.length
  )
    throw new Error('Preset names and identifiers must be unique.');
  return presets;
}
export function encodeCustomPresets(presets: CustomProjectPreset[]) {
  const raw = JSON.stringify({ version: 1, presets });
  decodeCustomPresets(raw);
  return raw;
}
export function addCustomPreset(
  presets: CustomProjectPreset[],
  id: string,
  name: string,
  designer: KallaxCustomDesigner
) {
  const next = [
    ...presets,
    { id, name: presetName(name), designer: parseCustomDesigner(JSON.parse(JSON.stringify(designer))) }
  ];
  return decodeCustomPresets(encodeCustomPresets(next));
}
