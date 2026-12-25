// R123 — asks the AI editor about headlines it has not judged yet. Loaded only when the browser is idle after the page has
// painted (or by the Briefing while it gathers the news). It writes labels to this device and nothing else: the page reads
// them at the next refresh or the next opening (./labels.js). Any failure leaves the word rules in charge.
import { clusterStoriesGen } from '../clustering/index.js';
import { importanceScore, expandMembers } from '../importance/index.js';
import { familySet } from '../ranking/family.js';
import { isPromoItem } from '../breaking/index.js';
import { runSliced } from '../perf/sliced.js';
import { EDITOR_ON, KEY, KEEP_MS, keyOf, readSaved } from './labels.js';

export const BATCH = 24, MIN_NEW = 8, DAY_CAP = 12, PER_OPEN = 3, GAP_MS = 20000, WAIT_MS = 6000, MAX_KEPT = 700;
const today = now => new Date(now).toISOString().slice(0, 10);
const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } };
const report = p => { if (typeof window !== 'undefined' && window.__dbg) window.__dbg.editor = { ...(window.__dbg.editor || {}), ...p }; };
const count = (s, now) => (s.day === today(now) ? { calls: s.calls || 0, failed: s.failed || 0 } : { calls: 0, failed: 0 });

// The stories most likely to get a top slot, best first, one section after the other. `first` = rows a page is about to show.
export function* candidatesGen(arts, { now = Date.now(), first = [], cats = Object.keys(arts || {}), have = {}, max = BATCH * PER_OPEN } = {}) {
  const got = new Set(), out = [], per = [];
  const add = (a, n) => { const k = keyOf(a && a.title); if (!k || got.has(k) || have[k] || out.length >= max) return false; got.add(k); out.push({ t: a.title, s: a.source, n }); return true; };
  for (const a of first) add(a, a._clusterSize || a.outlets || 1);
  for (const cat of cats) {
    const list = (arts[cat] || []).filter(a => a && a.title && a.link && !isPromoItem(a) && now - new Date(a.pubDate) < 864e5); yield;
    const rows = []; for (const c of yield* clusterStoriesGen(list)) {
      if (rows.length % 8 === 7) yield; const ms = expandMembers(c);
      rows.push({ c, n: familySet(ms).size || 1, score: importanceScore({ title: c.title, desc: c.desc, cat: c.cat || cat, pubDate: c.pubDate, _clusterMembers: ms }, { now, cat }).score });
    }
    per.push(rows.sort((x, y) => y.score - x.score));
  }
  for (let i = 0, live = true; live && out.length < max; i++) { live = false; for (const rows of per) if (rows[i]) { live = true; add(rows[i].c, rows[i].n); } }
  return out;
}

// One call. → { ok, reason, labels saved }
export async function ask(items, { now = Date.now, fetchImpl = (...a) => fetch(...a) } = {}) {
  const s = readSaved(now()), c = count(s, now());
  if (c.calls >= DAY_CAP) { report({ callsToday: c.calls, last: 'daily limit reached' }); return { ok: false, reason: 'cap' }; }
  save({ ...s, day: today(now()), calls: c.calls + 1, failed: c.failed }); let d;
  try { const r = await fetchImpl('/api/summarize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'editor', items }), signal: AbortSignal.timeout(16000) }); d = await r.json(); } catch (e) { d = { ok: false, reason: e && /Timeout|Abort/.test(e.name) ? 'timeout' : 'no connection' }; }
  const at = now(), fresh = readSaved(at), got = d && d.ok === true && Array.isArray(d.labels) ? d.labels.filter(l => l && items[l.i]) : [], labels = { ...fresh.labels };
  for (const l of got) labels[keyOf(items[l.i].t)] = [l.l, l.r, items[l.i].n, (l.q || []).join(' '), at];
  const kept = Object.entries(labels).filter(([, v]) => at - v[4] < KEEP_MS).sort((x, y) => y[1][4] - x[1][4]).slice(0, MAX_KEPT), n = count(fresh, at), failed = n.failed + (got.length ? 0 : 1);
  save({ day: today(at), calls: Math.max(n.calls, c.calls + 1), failed, labels: Object.fromEntries(kept) });
  report({ callsToday: Math.max(n.calls, c.calls + 1), failedToday: failed, saved: kept.length, last: got.length ? `${got.length} of ${items.length} labelled` : (d && d.reason) || 'bad answer', by: (d && d.model) || null, thrownAway: (d && d.bad) || 0 });
  return { ok: got.length > 0, reason: got.length ? null : (d && d.reason) || 'bad-output', labels: got.length };
}

let busy = null; // one at a time: the Briefing joins a call that is already on its way
const wait = ms => new Promise(r => setTimeout(r, ms));
export function judge(arts, { calls = 1, gapMs = GAP_MS, idle = f => f(), now = Date.now, ...opts } = {}) {
  if (!EDITOR_ON) return Promise.resolve(0); if (busy) return busy;
  const go = async () => {
    const todo = await runSliced(candidatesGen(arts, { ...opts, now: now(), have: readSaved(now()).labels, max: BATCH * calls }), { label: 'editor' }); let done = 0;
    for (let i = 0; i < calls; i++) {
      const items = (todo || []).slice(i * BATCH, (i + 1) * BATCH); if (items.length < MIN_NEW) { if (!i) report({ last: `${items.length} new headlines, no call` }); break; }
      if (i) { await wait(gapMs); if (typeof document !== 'undefined' && document.hidden) break; }
      const r = await ask(items, { now }); if (!r.ok) break; done += r.labels;
    }
    return done;
  };
  busy = go().catch(e => { report({ last: String((e && e.name) || 'error') }); return 0; }).finally(() => { busy = null; }); return busy;
}
// For the Briefing: at most six seconds, then it goes on with whatever is there.
export const judgeSoon = (arts, opts = {}) => Promise.race([judge(arts, { calls: 1, ...opts }), wait(WAIT_MS).then(() => 0)]);
