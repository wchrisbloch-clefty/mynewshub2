# batch-AJ — SmartBrief (AJ4)

## AJ4-A — public SmartBrief headlines: NOT SHIPPED (dead source, by the rule)

The spec requires a live-scrape first and says: *"If it returns 0 relevant items, say so plainly …
and do not ship a dead source."* It returned 0 oil/gas-relevant items, so **nothing was shipped**.

**Evidence (live Google-News site-search, Dec 5 2026):**

Query 1 — `site:smartbrief.com (oil OR gas OR LNG OR refining OR ERCOT OR pipeline OR "natural gas") when:7d`
→ **2 items, 0 oil/gas-relevant:**
- "The Month in Infrastructure: Did data centers actually affect the midterms?" — infrastructure/data centers
- "OT security and ICS security: 6 key facts every organization should know" — cybersecurity

Query 2 — `site:smartbrief.com ("natural gas" OR LNG OR refinery OR "oil and gas" OR upstream OR drilling OR petroleum OR "crude oil") when:30d`
→ **2 items, 0 oil/gas-relevant:**
- "Q&A Part I: Diving into the 4As | 4sight Briefing" — advertising/4A's
- "OT security and ICS security: 6 key facts…" — cybersecurity

**Conclusion.** SmartBrief's PUBLIC web (smartbrief.com, as indexed by Google News) carries almost no
oil/gas content; the "API SmartBrief" oil & natural-gas brief exists only as an email (as the planner
already found — the shared URL is a sign-up form, not a feed). A `site:smartbrief.com` energy source
would be an empty/irrelevant shelf, so it is not added. The real value is AJ4-B (CB's own copy).

## AJ4-B — CB's private API SmartBrief copy (buildable core shipped; inbound = NEEDS-CB)

### Shipped now (account-free, tested)
- **`lib/newsletters.js`** — pure parser + storage contract. Strips tracking pixels, strips `utm_`/
  `mkt_tok`/etc. params, unwraps SmartBrief/click-tracking links to the real article URL **when the URL
  is embedded plainly** (`?url=`/`&l=`/… — an opaque `r.smartbrief.com/resp/<id>` redirect is kept
  as-is since it can't be resolved offline), attaches sections, and keeps **headline + link + ≤240-char
  blurb only** (never the full body). Dedupe via a stable `raw_hash`. Tests: `newsletters` **17/17** on
  a SYNTHETIC fixture (no real email committed).
- **Table SQL** (below + in the file header) — booth creates it via Supabase MCP once approved.
- **`supabase/functions/inbound-newsletter/index.ts`** — Deno Edge Function skeleton CB deploys
  (verifies a shared-secret header + an allow-listed sender, parses, upserts by `raw_hash`). Reads
  `INBOUND_SECRET` + the service key from the function's OWN secrets — nothing in the client.

### Table (RLS ON, NO policy — server key only)
```sql
create table public.newshub_newsletters (
  id uuid primary key default gen_random_uuid(),
  publisher   text not null,
  subject     text,
  received_at timestamptz not null,
  items       jsonb not null default '[]',   -- [{headline,url,blurb,section}]
  raw_hash    text unique not null,          -- dedupe identical inbound emails
  created_at  timestamptz not null default now()
);
alter table public.newshub_newsletters enable row level security;  -- keep enabled, add NO policy
```

### Read path (no new api/ file)
Extend an EXISTING endpoint with `mode=newsletters` (e.g. `api/discover.js`) to return the latest
record's items for the Energy tab + Briefing, server-key read, no secret to the client. **Designed, not
yet wired** (depends on the table + inbound existing, else it only ever returns empty). Marked NEEDS-CB.

### UI (lazy) — designed, gated on data
- Energy tab card "From your inbox · API SmartBrief · <time>" with ≤8 headlines, link-out.
- Briefing row "SmartBrief" (top 3).
- Empty state (the only state until inbound is set up): "No newsletter received yet — inbound email not
  set up" linking to this doc. **Never shows fake data.**

### Inbound options (CB picks ONE — NEEDS-CB)
| Option | How | Pros | Cons |
|---|---|---|---|
| **Cloudflare Email Routing + Worker** (recommended) | Route a custom-domain address → Worker that POSTs the raw email to the Edge Function with the secret header | Free, no inbox, CB controls the address, no third party sees content beyond Cloudflare | Needs a domain on Cloudflare |
| Postmark / Resend inbound webhook | Provider parses the email → webhook to the Edge Function | Clean parsed JSON, reliable | A third-party account + (maybe) paid tier |
| Gmail filter → forward | Gmail filter on the SmartBrief sender forwards to an inbound address (one of the above) | Uses CB's existing inbox | Still needs an inbound endpoint to receive the forward |

**Recommendation:** Cloudflare Email Routing + Worker — free, private, no extra inbox, and CB already
can point a domain at it. (Do NOT create any account for CB.)

## NEEDS-CB (plain steps)
1. Approve the `newshub_newsletters` SQL (booth runs it via Supabase MCP).
2. Pick an inbound option (recommended: Cloudflare Email Routing + Worker).
3. Set a strong `INBOUND_SECRET` in the Edge Function's secrets (never shared with the browser).
4. Set a Gmail filter on the API SmartBrief sender to forward to the inbound address.
5. Deploy `supabase/functions/inbound-newsletter` and tell booth the address; booth will turn steps
   2–4 into layman instructions.

Until 1–5 are done, the Energy card + Briefing row show the honest empty state above.
