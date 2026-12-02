// ADD-9: PERSISTENT Firecrawl credit budget. The in-memory makeBudget resets per serverless instance
// and per cold start, so a "25/day" cap is really "25/day per instance" and real spend can run far
// higher. This persists the day/month counters in Supabase (one row) so the cap holds across every
// instance. It DEGRADES GRACEFULLY: if Supabase is not configured or any call fails, it falls back to
// the in-memory budget — extraction never breaks, it just loses cross-instance enforcement.
//
// NEEDS-DEVICE (one-time): create the table + a policy that lets the server write it, e.g.
//   create table newshub_fc_budget (
//     id text primary key, day text, day_count int default 0,
//     month text, month_count int default 0, urls text[] default '{}', updated_at timestamptz );
//   alter table newshub_fc_budget enable row level security;
//   create policy fc_budget_rw on newshub_fc_budget for all using (true) with check (true);
// (or set SUPABASE_SERVICE_KEY and keep RLS closed). Until then it runs in-memory, same as before.

import { makeBudget } from './article-text.js';

export const DAY_CAP = 25;      // ADD-9: lowered from 40
export const MONTH_CAP = 600;   // ADD-9: monthly soft cap

function sbConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  return (url && key) ? { url: url.replace(/\/$/, ''), key } : null;
}
const H = cfg => ({ apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' });

async function sbRead(cfg) {
  const r = await fetch(`${cfg.url}/rest/v1/newshub_fc_budget?id=eq.firecrawl&select=day,day_count,month,month_count,urls`, { headers: H(cfg), signal: AbortSignal.timeout(4000) });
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
  const mem = deps.mem || makeBudget(dayCap, monthCap, now);
  const read = deps.read || sbRead, write = deps.write || sbWrite, config = deps.config || sbConfig;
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
        await write(cfg, { id: 'firecrawl', day, day_count: dayCount, month, month_count: monthCount, urls: [...urls].slice(-300), updated_at: t });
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
