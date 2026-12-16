import { parseTubePresets } from './gameMatTubePresets';

// Repository-owned, reviewed catalog. Browser drafts are never published.
const files = import.meta.glob('../presets/game-mat-tube/*.json', { eager: true, import: 'default' });
export const TUBE_SYSTEM_PRESETS = parseTubePresets(Object.values(files));
