// R104 — Mailbox Money: teaching and opinion about money that comes in without a paycheck. Its own lane: these feeds are
// never put in the news pool, so they cannot reach Top Stories, Breaking, Trending, For Me or an outlet count. Pure.
export const LANES = [['all', 'All'], ['dividends', 'Dividends & investing'], ['buying', 'Buying a business'], ['online', 'Online income'], ['mindset', 'Rich Dad mindset']];
export const MAILBOX_FEEDS = [
  { name: 'Rich Dad', url: 'https://www.richdad.com/feed', lanes: ['mindset'], label: 'Opinion. Sells courses' },
  { name: 'Niche Pursuits', url: 'https://www.nichepursuits.com/feed/', lanes: ['online'], label: 'Success stories. Numbers not verified by us' },
  { name: 'Sure Dividend', url: 'https://www.suredividend.com/feed/', lanes: ['dividends'], label: 'Sells research' },
  { name: 'Of Dollars And Data', url: 'https://ofdollarsanddata.com/feed/', lanes: ['dividends'], label: '' },
  { name: 'Financial Samurai', url: 'https://www.financialsamurai.com/feed/', lanes: ['dividends'], label: 'Personal finance blog' },
  { name: 'Acquiring Minds', url: 'https://feeds.transistor.fm/acquiring-minds', lanes: ['buying'], label: '', kind: 'Podcast' },
  { name: 'Empire Flippers', url: 'https://empireflippers.com/feed/', lanes: ['buying', 'online'], label: 'Sells online businesses' },
  { name: 'Codie Sanchez', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC5fI3kxC-ewZ6ZXEYgznM7g', lanes: ['buying'], label: 'Sells courses', kind: 'YouTube' },
];
const NAMES = new Set(MAILBOX_FEEDS.map(f => f.name)), URLS = new Set(MAILBOX_FEEDS.map(f => f.url));
export const isMailbox = a => !!a && (a.mailbox === true || NAMES.has(a.source) || URLS.has(a.url));

// A title that promises an extreme yield or income. It is marked, never hidden.
const PROMISE = /\bget(?:ting)? rich\b|\bguaranteed?\b|\$\s?[\d,.]+\s?[km]?\+?\s?(?:(?:a|per|each|every)\s+|\/\s?)(?:month|mo\b|week|day)/i;
export function claimToCheck(title) {
  const t = String(title || ''); if (PROMISE.test(t)) return true;
  if (!/\byield/i.test(t)) return false;
  return [...t.matchAll(/(\d+(?:\.\d+)?)\s?(?:%|percent)/g)].some(m => +m[1] >= 10);
}

export const WINDOW_DAYS = 30, RUN = 3;
const time = a => Date.parse(a.pubDate) || 0, linkOf = u => String(u || '').replace(/[?#].*$/, '').replace(/\/$/, '');
// Newest first, 30 days, one row per item, never more than 3 in a row from one source (the next source's newest moves up).
// R105: the ones CB put on a Mailbox Money topic himself (hub.src). They live here and nowhere else.
export function withOwn(src) {
  const own = new Map(); for (const list of Object.values(src || {})) for (const f of list) if (f.mailbox && !MAILBOX_FEEDS.some(m => m.url === f.url)) { const o = own.get(f.url) || { name: f.name, url: f.url, lanes: [], label: 'You added this' }; if (f.lane && !o.lanes.includes(f.lane)) o.lanes.push(f.lane); own.set(f.url, o); }
  return [...MAILBOX_FEEDS, ...own.values()];
}
export function mailRows(byUrl, lane = 'all', now = Date.now(), feeds = MAILBOX_FEEDS) {
  const seen = new Set(), all = [];
  for (const f of feeds) if (lane === 'all' || f.lanes.includes(lane)) for (const it of byUrl[f.url] || []) {
    const t = time(it), k = linkOf(it.link) === linkOf(f.url) ? it.title : (/youtube\.com|youtu\.be/.test(it.link || '') ? it.link : linkOf(it.link));
    if (!it.title || !it.link || !t || t > now + 36e5 || now - t > WINDOW_DAYS * 864e5 || seen.has(k)) continue;
    seen.add(k); all.push({ ...it, source: f.name, label: f.label, kind: f.kind || '', lanes: f.lanes, cat: 'business', mailbox: true, claim: claimToCheck(it.title) });
  }
  all.sort((a, b) => time(b) - time(a)); const rows = [];
  if (new Set(all.map(a => a.source)).size < 2) return { rows: all, rest: [] }; // one source in this filter: nothing to mix it with
  while (all.length) {
    const last = rows.slice(-RUN), same = last.length === RUN && last.every(x => x.source === last[0].source);
    const i = same ? all.findIndex(x => x.source !== last[0].source) : 0; if (i < 0) break;
    rows.push(...all.splice(i, 1));
  }
  return { rows, rest: all }; // `rest`: only one source is left; the page offers it behind a button, so nothing is lost
}
