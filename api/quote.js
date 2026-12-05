// /api/quote.js
// Vercel serverless proxy for Yahoo Finance quote data.
// Browser → /api/quote?sym=BE → Yahoo → returns simplified {price, chg, pct}
// Yahoo blocks browser CORS so we proxy server-side. No API key required.
//
// Why a custom endpoint instead of using /api/rss as a generic proxy:
// (1) we want clean parsed JSON, (2) we cap per-symbol cache, (3) if Yahoo
// changes shape we change one place.

// Suppress Node/undici internal [DEP0169] url.parse() deprecation warnings emitted
// by fetch/redirect handling — they flooded the logs as "errors" from the runtime,
// not our code (same suppression as api/feed.js).
process.noDeprecation = true;

const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; NewsHubBot/1.0)', 'Accept': 'application/json' };
async function oneQuote(sym) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`;
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw new Error('Yahoo ' + r.status);
  const meta = (await r.json())?.chart?.result?.[0]?.meta;
  if (!meta || typeof meta.regularMarketPrice !== 'number') throw new Error('no price');
  const price = meta.regularMarketPrice, prev = meta.previousClose || meta.chartPreviousClose || price;
  const chg = price - prev;
  return { sym, price, chg, pct: prev ? (chg / prev) * 100 : 0, prev };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  // ADD-5.3: ONE batched call per refresh — /api/quote?syms=A,B,C (<=40) → { quotes:{SYM:{price,chg,pct}} },
  // fetched in parallel SERVER-side, so the client makes one request instead of ~19.
  const symsRaw = (req.query.syms || '').trim();
  if (symsRaw) {
    const syms = [...new Set(symsRaw.split(',').map(s => s.trim()).filter(Boolean))].slice(0, 40);
    if (!syms.every(s => /^[A-Za-z0-9.\-=^]+$/.test(s))) return res.status(400).json({ error: 'Invalid symbol' });
    const settled = await Promise.allSettled(syms.map(oneQuote));
    const quotes = {};
    settled.forEach((r, i) => { if (r.status === 'fulfilled') quotes[syms[i]] = { price: r.value.price, chg: r.value.chg, pct: r.value.pct, prev: r.value.prev }; });
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ quotes });
  }

  const sym = (req.query.sym || '').trim();
  if (!sym) return res.status(400).json({ error: 'Missing sym query param' });

  // Whitelist symbol characters to prevent passthrough abuse
  if (!/^[A-Za-z0-9.\-=^]+$/.test(sym)) {
    return res.status(400).json({ error: 'Invalid symbol' });
  }

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`;

  try {
    const upstream = await fetch(url, {
      headers: {
        // Yahoo blocks unknown user agents
        'User-Agent': 'Mozilla/5.0 (compatible; NewsHubBot/1.0)',
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(7000),
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `Yahoo ${upstream.status}` });
    }

    const data = await upstream.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number') {
      return res.status(502).json({ error: 'Yahoo returned no price data for ' + sym });
    }

    const price = meta.regularMarketPrice;
    const prev = meta.previousClose || meta.chartPreviousClose || price;
    const chg = price - prev;
    const pct = prev ? (chg / prev) * 100 : 0;

    // Cache for 5 min (prices don't move that fast for our display)
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ sym, price, chg, pct, prev });

  } catch (err) {
    const isTimeout = err.name === 'AbortError' || err.name === 'TimeoutError';
    return res.status(isTimeout ? 504 : 500).json({
      error: isTimeout ? 'Yahoo timed out' : `Fetch error: ${err.message || err.name}`,
    });
  }
}
