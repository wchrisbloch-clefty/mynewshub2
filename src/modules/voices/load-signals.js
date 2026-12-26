// R122 — the tiles of one category's top three voices (moved out of App.jsx as it was; loads with its first use).
import { isPromoItem } from '../breaking';

export async function loadSignals(cat, opts, { voices, setVoiceSignals, fetchWithTimeout, ld, sv }) {
  // Top-3 cap (E5 cost): only the first 3 confirmed voices per category (user's order)
  // drive the lanes. E3/E6: server lanes (search/YouTube/RSSHub) + the EXISTING Reddit
  // lane (/api/signals?kind=discussions) are auto; the EXISTING X lane (x-pulse) is
  // click-to-load only (opts.includeX). All tiles are ranked together and promo-filtered
  // (reusing isPromoItem from the breaking module). No AI, no polling.
  const relevant = (voices || [])
    .filter(v => v.category === cat && v.status === 'confirmed' && v.handles && Object.keys(v.handles).length)
    .slice(0, 3);
  if (!relevant.length) { setVoiceSignals(s => ({ ...s, [cat]: { tiles: [], failures: [], loading: false, loaded: true } })); return; }
  setVoiceSignals(s => ({ ...s, [cat]: { ...(s[cat] || {}), loading: true, loaded: true, xLoaded: opts.includeX || (s[cat] && s[cat].xLoaded) } }));
  const failures = [];
  const tiles = [];
  // Free server lanes (YouTube + RSSHub). Lane 1 search is a separate GET below.
  try {
    const r = await fetchWithTimeout('/api/signals?kind=voice-signals', 10000, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voices: relevant, category: cat, limit: 8 }) });
    const d = r.ok ? await r.json() : { tiles: [], failures: [{ source: 'voices', reason: `HTTP ${r.status}` }] };
    (d.tiles || []).forEach(t => tiles.push(t));
    (d.failures || []).forEach(f => failures.push(f));
  } catch { failures.push({ source: 'voices', reason: 'unreachable' }); }
  // item 1: Lane 1 (search) via the edge-cacheable GET /api/voice-search, with a 24h
  // per-voice localStorage cache — a repeat load within 24h makes ZERO search calls.
  await Promise.all(relevant.map(async v => {
    const ck = `vsearch_${v.id}`;
    const cached = ld(ck, null);
    if (cached && cached.t && (Date.now() - cached.t) < 86400000) { if (cached.tile) tiles.push(cached.tile); return; }
    try {
      const pk = Object.keys(v.handles)[0] || 'x';
      const r = await fetchWithTimeout(`/api/signals?kind=voice-search&q=${encodeURIComponent(v.name)}&handle=${encodeURIComponent(v.handles[pk] || '')}&platform=${encodeURIComponent(pk)}`, 9000);
      if (r.ok) { const d = await r.json(); if (d.tile) tiles.push(d.tile); sv(ck, { t: Date.now(), tile: d.tile || null }); }
      else failures.push({ source: `${v.name} · search`, reason: `HTTP ${r.status}` });
    } catch { failures.push({ source: `${v.name} · search`, reason: 'unreachable' }); }
  }));
  // E6 Reddit lane (auto, free) — the EXISTING /api/signals?kind=discussions endpoint.
  await Promise.all(relevant.filter(v => v.handles.reddit || true).map(async v => {
    try {
      const r = await fetchWithTimeout(`/api/signals?kind=discussions&q=${encodeURIComponent(v.name)}`, 8000);
      if (r.ok) { const d = await r.json(); (d.reddit || []).slice(0, 2).forEach(p => tiles.push({ platform: 'reddit', who: v.name, url: p.url || p.link, title: p.title, ageHours: p.ageHours ?? 18, tier: 'inferred', source_class: 'social' })); }
      else failures.push({ source: `${v.name} · reddit`, reason: `HTTP ${r.status}` });
    } catch { failures.push({ source: `${v.name} · reddit`, reason: 'unreachable' }); }
  }));
  // E6 X lane — click-to-load ONLY (x-pulse costs money). Fetched only when requested.
  if (opts.includeX) {
    const X = await import('../links/xstate.js'); // R106: one device count for every X reader
    await Promise.all(relevant.filter(v => v.handles.x).map(async v => {
      try {
        if (!X.xTap()) return failures.push({ source: 'x', reason: X.X_CAP_MSG });
        const r = await fetchWithTimeout(`/api/signals?kind=xpulse&topic=${encodeURIComponent(v.name)}`, 5e4);
        if (r.ok) { const d = await r.json(); if (d.error) failures.push({ source: `${v.name} · x`, reason: d.error }); (d.takes || []).slice(0, 2).forEach(p => tiles.push({ platform: 'x', who: v.name, url: p.url || p.link, title: p.text || p.title || '', ageHours: p.ageHours ?? 12, tier: 'inferred', source_class: 'social' })); }
        else failures.push({ source: `${v.name} · x`, reason: `HTTP ${r.status}` });
      } catch { failures.push({ source: `${v.name} · x`, reason: 'unreachable' }); }
    }));
  }
  // Item 8: strip promos/sportsbook; rank all lanes together; cap 4.
  const clean = tiles.filter(t => t && t.title && !isPromoItem({ title: t.title, source: t.who, link: t.url }));
  const { rankByVelocity, signalFor } = await import('../../../lib/voices/velocity').catch(() => ({ rankByVelocity: l => l.slice(0, 4), signalFor: () => 0 }));
  const ranked = rankByVelocity(clean.map(t => ({ ...t, signal: t.signal || signalFor(t) })), { limit: 4 });
  setVoiceSignals(s => ({ ...s, [cat]: { tiles: ranked, failures, loading: false, loaded: true, xLoaded: opts.includeX || (s[cat] && s[cat].xLoaded), hasX: relevant.some(v => v.handles.x) } }));
}
