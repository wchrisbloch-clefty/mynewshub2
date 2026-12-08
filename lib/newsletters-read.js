// AO5 — SmartBrief inbound READ path (server-side; server key only). Reads public.newshub_newsletters
// via the Supabase REST API and returns the latest ≤3 newsletters PER publisher, shaped for the UI.
// Never exposes a key to the client. Returns [] when the table is empty, the key is missing, or the
// read fails (the UI degrades to a truthful empty state). Pure-ish: config + fetch are injectable.
import { supabaseServerConfig } from './supabase-env.js';

export const MAX_PER_PUBLISHER = 3;

// Shape one stored row's items into {headline,url,blurb,section}[] (defensive — the column is jsonb).
function shapeItems(items) {
  if (!Array.isArray(items)) return [];
  return items.map((it) => ({
    headline: String((it && it.headline) || '').slice(0, 300),
    url: typeof (it && it.url) === 'string' ? it.url : '',
    blurb: String((it && it.blurb) || '').slice(0, 240),
    section: String((it && it.section) || '').slice(0, 80),
  })).filter((it) => it.headline && it.url); // must have a headline AND a link-out URL
}

// Group the rows (already newest-first) into ≤ max per publisher, preserving order.
export function shapeNewsletters(rows, { maxPerPublisher = MAX_PER_PUBLISHER } = {}) {
  const byPub = new Map();
  for (const r of rows || []) {
    if (!r || !r.publisher) continue;
    const list = byPub.get(r.publisher) || [];
    if (list.length >= maxPerPublisher) continue;
    list.push({ publisher: r.publisher, subject: r.subject || '', received_at: r.received_at || null, items: shapeItems(r.items) });
    byPub.set(r.publisher, list);
  }
  return [...byPub.values()].flat();
}

export async function readNewsletters({ env, config, fetchImpl = fetch, maxPerPublisher = MAX_PER_PUBLISHER } = {}) {
  const cfg = config || supabaseServerConfig(env);
  if (!cfg || !cfg.url || !cfg.key) return []; // no server key / url → empty (never a secret to the client)
  try {
    const url = `${cfg.url}/rest/v1/newshub_newsletters`
      + `?select=publisher,subject,received_at,items&order=received_at.desc&limit=60`;
    const r = await fetchImpl(url, { headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` } });
    if (!r || !r.ok) return [];
    const rows = await r.json();
    return shapeNewsletters(Array.isArray(rows) ? rows : [], { maxPerPublisher });
  } catch { return []; }
}
