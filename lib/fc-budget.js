// ADD-9: PERSISTENT Firecrawl credit budget. The in-memory makeBudget resets per serverless instance
// and per cold start, so a "25/day" cap is really "25/day per instance" and real spend can run far
// higher. This persists the day/month counters in Supabase (one row) so the cap holds across every
// instance. It DEGRADES GRACEFULLY: if Supabase is not configured or any call fails, it falls back to
// the in-memory budget — extraction never breaks, it just loses cross-instance enforcement.
//
// NEEDS-DEVICE (one-time): create the table and leave RLS CLOSED. The server authenticates with the
// SERVICE ROLE key, which bypasses RLS, so NO public policy is needed — and none should be added (an
// `using (true)` policy would expose the row to the anon key). The anon key is deliberately NOT a
// fallback here: a counter the browser can read/forge is worse than no counter.
//   create table newshub_fc_budget (
//     id text primary key, day text, day_count int default 0,
//     month text, month_count int default 0, urls text[] default '{}', updated_at timestamptz );
//   alter table newshub_fc_budget enable row level security;  -- keep enabled, add NO policy
// Set SUPABASE_SERVICE_KEY (+ SUPABASE_URL) in the server env. Until it is set, this runs in-memory,
// exactly as before — the only cost is that the cap is per-instance rather than global.

import { makeBudget } from './article-text.js';
import { supabaseServerConfig } from './supabase-env.js';

export const DAY_CAP = 25;      // ADD-9: lowered from 40
export const MONTH_CAP = 600;   // ADD-9: monthly soft cap

function sbConfig() {
  // AJ5: resolve URL (SUPABASE_URL | VITE_SUPABASE_URL) + SERVER key (SUPABASE_SERVICE_KEY |
  // SUPABASE_SERVICE_ROLE_KEY) via the one safe resolver. Never the anon key; never a VITE_-only
  // service key (public). Missing/unsafe → null → in-memory fallback.
  return supabaseServerConfig();
}
const H = cfg => ({ apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' });

async function sbRead(cfg, id = 'firecrawl') {
  const r = await fetch(`${cfg.url}/rest/v1/newshub_fc_budget?id=eq.${encodeURIComponent(id)}&select=day,day_count,month,month_count,urls`, { headers: H(cfg), signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error('read ' + r.status);
  const rows = await r.json();
  return Array.isArray(rows) ? rows[0] : null;
}
async function sbWrite(cfg, row) {
  const r = await fetch(`${cfg.url}/rest/v1/newshub_fc_budget`, {
    method: 'POST',
    headers: { ...H(cfg), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(row), signal: AbortSignal.timeout(4000),
  });
  if (!r.ok) throw new Error('write ' + r.status);
}

export function makePersistentBudget(dayCap = DAY_CAP, monthCap = MONTH_CAP, now = () => Date.now(), deps = {}) {
  // AJ5/R1: `deps.id` selects the Supabase row. The extract budget uses 'firecrawl' (the shared
  // 25/day·600/month cap); the web-search sub-cap uses its own row via a different id.
  const id = deps.id || 'firecrawl';
  const mem = deps.mem || makeBudget(dayCap, monthCap, now);
  const read = deps.read || ((cfg) => sbRead(cfg, id)), write = deps.write || sbWrite, config = deps.config || sbConfig;
  const keys = () => { const t = new Date(now()).toISOString(); return { t, day: t.slice(0, 10), month: t.slice(0, 7) }; };

  return {
    async check(url) {
      const cfg = config();
      if (!cfg) return mem.check(url);
      try {
        const { t, day, month } = keys();
        const row = await read(cfg);
        let dayCount = (row && row.day === day) ? (row.day_count || 0) : 0;
        let monthCount = (row && row.month === month) ? (row.month_count || 0) : 0;
        const urls = new Set((row && row.day === day && row.urls) || []);
        if (url && urls.has(url)) return { allowed: false, reason: 'dup', dayUsed: dayCount, monthUsed: monthCount, persistent: true };
        if (dayCount >= dayCap) return { allowed: false, reason: 'budget-day', dayUsed: dayCount, monthUsed: monthCount, persistent: true };
        if (monthCount >= monthCap) return { allowed: false, reason: 'budget-month', dayUsed: dayCount, monthUsed: monthCount, persistent: true };
        dayCount++; monthCount++; if (url) urls.add(url);
        await write(cfg, { id, day, day_count: dayCount, month, month_count: monthCount, urls: [...urls].slice(-300), updated_at: t });
        return { allowed: true, dayUsed: dayCount, monthUsed: monthCount, persistent: true };
      } catch { return mem.check(url); } // any failure → in-memory, never block extraction
    },
    async state() {
      const cfg = config();
      if (!cfg) return { ...mem.state(), persistent: false };
      try {
        const { day, month } = keys();
        const row = await read(cfg);
        return {
          day, month, dayCap, monthCap, persistent: true,
          dayUsed: (row && row.day === day) ? (row.day_count || 0) : 0,
          monthUsed: (row && row.month === month) ? (row.month_count || 0) : 0,
        };
      } catch { return { ...mem.state(), persistent: false }; }
    },
  };
}
