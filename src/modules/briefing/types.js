// R103 — three briefings: Morning, Full day, Industry. Pure and node-tested: time windows, which type opens, what is in it.
import { rankBriefingGen } from './fiveThings.js';
import { newsRowsGen, morningFive, fullDay } from './home-news.js'; // R116
import { drain } from '../perf/sliced.js';
import { briefingInputOk } from './guard.js';
import { cleanDesc, sendable, hasVerb, OWN_ONLY, PARA_MIN } from './check.js';
import { sameStory } from '../clustering/index.js';
import { outletFamily } from '../ranking/family.js';
import { isPromoItem, isHardNewsTitle } from '../breaking/index.js';
import { isSatire } from '../satire/index.js';
import { perspectiveOf, perspectiveLabel } from '../perspective/index.js';

export const TYPES = [['morning', 'Morning'], ['full', 'Full day'], ['industry', 'Industry']];
export const MAX_PICKS = 3, FEW = 3;
const H = 36e5;
// Morning: since 6 pm yesterday. Full day: since midnight. Industry: the last 24 hours. All in CB's own local time.
export function windowStart(type, now = Date.now()) {
  if (type === 'industry') return now - 24 * H;
  const d = new Date(now); d.setHours(0, 0, 0, 0); if (type === 'morning') { d.setDate(d.getDate() - 1); d.setHours(18); } return +d;
}
// Morning before noon, Full day after 4 pm, the last one used in between. A pinned type always wins.
export function defaultType(now = Date.now(), { pin, last } = {}) {
  const ok = t => TYPES.some(x => x[0] === t); if (ok(pin)) return pin;
  const h = new Date(now).getHours(); return h < 12 ? 'morning' : h >= 16 ? 'full' : ok(last) ? last : 'morning';
}
// Every category the app has, News aside, plus Mailbox Money: a category added later shows up by itself.
export const industries = (CATS, mailbox) => [...Object.entries(CATS).filter(([k]) => k !== 'general').map(([k, c]) => [k, c.label]), ...(mailbox ? [['mailbox', 'Mailbox Money']] : [])];
const labelOf = a => a.label || (isSatire(a) ? 'Satire' : a.cat === 'comedy' ? 'Comedy' : perspectiveLabel(perspectiveOf(a)) || '');
const row = (a, cat) => ({ title: a.title, link: a.link, source: a.source, pubDate: a.pubDate, desc: cleanDesc(a.desc, a.title), cat, label: String(labelOf({ ...a, cat }) || ''), ...(a.claim ? { claim: true } : {}) });
const AHEAD = /\b(will|to (?:vote|decide|report|launch|open|meet|rule)|set to|ahead of|next (?:week|month|year)|tomorrow|deadline|expected|upcoming|due (?:on|by|in))\b/i;
const wide = r => +(new Set(r.members.map(m => outletFamily(m.source, m.title) || m.source)).size > 1);
const n2 = (n, w) => `${n} new ${n === 1 ? w[0] : w[1]}`, STORY = ['story', 'stories'];

// → { groups: [{ cat, items }], items, watch, notes, missed }  Never pads, never borrows from another category.
export const buildBrief = (...a) => drain(buildBriefGen(...a));
export function* buildBriefGen(type, arts, { now = Date.now(), exclude = [], picks = [], mailbox = [], labels = {}, ctx = {} } = {}) {
  const maxH = (now - windowStart(type, now)) / H, name = c => labels[c] || c;
  if (type === 'industry') {
    const per = []; for (const cat of picks.slice(0, MAX_PICKS)) { // only stories filed under the pick itself
      if (cat === 'mailbox') { per.push({ cat, all: mailbox.filter(a => now - new Date(a.pubDate) <= 7 * 24 * H).map(a => row(a, cat)) }); continue; }
      per.push({ cat, all: (yield* rankBriefingGen({ [cat]: (arts[cat] || []).filter(a => a && (!a.cat || a.cat === cat)) }, { now, maxH, ctx })).map((r, i) => [r, wide(r), i]).sort((x, y) => y[1] - x[1] || hasVerb(y[0].item.title) - hasVerb(x[0].item.title) || new Date(y[0].item.pubDate) - new Date(x[0].item.pubDate)).map(([r]) => row(r.item, cat)) }); // R108: covered by 2+ outlets first, then newest
    }
    const take = per.map(() => []); // turns, so one busy industry cannot crowd out the others
    for (let i = 0, n = 0; n < 8 && per.some(p => i < p.all.length); i++) per.forEach((p, k) => { if (n < 8 && p.all[i]) { p.all[i].rank = n++; take[k].push(p.all[i]); } });
    const groups = per.map((p, k) => ({ cat: p.cat, items: take[k] })).filter(g => g.items.length), items = groups.flatMap(g => g.items);
    const watch = per.filter(p => p.cat !== 'mailbox').flatMap(p => p.all).filter(a => AHEAD.test(a.title) && !items.slice(0, 1).includes(a)).slice(0, 3);
    return { groups, items, watch, notes: per.filter(p => p.all.length < FEW).map(p => (p.all.length ? `Only ${n2(p.all.length, STORY)} in ${name(p.cat)}.` : `Not enough new stories in ${name(p.cat)}.`)) };
  }
  const passed = [], rows = yield* newsRowsGen(arts, { exclude, now, maxH, kw: ctx.kw || { general: ctx.keywords || [] }, teams: ctx.teams || ctx.followedTeams, passed }); yield;
  if (type === 'morning') { const { five, missed } = morningFive(rows, passed), items = five.map((r, rank) => ({ ...row(r.item, r.cat), rank })); return { groups: [{ cat: '', items }], items, watch: [], missed, notes: items.length ? [] : ['Not enough new stories since 6 pm yesterday.'] }; }
  const got = fullDay(rows, { hard: a => isHardNewsTitle(a) && hasVerb(a.title) }), by = new Map(got.some(r => r.cat === 'general') ? [['general', []]] : []); // News first, then the sections in the order of their best story
  got.forEach((r, rank) => by.set(r.cat, [...(by.get(r.cat) || []), { ...row(r.item, r.cat), rank }]));
  const groups = [...by].map(([cat, items]) => ({ cat, items })), items = groups.flatMap(g => g.items);
  return { groups, items, watch: [], notes: items.length < FEW ? [items.length ? `Only ${n2(items.length, STORY)} since midnight.` : 'Not enough new stories since midnight.'] : [] };
}
// Home's "Today's Briefing" box: the Morning five before noon, the five highest-ranked of the saved briefing after it.
export const topRanked = (items, n = 5) => [...(items || [])].map((a, i) => [a, a.rank ?? i]).sort((x, y) => x[1] - y[1]).slice(0, n).map(x => x[0]);
// R124: Home's "Today's Briefing" box. The stories the paragraph is about, in its order; without a paragraph the list, best
// first, with one sports story at most. Always five when there are five.
export function boxItems(c) {
  const items = c.items || [], out = c.body ? (c.lines || []).map(l => items.find(a => a.link === l.link)).filter(Boolean).slice(0, 5) : [], sport = a => a.cat === 'sports';
  for (const a of topRanked(items, items.length)) if (out.length < 5 && !out.includes(a) && !(sport(a) && out.some(sport))) out.push(a);
  return out;
}
// Full day's last block: what is on it now that the morning briefing did not have. null = there was no morning briefing.
export const changedSince = (items, morning) => (morning && (morning.items || []).length ? items.filter(a => !morning.items.some(m => sameStory(a, m))).slice(0, 4) : null);

