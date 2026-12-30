// R156 — what "Listen" reads on Markets: the page's own numbers (four indexes, the three biggest movers), then its first
// three stories, and once "Not financial advice." Pure, node-tested. A missing number is left out, never read as zero. (No comma in a number: with a decimal behind it the reader stops at the comma.)
const pct = x => (typeof x === 'number' ? `${x >= 0 ? '+' : ''}${x.toFixed(2)}%` : ''), num = x => (typeof x === 'number' ? String(+x.toFixed(2)) : ''), line = (...xs) => `${xs.filter(Boolean).join(' ')}.`;
export const MARKETS_LISTEN = true; // off: the button is not on the page, it never stands there doing nothing
export function marketsSpeech({ mkt, news } = {}) {
  const m = mkt || {}, items = [];
  for (const x of (m.indices || []).filter(x => x && x.name && typeof x.price === 'number').slice(0, 4)) items.push({ id: `ix:${x.symbol}`, kind: 'index', text: `${x.name} at ${line(num(x.price), pct(x.pct))}` });
  for (const x of [...(m.gainers || []), ...(m.losers || [])].filter(x => x && typeof x.pct === 'number').sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, 3)) items.push({ id: `mv:${x.symbol}`, kind: 'mover', text: line(x.name || x.symbol, pct(x.pct)) });
  for (const a of (news || []).filter(a => a && a.title).slice(0, 3)) items.push({ id: a.link, kind: 'story', text: `${a.title}.` });
  return { title: 'Markets', items, max: items.length, nfa: true, ...(items.length ? { closing: "That's Markets." } : {}) };
}
