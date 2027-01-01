// R83 — ONE EVENT, ONE ENTRY, and the news headline leads. `mergeSameEvent` compares two LEAD headlines, so a
// retrospective ("Never forget the time …") and the obituary it belongs to stayed two entries, and the
// retrospective took slot 1. This pass runs AFTER it and BEFORE slots are given out; `linkVia` is unchanged.
// Pure, node-tested (test/visual/one-event-r83.test.mjs).
import { linkVia, tariffApart, tariffKey, contentWords, NOT_A_NAME } from './event.js';
import { threadOf } from '../threads/index.js';
import { formatOf, thinForm } from '../importance/formats.js';
import { isRoundup, reacts, background, strikeOf, struckFirst, lookBack, filler, firstPart } from '../importance/roundup.js'; // R139
import { outletFamily, isAggregator } from '../ranking/family.js';
import { rankOf } from '../ranking/rank.js';
import { memo1 } from '../clustering/memo.js';
import { drain, phase } from '../perf/sliced.js';
import { contentClass } from '../opinion/index.js';
import { judged } from '../editor/labels.js'; // R123
import { isWager } from '../lanes/index.js'; // R145
import { areasIn, overlap, CITIES, isWeather, isStorm, saysStorm, deadlyStorm, JOINED_COUNT } from '../weather/words.js'; // R98, R144

const SOFT = [
  ['retrospective', /^(never forget|remember(ing| when)?|looking back|a look back|throwback|flashback)\b|\b(life and career|life and legacy|through the years|over the years)\b/i],
  ['reaction', /\btributes?\b|\b(reacts?|mourns?|remembers?)\b|\blive chat\b|\bfans (say|are|share|react)\b/i],
  ['service', /^(where|how|why|what|who|when)\b(?!.{0,80}\b(dies|died|dead|killed)\b)|\b(what|things|everything) (you need )?to know\b|\bhow to (watch|stream)\b|\bexplained\b|\bexplainer\b/i],
];
// 'retrospective' | 'reaction' | 'service' | 'gallery' | 'video' | … | null (= a news headline)
export const softForm = memo1(t => { for (const [k, re] of SOFT) if (re.test(t)) return k; return formatOf(t) || thinForm(t) || lookBack(t); }); // R109: shows and stock tips too
// R117: the same question about an ARTICLE: its title, or an address under /opinion/, a labelled section, an opinion outlet
// R123: the AI editor's label, when this headline has one, is asked too (`n` = outlets carrying the story, where the caller knows)
export const softOf = (a, n) => { if (isRoundup(a)) return 'roundup'; const w = softForm(String((a && a.title) || '')) || (contentClass(a) === 'opinion' ? 'opinion' : null); return a ? judged(a, w, n) : w; };
// R171: what stands behind the news: every soft form, and an outlook, a review, a round-up
export const waits = (a, n) => softOf(a, n) || filler(a.title) || (a._low ? 'low' : null);
// R124: the same story by an outlet with a name, when the one that would lead came through Google News without one
// R182: nor does a headline with a second part lead a story that has a plain one of its own
export const named = (a, members, ok = () => true) => { const f = (x, t) => a && x && (members || []).find(m => m && m.title && !isAggregator(m.source) && ok(m) && (!t || (two(t) && !two(m.title) && !tariffApart(t, m.title)))); return f(isAggregator((a || {}).source)) || f(1, (a || {}).title) || a; };
const two = t => firstPart(t) !== t;
const EVENT_VERB = /\b(dies|died|dead|kill(s|ed)|sa(ys|id)|signs?|signed|strikes?|struck|announce[sd]?|pass(es|ed)|charged|arrest(s|ed)|approve[sd]|vote[sd]?|wins?|won|sue[sd]?|buy(s|ing)|sells?|sold|files?|filed|orders?|ordered|resign(s|ed)|fire[sd]|names?|named|hits?|launch(es|ed)|reject(s|ed)|warn(s|ed)|agree[sd]?|bans?|banned|blocks?|blocked|rule[sd]|cuts?|raise[sd]|closes?|closed|beats?|pardon(s|ed)|sentenced|convicted|indicted|recalls?|crash(es|ed)|collapse[sd]?)\b/i;
// "Clint Eastwood, tough-guy movie star, dies at 96" → "clint eastwood" (the person right before the verb)
const DEATH = /([A-Z][\w'’.-]+ (?:[A-Z]\. )?[A-Z][\w'’-]+)(?:,[^,]+(?:,[^,]+)?,)? (?:has |is )?(?:[Dd]ies|[Dd]ied|[Dd]ead)\b(?! (?:down|out|off|in (?:[Cc]ommittee|(?:the )?(?:[Hh]ouse|[Ss]enate))|heat|end))/;
export const deathOf = memo1(t => { const m = DEATH.exec(t), n = m ? m[1].toLowerCase() : ''; return n && !NOT_A_NAME.test(n) ? n : ''; });
// everyone whose death an entry reports, in its lead or in ANY member (not only the first 12 headlines)
const deathsOf = e => { const o = new Set(); for (const m of [e, ...(e.members || e._members || [])]) { const d = m && m.title && /\b(dies|died|dead)\b/i.test(m.title) && deathOf(String(m.title)); if (d) o.add(d); } return o; };
const about = (t, name) => { const s = t.toLowerCase(), i = s.indexOf(name); return i >= 0 && !/\b(at|in|near|from) $/.test(s.slice(0, i)); };
const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const titlesOf = ms => { const m = new Map(); for (const x of ms || []) if (x && x.title && m.size < 12 && !isRoundup(x)) m.set(norm(x.title), x); return m; };

