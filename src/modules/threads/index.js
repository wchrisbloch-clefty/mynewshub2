// R57 — THREADS: a layer above events. Different ANGLES of one topic (the chip-export bill: the vote, the
// chip-stock selloff, the markets wrap, the EU backlash, an explainer) are separate EVENTS, correctly not
// merged — but on one page they must show ONCE: the thread's lead event, plus a "+N related" row.
// A topic is a small registry entry (`all` terms must all match, plus at least one `any` term), so adding a
// thread later is one line. Pure + node-tested.
export const THREAD_TOPICS = [
  { id: 'chip-export', label: 'Chip export controls',
    all: [/\b(chips?|semiconductors?|chipmakers?|nvidia)\b/i],
    any: [/\bexports?\b|\bcontrols?\b|\bcrackdown\b|\brestrict\w*|\bcurbs?\b|\brules?\b|\blimit\w*|\bbill\b|\bcongress\b|\bhouse\b|\bsenate\b|\bban\w*/i] },
];
export function threadOf(title) {
  const t = String(title || '');
  for (const tp of THREAD_TOPICS) if (tp.all.every(re => re.test(t)) && tp.any.some(re => re.test(t))) return tp.id;
  return null;
}
const isBreaking = a => !!(a && (a._breakingWhy || a.isAlert));
// topStories: the page's Top Stories in order. pageItems: every other row candidate on the page.
// Returns { shown: Top Stories with later same-thread angles removed, related: Map(lead key → angles[]),
//           hiddenKeys: Set(keyOf) to exclude downstream, report: [{lead, angles, hiddenRows}] }.
export function buildThreads(topStories, pageItems, { keyOf }) {
  const leadOf = new Map(); const shown = []; const related = new Map(); const hiddenKeys = new Set();
  const add = (th, a) => { const lead = leadOf.get(th); const k = keyOf(lead); if (!related.has(k)) related.set(k, []); if (!related.get(k).some(x => keyOf(x) === keyOf(a))) related.get(k).push(a); hiddenKeys.add(keyOf(a)); };
  for (const a of topStories || []) {
    const th = threadOf(a && a.title);
    if (th && leadOf.has(th) && !isBreaking(a)) { add(th, a); continue; }
    if (th && !leadOf.has(th)) leadOf.set(th, a);
    shown.push(a);
  }
  const placed = new Set(shown.map(keyOf));
  for (const a of pageItems || []) {
    const th = threadOf(a && a.title);
    if (!th || !leadOf.has(th) || isBreaking(a) || placed.has(keyOf(a))) continue;
    add(th, a);
  }
  const report = [...leadOf.entries()].map(([th, lead]) => ({ thread: th, lead: String(lead.title || '').slice(0, 90), angles: (related.get(keyOf(lead)) || []).map(x => String(x.title || '').slice(0, 90)), hiddenRows: (related.get(keyOf(lead)) || []).length }));
  return { shown, related, hiddenKeys, report };
}
