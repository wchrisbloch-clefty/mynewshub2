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
  if (stale) return 'stale';
  if (skipped) return 'skipped';
  const errored = (!!reason && reason !== 'empty') || Number(status) >= 400;
  return errored ? 'down' : 'quiet';
}

// R21 (b): the "N sources unavailable" pill counts DOWN + STALE rows only (quiet/retired/skipped are not).
export function unavailableCount(rows) { return (rows || []).filter(r => r && (r.status === 'down' || r.status === 'stale')).length; }