// Are these two entries one event? → the reason, or null. Two stories that only share a name never are.
export function sameEntry(a, b) {
  const x = String(a.title || ''), y = String(b.title || ''); if (thinForm(x) === 'show' || thinForm(y) === 'show') return null; // R109: one issue covers several events
  const th = threadOf(x); if (th && th === threadOf(y)) return `thread:${th}`;
  const dx = deathOf(x), dy = deathOf(y);
  if ((dx && about(y, dx) && (dy === dx || softForm(y))) || (dy && about(x, dy) && softForm(x))) return `death:${(dx || dy).replace(/ /g, '-')}`;
  const da = a.deaths || deathsOf(a); if (da.size) for (const d of b.deaths || deathsOf(b)) if (da.has(d)) return `death:${d.replace(/ /g, '-')}`; // R96
  let A = titlesOf(a.members), B = titlesOf(b.members); if (A.size > B.size) { const t = A; A = B; B = t; }
  if (A.size < 2) return null;
  let hit = 0, left = A.size; const need = Math.max(2, Math.ceil(A.size * 0.6));
  for (const [k, m] of A) {
    if (hit + left-- < need) return null;
    if (B.has(k)) { hit++; continue; }
    for (const o of B.values()) if (linkVia({ title: m.title, cat: m.cat, source: m.source }, { title: o.title, cat: o.cat, source: o.source })) { hit++; break; }
  }
  return hit >= need ? `headlines:${hit}/${A.size}` : null;
}
// ── R98: ONE WEATHER SYSTEM, ONE ENTRY. A storm is written up as snow, as wind and as travel, so its entries share few
// words. Two entries (each at least half weather headlines, newest stories ≤24 h apart) are one system when a headline of
// one links to at least half of the other's, or when both name the same region. "Nationwide / across the US / holiday
// travel" is a region too, unless the two also name different ones. An entry about ONE city or county stays on its own.
const WIDE = /\b(nationwide|coast[ -]to[ -]coast|cross-country|(?:across|much of|most of) (?:the )?(?:U\.?S|country|nation)|(?:holiday|christmas) travel\w*)\b/i;
const placesOf = t => [...t.matchAll(/\b([A-Z][\w'’.-]+ (?:County|Parish))\b|\b((?:(?:San|Los|Las|New|Fort|St\.) )?[A-Z][a-z]+)\b/g)].filter(m => m[1] || (CITIES.test(m[2]) && !/^New [MJ]/.test(m[2])) || /^(Houston|Dallas|Austin|Chicago)$/.test(m[2])).map(m => m[0]);
const often = (ts, of, share) => { const n = new Map(); for (const t of ts) for (const x of new Set(of(t))) n.set(x, (n.get(x) || 0) + 1); return new Set([...n].filter(([, c]) => c >= ts.length * share).map(([x]) => x)); };
export function weatherOf(e) {
  const m = titlesOf([e, ...(e.members || [])]), ts = [...m.values()].map(x => String(x.title)).filter(t => thinForm(t) !== 'show'); if (!ts.length || ts.filter(isWeather).length < ts.length / 2 || !ts.some(isStorm)) return null;
  const area = often(ts, areasIn, 0.3), wide = often(ts, t => (WIDE.test(t) ? [1] : []), 0.3).size > 0, spot = often(ts, placesOf, 0.5);
  return { ms: [...m.values()], area, wide, local: spot.size > 0 && !(ts.length < 2 && (wide || area.size)), both: spot.size > 0, at: Math.max(...[e, ...(e.members || [])].map(x => new Date(x.pubDate).getTime() || 0)) };
}
const pairLinks = (x, y) => !!linkVia({ title: x.title, cat: x.cat, source: x.source }, { title: y.title, cat: y.cat, source: y.source });
const reaches = (a, b) => a.ms.some(x => b.ms.filter(y => pairLinks(x, y)).length >= b.ms.length / 2);
export function sameWeather(a, b) {
  if (!a || !b || a.local || b.local || Math.abs(a.at - b.at) > 864e5) return null;
  for (const x of a.area) if (b.area.has(x)) return `weather:${x.replace(/ /g, '-')}`;
  if (overlap(a.area, b.area)) return 'weather:east-coast'; // R144
  if (a.wide && b.wide && !(a.area.size && b.area.size)) return 'weather:nationwide';
  return reaches(a, b) || reaches(b, a) ? 'weather:linked' : null;
}
// R148: which of an entry's members are the one weather system it is about, asked headline by headline with the join's own rule.
// Their outlets count although their words differ. → a test for a member, or null when the entry is not about the weather
export function weatherMates(ms) {
  ms = (ms || []).filter(m => m && m.title); if (!JOINED_COUNT || !weatherOf({ members: ms })) return null;
  const of = new Map(ms.map(m => [m, isStorm(String(m.title)) ? weatherOf({ ...m, members: [] }) : null])), all = [...of];
  return m => !!of.get(m) && all.some(([o, w]) => o !== m && w && !!sameWeather(of.get(m), w));
}
// R149: a story is as old as its newest real report. A piece that looks back ("a year of storms", "what we know") does not renew it.
export const WIDE_FIRST = true;
const LOOKS_BACK = /\b(?:a|the) year of\b|\byear in (?:review|weather|storms)\b|\bwhat (?:we|to) know\b/i;
const looksBack = memo1(t => background(t) || LOOKS_BACK.test(t) || /^(?:retrospective|service|year)$/.test(softForm(t)));
export const newsAt = ms => { let real = 0, any = 0; for (const m of ms || []) { const t = new Date(m && m.pubDate).getTime() || 0; if (t > any) any = t; if (t > real && !looksBack(String(m.title || ''))) real = t; } return (WIDE_FIRST && real) || any; };
// how much of b's wording a headline shares: one that names a town AND the storm goes with the entry it matches best
const kin = (a, b) => { let n = 0; for (const x of a.ms) { const w = contentWords(x.title); for (const y of b.ms) for (const k of contentWords(y.title)) if (w.has(k)) n++; } return n / b.ms.length; };
// [weather or null, …] → groups of indexes, best entry first; the order of the entries never changes who belongs together
export function weatherGroups(ws) {
  const of = ws.map((_, i) => i), root = i => { while (of[i] !== i) i = of[i]; return i; }, out = [];
  ws.forEach((b, j) => { if (b) for (let i = 0; i < j; i++) { const a = ws[i], via = root(i) !== root(j) && sameWeather(a, b); if (!via) continue;
    const town = a.both ? a : b.both ? b : null, sys = town === a ? b : a; if (town && ws.some(c => c && c.local && kin(town, c) > kin(town, sys))) continue;
    const p = Math.min(root(i), root(j)), q = Math.max(root(i), root(j)); of[q] = p; out.push([p, q, via]); } });
  return out;
}
// What is known about an entry (its words, and its answer against every other entry) is a pure function of its
// headlines, so it is worked out once: the hero, Top Stories and every page rebuild ask about the same entries.
const known = memo1(() => ({ vs: new Map() }), 400);
const recOf = e => {
  return known(JSON.stringify([e.title, e.cat, (e.members || []).map(m => m && [m.title, m.source, m.cat])]));
};
// entries, best first → groups [{ idx: [i, …], via: [reason, …] }]; only the first `top` are compared.
export const joinEntries = (...a) => drain(joinEntriesGen(...a));
export function* joinEntriesGen(entries, { top = 40 } = {}) {
  phase('entries'); const groups = [], recs = []; let n = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]; let g = null, via = null;
    if (i < top) {
      const r = recs[i] = recOf(e);
      if (!r.words) {
        const w = new Set(); for (const t of titlesOf([e, ...(e.members || [])]).values()) for (const k of contentWords(t.title)) w.add(k);
        r.deaths = deathsOf(e); r.words = w; yield;
      }
      for (const h of groups) {
        for (const j of h.idx) {
          const q = recs[j]; via = q.vs.get(r);
          if (via === undefined) {
            let c = deathOf(String(e.title)) || deathOf(String(entries[j].title)) || threadOf(e.title) ? 2 : 0; if (!c && r.deaths.size) for (const d of r.deaths) if (q.deaths.has(d)) c = 2; if (!c) for (const k of r.words) if (q.words.has(k) && ++c > 1) break;
            q.vs.set(r, via = c < 2 ? null : sameEntry({ ...entries[j], deaths: q.deaths }, { ...e, deaths: r.deaths })); if (c > 1 && ++n % 2 === 0) yield;
          }
          if (via) { g = h; break; }
        }
        if (g) break;
      }
    }
    if (g) { g.idx.push(i); g.via.push(via); } else groups.push({ idx: [i], via: [] });
  }
  const ws = []; for (const g of groups) { if (ws.length % 8 === 0) yield; ws.push(weatherOf({ members: g.idx.flatMap(i => [entries[i], ...(entries[i].members || [])]) })); } // R98
  if (ws.filter(Boolean).length > 1) { yield; for (const [p, q, via] of weatherGroups(ws)) { groups[p].idx.push(...groups[q].idx); groups[p].via.push(via, ...groups[q].via); groups[q] = null; } }
  // R139: one military strike, one entry, whatever its headlines dwell on. At least a third of an entry's headlines name it.
  const hit = new Map(); for (const [k, g] of groups.entries()) { if (!g) continue; if (k % 40 === 39) yield;
    const ms = g.idx.flatMap(i => [entries[i], ...(entries[i].members || [])]), ts = [...titlesOf(ms).values()].map(m => String(m.title)), [s] = often(ts, t => [strikeOf(t) || tariffKey(t)].filter(Boolean), 0.34); if (!s) continue;
    const at = Math.max(...ms.map(m => new Date(m.pubDate).getTime() || 0)), to = hit.get(s); if (!to) hit.set(s, { g, at }); else if (Math.abs(to.at - at) <= 864e5) { to.g.idx.push(...g.idx); to.g.via.push(`strike:${s}`, ...g.via); groups[k] = null; } }
  return groups.filter(Boolean);
}
// The best NEWS headline among an entry's members: event verb + wire/core tier + how many outlets word it the
// same way − a retrospective / reaction / service form. Recency only breaks a tie. Alt view and opinion never lead.
export function bestHeadline(members, { ok = () => true } = {}) {
  const pool = (members || []).filter(m => m && m.title && !m._opinion && rankOf(m.source) !== 'alt' && !isRoundup(m) && !isWager(m) && ok(m)).slice(0, 60);
  const fam = m => outletFamily(m.source, m.title) || m.source, W = pool.map(m => contentWords(m.title));
  let best = null, bs = -Infinity, bt = 0;
  pool.forEach((m, i) => {
    const same = new Set(); pool.forEach((o, j) => { let c = 0; for (const w of W[i]) if (W[j].has(w)) c++; if (c > 2 || norm(o.title) === norm(m.title)) same.add(fam(o)); });
    const s = (EVENT_VERB.test(m.title) ? 3 : 0) + (deathOf(m.title) ? 2 : 0) + (struckFirst(m.title) ? 3 : 0) + (deadlyStorm(m.title) ? saysStorm(m.title) ? 6 : 4 : 0) + (rankOf(m.source) === 'core' ? 2 : 0) + 3 * same.size / pool.length + Math.min(2, same.size / 4) - (two(m.title) ? 5 : 0) - (softForm(m.title) ? 8 : reacts(m.title) || background(m.title) ? 6 : 0) - (fam(m) === m.source && isAggregator(m.source) ? 6 : 0); // R124: a real outlet leads before "Google News"
    const t = new Date(m.pubDate).getTime() || 0;
    if (s > bs + 1e-9 || (s > bs - 1e-9 && t > bt)) { best = m; bs = s; bt = t; }
  });
  // R144: two that say the same about a storm, each with its number: the newest count is the right one
  if (best && deadlyStorm(best.title)) for (const m of pool) if (/\d/.test(m.title) && deadlyStorm(m.title) && saysStorm(m.title) === saysStorm(best.title) && !softForm(m.title) && !reacts(m.title) && rankOf(m.source) === 'core' && new Date(m.pubDate) > new Date(best.pubDate)) best = m;
  return best;
}
// Members of several entries, each item once (families are then a UNION: one outlet never counts twice).
export function unionMembers(lists) { const seen = new Set(), out = []; for (const l of lists) for (const m of l || []) { const k = `${m.source}|${m.title}`; if (!seen.has(k)) { seen.add(k); out.push(m); } } return out; }
// A joined group (or one entry led by a retrospective) settled: every member once, the news headline that leads it
// (null = no better one), and the headlines passed over, each with its reason.
export const needsSettle = xs => xs.length > 1 || !!softForm(String(xs[0].title || '')) || reacts(xs[0].title) || background(xs[0].title) || (xs[0].members || []).some(m => m && deadlyStorm(m.title));
const bestAt = memo1(() => ({}), 200); // which member leads: the same members give the same answer
export const leadOf = ms => {
  const e = bestAt(JSON.stringify(ms.map(m => [m.title, m.source, m.pubDate, m._opinion]))); if (e.i == null) e.i = ms.indexOf(bestHeadline(ms)); return ms[e.i] || null;
};
export function settle(xs) {
  const members = unionMembers(xs.map(x => x.members)), b = needsSettle(xs) ? leadOf(members) : null, lead = b && !softForm(b.title) ? b : null;
  const passed = lead ? xs.filter(x => x.title !== lead.title).map(x => { const f = softForm(x.title); return { title: x.title.slice(0, 90), reason: `${f ? `format:${f}, ` : ''}merged-into:${lead.title.slice(0, 90)}` }; }) : [];
  return { members, lead, passed, hard: !!lead && !!deathOf(lead.title) }; // a joined death story is hard news, not a celebrity item
}
