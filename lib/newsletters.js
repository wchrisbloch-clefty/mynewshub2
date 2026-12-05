// AJ4-B: newsletter parser + storage contract for CB's own email subscriptions (e.g. API SmartBrief,
// the oil & natural-gas brief that exists ONLY as an email in his inbox — its public web has no
// oil/gas content, see docs/verification/batch-AJ-smartbrief.md). PURE + unit-tested on a SYNTHETIC
// fixture; a real email is never committed. We store headlines, links and <=240-char blurbs ONLY —
// never full bodies — and link out to the publisher.
//
// Storage (booth creates via Supabase MCP once approved; server key only, RLS ON, NO policy):
//   create table public.newshub_newsletters (
//     id uuid primary key default gen_random_uuid(),
//     publisher text not null,
//     subject text,
//     received_at timestamptz not null,
//     items jsonb not null default '[]',          -- [{headline,url,blurb,section}]
//     raw_hash text unique not null,              -- dedupe identical inbound emails
//     created_at timestamptz not null default now() );
//   alter table public.newshub_newsletters enable row level security;  -- keep enabled, add NO policy

export const MAX_BLURB = 240;
export const MAX_ITEMS = 40; // R3(c): cap stored items

// R3(a): the sender allow-list must match on the address DOMAIN, by EQUALITY or a true subdomain —
// NOT substring (`includes`), so "smartbrief.com.evil.net" is rejected. `from` may be a bare address
// or "Name <addr@domain>". Returns true iff the parsed domain equals, or ends with "." + , an allowed
// domain. Exported pure so the edge function mirrors exactly this rule (and the test covers it).
export function senderAllowed(from, allowList = ['smartbrief.com']) {
  const m = String(from || '').toLowerCase().match(/<([^>]+)>/);
  const addr = (m ? m[1] : String(from || '')).toLowerCase().trim();
  const at = addr.lastIndexOf('@');
  const domain = (at >= 0 ? addr.slice(at + 1) : addr).replace(/[>\s]+$/, '').replace(/\.$/, '');
  if (!domain) return false;
  return (allowList || []).some((a) => { const d = String(a).toLowerCase().replace(/^@/, '').replace(/\.$/, ''); return !!d && (domain === d || domain.endsWith('.' + d)); });
}

// A small FNV-1a hash → short hex, for the dedupe key (not security-sensitive).
export function rawHash(s) {
  let h = 0x811c9dc5;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

const decodeEntities = (s = '') => String(s)
  .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return _; } })
  .replace(/&#(\d+);/g, (_, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return _; } })
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

const stripTags = (s = '') => decodeEntities(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// Strip tracking params (utm_*, mkt_tok, oly_*, _hs*, gclid, fbclid …) from a plain URL.
export function cleanUrl(url) {
  if (!url) return '';
  let u;
  try { u = new URL(url); } catch { return String(url); }
  const drop = /^(utm_|mkt_tok|mc_|oly_|_hs|vero_|trk_|cid$|gclid$|fbclid$|mc_eid$|mc_cid$|ref$|source$|spot_im)/i;
  for (const k of [...u.searchParams.keys()]) if (drop.test(k)) u.searchParams.delete(k);
  u.hash = '';
  return u.toString().replace(/\?$/, '');
}

// Unwrap a SmartBrief / generic click-tracking link to the real article URL WHEN it is embedded plainly
// as a query param (?url=, &l=, &redirect=, &u=, &destination=). A server-side-only redirect (no plain
// URL in the link, e.g. r.smartbrief.com/resp/<opaque>) can't be resolved offline → keep it as-is.
export function unwrapTracking(url) {
  if (!url) return '';
  let u;
  try { u = new URL(url); } catch { return String(url); }
  const TRACKERS = /(^|\.)(r\.smartbrief\.com|click\.|links?\.|email\.|e\.|t\.|track\.|trk\.|go\.)/i;
  const looksTracky = TRACKERS.test(u.hostname) || /\/(resp|ls\/click|track|redirect|c\/)/i.test(u.pathname);
  if (!looksTracky) return cleanUrl(url);
  for (const k of ['url', 'l', 'u', 'redirect', 'destination', 'dest', 'target', 'link']) {
    const v = u.searchParams.get(k);
    if (v && /^https?:\/\//i.test(v)) { try { return cleanUrl(decodeURIComponent(v)); } catch { return cleanUrl(v); } }
  }
  return url; // opaque tracker — keep it (link-out still works via the redirect)
}

/**
 * Parse a newsletter HTML body into a storable record. PURE. `meta` = { publisher, subject, receivedAt }.
 * Sections come from <h1>/<h2>/<h3>; each anchor that looks like a story headline becomes an item with
 * the nearest preceding section. Tracking pixels (1x1 / zero-size / width=1) and tracking links are
 * stripped/unwrapped. Blurbs are the text right after the link, capped at MAX_BLURB.
 */
export function parseNewsletter(html, meta = {}) {
  const publisher = meta.publisher || 'Newsletter';
  const subject = meta.subject || '';
  const received_at = meta.receivedAt || new Date().toISOString();
  const src = String(html || '');

  // Remove tracking pixels so they never become "items".
  const noPixels = src.replace(/<img\b[^>]*?(?:width=["']?1["']?|height=["']?1["']?|1x1|spacer|pixel|beacon|open\.aspx|\/o\.gif)[^>]*>/gi, '');

  // Walk headings + anchors in document order so each link gets its current section.
  const items = [];
  const seen = new Set();
  let section = '';
  const tokenRe = /<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>|<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = tokenRe.exec(noPixels))) {
    if (m[1] != null) { section = stripTags(m[1]).slice(0, 80); continue; }
    const attrs = m[2] || '', inner = m[3] || '';
    const hrefM = attrs.match(/href=["']([^"']+)["']/i);
    if (!hrefM) continue;
    const headline = stripTags(inner);
    if (headline.length < 12) continue;                 // skip "read more" / nav / unsubscribe chrome
    if (/^(read more|more from|see all|view all|learn more|click here|shop now|sign up|subscribe)\b|unsubscribe|view (in|as) (browser|web)|privacy|advertise|manage (your )?subscription|forward to a friend/i.test(headline)) continue;
    const url = unwrapTracking(hrefM[1]);
    if (!/^https?:\/\//i.test(url)) continue;
    const key = headline.toLowerCase();
    if (seen.has(key)) continue; seen.add(key);
    // Blurb: the plain text immediately following this anchor, up to the next tag-heavy break.
    const after = noPixels.slice(m.index + m[0].length, m.index + m[0].length + 1200);
    const blurb = stripTags(after.split(/<\/(?:p|div|td|tr|table|li)>/i)[0] || '').slice(0, MAX_BLURB);
    items.push({ headline, url, blurb, section });
  }

  const capped = items.slice(0, MAX_ITEMS); // R3(c)
  const record = {
    publisher, subject, received_at,
    items: capped,
    raw_hash: rawHash(publisher + '|' + subject + '|' + capped.map(i => i.headline).join('|')),
  };
  return record;
}
