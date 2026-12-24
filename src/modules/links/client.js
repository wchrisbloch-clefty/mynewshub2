// R106 — tap → card. The browser reads articles through the existing extract path; YouTube and X go through the server's
// official routes. LinkedIn and Instagram never leave this file as a request.
import { linkKind } from '../../../lib/link-kind.js';
import { getArticleText } from '../extractor/index.js';
import { wholeWordMatch } from '../text-match.js';
import { xTap, xResult, X_CAP_MSG } from './xstate.js';
const KEY = 'v26_linkSums', KEEP = 20, DAY = 864e5;
export { linkKind };
export const recent = () => { try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a : []; } catch { return []; } };
const keep = c => { try { localStorage.setItem(KEY, JSON.stringify([c, ...recent().filter(x => x.key !== c.key)].slice(0, KEEP))); } catch { /* full or private */ } return c; };
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
async function ask(body, ms) {
  let r; try { r = await fetch('/api/summarize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'link', ...body }), signal: AbortSignal.timeout(ms) }); } catch (e) { return { ok: false, error: /Timeout|Abort/.test(e && e.name) ? 'That took too long. Try again.' : 'No connection to the server.' }; }
  try { return await r.json(); } catch { return { ok: false, error: `The server answered with an error (${r.status}).` }; }
}
// opts: { text } what CB pasted for this link, { full, handle } the second tap on an X post, { title, by } what the row already knows
export async function summarize(input, { text = '', full = false, handle = '', title = '', by = '' } = {}) {
  const k = linkKind(input), url = k.url || '', key = text || k.kind === 'text' ? 't' + hash(text || k.text) : `${k.kind}:${k.id || url}`, done = c => (c.ok ? keep({ ...c, kind: c.kind || k.kind, url, key, at: Date.now(), title: c.title || title, by: c.by || by }) : { ...c, kind: k.kind, url, key, title: c.title || title, by: c.by || by });
  if (!full) { const old = recent().find(c => c.key === key && Date.now() - c.at < DAY); if (old) return old; }
  if (k.kind === 'none') return done({ ok: false, error: 'Paste a link or some text first.' });
  if (text) return done(await ask({ input: url || text, content: text, title, by, pasted: true }, 60000));
  if (k.kind === 'text') return done(k.text.length < 40 ? { ok: false, error: 'That is too short to summarize.' } : await ask({ input: k.text }, 60000));
  if (k.kind === 'linkedin' || k.kind === 'instagram') return done({ ok: false, paste: 'text', error: `We never open ${k.kind === 'linkedin' ? 'LinkedIn' : 'Instagram'}. Paste the post’s text.` });
  if (k.kind === 'youtube') return done(await ask({ input: url }, 240000));
  if (k.kind === 'x' || k.kind === 'x-other') { if (!full) return done(await ask({ input: url }, 60000)); if (!xTap()) return done({ ok: false, error: X_CAP_MSG, paste: 'text' }); const r = await ask({ input: url, action: 'full', handle }, 130000); xResult(r); return done(r); }
  const a = await getArticleText(url); // the existing extract path; it stops at a paywall and says so
  if (!a.text || a.text.length < 40) return done({ ok: false, paste: 'text', error: `${a.copy || 'The page could not be read'}.`, title: a.title || title });
  return done(await ask({ input: url, content: a.text, title: a.title || title, by: by || new URL(url).hostname.replace(/^www\./, ''), excerpt: a.excerpt }, 60000));
}
// "Why it matters to you": only a followed interest that the card itself names. No AI, nothing about CB is sent anywhere.
export const matters = (c, interests) => { const t = [c.title, c.gist, ...(c.points || [])].join(' '); return (interests || []).filter(i => !i.muted && i.type !== 'entity' && i.type !== 'source' && i.label.length > 2 && wholeWordMatch(t, i.label)).map(i => i.label).slice(0, 3); };
export const asText = c => [c.title, c.gist, ...(c.points || []).map(p => '• ' + p), c.url, 'AI summary'].filter(Boolean).join('\n');
