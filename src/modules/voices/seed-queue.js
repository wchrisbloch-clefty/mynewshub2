// R143 — the voices to review, moved out of App.jsx as it was: loads with the Voices page and Edit my hub, the only places that show it.
import { DEFAULT_SOCIAL } from '../social/defaults.js';
import { makeVoice } from './model.js';
import { SEED_VOICES } from './seeds.js';

// E4: the handles of the default social lists as seed voices (status 'seed'), not silently dropped
const SOCIAL_PLAT = { twitter: 'x', linkedin: 'linkedin', instagram: 'instagram', youtube: 'youtube' };
export function seedList() {
  const out = [], byId = new Map();
  for (const [cat, plats] of Object.entries(DEFAULT_SOCIAL || {})) {
    for (const [plat, list] of Object.entries(plats || {})) {
      const pk = SOCIAL_PLAT[plat]; if (!pk) continue;
      for (const h of (list || [])) {
        const v = makeVoice({ type: 'org', name: String(h).replace(/^@/, ''), category: cat, handles: { [pk]: h }, status: 'seed' });
        if (byId.has(v.id)) { byId.get(v.id).handles[pk] = h; continue; }
        byId.set(v.id, v); out.push(v);
      }
    }
  }
  return [...SEED_VOICES.map(s => ({ ...makeVoice(s), _parkedFrom: s._parkedFrom })), ...out];
}
