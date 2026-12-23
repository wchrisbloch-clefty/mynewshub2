// R76 — found pictures reach the story list together. Each category used to publish its own, and every publish made
// the page match and rank all its stories again: eight more full rebuilds during the first 20 s, for pictures only.
// The open page's pictures go out at once; the others wait for each other (`WAIT_MS`), and never land during a tap.
import { startTransition } from 'react';
import { busy } from './sliced.js';
import { markBackground, once } from './useKept.js';
export const WAIT_MS = 5000;
export const withImages = (arts, found, usable) => { // same object for every untouched category and story
  const out = { ...arts };
  for (const [cat, map] of Object.entries(found)) out[cat] = (arts[cat] || []).map(x => (map[x.link] && !usable(x.img)) ? { ...x, img: map[x.link] } : x);
  return out;
};
let found = {}, timer = 0;
export function publishImages(cat, map, { setArts, usable, urgent = false }) {
  found[cat] = { ...found[cat], ...map };
  const go = (tries = 0) => { if (busy() && tries < 40) { timer = setTimeout(() => go(tries + 1), 100); return; } const f = found; found = {}; timer = 0; startTransition(() => setArts(once(prev => markBackground(withImages(prev, f, usable))))); };
  if (urgent) clearTimeout(timer); else if (timer) return;
  timer = setTimeout(go, urgent ? 50 : WAIT_MS);
}
