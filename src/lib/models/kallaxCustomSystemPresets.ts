import { decodeCustomPresets } from './kallaxCustomPresets';

// Repository-owned catalog. Local authoring drafts are never included automatically.
const files = import.meta.glob('../presets/kallax-custom/*.json', { eager: true, import: 'default' });
export const CUSTOM_SYSTEM_PRESETS = decodeCustomPresets(JSON.stringify({ version: 1, presets: Object.values(files) }));
