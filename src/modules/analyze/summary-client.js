// The /api/summarize client: extract first, three honest tiers. Moved out of App.jsx in R76 (lazy chunk).
import { PROMPT_VERSION } from '../../../lib/ai-models.js';

const EXTRACT_MODES = new Set(['summary','takeaways','explain','bias','related','brief']);
const PREVIEW_MIN = 120; // same floor as App.jsx
// Stable small hash (djb2) → a per-STORY cache token on the summarize URL. The request
// URL is the only thing a URL-keyed cache (CDN/proxy) can key on; `?pv=` alone is
// identical for every story, so without a per-story token two different articles would
// share one cache entry the moment this endpoint were ever GET/edge-cached. (See the
// 1d note in /api/summarize.js — POST is what masks the collision today.)
const hashKey = s => { let h = 5381; const str = String(s||''); for (let i=0;i<str.length;i++) h = ((h*33) ^ str.charCodeAt(i)) >>> 0; return h.toString(36); };
// R11b: the server's briefing budget is 20 s (lib/ai-models.js BRIEFING_BUDGET) — wait budget + 2 s so
// the server's answer (winner OR the full attempts[] of a failure) always arrives.
const BRIEFING_CLIENT_WAIT_MS = 22000;
export async function fetchAISummary({type, title, content, mode='summary', url, signal, detail}) {
  // Extract-first, three honest tiers:
  //   (a) real extracted body        → normal summary
  //   (b) extraction failed, but a usable RSS preview exists → summarize it, LABELLED
  //   (c) neither                    → honest "unavailable", generate nothing
  // A YouTube video with no captions goes straight to (c): we never summarize a
  // video's description in place of its transcript.
  let body = content;
  let fromPreview = false;
  let excerptReason = '';   // AI2: the closed-list reason code when we ran on an excerpt
  let excerptCopy = '';     // AI2: reason-specific copy ("Paywalled by …", "Timed out …")
  if (url && EXTRACT_MODES.has(mode)) {
    // AE2 bundle offset: the extractor only runs when a reader/analyze action fires, so load it
    // on demand instead of in the initial chunk. AI2: ONE shared getArticleText — the resolver
    // chain (RSS → direct → GNews redirect → AMP → Firecrawl → excerpt) lives server-side and
    // returns a reason code + excerpt-mode body so this never dead-ends.
    const { getArticleText } = await import('../extractor');
    const art = await getArticleText(url, { rssText: content, signal });
    if (art.canceled) return { summary:'', error:'', canceled:true };  // user hit Cancel — neutral, not an error
    if (art.text && !art.excerpt) {
      body = art.text;                                  // tier (a): real extracted body
    } else if (art.text && art.excerpt) {
      body = art.text; fromPreview = true;              // tier (b): server excerpt mode
      excerptReason = art.reason; excerptCopy = art.copy;
    } else if (art.kind !== 'youtube' && (content || '').trim().length >= PREVIEW_MIN) {
      body = (content || '').trim(); fromPreview = true; // tier (b'): client RSS preview
      excerptReason = art.reason; excerptCopy = art.copy;
    } else {                                            // tier (c): nothing usable — honest reason + retry
      return { summary:'', error: art.copy || 'Full text unavailable', reason: art.reason, unavailable:true, retry: art.reason==='timeout'||art.reason==='upstream-error' };
    }
    // ADD-2.4: thin-text honesty — if the only text is the title (or < 300 chars), do NOT summarize
    // it into a restated headline. Signal the caller to show a "not enough text" state instead.
    if (fromPreview) {
      const b = String(body || '').trim();
      const head = String(title || '').trim().slice(0, 60).toLowerCase();
      if (b.length < 300 || (head && b.slice(0, 60).toLowerCase() === head)) {
        return { summary:'', error:'', notEnoughText:true, reason: excerptReason };
      }
    }
  }
  try {
    // `pv` puts the prompt version in the request URL, so it is part of the cache key:
    // bumping PROMPT_VERSION after a buildSystem() change retires the old cached
    // summaries instead of letting them be served for the rest of the stale window.
    // `k` is a per-(story,mode) token so distinct stories can never collide on one
    // cache entry (1d). It is derived from the extraction target url when present,
    // else the title, so the same story+mode is stable across reloads.
    const ck = hashKey(`${url || title || ''}|${mode}|${mode==='summary'?(detail||'detailed'):''}`);
    // Combine the per-mode timeout with the reader's Cancel signal so Cancel aborts the summarize too.
    const toSig = AbortSignal.timeout(mode==='briefing-gen'?BRIEFING_CLIENT_WAIT_MS:mode==='takeaways'?18000:22000);
    const reqSig = signal && AbortSignal.any ? AbortSignal.any([toSig, signal]) : (signal || toSig);
    const r = await fetch(`/api/summarize?pv=${encodeURIComponent(PROMPT_VERSION)}&k=${ck}`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({type,title,content:body,mode,preview:fromPreview,detail:detail||'detailed'}),
      signal: reqSig,
    });
    if (!r.ok) {
      const e=await r.json().catch(()=>({}));
      const detail=e.error||`HTTP ${r.status}`;
      // The API now says what each provider did; keep it out of the UI string but log it,
      // so "everything timed out" is distinguishable from "no keys" when debugging.
      if (Array.isArray(e.attempts)) console.warn('[summarize] cascade failed', e.attempts);
      if (r.status===500&&/API_KEY/i.test(detail)) return {summary:'',error:'No AI provider configured.'};
      if (r.status===504) return {summary:'',error:'Timed out — try again.'};
      return {summary:'',error:`Unavailable (${detail.slice(0,100)})`, attempts:e.attempts, totalMs:e.totalMs, retired:e.retired};
    }
    const data=await r.json();
    return {summary:data.summary||'', error:'', provider:data.provider||'', model:data.model||'', promptVersion:data.promptVersion||'', fromPreview, excerptReason, excerptCopy, retired:data.retired, finishReason:data.finishReason||null, attempts:data.attempts, totalMs:data.totalMs};
  } catch(err) {
    if (signal && signal.aborted) return {summary:'',error:'',canceled:true};  // user Cancel — neutral
    return {summary:'',error:err.name==='TimeoutError'?'Timed out':'Network error'};
  }
}
