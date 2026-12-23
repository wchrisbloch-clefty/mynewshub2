// V5b (AU) — classify a source's load outcome for the health report (PURE, unit-tested).
//   ok      — returned fresh items this load
//   stale   — empty this load, served from last-good cache
//   skipped — in negative-cache backoff, not fetched
//   quiet   — fetched cleanly (no transport error, HTTP <400) but returned 0 fresh items and had no
//             cache: REACHABLE, just nothing new. Watcher Guru is quiet for long stretches; calling
//             that "down" cried wolf. QUIET ≠ DOWN.
//   down    — a transport error (non-"empty" reason) or an HTTP ≥400 with nothing to show.
export function sourceStatus({ okFresh, stale, skipped, reason, status } = {}) {
  if (okFresh) return 'ok';
  if (reason === 'dead-feed') return reason; // R87: it answers, but only with items older than 30 days
  if (stale) return 'stale';
  if (skipped) return 'skipped';
  // R60: a publisher with NO public feed whose fallback failed is LIMITED (shown in the Sources page detail
  // only) — not "down": nothing is broken on our side or theirs that a refresh would fix.
  if (/^blocked-by-publisher/.test(String(reason || ''))) return 'limited';
  const errored = (!!reason && reason !== 'empty') || Number(status) >= 400;
  return errored ? 'down' : 'quiet';
}
// R60: the header chip counts a REAL feed only after it fails on 2 consecutive loads (one blip is noise).
const STREAK_KEY = 'mnh_src_downstreak_v1';
let _raw = null, _val = {}; // R76: ~90 sources report in at startup; parse again only when the stored text changed
const _rd = () => { try { const t = localStorage.getItem(STREAK_KEY) || '{}'; if (t !== _raw) { _val = JSON.parse(t) || {}; _raw = t; } return _val; } catch { return {}; } };
export function noteSourceLoad(name, st) { if (!name) return; try { const m = _rd(); m[name] = st === 'down' ? (m[name] || 0) + 1 : 0; const t = JSON.stringify(m); if (t !== _raw) { localStorage.setItem(STREAK_KEY, t); _raw = t; } } catch { /* storage blocked */ } }
export function downStreak(name) { return _rd()[name] || 0; }

// R21 (b): the "N sources unavailable" pill counts DOWN + STALE rows only (quiet/retired/skipped are not).
export function unavailableCount(rows) { return (rows || []).filter(r => r && (r.status === 'stale' || (r.status === 'down' && downStreak(r.feedName || r.name) >= 2))).length; } // R60: limited never counts; down needs 2 loads in a row
