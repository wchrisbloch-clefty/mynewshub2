// R102 / R105 — every change to what CB follows, as a pure function: state in, a small patch out. The app writes the patch, and
// Undo writes the old values of the same keys back. State: { myTopics, teams, myTeams, removedTeams, feeds, hub }. Lazy.
import { wholeWordMatch } from '../text-match.js';
import { suggestFromHistory } from '../interests/model.js';
import { MAILBOX_FEEDS } from '../mailbox/feeds.js';
import { norm, TOPICS, topicsFor, pageOf, isMailTopic, LANE_OF } from './catalog.js';

export const undoOf = (s, patch) => Object.fromEntries(Object.keys(patch).map(k => [k, s[k]]));
export const move = (list, i, d) => { const j = i + d; if (j < 0 || j >= list.length) return list; const n = [...list]; [n[i], n[j]] = [n[j], n[i]]; return n; };
const has = (list, x) => (list || []).some(y => norm(y) === norm(x));

// ── Topics ──
export function addTopic(s, label, page) {
  const l = String(label || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (!l || has(s.myTopics, l)) return null;
  const p = { myTopics: [...s.myTopics, l] }, no = (s.hub.no || []).filter(x => norm(x) !== norm(l)); let hub = { ...s.hub, no };
  if (page && page !== 'general' && !pageOf(l, s.hub.tc)) hub = { ...hub, tc: { ...hub.tc, [norm(l)]: page } }; // typed on the Energy page → it is an Energy topic
  return { ...p, hub };
}
export function removeTopic(s, label) {
  let st = s; for (const x of sourcesOf(s, label)) st = { ...st, ...detach(st, label, x.url) };
  const src = { ...st.hub.src }; delete src[norm(label)]; return { myTopics: s.myTopics.filter(x => norm(x) !== norm(label)), hub: { ...st.hub, src }, ...(st.feeds !== s.feeds ? { feeds: st.feeds } : {}) };
}
export const notInterested = (s, label) => ({ hub: { ...s.hub, no: [...new Set([...(s.hub.no || []), norm(label)])] } });

// ── Teams ── (a removal always leaves its marker, so an older synced copy cannot bring the team back)
export function addTeam(s, t, keyOf) { const k = keyOf(t.name, t.league), order = s.hub.teamOrder; return { removedTeams: s.removedTeams.filter(x => x !== k), ...(s.teams.some(x => keyOf(x.team || x.name, x.league) === k) || s.myTeams.some(x => keyOf(x.name, x.league) === k) ? {} : { myTeams: [...s.myTeams, { name: t.name, league: t.league, slug: k.split('|')[0] }] }), hub: { ...s.hub, no: (s.hub.no || []).filter(x => x !== norm(t.name)), ...(order ? { teamOrder: [...order.filter(x => x !== k), k] } : {}) } }; }
export function removeTeam(s, t, keyOf) { const k = keyOf(t.name, t.league); let st = s; for (const x of sourcesOf(s, t.name)) st = { ...st, ...detach(st, t.name, x.url) }; return { ...(st !== s ? { hub: st.hub, feeds: st.feeds } : {}), removedTeams: [...new Set([...s.removedTeams, k])], myTeams: s.myTeams.filter(x => keyOf(x.name, x.league) !== k), teams: s.teams.filter(x => keyOf(x.team || x.name, x.league) !== k) }; }
export const orderTeams = (s, shown, i, d, keyOf) => ({ hub: { ...s.hub, teamOrder: move(shown.map(t => keyOf(t.name, t.league)), i, d) } });

// ── Leagues ──
export const LEAGUES = [['nfl', 'NFL'], ['nba', 'NBA'], ['mlb', 'MLB'], ['cfb', 'College Football'], ['cbb', 'College Basketball'], ['cbase', 'College Baseball'], ['racing', 'Horse Racing'], ['golf', 'Golf']];
export const leagueOrder = hub => { const o = (hub.leagues || []).filter(k => LEAGUES.some(l => l[0] === k)); return [...o, ...LEAGUES.map(l => l[0]).filter(k => !o.includes(k))]; };
export const setLeague = (s, k, on) => ({ hub: { ...s.hub, hideL: on ? (s.hub.hideL || []).filter(x => x !== k) : [...new Set([...(s.hub.hideL || []), k])] } });

// ── Bottom bar ── The icon is saved with the choice, so the bar draws from the saved setting at once and its icons cost the first load nothing.
export const BAR = [
  ['sports', 'Sports', 'M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3M4 22h16M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1zM6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3'],
  ['briefing', 'Briefing', 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2zM14 2v5a1 1 0 0 0 1 1h5M10 9H8M16 13H8M16 17H8'],
  ['search', 'Search', 'm21 21-4.34-4.34M3 11a8 8 0 1 0 16 0 8 8 0 1 0-16 0'],
  ['trending', 'Trending', 'M16 7h6v6M22 7l-8.5 8.5-5-5L2 17'],
  ['voices', 'Voices', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3.128a4 4 0 0 1 0 7.744M22 21v-2a4 4 0 0 0-3-3.87M5 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0'],
  ['business', 'Business', 'M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z', 'Business & Markets'],
  ['bloom', 'Energy', 'M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z'],
  ['tech', 'AI & Tech', 'M12 20v2M12 2v2M17 20v2M17 2v2M2 12h2M2 17h2M2 7h2M20 12h2M20 17h2M20 7h2M7 20v2M7 2v2M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 8h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z'],
  ['health', 'Health', 'M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27'],
  ['popculture', 'Pop Culture', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v18M3 7.5h4M3 12h18M3 16.5h4M17 3v18M17 7.5h4M17 16.5h4'],
  ['podcasts', 'Podcasts', 'M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3'],
  ['saved', 'Saved', 'M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z'],
  ['refresh', 'Refresh', 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5'],
];
export const BAR_DEFAULT = ['sports', 'briefing', 'search'];
export const barKeys = hub => (Array.isArray(hub.bar) && hub.bar.length === 3 ? hub.bar.map(b => b[0]) : BAR_DEFAULT);
// Three different slots. The usual three are saved as "nothing", so the bar stays exactly today's.
export function setBar(s, keys) { if (new Set(keys).size !== 3 || !keys.every(k => BAR.some(b => b[0] === k))) return null; return { hub: { ...s.hub, bar: keys.join() === BAR_DEFAULT.join() ? null : keys.map(k => BAR.find(b => b[0] === k).slice(0, 3)) } }; }

// ── Reset, per tab ──
export function resetTab(s, tab, defaults) {
  if (tab === 'topics') { let st = s; for (const t of s.myTopics) st = { ...st, ...removeTopic(st, t) }; return { myTopics: [], hub: { ...st.hub, no: [], tc: {} }, feeds: st.feeds }; }
  if (tab === 'teams') return { teams: defaults, myTeams: [], removedTeams: [], hub: { ...s.hub, teamOrder: null } };
  return { hub: { ...s.hub, ...(tab === 'leagues' ? { hideL: [], leagues: null } : { bar: null }) } };
}

// ── What CB opens ── a small count per topic, kept on this device. A story counts once.
export function tally(stories, opened, saved, labels, prev = {}) {
  const out = { ...prev }, all = [...(stories || []).filter(a => a && a.link && opened.has(a.link)), ...(saved || [])];
  for (const a of all) for (const l of labels) if (wholeWordMatch(`${a.title || ''} ${a.desc || ''}`, l)) { const k = norm(l), had = out[k] || []; if (!had.includes(a.link)) out[k] = [...had, a.link].slice(-50); }
  return out;
}
const opens = (o, l) => (o[norm(l)] || []).length;
// Suggested topics for a page (null = everywhere), each with its reason: what CB opens, then what is trending, then the list.
export function suggestTopics(s, page, { opened = {}, trending = [], max = 4 } = {}) {
  const skip = l => has(s.myTopics, l) || (s.hub.no || []).includes(norm(l)), out = [], push = (label, why) => { if (out.length < max && !skip(label) && !out.some(x => norm(x.label) === norm(label))) out.push({ label, why }); };
  const home = page === 'general', list = page ? topicsFor(page) : TOPICS, mine = home ? TOPICS : list, hist = mine.flatMap(c => Array(opens(opened, c.label)).fill({ label: c.label }));
  for (const h of suggestFromHistory(hist, [], { limit: 40 })) push(h.label, `You opened ${h.count} stories`);
  if (!page || home) for (const t of trending.slice(0, 2)) push(t, 'Trending now');
  for (const c of [...list].sort((a, b) => (b.cb ? 1 : 0) - (a.cb ? 1 : 0))) push(c.label, page ? 'Suggested here' : `From ${c.group}`);
  return out;
}
// The topics CB follows that belong on this page. Home: the ones with no page of their own, then the ones opened most from any page.
export function topicsOn(s, page, opened = {}) {
  const own = s.myTopics.filter(t => (pageOf(t, s.hub.tc) || 'general') === page); if (page !== 'general') return own;
  return [...own, ...s.myTopics.filter(t => !own.includes(t) && opens(opened, t) >= 3).sort((a, b) => opens(opened, b) - opens(opened, a)).slice(0, 3)];
}

// ── Sources per topic ── hub.src[topic] = [{ name, url, cat, own?, mailbox? }]. own 1 = we added the feed for it, 2 = we switched it on.
export const sourcesOf = (s, label) => (s.hub.src || {})[norm(label)] || [];
const setSrc = (s, label, list) => ({ ...s.hub, src: { ...s.hub.src, [norm(label)]: list } });
export function attach(s, label, f, page) {
  if (sourcesOf(s, label).some(x => x.url === f.url)) return null;
  const box = MAILBOX_FEEDS.find(m => m.url === f.url); // Mailbox Money keeps to its own lane: noted on the topic, never put in the news feeds
  if (box || f.mailbox || isMailTopic(label)) return { hub: setSrc(s, label, [...sourcesOf(s, label), { name: box ? box.name : f.name, url: f.url, cat: 'business', mailbox: true, lane: LANE_OF(label) }]) };
  for (const [cat, list] of Object.entries(s.feeds)) { const i = (Array.isArray(list) ? list : []).findIndex(x => x.url === f.url); if (i < 0) continue; const was = list[i];
    return { hub: setSrc(s, label, [...sourcesOf(s, label), { name: was.name, url: f.url, cat, ...(was.on ? {} : { own: 2 }) }]), ...(was.on ? {} : { feeds: { ...s.feeds, [cat]: list.map((x, j) => (j === i ? { ...x, on: true } : x)) } }) }; }
  const cat = page || f.cat; return { hub: { ...setSrc(s, label, [...sourcesOf(s, label), { name: f.name, url: f.url, cat, own: 1 }]), ...(pageOf(label, s.hub.tc) ? {} : { tc: { ...s.hub.tc, [norm(label)]: cat } }) }, feeds: { ...s.feeds, [cat]: [...(s.feeds[cat] || []), { name: f.name, url: f.url, on: true }] } };
}
// The feed itself goes only if we added it and no other topic uses it; otherwise that other topic takes it over.
export function detach(s, label, url) {
  const x = sourcesOf(s, label).find(y => y.url === url); if (!x) return {};
  const src = { ...s.hub.src, [norm(label)]: sourcesOf(s, label).filter(y => y.url !== url) }, other = Object.keys(src).find(k => src[k].some(y => y.url === url));
  if (!x.own) return { hub: { ...s.hub, src } };
  if (other) return { hub: { ...s.hub, src: { ...src, [other]: src[other].map(y => (y.url === url ? { ...y, own: x.own } : y)) } } };
  const list = s.feeds[x.cat] || []; return { hub: { ...s.hub, src }, feeds: { ...s.feeds, [x.cat]: x.own === 1 ? list.filter(f => f.url !== url) : list.map(f => (f.url === url ? { ...f, on: false } : f)) } };
}

// ── Test before saving ── what one read of the feed says. ok only with a story from the last 60 days.
export function judgeFeed(r, now = Date.now()) {
  const items = (r && r.items) || [], st = (r && r.status) || 0;
  if (!items.length) return { ok: false, why: st >= 400 ? `The site answered ${st}${st === 403 || st === 401 ? ' (it blocks readers like this app)' : st === 404 ? ' (nothing at that address)' : st === 429 ? ' (too many requests, try later)' : ''}.` : st === 200 ? 'It answered, but there are no stories in it. It may not be a feed address.' : `It did not answer${r && r.error ? ` (${String(r.error).slice(0, 40)})` : ''}.` };
  const t = items.map(i => Date.parse(i.pubDate)).filter(x => Number.isFinite(x) && x < now + 864e5); if (!t.length) return { ok: false, why: `It has ${items.length} stories, but none has a date.` };
  const last = Math.max(...t); return now - last <= 60 * 864e5 ? { ok: true, n: items.length } : { ok: false, why: `Its newest story is from ${new Date(last).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}, more than 60 days ago.` };
}
export async function testFeed(url, now) {
  let u; try { u = new URL(String(url).trim()); } catch { return { ok: false, why: 'That is not a web address.' }; } if (!/^https?:$/.test(u.protocol)) return { ok: false, why: 'That is not a web address.' };
  try { const r = await fetch(`/api/feed?url=${encodeURIComponent(u.href)}`, { signal: AbortSignal.timeout(15000) }); return { ...judgeFeed(await r.json(), now), url: u.href }; } catch { return { ok: false, why: 'It could not be reached.' }; }
}
