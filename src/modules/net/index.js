// R139: four requests that are answered well after the first paint, moved out of App.jsx to make room on the first load.
// Unchanged, except that App hands in its own `fetchWithTimeout`, league list, cities and owner token.
import { buildMergedUrl, parseMerged } from '../weather/wx.js';
const WX_CACHE_MS = 15 * 60 * 1000;
async function fetchScoreboard(fetchWithTimeout, sport, league) {
  try {
    const r = await fetchWithTimeout(`https://site.api.espn.com/apis/site/v2/sports/${sport}/${league}/scoreboard`,10000);
    if (!r.ok) return [];
    const d = await r.json();
    return (d.events||[]).map(ev => {
      const comp=ev.competitions?.[0];
      const home=comp?.competitors?.find(c=>c.homeAway==='home');
      const away=comp?.competitors?.find(c=>c.homeAway==='away');
      return {
        id:ev.id, name:ev.name, short:ev.shortName, date:ev.date,
        status:ev.status?.type?.description||'', state:ev.status?.type?.state||'',
        homeName:home?.team?.shortDisplayName||'', homeAbbr:home?.team?.abbreviation||'',
        homeLogo:home?.team?.logo||'', homeScore:home?.score||'',
        awayName:away?.team?.shortDisplayName||'', awayAbbr:away?.team?.abbreviation||'',
        awayLogo:away?.team?.logo||'', awayScore:away?.score||'',
        // W3: optional ESPN fields for the Sports rail's My Teams snapshot / schedule. Safe optional
        // chaining — when a field is absent the rail HIDES it (never guesses). Shapes NEEDS-DEVICE.
        homeRecord:(home?.records?.find(x=>x.type==='total')||home?.records?.[0])?.summary||'',
        awayRecord:(away?.records?.find(x=>x.type==='total')||away?.records?.[0])?.summary||'',
        broadcast:comp?.broadcasts?.[0]?.names?.[0]||comp?.geoBroadcasts?.[0]?.media?.shortName||'',
        link:ev.links?.[0]?.href||'',
      };
    });
  } catch { return []; }
}
export async function fetchAllScores(fetchWithTimeout, LEAGUES) {
  const results = {};
  await Promise.allSettled(LEAGUES.map(async L => {
    const games = await fetchScoreboard(fetchWithTimeout, L.sport, L.league);
    games.sort((a,b) => {
      const order={in:0,pre:1,post:2};
      const oa=order[a.state]??3, ob=order[b.state]??3;
      return oa!==ob ? oa-ob : new Date(a.date)-new Date(b.date);
    });
    results[L.key] = games;
  }));
  return results;
}
export async function fetchDiscover(category, keywords, followedSources, mode = 'gap') {
  try {
    const r = await fetch('/api/discover', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, keywords, followedSources, mode }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) return { items: [] };
    return await r.json();
  } catch { return { items: [] }; }
}
export async function fetchNewsletters(fetchWithTimeout, token) {
  if (!token) return []; // no owner token on this device → no network call
  try {
    const r = await fetchWithTimeout('/api/discover', 10000, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-newshub-owner': token }, body: JSON.stringify({ mode: 'newsletters' }) });
    if (!r.ok) return [];
    const d = await r.json();
    return Array.isArray(d.newsletters) ? d.newsletters : [];
  } catch { return []; }
}
export async function fetchAllWeather(fetchWithTimeout, use) {
  const ck = 'wx:' + use.map(c => c.slug).join('|');
  try {
    const raw = sessionStorage.getItem(ck);
    if (raw) { const o = JSON.parse(raw); if (o && Date.now() - o.t < WX_CACHE_MS && Array.isArray(o.d)) return o.d; }
  } catch {}
  try {
    const r = await fetchWithTimeout(buildMergedUrl(use));
    const list = parseMerged(await r.json(), use);
    try { sessionStorage.setItem(ck, JSON.stringify({ t: Date.now(), d: list })); } catch {}
    return list;
  } catch { return []; }
}
