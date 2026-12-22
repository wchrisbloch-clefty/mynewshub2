// ─── MORNING BRIEFING INLINE (v19 enhanced) ──────────────────────────────────
// One synthesized paragraph + 3–5 bullets + "Updated Xm ago" + a visible Refresh button. No card, no border.
// R68: moved out of App.jsx unchanged — it only ever renders on the Briefing page, so it ships in that page's
// chunk instead of the first load. App helpers arrive as props, like the rest of BriefingPage.
import { useState, useMemo, useEffect, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import { fiveThings, briefingSections, briefingAutoPlan } from './fiveThings.js'; // R11, R21
import { isPromoItem } from '../breaking';
import { DEBUG } from '../debug';

export function MorningBriefingInline({ arts, excludeCats, CATS, BRIEFING_EXCLUDE_CATS, briefingSourceList, fetchAISummary, ld, sv }) {
  const effectiveExclude = excludeCats || BRIEFING_EXCLUDE_CATS;
  const [body, setBody]       = useState('');   // main paragraph
  const [bullets, setBullets] = useState([]);   // array of strings
  const [ts, setTs]           = useState(null); // timestamp of last gen
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const dateStr = new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  // AQ3: after 8s with no AI result, fall back to a DETERMINISTIC Quick digest (top 3 per category
  // from the feeds already loaded) so Briefing never sits on "Generating…".
  const [slowBrief, setSlowBrief] = useState(false);
  useEffect(() => { if (!loading) { setSlowBrief(false); return undefined; } const id = setTimeout(() => setSlowBrief(true), 8000); return () => clearTimeout(id); }, [loading]);
  // R11: the deterministic "5 things" — ONE cluster pass across categories (a story appears once),
  // ranked by importance (not first-per-category recency). Renders with no AI at all.
  const quickDigest = useMemo(() => fiveThings(arts, { exclude: excludeCats || BRIEFING_EXCLUDE_CATS }), [arts, excludeCats]);

  // Parse AI output: first non-bullet paragraph = body, bullets = takeaways
  const parseBriefing = (text) => {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const paragraphs = [];
    const bulletLines = [];
    for (const line of lines) {
      // Match -, •, *, or numbered bullets
      const m = line.match(/^(?:[-•*]|\d+[.)])\s+(.+)$/);
      if (m) bulletLines.push(m[1].trim());
      else paragraphs.push(line);
    }
    // Body = joined non-bullet paragraphs (usually just one)
    return { body: paragraphs.join(' '), bullets: bulletLines.slice(0, 5) };
  };

  const generate = useCallback(async (trigger = 'manual') => {
    setLoading(true); setError('');
    try { // R55: whatever throws, the page ends in an honest state, never a stuck spinner
    // R21 (c): an attempt row exists the moment generation STARTS (updated when it ends) — a browser that
    // gives up mid-request still leaves a record; briefingAi was null on a stale open.
    const _startedAt = Date.now();
    if (DEBUG && typeof window !== 'undefined') { try { (window.__dbg = window.__dbg || {}).briefingAi = { ok: null, status: 'running', trigger: typeof trigger === 'string' ? trigger : 'manual', startedAt: new Date(_startedAt).toISOString(), attempts: [], skipped: null, lastRun: null }; import('./last-run.js').then(m => { try { if (window.__dbg.briefingAi && window.__dbg.briefingAi.status === 'running') window.__dbg.briefingAi.lastRun = m.getLastRun(); } catch {} }).catch(() => {}); } catch {} }

    // ── TIER 1: Priority briefing sources (Axios, Morning Brew, Morning Wire, Bloomberg) ──
    // Pull the latest 1-2 articles from each priority source. These are
    // labeled as "anchor" content for the AI synthesis.
    // R17: the guard is lazy — only a Generate pays for it (keeps it out of the initial chunk)
    const { briefingInputOk, guardSentences, sentencesOf } = await import('./guard.js');
    const _tChunk = Date.now(); // R74: prep = chunk + story sort + prompt build
    const allArts = Object.values(arts).flat().filter(a => !isPromoItem(a) && briefingInputOk(a)); // K3 · R17 (c): same filter as the 5 things
    const tier1 = [];
    const tier1Keys = new Set(); // dedup keys for Tier 2 to filter against
    briefingSourceList().forEach(srcName => {
      const matches = allArts
        .filter(a => a.source === srcName)
        .sort((a,b) => new Date(b.pubDate) - new Date(a.pubDate))
        .slice(0, 2);
      matches.forEach(a => {
        tier1.push({...a, _priority: srcName});
        const key = a.title.slice(0,60).toLowerCase().replace(/\s+/g,'');
        tier1Keys.add(key);
      });
    });

    // ── TIER 2: per-category headlines (R11: one cluster pass, importance-ranked, deduped vs Tier 1) ──
    const tier2 = {};
    const taken = new Set(tier1.map(a => a.link));
    for (const [cat, items] of Object.entries(briefingSections(arts, { exclude: effectiveExclude, taken }))) tier2[cat] = items.map(a => a.title);
    const _tSort = Date.now();

    // Build the structured AI prompt
    const tier1Block = tier1.length > 0
      ? `PRIORITY BRIEFINGS (today's authoritative summaries from Axios, Morning Brew, Morning Wire, Bloomberg):\n${tier1.map(a => `• [${a.source}] ${a.title}`).join('\n')}`
      : '';
    const tier2Block = Object.entries(tier2).map(([cat, hl]) =>
      `${CATS[cat]?.label || cat.toUpperCase()}:\n${hl.map(t => `• ${t}`).join('\n')}`
    ).join('\n\n');

    const prompt = `You are synthesizing a smart professional briefing in the style of Morning Brew + Axios + Bloomberg 5 Things — punchy, specific, no fluff. A busy executive checks this multiple times a day.

${tier1Block}

FRESH HEADLINES BY CATEGORY:
${tier2Block}

OUTPUT FORMAT:
1. A punchy 3-4 sentence opening paragraph synthesizing the day's biggest story or theme. Be specific and name the actual stories. Lead with what changed today, not what's ongoing.
2. 5-7 bullet takeaways covering the most important news across the categories above. Each bullet must:
   - Start with a dash marker (-)
   - Be one specific sentence (no fluff)
   - Name the actual story/people/companies
   - Cover different categories (don't pile up bullets in one area)
   - Reference Tier 1 priority briefings where relevant
Output ONLY the paragraph followed by the bullets. No headers, no labels, no closing remarks.`;

    const _t0 = Date.now(); const _prepMs = _t0 - _startedAt; // R55: client prep (lazy guard chunk + input build)
    const {summary, error:err, attempts, totalMs: serverMs, provider: winProvider, model: winModel, retired: _retired, finishReason: _finish} = await fetchAISummary({
      type:'article',
      title:`News Briefing — ${dateStr}`,
      content: prompt,
      mode:'briefing-gen',
    });
    let droppedSentences = [];
    if (summary) {
      const parsed = parseBriefing(summary.trim());
      // R17 (d): every number / proper noun in a sentence must come from an input title, else drop it.
      const inputTitles = [...tier1.map(a => a.title), ...Object.values(tier2).flat()];
      const gb = guardSentences(sentencesOf(parsed.body), inputTitles);
      const gl = guardSentences(parsed.bullets, inputTitles);
      droppedSentences = [...gb.dropped, ...gl.dropped];
      const b = gb.kept.join(' '); const bs = gl.kept;
      if (!b && !bs.length) { setError('AI summary did not match today\'s headlines — showing the 5 things only'); }
      else {
      const now = Date.now();
      setBody(b);
      setBullets(bs);
      setTs(now);
      // F4: persist today's briefing so a remount shows it without re-spending, and
      // "Refresh" vs "Generate" reflects whether today's briefing already exists.
      try { sv('briefingCache', { date: new Date().toDateString(), body: b, bullets: bs, ts: now }); } catch {}
      }
    } else {
      // R55: honest one-line state when every provider failed — never a spinner or a blank
      setError('AI summary unavailable — showing the five things.');
      if (DEBUG && err) { try { console.warn('[briefing] all providers failed:', String(err).slice(0, 300)); } catch {} }
    }
    const _requestMs = Date.now() - _t0;
    // R11: the report says WHY the AI briefing is unavailable — per-provider reason/status/model from
    // /api/summarize's cascade (no keys: the server never echoes them). 'no-key' everywhere = env var.
    // R40: the run is KEPT (memory + sessionStorage) — lazy module, so the initial chunk doesn't carry it
    const _lr = await import('./last-run.js'); const _lastRun = _lr.saveLastRun(_lr.makeLastRun({ at: _startedAt, trigger: typeof trigger === 'string' ? trigger : 'manual', ok: !!summary, totalMs: Date.now() - _startedAt, timing: { prepMs: _prepMs, prep: { chunkMs: _tChunk - _startedAt, sortMs: _tSort - _tChunk, promptMs: _t0 - _tSort, stories: allArts.length }, requestMs: _requestMs, serverMs: Number.isFinite(serverMs) ? serverMs : null }, retired: _retired || [], winner: summary ? { provider: winProvider, model: winModel, finishReason: _finish } : null, attempts: (summary && winProvider && !(attempts || []).some(a => a && a.model === winModel && (a.ok || Number(a.status) < 300))) ? [...(attempts || []), { provider: winProvider, model: winModel, status: 200, errorClass: 'ok', path: null }] : attempts || [] }));
    if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; window.__dbg.briefingAi = { ok: !!summary, error: summary ? null : (err || 'empty-summary'), winner: summary ? { provider: winProvider || null, model: winModel || null } : null, totalMs: Date.now() - _t0, serverMs: serverMs ?? null, attempts: (attempts || []).map(a => ({ provider: a.provider, model: a.model, reason: a.reason, status: a.status || null, ms: a.ms ?? null })), droppedSentences, lastRun: _lastRun, status: 'done', trigger: typeof trigger === 'string' ? trigger : 'manual', startedAt: new Date(_startedAt).toISOString(), skipped: null }; /* R11b: totalMs = client wall clock; serverMs = the budgeted cascade */ } catch {} }
    } catch (e) { setError('AI summary unavailable — showing the five things.'); if (DEBUG) { try { console.warn('[briefing] generate failed', e); } catch {} } }
    finally { setLoading(false); }
  }, [arts, dateStr]);

  // AI1.7(a): auto-generate ONCE on the first open of the day when no briefing exists yet. Cost guard:
  // a per-day 'briefingAutoTried' flag ensures at most ONE auto request per day even if it fails, and
  // a cached briefing for today short-circuits it. Progress shows via `loading`; on failure the manual
  // button below remains the fallback. Manual Refresh is unchanged.
  useEffect(() => {
    try {
      const today = new Date().toDateString();
      const c = ld('briefingCache', null);
      // R21 (c): the page promises "regenerates when stale (90+ min) each time you open it" — keep it.
      // An auto attempt is rate-limited to one per 90 min (a failing provider can't re-spend on every
      // open); whenever no attempt starts, briefingAi.skipped says why.
      // R61: the guard chunk is the first thing Generate awaits (part of timing.prepMs) — warm it on idle.
      try { (window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => { import('./guard.js').catch(() => {}); }); } catch {}
      const plan = briefingAutoPlan({ cache: c, today, now: Date.now(), lastAutoAt: Number(ld('briefingAutoAt', 0)) || 0 });
      if (c && c.date === today) { setBody(c.body || ''); setBullets(c.bullets || []); setTs(c.ts || null); }
      if (plan.run) { sv('briefingAutoAt', Date.now()); generate('auto'); }
      else if (DEBUG && typeof window !== 'undefined') { try { (window.__dbg = window.__dbg || {}).briefingAi = { ok: null, status: 'skipped', skipped: { reason: plan.reason }, attempts: [], lastRun: null }; import('./last-run.js').then(m => { try { window.__dbg.briefingAi.lastRun = m.getLastRun(); } catch {} }).catch(() => {}); /* R40: the previous run stays visible (lazy) */ } catch {} }
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Freshness indicator: green <30min, amber older
  const tsLabel = useMemo(() => {
    if (!ts) return null;
    const age = (Date.now() - ts) / 60000;
    if (age < 1) return { text: 'Just now', stale: false };
    if (age < 60) return { text: `${Math.floor(age)}m ago`, stale: age >= 30 };
    return { text: `${Math.floor(age/60)}h ago`, stale: true };
  }, [ts]);

  return (
    <section className="briefing-inline">
      <div className="briefing-inline-head">
        <div className="briefing-inline-label-row">
          <span className="briefing-inline-label">The Briefing</span>
          <span className="briefing-inline-date">{dateStr}</span>
          {tsLabel && (
            <span className="briefing-inline-ts">
              <span className={`briefing-inline-ts-dot ${tsLabel.stale?'stale':''}`}/>
              Briefing generated {tsLabel.text === 'Just now' ? 'just now' : tsLabel.text}
            </span>
          )}
        </div>
        {/* F4: ONE button — Generate when no briefing exists for today, Refresh otherwise.
            Disabled while running (debounces double taps); one press = one generation. */}
        <button className="briefing-inline-refresh-btn" onClick={generate} disabled={loading}>
          {loading ? 'Generating…' : body ? <><RefreshCw size={12} aria-hidden="true"/> Refresh briefing</> : "Generate today's briefing"}
        </button>
      </div>
      <div className="briefing-inline-sources">
        <span className="briefing-src-pill">{briefingSourceList().join(' · ')}</span>
        <span className="briefing-src-pill">Top headlines per category</span>
      </div>
      {body
        ? <p className="briefing-inline-body" dangerouslySetInnerHTML={{__html: body.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')}}/>
        : quickDigest.length
          ? (
            // R11: the deterministic "5 things" ALWAYS renders when there is no AI paragraph — it needs
            // no AI. The label is honest: "generating" while the request runs, "unavailable" only after
            // it actually failed (it used to say "unavailable" at 8 s while still generating).
            <div className="briefing-quick">
              <div className="briefing-quick-head">5 things{loading ? (slowBrief ? ' — AI summary still generating…' : '') : error ? ' — AI summary unavailable' : ''}
                {error && !loading && <button className="sport-retry-inline" onClick={generate}>Retry</button>}</div>
              <ol className="briefing-quick-list briefing-five">
                {quickDigest.map((r, i) => (
                  <li key={i}><a href={r.item.link} target="_blank" rel="noopener noreferrer">{r.item.title}</a> <span className="briefing-quick-src">{r.item.source}</span></li>
                ))}
              </ol>
            </div>
          )
          : error
            ? <p className="briefing-inline-empty">Generation failed: {error}. Press “Generate today's briefing” to try again.</p>
            : loading
              ? <p className="briefing-inline-empty">Synthesizing today's headlines…</p>
              : <p className="briefing-inline-empty">No briefing yet today — press “Generate today's briefing”.</p>}
      {bullets.length > 0 && (
        <ul className="briefing-inline-bullets">
          {bullets.map((b, i) => (
            <li key={i} dangerouslySetInnerHTML={{__html: b.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')}}/>
          ))}
        </ul>
      )}
    </section>
  );
}
