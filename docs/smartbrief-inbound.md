# SmartBrief inbound email — setup (AO5)

CB subscribes to newsletters (API SmartBrief, the oil & natural-gas brief) that exist **only** as
email. To show their headlines in the hub we need an *inbound* email path: the email provider
receives the message, parses it, and POSTs the parsed items to a receiver that writes them to
`public.newshub_newsletters`. The hub then reads that table (`/api/discover` `mode=newsletters`,
server key only) and renders the "From your inbox" card.

**Nothing here is active until CB picks an option and sets it up.** Until then the card shows a
truthful empty state (owner-only) and the read path returns `[]`.

## The parts
1. **An inbound address** the newsletters are sent (or forwarded) to.
2. **A receiver** that parses the email and writes rows (the Deno skeleton in
   `supabase/functions/inbound-newsletter/`, which already uses the hardened `senderAllowed` +
   constant-time secret compare + body/item caps from `lib/newsletters.js`).
3. **The table** (`docs/smartbrief-newsletters.sql`) — booth creates it with the Supabase tool.

## Options (pricing VERIFIED on the dates below; confirm the live page before relying on it)

| Option | Needs a domain? | Inbound cost | Notes |
|---|---|---|---|
| **Cloudflare Email Routing → Email Worker** | **Yes** (domain on Cloudflare DNS) | **Free** — inbound forwarding is free; Email Workers run on Free & Paid plans (a 2023 post cited ~100k Worker requests/day free). Large emails may hit a free-tier allocation error. | Cloudflare adds the MX/SPF records automatically. The Worker POSTs the raw email to our receiver. [[1]] |
| **Resend inbound webhook** | **Yes** (verified domain) | **Free tier 3,000 emails/mo, 100/day**; inbound is delivered as a webhook on all plans (inbound counts toward the quota). Pro ~$20/mo. | Receives on a domain you verify, POSTs a webhook to our receiver. [[2]][[3]] |
| **Postmark inbound** | **Yes** (domain) | Free "Developer" tier **100 emails/mo**; **whether inbound is included on the free tier is UNVERIFIED** (sources conflict). Basic $15/mo for 10k. | Mature inbound parsing; safest on a paid plan. [[4]] |
| **Gmail filter → forward** | No (uses a Gmail address) | Free | Gmail only *forwards*; you still need one of the receivers above (or an Edge Function with a public URL) as the forward target. Not a complete path on its own. |
| **Supabase Edge Function receiver** | — | Free within the Supabase free tier | This is the *receiver* (part 2), not the inbound MX. Pair it with Cloudflare/Resend/Postmark. |

### Recommendation
- **CB has a domain he controls → Cloudflare Email Routing + Email Worker.** Free, he already (or
  can) manage the DNS there, and the Worker POSTs straight to the Supabase Edge Function receiver.
- **CB has NO custom domain → register a cheap domain (~$10/yr, e.g. Cloudflare Registrar at cost),
  then use the Cloudflare path.** An honest note: every reliable inbound-email option needs a domain
  you control — there is no clean, free, domain-less inbound path. A ~$10/yr domain is the lowest
  friction. (Forwarding from a Gmail address still needs one of the receivers above.)

## Plain steps for CB (Cloudflare path)
1. Add the domain to Cloudflare (or buy one via Cloudflare Registrar) so Cloudflare is the nameserver.
2. **Email → Email Routing → enable.** Create a custom address, e.g. `briefs@<domain>`.
3. Subscribe the newsletters to `briefs@<domain>` (or set a Gmail filter to forward them there).
4. **Email Routing → Routing rules →** send `briefs@<domain>` **to a Worker**. Deploy the Worker that
   POSTs the raw email to the Supabase Edge Function `inbound-newsletter` with the shared secret in
   the header the function checks.
5. In Supabase, set the function's secrets: `INBOUND_SECRET` (the shared secret) and the service key
   envs. Booth creates the table from `docs/smartbrief-newsletters.sql`.
6. In Vercel, confirm `SUPABASE_URL` + `SUPABASE_SERVICE_KEY` are set (the read path needs them).
7. Send one test newsletter; the "From your inbox" card on Energy fills within ~10 min (read cache).

## NEVER paste into chat
- The **shared inbound secret** (`INBOUND_SECRET`) — it authenticates the Worker → function call.
- The **Supabase service key** — it can read/write the whole project.
Put both only in the provider's / Supabase's / Vercel's secret settings. If a key is ever shown in
chat, rotate it.

---
Sources (captured 2026-12-08; pricing changes — confirm the live pages):
[1]: https://developers.cloudflare.com/email-routing/ "Cloudflare Email Routing docs"
[2]: https://resend.com/pricing "Resend pricing"
[3]: https://www.activepieces.com/blog/resend-pricing-2026-free-tier-plans-and-limits.md "Resend pricing 2026 (third-party)"
[4]: https://postmarkapp.com/pricing "Postmark pricing"

- Cloudflare Email Routing — https://developers.cloudflare.com/email-routing/
- Resend pricing — https://resend.com/pricing
- Postmark pricing — https://postmarkapp.com/pricing
