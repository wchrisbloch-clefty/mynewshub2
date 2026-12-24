// R48 — Voices page rules (pure, node-tested). Voices are what CB confirmed; posts are what was actually
// fetched. A post may be LINKED to a news story, but it never raises that story's trust, leads Top now on
// a news page, or triggers Breaking.
import { linkVia } from '../top-stories/event.js';
import { outletFamily } from '../ranking/family.js';
import { entitiesOf, SOLO_NAMES, STOP_WORDS } from '../trending-v2/entities.js';
import { GENERIC_ONE_WORD } from '../trending-v2/index.js';

const H = 3600e3;
export const PLATFORMS = [['youtube', 'YouTube', 'YT'], ['x', 'X', 'X'], ['linkedin', 'LinkedIn', 'LI'], ['instagram', 'Instagram', 'IG']];
export const CHIPS = [['all', 'All'], ['general', 'News'], ['business', 'Business'], ['bloom', 'Energy'], ['tech', 'AI & Tech'], ['sports', 'Sports']];
export const inChip = (cat, chip) => chip === 'all' || cat === chip || (chip === 'business' && cat === 'finance');
export const isConfirmed = v => !!v && v.status === 'confirmed' && Object.values(v.handles || {}).some(Boolean);
// The YouTube handle key the server answers with (same cleaning as lib/voices/handler-youtube.js).
export const ytKey = h => String(h || '').trim().replace(/^https?:\/\/(www\.)?youtube\.com\//i, '').replace(/^@/, '').replace(/^channel\//i, '').replace(/[/?#].*$/, '');
export function profileUrl(platform, handle) {
  const h = String(handle || '').trim(); if (/^https?:\/\//i.test(h)) return h;
  const bare = encodeURI(h.replace(/^@/, '')); if (!bare) return null;
  if (platform === 'x') return `https://x.com/${bare}`;
  if (platform === 'instagram') return `https://www.instagram.com/${bare}/`;
  if (platform === 'linkedin') return `https://www.linkedin.com/${/^(in|company|school)\//.test(bare) ? bare : 'in/' + bare}`;
  if (platform === 'youtube') return `https://www.youtube.com/${/^(channel\/)?UC[\w-]{22}$/.test(bare) ? 'channel/' + bare.replace(/^channel\//, '') : '@' + bare}`;
  return null;
}

// ── entities ──────────────────────────────────────────────────────────────────────────────────
const wordRe = k => new RegExp(`(?:^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[^a-z0-9]|$)`, 'i');
const SHOUT = new Set('ceo cfo usa live new why how watch full episode vlog podcast part breaking today the and you not for with this that just now top must free'.split(' '));
export const generic = k => SHOUT.has(k) || GENERIC_ONE_WORD.has(k) || SOLO_NAMES.has(k) || STOP_WORDS.has(k) || k.length < 3;
// YouTube titles are often Title Case or ALL CAPS, where every word LOOKS like a name. There a term
// counts only if it is an acronym (ERCOT) or the description also writes it as a name mid-sentence.
export function postEntities(p) {
  const t = String((p && p.title) || ''), d = String((p && p.desc) || '');
  const words = t.match(/[A-Za-z][\w'’.-]*/g) || [];
  const long = words.filter(w => w.length >= 4);
  const shouty = long.length > 0 && long.filter(w => w === w.toUpperCase()).length / long.length > 0.6;
  const styled = shouty || (long.length >= 3 && long.filter(w => /^[A-Z]/.test(w)).length / long.length > 0.6);
  const acr = shouty ? [] : words.filter(w => /^[A-Z][A-Z0-9]{2,6}$/.test(w)).map(w => w.toLowerCase());
  const prose = d.replace(/(^|[.!?:]\s+)([A-Z][a-z]*)/g, (_, a, w) => a + w.toLowerCase()); // a sentence's first word proves nothing
  const names = styled ? entitiesOf(prose).filter(e => wordRe(e).test(t)) : entitiesOf(t);
  return [...new Set([...acr, ...names])].filter(e => !generic(e));
}
export const labelOf = (key, titles) => { for (const t of titles) { const m = wordRe(key).exec(String(t || '')); if (m) { const s = m[0].replace(/^[^A-Za-z0-9]|[^A-Za-z0-9]$/g, ''); if (/[A-Z]/.test(s)) return s; } } return key.replace(/\b\w/g, c => c.toUpperCase()); };

// ── posts ─────────────────────────────────────────────────────────────────────────────────────
// voices + the server's answer → one flat list, newest first. Only confirmed voices can have posts.
export function buildPosts(voices, answers, { isAlt = () => false } = {}) {
  const out = [];
  for (const v of voices || []) {
    if (!isConfirmed(v) || !v.handles.youtube) continue;
    const a = (answers || {})[ytKey(v.handles.youtube)]; if (!a) continue;
    for (const p of a.posts || []) out.push({ id: p.id, title: p.title, desc: p.desc || '', link: p.link, pubDate: p.published, voice: v.name, voiceId: v.id, type: v.type, cat: v.category || 'general', platform: 'youtube', alt: !!isAlt(v.name), stale: !!a.stale, cachedAt: a.at || null });
  }
  return out.sort((x, y) => new Date(y.pubDate) - new Date(x.pubDate));
}
const famsOf = a => [a, ...(a._clusterMembers || []), ...(a._members || []), ...(a._dups || [])].map(m => m && outletFamily(m.source, m.title)).filter(Boolean);
// The news story a post is about: candidates must share an entity, then pass the SAME event matcher the
// news pages use. → { title, link, outlets, cat, key } or null. Prefiltered, so 200 posts × 2,000 titles stays cheap.
export function newsFor(post, arts, { now = Date.now(), hours = 72 } = {}) {
  if (now - new Date(post.pubDate) > hours * H) return null;
  const row = { title: post.title, cat: post.cat, source: post.voice, pubDate: post.pubDate, members: [] };
  let best = null;
  for (const key of postEntities(post)) {
    const re = wordRe(key); const hits = (arts || []).filter(a => a && a.title && re.test(a.title) && linkVia(row, { title: a.title, cat: a.cat, source: a.source, pubDate: a.pubDate, members: [] }));
    if (!hits.length) continue;
    const outlets = new Set(hits.flatMap(famsOf)).size; const lead = hits.slice().sort((a, b) => famsOf(b).length - famsOf(a).length)[0];
    if (!best || outlets > best.outlets) best = { key, title: lead.title, link: lead.link, outlets, cat: lead.cat || post.cat, item: lead };
  }
  return best;
}
// Page anatomy — Top now: one post per voice, news-linked first, ≤48 h; Latest: the rest ≤7 days;
// Also moving: each remaining voice's newest older post, so a slow voice is still visible.
// R85: nothing older than 7 days is on the page as a post. A voice silent for longer sits in "Quiet voices".
// Also moving = voices that were not in the last 3 days, but were this week: their newest post, once each.
export const POST_MAX_H = 168, SLOW_H = 72;
export function layoutPosts(all, { now = Date.now(), topN = 5 } = {}) {
  const age = p => (now - new Date(p.pubDate)) / H; const used = new Set(), who = new Set(); const top = [], posts = all.filter(p => age(p) <= POST_MAX_H), active = new Set(posts.filter(p => age(p) <= SLOW_H).map(p => p.voiceId));
  const fresh = posts.filter(p => age(p) <= 48).sort((a, b) => ((b.news ? b.news.outlets : 0) - (a.news ? a.news.outlets : 0)) || new Date(b.pubDate) - new Date(a.pubDate));
  for (const p of fresh) { if (top.length >= topN) break; if (who.has(p.voiceId)) continue; who.add(p.voiceId); used.add(p.id); top.push(p); }
  const latest = posts.filter(p => !used.has(p.id) && active.has(p.voiceId)); latest.forEach(p => { who.add(p.voiceId); used.add(p.id); });
  const also = []; for (const p of posts) { if (used.has(p.id) || who.has(p.voiceId)) continue; who.add(p.voiceId); also.push(p); }
  return { top, latest, also };
}

// ── qualify into Trending ─────────────────────────────────────────────────────────────────────
// (a) ≥2 different confirmed voices on one non-generic entity within 6 h, or (b) one confirmed voice post
// that matches a story with ≥2 outlets. Posts older than 24 h never trend.
export function qualifyTrending(posts, { now = Date.now(), windowH = 6, max = 4 } = {}) {
  const fresh = (posts || []).filter(p => { const t = now - new Date(p.pubDate); return t >= -H && t <= 24 * H; });
  const by = new Map();
  for (const p of fresh) for (const k of postEntities(p)) { if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
  const rows = [];
  for (const [k, ps] of by) {
    const near = ps.filter(p => ps.some(q => q.voiceId !== p.voiceId && Math.abs(new Date(q.pubDate) - new Date(p.pubDate)) <= windowH * H));
    const linked = ps.filter(p => p.news && p.news.key === k && p.news.outlets >= 2).sort((a, b) => b.news.outlets - a.news.outlets)[0];
    if (new Set(near.map(p => p.voiceId)).size < 2 && !linked) continue;
    const src = near.length ? near : [linked]; const voices = [...new Set(src.map(p => p.voice))]; const news = linked && linked.news;
    const why = near.length ? `${voices.length} voices within ${windowH}h` : `1 voice + a ${news.outlets}-outlet story`;
    const alt = src.some(p => p.alt);
    rows.push({ term: labelOf(k, src.map(p => p.title)), key: k, cat: news ? news.cat : src[0].cat, via: 'voices', voices, alt, outlets: news ? news.outlets : 0, signals: ['voices'], extCount: 2, _topic: true, matchedKey: news ? k : null, matchedTitle: news ? news.title : src[0].title,
      why: `${voices.slice(0, 2).join(', ')}${voices.length > 2 ? ` +${voices.length - 2}` : ''} · ${news ? `${news.outlets} outlets` : why}`, rule: why, link: src[0].link });
  }
  // one row per event: a phrase and the word inside it are the same topic
  return rows.filter((r, i) => !rows.some((q, j) => j !== i && q.key !== r.key && ` ${q.key} `.includes(` ${r.key} `))).sort((a, b) => b.outlets - a.outlets || b.voices.length - a.voices.length).slice(0, max);
}
// R100: the post that stands for Voices in Trending when no topic was earned: the first of "Top now" that is under 24 h.
export function topPost(posts, { now = Date.now(), muted = new Set() } = {}) {
  const p = layoutPosts(posts || [], { now, topN: 99 }).top.find(x => { const h = (now - new Date(x.pubDate)) / H; return h >= -1 && h <= 24 && !muted.has(x.title); }); if (!p) return null;
  const h = Math.max(0, Math.round((now - new Date(p.pubDate)) / H));
  return { term: p.title, via: 'voices', voices: [p.voice], alt: p.alt, cat: p.cat, outlets: 0, signals: ['voices'], post: true, link: p.link, pubDate: p.pubDate, why: `${p.voice} · ${h < 1 ? 'just now' : `${h}h`}` };
}
