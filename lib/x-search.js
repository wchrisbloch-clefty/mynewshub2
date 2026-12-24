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
export const X_WHY = { 'no-key': 'X reading is not set up on the server', timeout: 'X took too long to answer', network: 'X could not be reached', unsupported: 'The AI model in use cannot read X', auth: 'The X reader refused our key', busy: 'The X reader is busy. Try again in a minute', http: 'The X reader answered with an error', empty: 'The X reader sent back nothing', cap: 'Today’s limit for reading X is used up. It resets tomorrow', 'not-found': 'No matching posts were found' };
