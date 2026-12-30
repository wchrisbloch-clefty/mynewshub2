// R103 — one AI run: the same route and record as before (R40, R55), every sentence checked against its own story (R107), for whichever briefing type asked.
const DEBUG = () => typeof window !== 'undefined' && !!window.__dbg; // set by the debug module (JSX: node tests cannot load it); the address may have changed by the time this file loads
import { checkLines } from './check.js';
import * as last from './last-run.js';
const dbg = v => { if (DEBUG()) { try { window.__dbg.briefingAi = v; } catch { /* report only */ } } };
export const noteSkipped = reason => dbg({ ok: null, status: 'skipped', skipped: { reason }, attempts: [], lastRun: last.getLastRun() });
// → { body } · { body: '', headlinesOnly: true } (the list stands alone) · { error } (no AI answered)
export async function runBriefing({ type, trigger, prompt, items, dateStr, fetchAISummary, startedAt, sortMs = 0, stories = 0 }) {
  const iso = new Date(startedAt).toISOString(), base = { trigger, type, startedAt: iso, skipped: null };
  dbg({ ok: null, status: 'running', attempts: [], lastRun: last.getLastRun(), ...base });
  try {
    const t0 = Date.now(), r = await fetchAISummary({ type: 'article', title: `News Briefing — ${dateStr}`, content: prompt, mode: 'briefing-gen' }), ok = !!r.summary, requestMs = Date.now() - t0, serverMs = Number.isFinite(r.totalMs) ? r.totalMs : null;
    const g = ok ? checkLines(r.summary, items) : { body: '', sentences: [] };
    const attempts = r.attempts || [], won = ok && r.provider && !attempts.some(a => a && a.model === r.model && (a.ok || Number(a.status) < 300));
    const lastRun = last.saveLastRun(last.makeLastRun({ at: startedAt, trigger, ok, totalMs: Date.now() - startedAt, timing: { prepMs: t0 - startedAt, prep: { chunkMs: 0, sortMs, promptMs: Math.max(0, t0 - startedAt - sortMs), stories }, requestMs, serverMs }, retired: r.retired || [], winner: ok ? { provider: r.provider, model: r.model, finishReason: r.finishReason } : null, attempts: won ? [...attempts, { provider: r.provider, model: r.model, status: 200, errorClass: 'ok', path: null }] : attempts }));
    dbg({ ok, error: ok ? null : r.error || 'empty-summary', winner: ok ? { provider: r.provider || null, model: r.model || null } : null, totalMs: requestMs, serverMs, attempts: attempts.map(a => ({ provider: a.provider, model: a.model, reason: a.reason, status: a.status || null, ms: a.ms ?? null })), headlinesOnly: !!g.headlinesOnly, sentences: g.sentences.map(x => ({ ...x, item: x.item.slice(0, 120), sentence: x.sentence.slice(0, 200) })), lastRun, status: 'done', ...base });
    return ok ? { body: g.body, headlinesOnly: g.headlinesOnly, lines: g.sentences.filter(x => x.used).map(x => ({ link: x.link, text: x.text })) } : { error: 'AI summary unavailable' };
  } catch (e) { if (DEBUG()) { try { console.warn('[briefing] generate failed', e); } catch { /* */ } } return { error: 'AI summary unavailable' }; }
}
