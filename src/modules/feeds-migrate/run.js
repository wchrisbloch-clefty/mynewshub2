// The one-time upgrades of a saved feed list, moved out of App.jsx as they were (Round 26: room in the first load). App loads this file once,
// after the first drawing, in place of ah.js and later.js, which now come with it.
import { migrateFeedsAH } from './ah.js';
import { laterMoves } from './later.js';

export async function bringUpToDate({ ld, sv, setFeeds, dropRemovedFeeds, DEFAULT_FEEDS, FEEDS_MIG_V }) {
  // AF1: Z2 (category moves) then AE (add-only new defaults + de-dup) — chained, both idempotent, once per device.
  if (ld('feeds', null) && ld('feedsMigV', 0) < FEEDS_MIG_V) await import('./index.js').then(m => setFeeds(prev => {
    const z2 = m.migrateFeedsZ2(prev), ae = m.migrateFeedsAE(z2.feeds, DEFAULT_FEEDS), next = dropRemovedFeeds(ae.feeds);
    try { sv('feeds', next); sv('feedsMigV', FEEDS_MIG_V); sv('feedsAEAdded', ae.added); } catch {}
    return next;
  })).catch(() => {});
  setFeeds(prev => {
    const r = migrateFeedsAH(prev, DEFAULT_FEEDS);
    if (r.changed) { try { sv('feeds', r.feeds); } catch {} return r.feeds; }
    return prev;
  });
  // R26: booth-verified feed URL changes + Axios Markets removal, patched onto SAVED feeds by name
  if (ld('feeds', null)) setFeeds(prev => { // R26, R127
    const r = laterMoves(prev, DEFAULT_FEEDS);
    if (r.changed) { try { sv('feeds', r.feeds); } catch {} return r.feeds; }
    return prev;
  });
}
