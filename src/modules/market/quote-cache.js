// U4c3 — a TINY shared snapshot of the market quotes the ticker ALREADY fetched (TICKERS + INDICES
// via one /api/quote call on load). No new fetch, no new api file: the header ticker writes the
// snapshot here, and the importance context + the market-move banner read it. This bridges the
// quotes (which live in the outer header component) into FeedPage without re-plumbing props.
let snapshot = {};
const subs = new Set();

export function setMarketQuotes(q) {
  snapshot = q || {};
  for (const fn of subs) { try { fn(snapshot); } catch { /* subscriber threw — ignore */ } }
}
export function getMarketQuotes() { return snapshot; }
export function subscribeMarketQuotes(fn) { subs.add(fn); return () => subs.delete(fn); }

// The macro symbols a move on which actually moves markets / the news agenda.
const WATCH = [
  { sym: '^GSPC', label: 'S&P 500' },
  { sym: '^DJI',  label: 'Dow' },
  { sym: '^IXIC', label: 'Nasdaq' },
  { sym: 'CL=F',  label: 'Oil' },
  { sym: 'NG=F',  label: 'Nat gas' },
];

// PURE (unit-tested): is the market "moving" enough to (a) turn on the importance market boost and
// (b) show the banner? An index move ≥1% or a commodity move ≥3% counts. Returns the movers, biggest
// magnitude first, so the banner can name them.
export function marketMove(q = snapshot, { indexPct = 1, commodityPct = 3 } = {}) {
  const moves = [];
  for (const w of WATCH) {
    const d = q && q[w.sym];
    if (!d || !Number.isFinite(d.pct)) continue;
    const thr = /=F$/.test(w.sym) ? commodityPct : indexPct;
    if (Math.abs(d.pct) >= thr) moves.push({ sym: w.sym, label: w.label, pct: d.pct });
  }
  moves.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
  return { moving: moves.length > 0, moves };
}

// X5.5a: US-equity session awareness (PURE, unit-tested). The regular session is Mon–Fri 9:30–16:00
// ET; we extend it +2h (to 18:00 ET) so a late-afternoon move still reads as live. OUTSIDE that window
// (overnight, weekends) the market is in RECAP: a move is stale, so market-day dominance never turns
// on, the recency floor never applies, and importance caps the market boost at +5 (vs +15 live). Uses
// the IANA zone so DST is handled; fails OPEN to "regular" if Intl is unavailable (prior behaviour).
export function marketSession(now = Date.now()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(now));
    const wd = parts.find(p => p.type === 'weekday').value;
    let hh = +parts.find(p => p.type === 'hour').value; if (hh === 24) hh = 0;
    const mm = +parts.find(p => p.type === 'minute').value;
    const minutes = hh * 60 + mm;
    const regular = /^(Mon|Tue|Wed|Thu|Fri)$/.test(wd) && minutes >= (9 * 60 + 30) && minutes <= (18 * 60);
    return { regular, recap: !regular };
  } catch { return { regular: true, recap: false }; }
}

// V2.2: market-DAY DOMINANCE. A stronger bar than the banner: an index (S&P/Dow/Nasdaq) move ≥2% or a
// commodity (oil/gas) move ≥4%. On such a day the top market cluster leads Home + takes a Breaking
// slot, and market-impact clusters get a recency floor (they don't decay out of the lead overnight).
// X5.5a: dominance ONLY during the regular session — outside it `recap` is true and `active` is forced
// off (a Saturday oil plunge no longer makes a 17h-old recap lead over fresh hard news).
// `moving` keeps the banner's ≥1%/≥3% bar. Returns the headline index/commodity moves for the report.
export function marketMode(q = snapshot, now = Date.now()) {
  const pct = sym => { const d = q && q[sym]; return d && Number.isFinite(d.pct) ? d.pct : null; };
  const spx = pct('^GSPC'), dow = pct('^DJI'), nasdaq = pct('^IXIC'), oil = pct('CL=F'), gas = pct('NG=F');
  const idxBig = [spx, dow, nasdaq].some(v => v != null && Math.abs(v) >= 2);
  const cmdBig = [oil, gas].some(v => v != null && Math.abs(v) >= 4);
  const mm = marketMove(q);
  const session = marketSession(now);
  return { active: (idxBig || cmdBig) && session.regular, moving: mm.moving, recap: session.recap, session: session.regular ? 'regular' : 'recap', moves: mm.moves, spx, dow, nasdaq, oil, gas };
}
