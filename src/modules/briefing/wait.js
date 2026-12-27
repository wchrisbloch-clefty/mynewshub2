// R115 — the Briefing waits for the news. Pure and node-tested; loads with the Briefing page.
import { sameStory } from '../clustering/index.js';
import { plainLine, allHeadlines } from './check.js';
import { topRanked, askCount } from './types.js';
export const GATHER_MS = 12000; // a feed that never answers holds the briefing no longer than this
// counts: feed-fetch/feeds-in.js. A category is in once every feed has answered (empty, failed and timed out count) AND its stories are on the page.
export function gather({ cats, counts, loading = {}, waitedMs = 0 }) {
  let n = 0, of = 0, all = true;
  for (const c of cats) { const k = counts[c]; if (k) { n += k.in; of += k.of; } if (!k || k.in < k.of || loading[c]) all = false; }
  return { all, ready: all || waitedMs >= GATHER_MS, in: n, of };
}
// Stories a feed sent after its page was painted wait behind "N new" there; the Briefing counts them at once.
export function withLate(arts, late) {
  let out = arts; for (const [c, add] of Object.entries(late || {})) if (add && add.length) { if (out === arts) out = { ...arts }; const have = new Set((arts[c] || []).map(a => a.link)); out[c] = [...(arts[c] || []), ...add.filter(a => !have.has(a.link))]; }
  return out;
}
const same = (a, b) => a.link === b.link || a.title === b.title || sameStory(a, b);
export const MOVED = 2;
export const fiveMoved = (was, now) => { const a = topRanked(was); return topRanked(now).filter(x => !a.some(y => same(x, y))).length; };
// The list changed without an AI run: each story keeps the sentence it had, a new one gets its headline, so the
// paragraph and the list are always the same stories.
export function relist(saved, live, type) {
  const say = new Map((saved.lines || []).map(l => [l.link, l.text])), was = saved.items || [], first = new Set(topRanked(live.items, askCount(type)));
  const lines = live.items.filter(a => first.has(a)).map(a => { const o = was.find(b => b.link === a.link) || was.find(b => same(a, b)); return { link: a.link, text: (o && say.get(o.link)) || plainLine(a) }; });
  const on = !!saved.body && lines.length > 0 && !allHeadlines(lines.map(l => [l.text, live.items.find(a => a.link === l.link)])); // R134
  return { ...saved, partial: false, headlinesOnly: !on && (!!saved.headlinesOnly || !!saved.body), body: on ? lines.map(l => l.text).join(' ') : '', lines: on ? lines : [], groups: live.groups, items: live.items, watch: live.watch, notes: live.notes };
}