// The anchor sources' newest two each, inside the same window (and the same picks for Industry)
export function anchorsFor(type, arts, sources, { now = Date.now(), picks = [] } = {}) {
  const from = windowStart(type, now), pool = (type === 'industry' ? picks.flatMap(c => arts[c] || []) : Object.values(arts || {}).flat()).filter(a => a && !isPromoItem(a) && briefingInputOk(a) && +new Date(a.pubDate) >= from);
  return sources.flatMap(s => pool.filter(a => a.source === s).sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate)).slice(0, 2));
}
const ASK = { morning: ['what changed overnight', 5], full: ['the whole day so far', 6], industry: ['these industries only', 5] };
export const askCount = type => ASK[type][1];
export const INPUT_CAP = 4900; // api/summarize.js cuts a briefing prompt at 5,000 characters
// R107: the stories the AI may write about, in page order: the best-ranked few that say something (a verb, or a feed
// description, R153). A story without a description borrows one from an anchor source that carries the same story.
export function aiItems(type, brief, anchors = []) {
  const all = brief.items.map((a, i) => { const own = cleanDesc(a.desc, a.title), m = own ? null : anchors.find(x => x.link !== a.link && sameStory(x, a)); return { title: tidyTitle(a.title), link: a.link, source: a.source, cat: a.cat, about: own || (m ? cleanDesc(m.desc, a.title) : ''), rank: a.rank ?? i, i }; });
  let sports = 0; const one = a => type !== 'full' || a.cat !== 'sports' || !sports++; // the paragraph has one Sports line at most
  const ask = all.filter(a => sendable(a) && (!OWN_ONLY || a.about)).sort((x, y) => x.rank - y.rank).filter(one).slice(0, ASK[type][1]).sort((x, y) => x.i - y.i); // R153: without a description there is nothing to add to the headline
  return OWN_ONLY && ask.length < PARA_MIN ? [] : ask;
}
const tidyTitle = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 220);
const write = (type, items) => `Write a short news briefing about ${ASK[type][0]}. Below are ${items.length} numbered stories: headline, outlet, and the feed's own description when there is one.

${items.map((a, i) => `[${i + 1}] ${a.title} (${a.source})${a.about ? `\n${a.about}` : ''}`).join('\n\n')}

OUTPUT: one line per story, in the same order, each starting with its number: [1] sentence
- One plain sentence of at most 25 words per story, and it tells the headline's own news, not a side detail. Never mix two stories in one line.
- Make it your own by ORDER, not by new words: start from the other end, leave details out. When the story has a description, put in one fact from it that the headline does not have. Never repeat more than 6 words in a row from the description; only names, titles, numbers and quotes stay as printed.
- Build each sentence only from words that stand in that story, plus small ones (the, of, in, after, while, says). Keep its own nouns and verbs: no synonyms, no added adjectives. A sentence with other words is thrown away.
- Use only facts found in that story. Do not add a cause, a reason, a judgment, a consequence or background you know from elsewhere.
- Keep "may", "plans to", "allegedly" and "not" when the story has them. If it only says something will happen, do not say it happened.${items.some(a => a.cat === 'mailbox') ? '\n- Mailbox Money items are teaching and opinion, not news: say who says it, and never present a claim as fact.' : ''}
Output only the numbered lines.`;
// The prompt, inside the input cap: the lowest-ranked descriptions go first (and that story then checks against its headline alone).
export function promptFor(type, items) {
  const low = [...items].sort((a, b) => b.rank - a.rank); let p = write(type, items);
  for (const a of low) { if (p.length <= INPUT_CAP) break; a.about = ''; p = write(type, items); }
  return p;
}
// A saved copy counts once its sentences were checked (R107), for its own day, and for Industry only while the picks are the same.
export const cacheOk = (c, type, today, picks = []) => !!(c && c.checked && c.date === today && (c.body || (c.items || []).length) && (type !== 'industry' || (c.picks || []).join() === picks.join()));
