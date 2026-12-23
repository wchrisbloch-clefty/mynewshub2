// R48 — "what you may be missing" (pure, node-tested). Everything here is derived from posts and news
// ALREADY loaded this session: no social API, no model, no guessed handle.
import { outletFamily, isAggregator } from '../ranking/family.js';
import { rankOf, RANK_BY_NAME } from '../ranking/rank.js';
import { postEntities, labelOf, isConfirmed, ytKey } from './model.js';

const H = 3600e3, DAY = 24 * H;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// 1. Topics our voices are on that no story in the window mentions.
export function topicGaps(posts, arts, { now = Date.now(), days = 7, max = 8, isTracked = () => false } = {}) {
  const hay = (arts || []).map(a => `${a.title || ''} ${a.desc || ''}`).join('\n').toLowerCase();
  const by = new Map();
  for (const p of posts || []) { if (now - new Date(p.pubDate) > days * DAY) continue; for (const k of postEntities(p)) { if (!by.has(k)) by.set(k, []); by.get(k).push(p); } }
  const own = new Set((posts || []).flatMap(p => String(p.voice).toLowerCase().split(/\s+/).concat(String(p.voice).toLowerCase())));
  const rows = [];
  for (const [k, ps] of by) {
    if (own.has(k) || isTracked(k)) continue; // a voice's own name in its title is not a topic
    if (new RegExp(`(?:^|[^a-z0-9])${esc(k)}(?:[^a-z0-9]|$)`).test(hay)) continue;
    rows.push({ key: k, topic: labelOf(k, ps.map(p => p.title)), voices: [...new Set(ps.map(p => p.voice))], link: ps[0].link, title: ps[0].title, pubDate: ps[0].pubDate });
  }
  return rows.filter(r => !rows.some(q => q !== r && ` ${q.key} `.includes(` ${r.key} `))).sort((a, b) => b.voices.length - a.voices.length || new Date(b.pubDate) - new Date(a.pubDate)).slice(0, max);
}
// Platforms that contributed no post this load — ALL of them, whether or not a voice is saved there. An empty
// panel must never read as "all clear".
export function blindPlatforms(voices, answers) {
  const yt = (voices || []).some(v => isConfirmed(v) && v.handles.youtube && (a => a && a.ok && !a.stale)((answers || {})[ytKey(v.handles.youtube)])); // a cached copy is not a read
  return yt ? ['x', 'linkedin', 'instagram'] : ['youtube', 'x', 'linkedin', 'instagram'];
}

