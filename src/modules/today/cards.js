// Retired in Round 12 (R89): nothing imports this; the Today strip left phone Home.
// R49 H1 — Today cards (lazy chunk, pure). Order: Briefing five things → Breaking (if any, and not
// already one of the five) → "Since you last looked" → top 2 Voices posts (only live data) → END.
// Never more than TODAY_MAX cards; END is always last.
import { fiveThingsGen } from '../briefing/fiveThings.js';
import { countOutlets, storyBreadth, expandMembers, importanceScore, whyItMatters } from '../importance/index.js';
import { confirmationRung } from '../ladder/index.js';
import { outletFamily } from '../ranking/family.js';
import { sameStory } from '../clustering/index.js';
import { drain } from '../perf/sliced.js';
import { dekIsRedundant } from '../../../lib/titles.js';

export const TODAY_MAX = 9;
const GLYPH = { general: 'N', business: 'B', finance: 'M', bloom: 'E', tech: 'AI', sports: 'S', popculture: 'P', health: 'H' };
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// One line on why it is here: the ranking driver, else the first sentence of the summary, else coverage.
export function whyLine(item, members, n) {
  const w = whyItMatters((importanceScore({ ...item, _clusterMembers: members }, { cat: item.cat }) || {}).parts);
  if (w && !/^\d+ outlets|^Developing/.test(w)) return w; // the count and the ladder already have their own line
  const s = String(item.desc || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s/)[0] || '';
  if (s.length > 20 && !dekIsRedundant(item.title, s)) return s.length > 140 ? s.slice(0, 137).replace(/\s+\S*$/, '') + '…' : s;
  return n > 1 ? `${n} outlets are carrying it` : 'One outlet so far';
}
function storyCard(kind, item, cat, members, label, cats) {
  const n = Math.max(1, countOutlets({ ...item, _members: members }) || storyBreadth({ ...item, _members: members }).n);
  const L = confirmationRung(n, members);
  const name = (cats[cat] || cats.general).label;
  return { id: item.link || item.title, kind, cat, glyph: GLYPH[cat] || name[0], short: SHORT[cat] || name.split(' ')[0], label: label || name, title: item.title, why: whyLine(item, members, n), outlets: n, rung: L.rung, rungLabel: L.label, source: outletFamily(item.source, item.title) || item.source, item };
}

// R70: every ring says what it is — the glyph AND a short word under it.
const SHORT = { general: 'News', business: 'Biz', finance: 'Mkts', bloom: 'Energy', tech: 'Tech', sports: 'Sports', popculture: 'Pop', health: 'Health', comedy: 'Comedy' };
export function buildTodayCards(input) { return drain(buildTodayCardsGen(input)); }
export function* buildTodayCardsGen({ // sliced: clustering every category for the five things blocked a tap for ~350 ms
  arts, cats, exclude = [], breaking = [], since = null, voices = [], nextAt = Date.now() }) {
  const out = [];
  for (const r of yield* fiveThingsGen(arts, { exclude })) out.push(storyCard('five', r.item, r.cat, expandMembers({ ...r.item, _clusterMembers: r.members }), null, cats));
  const b = (breaking || []).filter(x => x && x.title);
  const twin = (x) => out.find(c => c.id === x.link || sameStory(c.item, x));
  for (const x of b) { const t = twin(x); if (t) { t.label = `Breaking · ${t.label}`; t.brk = true; } }
  const fresh = b.find(x => !twin(x));
  if (fresh) { const c = storyCard('breaking', fresh, fresh.cat || 'general', expandMembers(fresh), 'Breaking', cats); out.push({ ...c, glyph: '!', short: 'Break', brk: true }); }
  // R80: Breaking first, then the briefing's stories with each category's cards side by side
  { const at = new Map(); for (const c of out) if (!at.has(c.cat)) at.set(c.cat, at.size); out.sort((x, y) => (y.brk ? 1 : 0) - (x.brk ? 1 : 0) || at.get(x.cat) - at.get(y.cat)); }
  if (since && since.count > 0) out.push({ id: `since:${since.label}`, kind: 'since', cat: 'general', glyph: `+${Math.min(99, since.count)}`, count: since.count, short: 'New', label: 'Since you last looked', title: since.text || `${since.count > 99 ? '99+' : since.count} new ${since.count === 1 ? 'story' : 'stories'} since ${since.label}`, why: since.items[0] ? `Newest: ${since.items[0].title}` : '', items: since.items.slice(0, 5) });
  for (const v of (voices || []).slice(0, 2)) if (out.length < TODAY_MAX - 1) out.push({ id: v.link, kind: 'voice', cat: v.cat || 'general', glyph: 'V', short: 'Voices', label: `Voices · ${v.voice}`, title: v.title, why: v.why || '', item: { title: v.title, link: v.link, source: v.voice, cat: v.cat || 'general', pubDate: v.pubDate } });
  return [...out.slice(0, TODAY_MAX - 1), { id: 'end', kind: 'end', cat: 'general', label: 'Today', title: 'You’re caught up.', why: `Next refresh ~${clock(nextAt)}, when you open the app.` }];
}

// R80 — the rings are doors into that one sequence: Breaking, Briefing (the walk through all of it), then ONE per
// category with a count when it holds more than one card, then what is new and Voices. A label never repeats.
export function ringsOf(cards) {
  const rows = (cards || []).map((c, i) => ({ c, i })).filter(({ c }) => c.kind !== 'end' && c.glyph && c.short); const rings = [];
  const ring = (label, glyph, list, cat, count = true) => { if (list.length) rings.push({ label, glyph, cat, start: list[0].i, ids: list.map(x => x.c.id), n: count ? list.length : 1, count: list[0].c.count, title: list[0].c.title }); };
  const brk = rows.filter(x => x.c.brk), five = rows.filter(x => x.c.kind === 'five' && !x.c.brk);
  ring('Break', '!', brk, brk.length ? brk[0].c.cat : 'general');
  ring('Briefing', '★', five, 'general', false);
  for (const cat of new Set(five.map(x => x.c.cat))) { const l = five.filter(x => x.c.cat === cat); ring(l[0].c.short, l[0].c.glyph, l, cat); }
  ring('New', (rows.find(x => x.c.kind === 'since') || { c: {} }).c.glyph, rows.filter(x => x.c.kind === 'since'), 'general');
  ring('Voices', 'V', rows.filter(x => x.c.kind === 'voice'), (rows.find(x => x.c.kind === 'voice') || { c: {} }).c.cat);
  return rings;
}
