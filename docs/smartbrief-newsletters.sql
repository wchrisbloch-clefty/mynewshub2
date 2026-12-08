-- AO5 — SmartBrief inbound table. Booth runs this with the Supabase tool once approved.
-- We store headlines, links and <=240-char blurbs ONLY — never full bodies. RLS ON, NO policies:
-- the table is reached only by the server key (service role bypasses RLS); the anon/publishable key
-- can never read it, so no newsletter content can leak to a browser.

create table if not exists public.newshub_newsletters (
  id          uuid primary key default gen_random_uuid(),
  publisher   text not null,
  subject     text,
  received_at timestamptz not null,
  items       jsonb not null default '[]',   -- [{headline, url, blurb, section}]
  raw_hash    text unique not null,          -- dedupe identical inbound emails
  created_at  timestamptz not null default now()
);

-- newest-first reads per publisher (the read path orders by received_at desc).
create index if not exists newshub_newsletters_pub_recv_idx
  on public.newshub_newsletters (publisher, received_at desc);

alter table public.newshub_newsletters enable row level security;  -- keep enabled, add NO policy
