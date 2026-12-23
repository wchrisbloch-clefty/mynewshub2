// R76 — everything the ranking engine decides, as text, for one fixed clock and three pools: the live-shaped pool,
// the Dec 12 headlines and the real-shape fixtures. `root` lets the same code run against another checkout.
import { createHash } from 'crypto';
import { livePool, byFeed } from './livepool.mjs';
export const NOW = Date.parse('2026-12-22T21:00:00Z');
const T = a => `${a.title}|${a.source}|${a.link || ''}`;
export async function snapshot(root = '../../src') {
  const real = Date.now; Date.now = () => NOW; const out = {};
  try {
    const m = p => import(new URL(`${root}/modules/${p}`, import.meta.url));
    const [C, E, I, N, B, TP, TH, TS] = await Promise.all(['clustering/index.js', 'top-stories/event.js', 'importance/index.js', 'connections/connections.js', 'breaking/index.js', 'threads/topics.js', 'top-headlines/select.js', 'top-stories/select.js'].map(m));
    const { GENERAL, SPORTS } = await import('./dec12fix.mjs');
    const live = livePool({ now: NOW }); byFeed(live); live.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
    const fix = await realItems(); const d12 = [...GENERAL.map(a => ({ ...a, cat: 'general' })), ...SPORTS.map(a => ({ ...a, cat: 'sports' }))].map((a, i) => ({ source: `Outlet ${i % 9}`, pubDate: new Date(NOW - i * 300000).toISOString(), link: `https://d12.example/${i}`, ...a }));
    for (const [name, items] of [['live', live], ['dec12', d12], ['fixtures', fix]]) {
      const cl = C.clusterStories(items);
      const score = c => I.importanceScore({ title: c.title, desc: c.desc, cat: c.cat, pubDate: c.pubDate, _clusterMembers: c._clusterMembers }, { now: NOW, keywords: ['energy', 'oil'], followedTeams: [] });
      const rows = cl.map((c, i) => ({ key: `k${i}`, title: c.title, pubDate: c.pubDate, members: c._clusterMembers, cat: c.cat, source: c.source, clusterSize: c._clusterSize, importance: score(c).score }));
      const mg = E.mergeSameEvent(rows);
      const rec = {
        clusters: cl.map(c => `${T(c)}|${c._clusterSize}|${c._clusterSources.join(',')}|${c._clusterMembers.map(T).join('~')}`),
        importance: cl.map(c => JSON.stringify(score(c))),
        merges: mg.map(g => `${g.keys.join(',')}|${g.links.map(l => `${l.a}>${l.b}>${l.entity}>${l.via}`).join('~')}|${g.members.length}`),
        top: TS.rankHomeTop(rows.map(r => ({ ...r })), { max: 6 }).map(String),
        connections: N.findConnections(items, { kw: { bloom: ['oil', 'grid'], tech: ['chip'] }, max: 12, catLabel: c => c }).map(x => JSON.stringify(x, (k, v) => v instanceof Set ? [...v] : v)),
        breaking: B.qualifyBreaking(items, { now: NOW, rejected: [] }).map(b => `${T(b)}|${b._breakingWhy}|${(b._clusterMembers || []).length}`),
        trending: TP.topicRows(cl, { now: NOW, rejected: [] }).map(r => JSON.stringify([r.outlets, r.lead, (r.items || []).map(a => a.title)])),
        headlines: TH.selectTopHeadlines(cl, { lane: 'general', isCore: () => true, isKnown: () => true, keyOf: a => a.title, exclude: new Set(), max: 8, now: NOW }).map(r => `${r.title}|${r.outlets}|${r.why}`),
      };
      out[name] = Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, { n: v.length, sha: createHash('sha256').update(v.join('\n')).digest('hex').slice(0, 24) }])); (out.raw = out.raw || {})[name] = rec;
    }
  } finally { Date.now = real; }
  return out;
}
async function realItems() {
  const { installRealFixtures, PRIMARY } = await import('./realfix.mjs'); const hs = []; const page = { route: async (u, f) => { hs.push([String(u), f]); }, addInitScript: async () => {}, context: () => page, on() {} };
  await installRealFixtures(page, {}); const out = []; const h = hs.find(([u]) => /api\/feed/.test(u))[1];
  for (const [cat, url] of Object.entries(PRIMARY)) { let body = null; await h({ request: () => ({ url: () => `http://x/api/feed?url=${encodeURIComponent(url)}`, method: () => 'GET', postData: () => null }), fulfill: async o => { body = o.json || JSON.parse(o.body || '{}'); }, abort: async () => {}, continue: async () => {}, fallback: async () => {} }); for (const a of (body && body.items) || []) out.push({ ...a, cat, source: a.source || `${cat} wire`, img: '' }); }
  return out;
}
