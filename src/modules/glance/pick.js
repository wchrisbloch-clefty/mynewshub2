// Round 25: what is happening on a page. ONE picker for Home's Today block (R165), the button on each page (R166) and the
// full Today page (R167): the page's own ranking, hard news before features, one story in one place. No AI, no request:
// everything comes from the feeds the app already has. Pure and node-tested (today-r165, happening-r166, fullpicture-r167).
import { PAGES } from '../hub/catalog.js';
import { rankBriefingGen, notAStory, outletsOfRow } from '../briefing/fiveThings.js';
import { cleanDesc, hasVerb } from '../briefing/check.js';
import { leadVerdictFor, storyKey } from '../top-stories/home.js';
import { linkVia } from '../top-stories/event.js';
import { sameSubject } from '../subject/index.js';
import { sameStoryStrong, mayBeSame } from '../clustering/index.js';
import { expandMembers, newsFirst, leadFirst } from '../importance/index.js';
import { laneForPage } from '../top-headlines/select.js';
import { isHardNewsTitle } from '../breaking/index.js';
import { isPreview, isWager } from '../lanes/index.js';
import { contentClass } from '../opinion/index.js';
import { isAlt } from '../ranking/index.js';
import { NEWS_ONLY, newsKind, lasting, own, ready } from './news.js'; // R169
import { levelOf, STRICT, NEWS_LEADS, HEALTH_H } from '../standing/index.js'; // R176
import { splitSentences } from '../listen/text.js';
import { priceTiles } from '../energy-prices/index.js';

export const LABEL = Object.fromEntries(PAGES), ROWS = PAGES.map(p => p[0]).filter(p => p !== 'general');
const FEEDS = { business: ['business', 'finance'] }; // Business & Markets is one page with two sets of feeds
export const feedsOf = page => FEEDS[page] || [page];
const H = 36e5, str = x => String(x || '');

