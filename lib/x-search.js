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
// a post worth showing: it says something (not hashtags or a slogan), it is about the story, and somebody cared
export function usefulTake(t, words) {
  const raw = String((t && t.text) || ''), said = raw.replace(/https?:\/\/\S+|[#@]\w+/g, ' ').replace(/[^\p{L}\p{N}'’ ]/gu, ' ').trim().split(/\s+/).filter(Boolean), low = raw.toLowerCase();
  if (said.length < 6 || (raw.match(/#\w+/g) || []).length > said.length / 3) return false;
  const letters = raw.replace(/[^A-Za-z]/g, ''); if (letters.length > 20 && letters.replace(/[^A-Z]/g, '').length > letters.length * 0.6) return false; // a shouted slogan
  if (words.length && !words.some(w => low.includes(w.toLowerCase().slice(0, 6)))) return false;
  return t.known === true || !Number.isFinite(t.likes) || t.likes >= 10;
}
export const X_WHY = { thin: 'Nothing useful on X about this yet', 'no-key': 'X reading is not set up on the server', timeout: 'X took too long to answer', network: 'X could not be reached', unsupported: 'The AI model in use cannot read X', auth: 'The X reader refused our key', busy: 'The X reader is busy. Try again in a minute', http: 'The X reader answered with an error', empty: 'The X reader sent back nothing', cap: 'Today’s limit for reading X is used up. It resets tomorrow', 'not-found': 'No matching posts were found' };
