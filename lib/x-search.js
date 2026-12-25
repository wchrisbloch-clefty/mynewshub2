// lib/x-search.js — R106: the one place that asks xAI to read X (Responses API + the x_search tool). Only ever called after
// a tap. Docs read 2026-12-24: docs.grok.com/developers/tools/x-search and /citations. The old way, chat completions with
// `search_parameters`, answers HTTP 410.
import { MODELS } from './ai-models.js';
export const X_ENDPOINT = 'https://api.x.ai/v1/responses';
export const statusId = u => (String(u || '').match(/^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^/]+\/(?:web\/)?status(?:es)?\/(\d+)/i) || [])[1] || '';
export function xBody({ prompt, handles, from, to, media, maxTurns = 2 }) {
  return { model: MODELS.grok.id, input: [{ role: 'user', content: prompt }], max_turns: maxTurns,
    tools: [{ type: 'x_search', ...(handles && handles.length ? { allowed_x_handles: handles } : {}), ...(from ? { from_date: from } : {}), ...(to ? { to_date: to } : {}), ...(media ? { enable_image_understanding: true, enable_video_understanding: true } : {}) }] };
}
// → { ok, text, cites[] } or { ok:false, reason, status, unsupported }. `unsupported` = this model cannot use the tool.
export async function xSearch(opts, { fetchImpl = fetch, key = process.env[MODELS.grok.env], timeoutMs = 60000 } = {}) {
  if (!key) return { ok: false, reason: 'no-key' };
  let r; try { r = await fetchImpl(X_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(xBody(opts)), signal: AbortSignal.timeout(timeoutMs) }); } catch (e) { return { ok: false, reason: /Timeout|Abort/.test(e && e.name) ? 'timeout' : 'network' }; }
  if (!r.ok) {
    const t = String(await r.text().catch(() => '')).split(key).join('[key]').slice(0, 300);
    const unsupported = (r.status === 400 || r.status === 404 || r.status === 422) && /not support|unsupported|does not (?:have|allow)|not available|only (?:the )?grok/i.test(t) && /tool|x_search|search|model/i.test(t);
    return { ok: false, reason: unsupported ? 'unsupported' : r.status === 401 || r.status === 403 ? 'auth' : r.status === 429 ? 'busy' : 'http', status: r.status, unsupported, detail: t.slice(0, 160) };
  }
  const d = await r.json().catch(() => null), out = ((d && d.output) || []).filter(o => o.type === 'message').flatMap(o => o.content || []).filter(c => c.type === 'output_text');
  const text = out.map(c => c.text || '').join('\n').trim(), cites = [...new Set([...out.flatMap(c => (c.annotations || []).map(a => a.url)), ...((d && d.citations) || []).map(c => (typeof c === 'string' ? c : c && c.url))].filter(Boolean))];
  return text ? { ok: true, text, cites } : { ok: false, reason: 'empty' };
}
// R112: X Pulse is about ONE story. Its main names and words: what the posts must talk about.
const PLAIN = new Set('about after again against amid among another around because been before being below between both could does down during each every first from have having into just last less like make makes making more most much must near need needs next only other over says said should since some still such than that their them then there these they this those through today under until very want wants warns week what when where which while will with within without would year years your news live update updates report reports'.split(' '));
export function mainWords(headline, max = 7) {
  const ws = String(headline || '').replace(/[’']s\b/g, '').split(/[^\p{L}\p{N}.&-]+/u).map(w => w.replace(/^[.&-]+|[.&-]+$/g, '')).filter(w => w.length > 3 && !PLAIN.has(w.toLowerCase()) || /^[A-Z]{2,4}$/.test(w));
  const name = w => /^[A-Z]/.test(w); return [...new Set([...ws.filter(name), ...ws.filter(w => !name(w))])].slice(0, max);
}
// R120: what a person would type into X: two or three plain words, names first, then the last nouns ("Pope Leo Christmas",
// "Trump export bill"), never the headline. A headline printed In Title Case has no names to trust: its first two and last word.
const VERB = /^(?:sign|signs|calls?|urges?|warns?|wins?|won|gets?|give|gives|takes?|holds?|agrees?|agree|dies|died|dead|kills?|killed|plans?|faces?|opens?|cuts?|rises?|falls?|jumps?|slams?|hits?|leads?|seeks?|backs?|blocks?|vows?|unveils?|likely|probably|\w+(?:ing|ly))$/i;
export function searchWords(headline) {
  const raw = String(headline || '').replace(/[’']s\b/g, '').split(/[^\p{L}\p{N}.&-]+/u).map(w => w.replace(/^[.&-]+|[.&-]+$/g, '')).filter(w => /\p{L}/u.test(w)), cap = w => /^\p{Lu}/u.test(w);
  const ws = raw.filter((w, i) => (w.length > 3 || (cap(w) && w.length > 1)) && !PLAIN.has(w.toLowerCase()) && !/^(?:the|and|for|his|her|its|who|why|how|new|off|out|are|was|has|not|but|in|on|to|of|at|as|is|by|an?|up|it|he|she|we|be|or|no)$/i.test(w) && !(i && VERB.test(w) && !(cap(w) && !cap(raw[i - 1])))), long = raw.filter(w => w.length > 3);
  const titled = long.length > 3 && long.filter(cap).length > long.length * 0.75, uniq = l => [...new Set(l)];
  if (titled) return uniq([...ws.slice(0, 2), ...ws.slice(-1)]).slice(0, 3);
  if (/^(?:heavy|major|deadly|massive|police|officials|winter|new|two|three|dozens|hundreds|thousands|man|woman|judge|court|inside|breaking|exclusive|former)$/i.test(ws[0] || '') && !cap(raw[1] || '')) ws.push(ws.shift().toLowerCase()), ws.unshift(ws.pop()); // the first word is a capital only because it is first
  const names = uniq(ws.filter(cap)).slice(0, 3), rest = uniq(ws.filter(w => !cap(w)));
  return names.length >= 3 ? names : [...names, ...rest.slice(-(3 - names.length))].slice(0, 3);
}
// R120: why a post is not shown, or '' when it is good. About the story, says something, and either from somebody known or
// verified, or people really reacted to it.
const ENOUGH = { likes: 10, reposts: 3, replies: 5 };
export function takeProblem(t, words) {
  const raw = String((t && t.text) || ''), said = raw.replace(/https?:\/\/\S+|[#@]\w+/g, ' ').replace(/[^\p{L}\p{N}'’ ]/gu, ' ').trim().split(/\s+/).filter(Boolean), low = raw.toLowerCase();
  if ((raw.match(/#\w+/g) || []).length > said.length / 3) return 'only hashtags'; if (said.length < 6) return 'too short to say anything';
  const letters = raw.replace(/[^A-Za-z]/g, ''); if (letters.length > 20 && letters.replace(/[^A-Z]/g, '').length > letters.length * 0.6) return 'a slogan in capitals';
  if (words.length && !words.some(w => ` ${low.replace(/[^\p{L}\p{N}]+/gu, ' ')}${w.length < 4 ? ' ' : ''}`.includes(` ${w.toLowerCase().slice(0, 6)}${w.length < 4 ? ' ' : ''}`))) return 'not about this story';
  if (t.known === true || t.verified === true) return '';
  const nums = Object.keys(ENOUGH).filter(k => Number.isFinite(t[k])); if (!nums.length) return 'nobody known, and no likes, reposts or replies given';
  return nums.some(k => t[k] >= ENOUGH[k]) ? '' : `nobody known, and few reactions (${nums.map(k => `${t[k]} ${k}`).join(', ')})`;
}
export const usefulTake = (t, words) => !takeProblem(t, words);
export const X_WHY = { thin: 'Nothing useful on X about this yet', blank: 'X search came back empty', 'no-key': 'X reading is not set up on the server', timeout: 'X took too long to answer', network: 'X could not be reached', unsupported: 'The AI model in use cannot read X', auth: 'The X reader refused our key', busy: 'The X reader is busy. Try again in a minute', http: 'The X reader answered with an error', empty: 'The X reader sent back nothing', cap: 'Today’s limit for reading X is used up. It resets tomorrow', 'not-found': 'No matching posts were found' };