// Never a story here, whatever the page: a question, a gallery, a guess about the future, advice, a game that has not been played.
const GALLERY = /\b(?:see|view) (?:the |these )?(?:photos?|pictures?|images?)\b|^(?:photos?|pictures?|watch|video|gallery|listen)\b|\bin (?:photos|pictures)\b|^\d+ .*\b(?:highlights|takeaways|moments|reasons|ways|things|tips|lessons|facts|questions|ideas|gifts)\b/i;
const GUESS = /\bpredict(?:s|ed|ions?|ing)?\b|\bwhat to (?:expect|watch|know)\b|\b(?:stocks?|things?|trends?|names?|funds?|etfs?) to (?:watch|buy|own|avoid)\b|\b(?:stock|market|price) (?:outlook|picks?|forecast)\b|\bshould you (?:buy|sell)\b|\bprice targets?\b/i;
const FEATURE = /^(?:how|why|what|when|where|who|inside|meet|the (?:story|rise|fall|case|secret)|a look|one (?:man|woman|family)|from )\b|\b(?:here(?:'s| is| are)|explained|profile|memoir|recipe)\b/i;
const MAYBE = /\b(?:could|may|might|eyes|weighs?|considers?|mulls?|rumou?rs?|reportedly)\b/i; // not wrong, but it waits for what has happened
export const barred = (a, outlets = 1) => { const t = str(a && a.title).replace(/[‘’]/g, "'"); return !t || /\?["')\]]*\s*$/.test(t) ? 'question' : GALLERY.test(t) ? 'gallery' : GUESS.test(t) ? 'guess' : isAlt(a.source) ? 'alt' : isPreview(a) ? 'preview' : isWager(a) ? 'wager' : contentClass(a) ? 'opinion' : notAStory(a, outlets); };
// R169: 2 = the day's news, 1 = its main point has not happened yet (or only says how things are), 0 = no row for it, whatever else there is
const grade = (a, n) => { const k = newsKind(a); return k === 'news' ? 2 : k === 'maybe' ? 1 : k === null && n > 2 ? 1 : 0; };
const hard = (a, n) => { const t = str(a.title).replace(/[‘’]/g, "'"); return hasVerb(t) && !FEATURE.test(t) && !MAYBE.test(t) && (n > 1 || isHardNewsTitle(a)); };

// R169: what the page itself puts first. The same scores through the page's own two rules (importance/index.js newsFirst, leadFirst), over the
// stories the page looks at: its newest 20 and whatever two outlets carry; all of them where that is fewer than six.
export const BIG_FIRST = true; // R170
export function* pageTops(rows, now = Date.now(), n = 3) {
  const at = r => +new Date(r.item.pubDate), last = [...rows].sort((a, b) => at(b) - at(a)).slice(0, 20), near = rows.filter(r => r.outlets > 1 || last.includes(r)), as = new Map();
  for (const r of near.length < 6 ? rows : near) { as.set({ ...r.item, cat: r.cat, importance: r.score, _members: r.members, _impParts: { outlets: r.outlets } }, r); } yield;
  const first = newsFirst([...as.keys()], now).slice(0, 6); yield; const list = leadFirst(first, now), by = new Map([...as].map(([a, r]) => [storyKey(a), r]));
  return list.slice(0, n).map(a => by.get(storyKey(a))).filter(Boolean);
}

// R176.5: Health moves slower: 48 hours there, and what is older than 24 stands behind everything newer
export const hoursOf = page => (page === 'health' ? HEALTH_H : 24);
// One page's stories of the last 24 hours, best first. A page's list is ranked once: the same lists give the same rows.
const KNOWN = new WeakMap();
export function* rankPageGen(arts, page, { now = Date.now(), ctx = {} } = {}) {
  const lists = feedsOf(page).map(c => (arts || {})[c] || []), at = Math.floor(now / 6e5), was = KNOWN.get(lists[0]);
  if (was && was.at === at && was.page === page && was.lists.every((l, i) => l === lists[i])) return was.rows;
  const may = leadVerdictFor({ lane: laneForPage(page, page === 'general'), teams: ctx.followedTeams, now });
  const all = yield* rankBriefingGen(Object.fromEntries(feedsOf(page).map((c, i) => [c, lists[i]])), { now, maxH: hoursOf(page), ctx: { ...ctx, cat: page } }), rows = [], strict = NEWS_LEADS && STRICT.has(page);
  if (NEWS_ONLY) yield* ready();
  let i = 0; for (const r of all) { if (++i % 10 === 0 || NEWS_ONLY) yield; const members = r.members || [r.item], n = outletsOfRow(r);
    // the page's headline for it is one that may stand here; a story with none is left out
    const ok = []; let k = 0; for (const m0 of [r.item, ...members]) { if (++k % 3 === 0) yield; const m = m0.cat ? m0 : { ...m0, cat: r.cat }; if (!barred(m, n) && !(strict && levelOf(page, m)) && may(m, members).ok) ok.push(m); }
    if (NEWS_ONLY) for (const m of ok) { yield; newsKind(m); } // R169: each headline is read once (memo), a few at a time, so a tap never waits for it
    const of = m => (NEWS_ONLY ? grade(m, n) : +hard(m, n));
    const item = NEWS_ONLY ? ok.find(m => of(m) > 1) || ok.find(m => of(m)) : ok[0];
    if (item) rows.push({ page, item, cat: r.cat, score: r.score, outlets: n, members, hard: of(item), own: +own(page, item.title, r.cat), top: 0 }); }
  if (NEWS_ONLY) { yield; for (const r of yield* pageTops(rows, now)) r.top = 1; }
  // news, then the page's own subject, then the page's first three Top Stories; News itself goes by how many outlets carry it (R170)
  const byOutlets = BIG_FIRST && page === 'general' ? (a, b) => b.outlets - a.outlets : () => 0;
  const young = r => +(now - new Date(r.item.pubDate) <= 24 * H);
  rows.sort((a, b) => (young(b) - young(a)) || (b.hard - a.hard) || (BIG_FIRST ? b.own - a.own : 0) || byOutlets(a, b) || (b.top - a.top) || ((b.outlets > 1) - (a.outlets > 1)) || (b.score - a.score));
  if (lists[0].length) KNOWN.set(lists[0], { at, page, lists, rows }); return rows;
}

const shape = a => { const members = [a, ...(a._members || []), ...expandMembers(a)].filter(m => m && m.title); return { title: str(a.title), cat: a.cat, pubDate: a.pubDate, a, members, links: new Set(members.map(m => m.link).filter(Boolean)), keys: new Set(members.map(storyKey)) }; };
const shapeRow = r => { const s = shape({ ...r.item, _members: r.members }); return { ...s, a: r.item, cat: r.cat }; };
const same = (x, y) => { for (const k of x.keys) if (y.keys.has(k)) return true; for (const l of x.links) if (y.links.has(l)) return true; return !!linkVia(x, y) || (mayBeSame(x.a, y.a) && sameStoryStrong(x.a, y.a)); };
const near = (x, y) => same(x, y) || sameSubject(x.title, y.title);

// The first full sentence of the feed's own words that is not the headline again → { text, source, pubDate, item } or null
const LEAD_IN = /^(?:(?:[A-Z][A-Za-z.]*[ ,]*){1,5}\((?:AP|Reuters|AFP|CNN|UPI|Bloomberg)\)\s*[-–—:]+\s*|\((?:AP|Reuters|AFP)\)\s*[-–—:]+\s*|(?:updated?|published|posted|by) [^.]{0,60}? [-–—|:] )/;
const NOISE = /\b(?:subscribe|sign up|newsletter|click|photo by|getty images|image credit|listen to|watch the video|all rights reserved|advertisement|cookies|this article (?:was|is)|originally (?:appeared|published)|comments?\b.*\bpoints?)\b|https?:|\bwww\./i;
export function sentenceOf(row) {
  for (const m of [row.item, ...(row.members || [])]) {
    if (!m || !m.desc || isAlt(m.source)) continue;
    const s = str(splitSentences(cleanDesc(m.desc, m.title, 700))[0]).replace(LEAD_IN, '').trim(), words = s.split(/\s+/).length;
    if (words < 6 || words > 45 || s.length > 260 || !/[.!]["'”’)]*$/.test(s) || /\.\.\.["']?$|…/.test(s) || NOISE.test(s) || (BIG_FIRST && lasting(s)) || !/^["'“‘(]?[A-Z0-9$€£]/.test(s)) continue;
    if (!cleanDesc(s, row.item.title) || !cleanDesc(s, m.title)) continue; // it says only what the headline says
    return { text: s, source: m.source || row.item.source, pubDate: m.pubDate || row.item.pubDate, item: m };
  }
  return null;
}

// rows → the first `n` no story in `taken` tells. First a story of a subject nobody has yet, then any other story.
function* takeGen(rows, taken, n, said) {
  const out = [], shaped = new Map(), of = r => { let s = shaped.get(r); if (!s) shaped.set(r, s = shapeRow(r)); return s; };
  for (const clash of [near, same]) { let i = 0; for (const r of rows) { if (out.length >= n) return out; if (++i % 4 === 0) yield; if (out.includes(r)) continue;
    const s = of(r); if (taken.some(t => clash(s, t))) continue;
    const say = said ? sentenceOf(r) : undefined; if (said && !say && !BIG_FIRST) continue; // R170: a big story with no usable sentence stands with its headline
    out.push(said ? Object.assign(r, { say }) : r); taken.push(s); } }
  return out;
}
/** [{ page, rows }] in the order of the menu. `taken`: stories that stand elsewhere on the screen. */
export function* pagesGen({ arts, pages = ROWS, taken = [], n = 1, said = false, now = Date.now(), ctx = {} }) {
  const used = taken.filter(Boolean).map(shape), out = [];
  for (const page of pages) out.push({ page, rows: (yield* takeGen(yield* rankPageGen(arts, page, { now, ctx }), used, n, said)) });
  return out;
}

/** Home's block. `prev`: what stands there now; a row that is filled stays until a refresh (another `key`), unless Top Stories or
 *  Top Headlines tell it. A page's row waits until its feeds have answered. `beside`: a ref to what else is drawn, [Top Headlines rows, Houston], read at the last moment. */
export function* todayGen({ arts, prev, key, lastUpdated, loading = {}, top = [], beside, ctx = {}, now = Date.now() }) {
  const loaded = c => !lastUpdated || (!!lastUpdated[c] && !loading[c]), [heads = [], local = []] = (beside && beside.current) || [];
  const shown = [...top, ...heads.map(r => r.item), ...local].filter(Boolean).map(shape), rows = ROWS.map(page => ({ page, row: null, wait: true }));
  if (prev && prev.key === key) prev.rows.forEach((p, i) => { if (!p.row || now - new Date(p.row.item.pubDate) > hoursOf(p.page) * H) return; const s = shapeRow(p.row); if (!shown.some(t => same(s, t))) { rows[i] = p; shown.push(s); } });
  for (const [i, r] of rows.entries()) { if (r.row || !loaded(r.page)) continue; yield; const [row] = yield* takeGen(yield* rankPageGen(arts, r.page, { now, ctx }), shown, 1); rows[i] = { page: r.page, row: row || null, wait: false }; }
  const sig = rows.map(r => (r.row ? storyKey(r.row.item) : r.wait ? '~' : '-')).join('|'), flat = Object.values(arts || {});
  if (prev && prev.key === key && prev.sig === sig && prev.flat.length === flat.length && prev.flat.every((l, i) => l === flat[i])) return prev;
  // every other headline of these stories, on any page: For Me, Top Headlines, Also moving and Latest leave them out
  const mine = rows.filter(r => r.row).map(r => shapeRow(r.row)), keys = new Set(mine.flatMap(s => [...s.keys])); let n = 0;
  for (const list of flat) for (const a of list || []) { if (++n % 60 === 0) yield; if (!a || !a.title || isAlt(a.source) || keys.has(storyKey(a)) || now - new Date(a.pubDate) > 48 * H) continue;
    if (mine.some(s => mayBeSame(a, s.a) && sameStoryStrong(a, s.a))) keys.add(storyKey(a)); }
  const was = prev && prev.keys, kept = was && was.size === keys.size && [...keys].every(k => was.has(k)) ? was : keys; // the same keys are the same object, so nothing below it runs again
  return { key, sig, flat, rows, keys: kept, items: prev && prev.sig === sig ? prev.items : rows.filter(r => r.row).map(r => ({ ...r.row.item, _members: r.row.members })) };
}

// The price line: numbers the page already has. Brent is not one of the app's symbols, so it is not shown.
const IDX = [['^GSPC', 'S&P 500'], ['^DJI', 'Dow'], ['^IXIC', 'Nasdaq']], pct = p => `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toFixed(1)}%`;
export function priceLine(page, q = {}) {
  const bits = page === 'bloom' ? priceTiles(q).filter(t => t.pct != null).map(t => `${t.label} $${t.price.toFixed(2)}, ${pct(t.pct)}`)
    : page === 'business' ? IDX.map(([s, l]) => { const x = q && q[s]; return x && x.price > 0 && Number.isFinite(x.pct) ? `${l} ${Math.round(x.price).toLocaleString('en-US')}, ${pct(x.pct)}` : null; }).filter(Boolean) : [];
  return bits.map(x => x.replace(/ /g, '\u00a0')).join(' · '); // a price never breaks away from its name
}
/** What the page's three biggest stories say, in their feeds' words; the headline where the feed gives no usable sentence (R170). A line is news. */
export function* happeningGen({ arts, page, now = Date.now(), ctx = {} }) { const [{ rows }] = yield* pagesGen({ arts, pages: [page], n: 3, said: true, now, ctx }); return rows.filter(r => !NEWS_ONLY || r.hard > 1).map(r => ({ ...(r.say || { text: r.item.title, source: r.item.source, pubDate: r.item.pubDate, item: r.item, headline: true }), row: r })); }
/** The page's three lines: on Energy and Markets the prices come first. Fewer than two → []. */
export function linesOf(page, quotes, stories) { const price = priceLine(page, quotes), l = [...(price ? [{ price }] : []), ...stories].slice(0, 3); return l.length > 1 ? l : []; }
export const ageOf = (d, now = Date.now()) => { const m = Math.max(0, Math.round((now - new Date(d)) / 6e4)); return !Number.isFinite(m) ? '' : m < 1 ? 'now' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h`; };
