// AJ4-B: inbound newsletter Edge Function (Deno). CB deploys this; it is NOT an api/ file, so it does
// not touch the 12-function Hobby cap. It receives CB's forwarded newsletter email, verifies a shared
// secret + an allow-listed sender, parses it (headlines/links/≤240-char blurbs only — never the full
// body), and upserts into public.newshub_newsletters by raw_hash. Reads its secrets from the FUNCTION's
// own environment (service key + INBOUND_SECRET) — nothing reaches the browser.
//
// Deploy:  supabase functions deploy inbound-newsletter --no-verify-jwt
// Secrets: supabase secrets set INBOUND_SECRET=<strong-random>  (SUPABASE_URL + SERVICE_ROLE_KEY are
//          provided to Edge Functions automatically)
//
// The parser is intentionally duplicated here in Deno form (Edge Functions can't import ../../lib). It
// mirrors lib/newsletters.js, which is the unit-tested source of truth — keep them in sync.

// deno-lint-ignore-file no-explicit-any
const MAX_BLURB = 240;
const MAX_ITEMS = 40;           // R3(c)
const MAX_BODY = 1_000_000;     // R3(c): ~1 MB request-body cap
const ALLOW_SENDERS = (Deno.env.get('NEWSLETTER_ALLOW_SENDERS') || 'smartbrief.com')
  .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

// R3(a): mirror lib/newsletters.js senderAllowed — domain EQUALITY or true subdomain, never substring.
function senderAllowed(from: string, allow: string[]): boolean {
  const m = String(from || '').toLowerCase().match(/<([^>]+)>/);
  const addr = (m ? m[1] : String(from || '')).toLowerCase().trim();
  const at = addr.lastIndexOf('@');
  const domain = (at >= 0 ? addr.slice(at + 1) : addr).replace(/[>\s]+$/, '').replace(/\.$/, '');
  if (!domain) return false;
  return allow.some((a) => { const d = a.replace(/^@/, '').replace(/\.$/, ''); return !!d && (domain === d || domain.endsWith('.' + d)); });
}
// R3(b): constant-time string compare (no early-return timing leak on the shared secret).
function timingSafeEqual(a: string, b: string): boolean {
  const x = String(a || ''), y = String(b || '');
  if (x.length !== y.length) return false;
  let out = 0;
  for (let i = 0; i < x.length; i++) out |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return out === 0;
}

const fnv1a = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };
const decode = (s: string) => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return _; } }).replace(/&#(\d+);/g, (_, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return _; } }).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const strip = (s: string) => decode((s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
function unwrap(url: string) { try { const u = new URL(url); const tracky = /(^|\.)(r\.smartbrief\.com|click\.|links?\.|email\.|track\.|go\.)/i.test(u.hostname) || /\/(resp|ls\/click|track|redirect|c\/)/i.test(u.pathname); if (tracky) { for (const k of ['url', 'l', 'u', 'redirect', 'destination', 'target', 'link']) { const v = u.searchParams.get(k); if (v && /^https?:\/\//i.test(v)) return decodeURIComponent(v); } } for (const k of [...u.searchParams.keys()]) if (/^(utm_|mkt_tok|mc_|oly_|_hs|gclid$|fbclid$)/i.test(k)) u.searchParams.delete(k); u.hash = ''; return u.toString().replace(/\?$/, ''); } catch { return url; } }

function parse(html: string, meta: any) {
  const src = String(html || '').replace(/<img\b[^>]*?(?:width=["']?1["']?|height=["']?1["']?|1x1|spacer|pixel|beacon|\/o\.gif)[^>]*>/gi, '');
  const items: any[] = []; const seen = new Set<string>(); let section = '';
  const re = /<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>|<a\b([^>]*)>([\s\S]*?)<\/a>/gi; let m: any;
  while ((m = re.exec(src))) {
    if (m[1] != null) { section = strip(m[1]).slice(0, 80); continue; }
    const href = (m[2] || '').match(/href=["']([^"']+)["']/i); if (!href) continue;
    const headline = strip(m[3] || ''); if (headline.length < 12) continue;
    if (/^(read more|more from|see all|view all|learn more|click here|shop now|sign up|subscribe)\b|unsubscribe|view (in|as) (browser|web)|privacy|advertise|manage (your )?subscription|forward to a friend/i.test(headline)) continue;
    const url = unwrap(href[1]); if (!/^https?:\/\//i.test(url)) continue;
    const key = headline.toLowerCase(); if (seen.has(key)) continue; seen.add(key);
    const after = src.slice(m.index + m[0].length, m.index + m[0].length + 1200);
    const blurb = strip((after.split(/<\/(?:p|div|td|tr|table|li)>/i)[0] || '')).slice(0, MAX_BLURB);
    items.push({ headline, url, blurb, section });
    if (items.length >= MAX_ITEMS) break; // R3(c)
  }
  return { publisher: meta.publisher || 'Newsletter', subject: meta.subject || '', received_at: meta.received_at || new Date().toISOString(), items, raw_hash: fnv1a((meta.publisher || '') + '|' + (meta.subject || '') + '|' + items.map((i) => i.headline).join('|')) };
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 });
  if (!timingSafeEqual(req.headers.get('x-inbound-secret') || '', Deno.env.get('INBOUND_SECRET') || '')) return new Response('forbidden', { status: 403 }); // R3(b)
  const raw = await req.text();
  if (raw.length > MAX_BODY) return new Response('too large', { status: 413 }); // R3(c)
  let body: any; try { body = JSON.parse(raw); } catch { return new Response('bad json', { status: 400 }); }
  const from = String(body.from || body.sender || '');
  if (!senderAllowed(from, ALLOW_SENDERS)) return new Response('sender not allow-listed', { status: 403 }); // R3(a)
  const rec = parse(body.html || body.body || '', { publisher: body.publisher || 'API SmartBrief', subject: body.subject, received_at: body.received_at });
  if (!rec.items.length) return new Response(JSON.stringify({ ok: true, items: 0 }), { status: 200 });

  const url = Deno.env.get('SUPABASE_URL'); const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_SERVICE_KEY');
  if (!url || !key) return new Response('server not configured', { status: 500 });
  const r = await fetch(`${url}/rest/v1/newshub_newsletters?on_conflict=raw_hash`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify(rec),
  });
  return new Response(JSON.stringify({ ok: r.ok, items: rec.items.length }), { status: r.ok ? 200 : 502 });
});
