// kind=voice-youtube (R48) — the newest uploads of CB-CONFIRMED YouTube voices, from YouTube's official
// per-channel Atom feed (free, 15 newest). Served by api/signals.js, so no new function.
//
//   GET ?kind=voice-youtube&h=<handle>,<handle>…   (≤25)
//   → { voices: { <handle>: { ok, channelId, idFrom, stale?, at?, posts:[{id,title,link,published,desc}], reason?, code? } },
//       meta: { requested, concurrency, retries } }
//
// R77: YouTube answers a burst with 503. So voices are read 3 at a time, starts are ≥250 ms apart, and a
// 429 / 5xx gets ONE more try after the others are done. A 404 channel is never retried. The whole read
// stops at DEADLINE so the page always gets an answer; what was not reached says so and keeps its last copy.
//
// A channel ID is only ever READ, never guessed: the handle already is one (channel/UC…), the YouTube
// Data API's forHandle lookup returned it (when YOUTUBE_API_KEY is set — 1 quota unit), or the channel's
// own page names it. No ID → that voice reports a reason and no posts. Each voice fails alone; a failed
// feed (YouTube returns the odd 404) serves the last good copy, marked stale.
import { allowOrigin, guard } from './guard.js';

const UA = 'Mozilla/5.0 (compatible; NewsHubBot/1.0)';
const TTL = 30 * 60e3, MAX_VOICES = 25;
export const PACE = { concurrency: 3, staggerMs: 250, backoffMs: 1200, deadlineMs: 8500 };
const UC = /^UC[\w-]{22}$/;
const ids = new Map();   // handle → { id, from }   (a channel's ID never changes)
const good = new Map();  // channelId → { at, posts }