// 2. People the news keeps quoting.
const ROLE = 'economist|analyst|strategist|professor|researcher|columnist|scientist|historian|author|portfolio manager|chief executive|CEO|founder|engineer|epidemiologist|physician|consultant|lecturer|fellow';
const NAME = "[A-Z][a-z][\\w'’-]*(?: [A-Z]\\.)?(?: (?:de|van|von|al|bin|la|del) )?(?: [A-Z][\\w'’-]+){1,2}";
const OFFICE = '(?:vice[- ])?president|prime minister|premier|chancellor|king|queen|prince|princess|pope|senator|sen\\.|representative|rep\\.|congress(?:man|woman)|governor|gov\\.|mayor|(?:\\w+ )?minister|(?:\\w+ )?secretary|speaker|attorney general|ambassador|justice|judge|sheriff|commissioner|chair(?:man|woman)?';
const PRE_OFFICE = new RegExp(`\\b(?:${OFFICE})\\s+(${NAME}|[A-Z][\\w'’-]+)`, 'gi');
const POST_OFFICE = new RegExp(`\\b(${NAME}),? (?:the |an? |[A-Z][\\w.]*(?:'s|’s)? )?(?:[\\w-]+ ){0,2}(?:prime minister|foreign minister|finance minister|\\w+ minister|senator|congress(?:man|woman)|governor|mayor|attorney general|secretary of|ambassador|head of state|(?:vice )?president of (?:the )?(?:United States|U\\.S\\.|republic|country))`, 'g');
const QUOTE = [new RegExp(`\\b(${NAME})(?:, [^.;"”]{3,120},)? (?:said|says|told|warned|argued|argues|wrote|writes|noted)\\b`, 'g'), new RegExp(`\\b(?:[Ss]aid|says|[Aa]ccording to|told by|warned) (?:(?:[\\w-]+ ){0,4}(?:${ROLE}) )?(${NAME})`, 'g'), new RegExp(`\\b(?:${ROLE}) (${NAME})`, 'g'), new RegExp(`\\b(${NAME}), (?:an?|the|chief|senior|lead|former)? ?(?:[\\w&-]+ ){0,4}(?:${ROLE})\\b`, 'g')];
// whole words only ("Nvidia CEO", never "vidia CEO"); leading glue words and verbs are not part of a role
const GLUE = /^(?:[a-z]+ly|said|says?|told|tells?|to|by|from|with|and|but|as|when|after|before|while|for|of|in|on|at|that|meets?|met|joins?|asks?|calls?|names?|according|warned|quoted|former|ex|the|an?|its?|his|her|their|new) /i;
const trimRole = t => { let s = t; while (GLUE.test(s)) s = s.replace(GLUE, ''); return s; };
const roleOf = (name, text) => { const n = esc(name); const m = new RegExp(`\\b${n}, ((?:an?|the|chief|senior|lead|former)? ?(?:[\\w&-]+ ){0,4}(?:${ROLE}))\\b`).exec(text) || new RegExp(`(?:^|[^\\w'’.&-])((?:[A-Za-z][\\w.&'’-]* ){0,2}(?:${ROLE})) ${n}\\b`).exec(text); return m ? trimRole(m[1]).replace(/^(?:an?|the) /i, '').replace(/^(?:said|says|to|by|and|as|that|told|from|with) /i, '').trim() : null; };
const ORG = /\b(?:bank|institute|university|college|inc|corp|group|holdings|capital|partners|news|times|post|journal|street|house|department|agency|council|ministry|court|committee|party|union|association|foundation|center|centre|energy|oil|gas|services?|securities|research|network|radio|tv|press|reuters|bloomberg|associated|united|states|city|county|new york|north|south|west|east|january|february|march|april|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
const nk = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim();

export function suggestVoices(arts, { voices = [], dismissed = [], now = Date.now(), days = 7, minStories = 3, minOutlets = 2, max = 6 } = {}) {
  const known = new Set([...(voices || []).map(v => nk(v.name)), ...(dismissed || []).map(nk)]);
  const outlets = new Set([...Object.keys(RANK_BY_NAME || {}).map(nk), ...(arts || []).map(a => nk(a.source)), ...(arts || []).map(a => nk(outletFamily(a.source, a.title)))]);
  const by = new Map(), office = new Set(), seen = new Set();
  for (const a of arts || []) {
    if (!a || !a.title || now - new Date(a.pubDate) > days * DAY || isAggregator(outletFamily(a.source, a.title) || '')) continue;
    const text = `${a.title}. ${String(a.desc || '').replace(/<[^>]+>/g, ' ')}`.replace(/&#39;|&rsquo;/g, '’').replace(/\s+/g, ' ').slice(0, 900);
    if (!/\b(?:said|says|told|according|warned|argue[ds]|wrote|writes|noted)\b/i.test(text) && !new RegExp(`\\b(?:${ROLE})\\b`).test(text)) continue;
    for (const re of [PRE_OFFICE, POST_OFFICE]) for (const m of text.matchAll(re)) if (/^[A-Z]/.test(m[1])) office.add(nk(m[1]));
    const names = new Set(); for (const re of QUOTE) for (const m of text.matchAll(re)) names.add(m[1].replace(/['’]s$/, '').trim());
    const sk = nk(a.title).slice(0, 80);
    for (const n of names) {
      const k = nk(n); if (!k) continue; const f = outletFamily(a.source, a.title);
      if (seen.has(k + '|' + sk)) { if (f) by.get(k).outs.add(f); continue; } seen.add(k + '|' + sk); // one wire story copied by five sites is one story
      const e = by.get(k) || { name: n, stories: [], outs: new Set(), cats: new Map(), role: null };
      e.stories.push({ title: a.title, link: a.link, source: a.source, pubDate: a.pubDate }); if (f) e.outs.add(f);
      e.cats.set(a.cat || 'general', (e.cats.get(a.cat || 'general') || 0) + 1); e.role = e.role || roleOf(n, text); by.set(k, e);
    }
  }
  const isOffice = k => office.has(k) || [...office].some(o => (o.includes(' ') ? k.endsWith(' ' + o) || o.endsWith(' ' + k) : k.split(' ').pop() === o));
  let excludedOfficeHolders = office.size; const out = [];
  for (const [k, e] of by) {
    if (isOffice(k)) { if (!office.has(k)) excludedOfficeHolders++; continue; }
    if (known.has(k) || outlets.has(k) || ORG.test(e.name) || rankOf(e.name) !== rankOf('\u0000')) continue;
    if (e.stories.length < minStories || e.outs.size < minOutlets || !e.role) continue;
    const cat = [...e.cats].sort((a, b) => b[1] - a[1])[0][0];
    out.push({ name: e.name, outlets: e.outs.size, stories: e.stories.length, category: cat, roleCue: e.role, links: e.stories.slice(0, 3) });
  }
  return { suggested: out.sort((a, b) => b.stories - a.stories || b.outlets - a.outlets).slice(0, max), excludedOfficeHolders };
}

// 3. Quiet voices — only where the last post date is KNOWN (YouTube). R85: every voice whose newest post is older
// than 7 days; `ask` (Keep / Drop) only after 30. kept = { voiceId: when CB said Keep }. A cached copy says so.
export function quietVoices(voices, answers, { now = Date.now(), days = 7, askDays = 30, kept = {} } = {}) {
  const out = [];
  for (const v of voices || []) {
    if (!isConfirmed(v) || !v.handles.youtube) continue;
    const a = (answers || {})[ytKey(v.handles.youtube)]; if (!a || !a.ok || !(a.posts || []).length) continue;
    const last = Math.max(...a.posts.map(p => Date.parse(p.published)));
    if (now - last > days * DAY) out.push({ id: v.id, name: v.name, category: v.category, days: Math.floor((now - last) / DAY), cached: !!a.stale, ask: !a.stale && now - last >= askDays * DAY && !(now - (kept[v.id] || 0) < askDays * DAY) });
  }
  return out.sort((a, b) => a.days - b.days);
}
