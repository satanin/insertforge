import { parseGameMatTube, planGameMatTube, type GameMatTube } from './gameMatTube';

const printer = { bedWidth: 500, bedDepth: 500, buildHeight: 350, margin: 0 };
export type TubePresetDesign = Omit<GameMatTube, keyof typeof printer>;
export interface GameMatTubePreset { id: string; name: string; reference: string; tube: TubePresetDesign }

export function tubePresetDesign(input: GameMatTube): TubePresetDesign {
  const parsed = parseGameMatTube({ ...input, ...printer });
  if (parsed.version !== 4) throw new Error('Tube presets must use the current v4 design.');
  planGameMatTube(parsed);
  const { bedWidth, bedDepth, buildHeight, margin, ...design } = parsed;
  return design;
}

export function parseTubePreset(value: unknown): GameMatTubePreset {
  if (!value || typeof value !== 'object') throw new Error('Invalid tube preset.');
  const p = value as GameMatTubePreset;
  if (typeof p.id !== 'string' || !/^[a-zA-Z0-9._-]{1,80}$/.test(p.id)) throw new Error('Invalid tube preset ID.');
  const name = typeof p.name === 'string' ? p.name.trim() : '';
  if (!name || name.length > 120) throw new Error('Preset name must contain 1–120 characters.');
  if (typeof p.reference !== 'string' || p.reference.length > 600) throw new Error('Invalid preset reference.');
  if (!p.tube || typeof p.tube !== 'object') throw new Error('Missing preset tube values.');
  return { id: p.id, name, reference: p.reference.trim(), tube: tubePresetDesign(p.tube as GameMatTube) };
}

export function parseTubePresets(value: unknown): GameMatTubePreset[] {
  if (!Array.isArray(value)) throw new Error('Invalid tube preset list.');
  const presets = value.map(parseTubePreset), ids = new Set<string>(), names = new Set<string>();
  for (const preset of presets) {
    if (ids.has(preset.id) || names.has(preset.name.toLowerCase())) throw new Error('Tube preset IDs and names must be unique.');
    ids.add(preset.id); names.add(preset.name.toLowerCase());
  }
  return presets;
}

export function applyTubePreset(preset: GameMatTubePreset, current: GameMatTube): GameMatTube {
  const design = parseTubePreset(preset).tube;
  const next = parseGameMatTube({ ...design, bedWidth: current.bedWidth, bedDepth: current.bedDepth,
    buildHeight: current.buildHeight, margin: current.margin });
  planGameMatTube(next);
  return next;
}

export function tubeMatchesPreset(params: GameMatTube, preset: GameMatTubePreset): boolean {
  try { return JSON.stringify(tubePresetDesign(params)) === JSON.stringify(preset.tube); } catch { return false; }
}
