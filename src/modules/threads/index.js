// R57 — THREADS: a layer above events. Different ANGLES of one topic (the chip-export bill: the vote, the
// chip-stock selloff, the markets wrap, the EU backlash, an explainer) are separate EVENTS, correctly not
// merged — but on one page they must show ONCE: the thread's lead event, plus a "+N related" row.
// A topic is a small registry entry (`all` terms must all match, plus at least one `any` term), so adding a
// thread later is one line. Pure + node-tested.
import { drain } from '../perf/sliced.js'; // R76
import { linkVia, readableVia, stormApart } from '../top-stories/event.js';
import { entityTokens } from '../clustering/entity.js';
import { weatherOf, sameWeather } from '../top-stories/entries.js'; // R98
import { isWeather } from '../weather/words.js';
import { formatOf, sharesName } from '../importance/formats.js';
import { isRoundup } from '../importance/roundup.js'; // R139
import { moreOn, kindOf } from '../subject/index.js'; // R142
import { familySet } from '../ranking/family.js';
export const THREAD_TOPICS = [
  { id: 'chip-export', label: 'Chip export controls', q: 'chip',
    all: [/\b(chips?|semiconductors?|chipmakers?|nvidia)\b/i],
    any: [/\bexports?\b|\bcontrols?\b|\bcrackdown\b|\brestrict\w*|\bcurbs?\b|\brules?\b|\blimit\w*|\bbill\b|\bcongress\b|\bhouse\b|\bsenate\b|\bban\w*/i] },
  { id: 'red-cross-hq', label: 'Red Cross HQ sale', q: 'red cross', all: [/\bred cross\b/i], any: [/\bheadquarters\b|\bHQ\b/i] }, // R83
];
export function threadOf(title) {
  const t = String(title || '');
  for (const tp of THREAD_TOPICS) if (tp.all.every(re => re.test(t)) && tp.any.some(re => re.test(t))) return tp.id;
  return null;
}
const isBreaking = a => !!(a && (a._breakingWhy || a.isAlert));
// topStories: the page's Top Stories in order. pageItems: every other row candidate on the page.
// Returns { shown: Top Stories with later same-thread angles removed, related: Map(lead key → angles[]),
//           hiddenKeys: Set(keyOf) to exclude downstream,
//           report: [{id, lead, members, related:[{title, via}], outlets, …}] }.
// R67: besides the registry topics, a row that shares ONE name and ONE word with a lead ("entity+word") is no
// longer merged into it — it is a RELATED angle here (same 24 h, at most RELATED_MAX per lead).
export const RELATED_MAX = 5;
const membersOf = a => (a && (a._members || a._clusterMembers)) || [a];
const near = (a, b) => { const x = new Date(a.pubDate).getTime(), y = new Date(b.pubDate).getTime(); return !(Number.isFinite(x) && Number.isFinite(y)) || Math.abs(x - y) <= 24 * 3600e3; };
const row = a => ({ title: a.title, cat: a.cat, source: a.source, members: [] });
export const buildThreads = (...a) => drain(buildThreadsGen(...a));
export function* buildThreadsGen(topStories, pageItems, { keyOf }) { let n = 0;
  const leadOf = new Map(); const shown = []; const related = new Map(); const hiddenKeys = new Set();
  const add = (th, a) => { const lead = leadOf.get(th); const k = keyOf(lead); if (!related.has(k)) related.set(k, []); if (!related.get(k).some(x => keyOf(x) === keyOf(a))) related.get(k).push(a); hiddenKeys.add(keyOf(a)); };
  for (const a of topStories || []) {
    const th = threadOf(a && a.title);
    if (th && leadOf.has(th) && !isBreaking(a)) { add(th, a); continue; }
    if (th && !leadOf.has(th)) leadOf.set(th, a);
    shown.push(a);
  }
  const placed = new Set(shown.map(keyOf));
  for (const a of pageItems || []) { if (++n % 40 === 0) yield;
    const th = threadOf(a && a.title);
    if (!th || !leadOf.has(th) || isBreaking(a) || placed.has(keyOf(a)) || isRoundup(a)) continue;
    add(th, a);
  }
  const via = new Map(); const threadLeads = new Set([...leadOf.values()]); const idOf = new Map([...leadOf.entries()].map(([th, a]) => [a, th]));
  const names = shown.map(a => entityTokens(a.title));
  const link = (a, b, k, how, id) => { const lk = keyOf(a); if (!related.has(lk)) related.set(lk, []); related.get(lk).push(b); hiddenKeys.add(k); via.set(k, how); threadLeads.add(a); if (!idOf.has(a)) idOf.set(a, id); };
  const storms = shown.map(a => [a, weatherOf({ ...a, members: membersOf(a) })]).filter(x => x[1]); // R111
  for (const b of pageItems || []) { if (++n % 12 === 0) yield; if (b && b.title) kindOf(b.title); // R142: read once, in slices
    if (!b || !b.title || isBreaking(b) || isRoundup(b)) continue; const k = keyOf(b); if (placed.has(k) || hiddenKeys.has(k)) continue;
    // R79: a gallery / video / quiz about a lead's subject is a link under that lead, not a row of its own
    const g = formatOf(b.title) ? shown.find(a => !formatOf(a.title) && sharesName(a.title.replace(/New Year/, ' '), b.title)) : null; // R182: the day is not what a story is about
    if (g) { link(g, b, k, `format:${formatOf(b.title)}`, 'rel:gallery'); continue; }
    // R111: the storm a Top Story is about shows once on the page; its other write-ups are links under that story
    if (storms.length && isWeather(b.title)) { const w = weatherOf({ ...b, members: membersOf(b) }), hit = w && storms.map(([a, s]) => [a, !stormApart(a.title, b.title) && (sameWeather(s, w) || (w.wide && !w.area.size && !w.local && !s.local && Math.abs(s.at - w.at) <= 864e5 && 'weather:holiday-travel'))]).find(x => x[1]);
      if (hit) { link(hit[0], b, k, hit[1], 'rel:weather'); continue; } }
    let eb = null;
    for (let i = 0; i < shown.length; i++) {
      const a = shown[i]; if (!names[i].size) continue; eb = eb || entityTokens(b.title);
      let hit = false; for (const e of names[i]) if (eb.has(e)) { hit = true; break; }
      if (!hit || !near(a, b) || (related.get(keyOf(a)) || []).length >= RELATED_MAX) continue;
      const l = linkVia(row(a), row(b), { related: true }); if (!l || !l.related) continue;
      link(a, b, k, l.via, `rel:${l.entity}`); break;
    }
  }
  const report = [...threadLeads].map(lead => { const rel = related.get(keyOf(lead)) || []; const mem = membersOf(lead); const th = idOf.get(lead);
    return { id: th, thread: th, lead: String(lead.title || '').slice(0, 90), members: mem.length, related: rel.map(x => ({ title: String(x.title || '').slice(0, 90), via: readableVia(via.get(keyOf(x)) || `topic:${th}`) })), outlets: familySet([...mem, ...rel.flatMap(membersOf)]).size, angles: rel.map(x => String(x.title || '').slice(0, 90)), hiddenRows: rel.length }; });
  // R142: what else the page holds on a lead's subject. A list only: those rows keep their place in Latest and add no outlet.
  yield; for (const [a, rows] of moreOn(shown, pageItems || [], keyOf)) { const k = keyOf(a), had = related.get(k) || [], keys = new Set(had.map(keyOf)), add = rows.filter(r => !keys.has(keyOf(r)));
    if (!add.length) continue; related.set(k, [...had, ...add].sort((x, y) => new Date(y.pubDate) - new Date(x.pubDate)));
    report.push({ id: 'subject', thread: 'subject', lead: String(a.title).slice(0, 90), members: membersOf(a).length, related: add.map(x => ({ title: String(x.title).slice(0, 90), via: 'same subject' })), outlets: familySet(membersOf(a)).size, angles: add.map(x => String(x.title).slice(0, 90)), hiddenRows: 0 }); }
  return { shown, related, hiddenKeys, report };
}