export function cleanHandle(h) {
  const s = String(h || '').trim().replace(/^https?:\/\/(www\.)?youtube\.com\//i, '').replace(/^@/, '').replace(/^channel\//i, '').replace(/[/?#].*$/, '');
  return /^[\w.-]{2,60}$/.test(s) && /[a-z0-9]/i.test(s) ? s : null;
}
const unesc = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => { try { return String.fromCodePoint(Number(n)); } catch { return ''; } }).replace(/&amp;/g, '&').trim();
export function parseAtom(xml, limit = 15) {
  return String(xml || '').split(/<entry[\s>]/i).slice(1, limit + 1).map(e => {
    const tag = (re) => { const m = re.exec(e); return m ? unesc(m[1]) : ''; };
    const id = tag(/<yt:videoId>([^<]+)<\/yt:videoId>/i) || tag(/<id>(?:yt:video:)?([^<]+)<\/id>/i);
    const link = tag(/<link\b[^>]*\bhref="([^"]+)"/i);
    return { id, title: tag(/<title>([\s\S]*?)<\/title>/i), link, published: tag(/<published>([^<]+)<\/published>/i), desc: tag(/<media:description>([\s\S]*?)<\/media:description>/i).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').slice(0, 400) };
  }).filter(p => p.id && p.title && /^https:\/\/(www\.)?youtube\.com\//.test(p.link) && Number.isFinite(Date.parse(p.published)));
}
// The channel page's OWN id: its canonical link or externalId — not the first UC… on the page, which
// can belong to a featured channel.
export function channelIdFromPage(html) {
  const m = /<link[^>]+rel="canonical"[^>]+href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/i.exec(html) || /"externalId":"(UC[\w-]{22})"/.exec(html);
  return m ? m[1] : null;
}
async function channelId(handle, f) {
  if (UC.test(handle)) return { id: handle, from: 'handle' };
  if (ids.has(handle)) return ids.get(handle);
  let hit = null;
  const key = process.env.YOUTUBE_API_KEY;
  if (key) try {
    const r = await f(`https://www.googleapis.com/youtube/v3/channels?part=id&forHandle=${encodeURIComponent('@' + handle)}&key=${key}`, { signal: AbortSignal.timeout(6000) });
    const id = r.ok ? ((await r.json()).items || [])[0]?.id : null; if (UC.test(id || '')) hit = { id, from: 'youtube-api' };
  } catch { /* fall through to the page */ }
  if (!hit) {
    const r = await f(`https://www.youtube.com/@${encodeURIComponent(handle)}`, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US' }, signal: AbortSignal.timeout(7000) });
    if (!r.ok) throw new Error(`channel page ${r.status}`);
    const id = channelIdFromPage(await r.text()); if (id) hit = { id, from: 'channel-page' };
  }
  if (!hit) throw new Error('no channel id found');
  ids.set(handle, hit); return hit;
}
// rate-limited (429 / 5xx) · not-found (the channel page is gone) · no-feed · timeout · unreachable
export const codeOf = reason => (/\b(429|5\d\d)$/.test(reason) ? 'rate-limited' : /^channel page (404|410)$/.test(reason) ? 'not-found' : reason === 'timeout' || reason === 'not reached' ? 'timeout' : /^(feed \d|not a feed|no channel id)/.test(reason) ? 'no-feed' : 'unreachable');
export async function loadVoice(handle, f = fetch, now = Date.now()) {
  let ch = null;
  try {
    ch = await channelId(handle, f);
    const g = good.get(ch.id); if (g && now - g.at < TTL) return { ok: true, channelId: ch.id, idFrom: ch.from, posts: g.posts };
    const r = await f(`https://www.youtube.com/feeds/videos.xml?channel_id=${ch.id}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(7000) });
    if (!r.ok) throw new Error(`feed ${r.status}`);
    const xml = await r.text(); if (!/<feed[\s>]/i.test(xml)) throw new Error('not a feed');
    const posts = parseAtom(xml); good.set(ch.id, { at: now, posts });
    return { ok: true, channelId: ch.id, idFrom: ch.from, posts };
  } catch (e) {
    const reason = e && e.name === 'TimeoutError' ? 'timeout' : String((e && e.message) || 'error').slice(0, 60);
    const g = ch && good.get(ch.id);
    return g ? { ok: true, stale: true, channelId: ch.id, idFrom: ch.from, at: g.at, posts: g.posts, reason, code: codeOf(reason) } : { ok: false, channelId: ch ? ch.id : null, posts: [], reason, code: codeOf(reason) };
  }
}
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function loadVoices(handles, f = fetch, pace = PACE) {
  const voices = {}, end = Date.now() + pace.deadlineMs; let running = 0, peak = 0, retries = 0, next = 0;
  const pass = async (list) => {
    const queue = list.slice();
    const worker = async () => {
      while (queue.length) {
        const at = Math.max(Date.now(), next); next = at + pace.staggerMs; if (at >= end) return;
        const h = queue.shift(); await wait(at - Date.now());
        running++; peak = Math.max(peak, running);
        const left = Math.max(1, end - Date.now()); let t;
        const got = await Promise.race([loadVoice(h, f), new Promise(r => { t = setTimeout(() => r(null), left); })]); clearTimeout(t);
        running--; if (got) voices[h] = got;
      }
    };
    await Promise.all(Array.from({ length: Math.min(pace.concurrency, list.length) }, worker));
  };
  await pass(handles);
  const again = handles.filter(h => voices[h] && voices[h].code === 'rate-limited');
  if (again.length && Date.now() + pace.backoffMs < end) { await wait(pace.backoffMs); retries = again.length; await pass(again); }
  for (const h of handles) if (!voices[h]) { const g = ids.has(h) && good.get(ids.get(h).id); voices[h] = g ? { ok: true, stale: true, channelId: ids.get(h).id, at: g.at, posts: g.posts, reason: 'not reached', code: 'timeout' } : { ok: false, channelId: null, posts: [], reason: 'not reached', code: 'timeout' }; }
  return { voices, meta: { requested: handles.length, concurrency: peak, retries } };
}
export function __reset() { ids.clear(); good.clear(); }

export default async function handler(req, res) {
  allowOrigin(req, res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (guard(req, res)) return;
  const asked = [...new Set(String((req.query && req.query.h) || '').split(',').map(cleanHandle).filter(Boolean))].slice(0, MAX_VOICES);
  const { voices, meta } = await loadVoices(asked);
  const bad = Object.entries(voices).filter(([, v]) => !v.ok || v.stale);
  if (bad.length) console.warn(`[voice-youtube] ${bad.map(([h, v]) => `${h}: ${v.reason}`).join('; ')}`);
  // one bad voice must not pin a half-empty answer at the CDN for 30 min
  res.setHeader('Cache-Control', req.query.retry ? 'no-store' : bad.length ? 's-maxage=120, stale-while-revalidate=600' : 's-maxage=1800, stale-while-revalidate=3600');
  return res.status(200).json({ voices, meta });
}
