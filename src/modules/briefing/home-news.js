// R116 — the Briefing takes its News from HOME'S OWN Top Stories: same function, same joined entries, same order
// (top-stories/home.js). Only what Home never ranks (the other categories' own stories, routine sports) comes from the
// Briefing's cross-category pass. Loads with the Briefing page. Pure, node-tested (briefing-home-r116.test.mjs).
import { rankHomeGen, leadVerdictFor, storyKey } from '../top-stories/home.js';
import { leadOf } from '../top-stories/entries.js';
import { linkVia } from '../top-stories/event.js';
import { pickHeroGen } from '../importance/index.js';
import { clusterStoriesGen } from '../clustering/index.js';
import { isPromoItem, isJunkTitle } from '../breaking/index.js';
import { isAlt } from '../ranking/index.js';
import { celebNamesFrom, isSportsContent, isWager } from '../lanes/index.js';
import { marketMode, getMarketQuotes } from '../market/quote-cache.js';
import { rankBriefingGen, notAStory, pickFive, wide, outletsOfRow, asEventRow, isSport, FIVE_MIN_OUTLETS } from './fiveThings.js';
import { limit, plainFirst, sameSubject, MAX } from '../subject/index.js'; // R142
import { isBlog, blogOnly, background } from '../importance/roundup.js'; // R140

const H = 36e5, linksOf = r => (r.members || []).map(m => m && m.link).filter(Boolean), newest = r => Math.max(0, ...[r.item, ...(r.members || [])].map(m => new Date(m && m.pubDate).getTime() || 0));
// R116.2: what a story is about decides, not the feed it came through
export const sectionOf = r => { const ms = r.members || []; return isSportsContent(r.item) || (ms.length > 1 && ms.filter(isSportsContent).length * 2 >= ms.length) ? 'sports' : r.cat; };

// Home's lead: the News list Home shows (stories another category also carries are that category's), through the same hero pick
function* homeLeadGen(arts, { now, kw, teams, mkt, leadVerdict }) {
  const other = new Set(); for (const c of ['sports', 'business', 'finance', 'bloom', 'popculture', 'comedy']) for (const a of arts[c] || []) { if (a.link) other.add(a.link); if (a.title) other.add(storyKey(a)); }
  const seen = new Set(), list = []; for (const a of arts.general || []) { const k = storyKey(a); if (!a || !a.title || seen.has(k) || other.has(a.link) || other.has(k) || isPromoItem(a) || isAlt(a.source)) continue; seen.add(k); list.push(a); }
  yield; const cl = yield* clusterStoriesGen(list), pool = []; for (const c of cl) { if (pool.length % 10 === 9) yield; if (leadVerdict(c).ok) pool.push(c); }
  const w = yield* pickHeroGen(pool.length ? pool : cl, { now, cat: 'general', keywords: Object.values(kw || {}).flat(), followedTeams: teams || [], marketTrigger: mkt.moving, marketDominant: mkt.active, marketRecap: mkt.recap }, { storyKey, usableImage: u => !!u, now });
  return (w && w.hero) || null; // R151: Home's own ranking keeps a lead without a picture
}
// → every entry Home ranked, in Home's order: the six it shows, then the rest by score. [{ item, cat, score, members, outlets, home }]
export function* homeRowsGen(arts, { now = Date.now(), kw, teams, mkt = marketMode(getMarketQuotes()) } = {}) {
  const celebNames = celebNamesFrom((arts.popculture || []).slice(0, 200).map(a => a.title)), leadVerdict = leadVerdictFor({ lane: 'general', teams, celebNames, now });
  const catLead = yield* homeLeadGen(arts, { now, kw, teams, mkt, leadVerdict }), r = yield* rankHomeGen({ arts, catLead, kw, teams, mkt, leadVerdict, now }); if (!r) return [];
  const top = r.top.map(a => ({ item: a, cat: a.cat || 'general', score: a.importance, members: a._members || [a], outlets: (a._impParts || {}).outlets })), shown = new Set(top.map(x => storyKey(x.item)));
  const rest = r.pool.filter(p => !shown.has(p.key)).sort((x, y) => y.importance - x.importance).map(p => ({ item: r.byKey.get(p.key), cat: p.cat || 'general', score: p.importance, members: p._members, outlets: (p._impParts || {}).outlets }));
  return [...top, ...rest].filter(x => x.item).map((x, i) => ({ ...x, home: i }));
}

// One list for every briefing type: Home's entries in Home's order, and the other sections' own stories placed by score.
export function* newsRowsGen(arts, { exclude = [], now = Date.now(), maxH = 24, kw, teams, mkt, passed = [] } = {}) {
  const home = [], used = new Set(), links = new Set(), skip = (r, why) => passed.push({ row: r, why });
  for (const r of yield* homeRowsGen(arts, { now, kw, teams, mkt })) {
    if (home.length % 10 === 9) yield; const cat = sectionOf(r); for (const l of linksOf(r)) links.add(l); used.add(storyKey(r.item));
    if (exclude.includes(cat)) { skip(r, 'its section is switched off'); continue; }
    if (now - newest(r) > maxH * H) { skip(r, 'older than this briefing covers'); continue; }
    let item = r.item; const n = outletsOfRow(r), no = notAStory(item, n);
    if (no) { const good = r.members.filter(m => !m._opinion && !notAStory(m, n)); if (!good.length) { skip(r, `not a news story (${no})`); continue; } item = { ...(leadOf(good) || good[0]), cat: r.cat }; }
    home.push({ ...r, item, cat });
  }
  const more = [];
  for (const r of yield* rankBriefingGen(arts, { exclude, now, maxH, ctx: { keywords: Object.values(kw || {}).flat(), followedTeams: teams || [] } })) {
    const cat = sectionOf(r); if (cat === 'general' || isWager(r.item) || exclude.includes(cat) || used.has(storyKey(r.item)) || linksOf(r).some(l => links.has(l))) continue; // News is never ranked twice
    more.push({ ...r, cat });
  }
  const out = []; let ceil = 0; const best = home.map(r => r.score); for (let i = best.length - 1; i >= 0; i--) best[i] = ceil = Math.max(ceil, best[i]); // Home's order stands, whatever the raw score
  let j = 0; home.forEach((r, i) => { while (j < more.length && more[j].score > best[i]) out.push(more[j++]); out.push(r); }); out.push(...more.slice(j));
  return wide(out, now);
}
// R134: a sports story never leads while a news story three outlets carry is on the list; it goes last.
export function sportsLast(rows) {
  const sport = r => r.cat === 'sports' || sectionOf(r) === 'sports';
  return rows.some(r => !sport(r) && outletsOfRow(r) >= 3) ? [...rows.filter(r => !sport(r)), ...rows.filter(sport)] : rows;
}
// R152: a finished game is told by its result. "Oklahoma State beats Clemson 44-21", from one of the outlets that carry it, takes the row
// from a list, a "wacky" piece or a video; when none has a plain one, today's headline stays.
export const PLAIN_RESULT = true;
const WON = /\b(?:beats?|tops|topped|defeats?|defeated|downs|downed|routs?|routed|thumps|thumped|edges|edged|outlasts?|outlasted|holds? off|held off|rall(?:y|ies|ied) past|rolls? past|rolled past|pulls? away from|wins? over|crush(?:es|ed)?|blows? out|blew out|stuns?|stunned|upsets?|dominates?|dominated|knocks? off|knocked off|cruises? past|cruised past|loses? to|lost to|falls? to|fell to)\b/i;
const ODD = /^\W*(?:\d+|two|three|four|five|six|seven|eight|nine|ten|watch|video|photos?|highlights?|how|why|what|who|where|when|best|top|wild|live|see|relive|inside|grading|grades)\b|\b(?:wacky|wackiest|weird\w*|craziest|funniest|bizarre|hilarious|highlights?|video|photos|gifs?|memes?|mascots?|takeaways|grades|winners and losers|best moments|reactions?|recap|prediction|preview|odds|live updates|might|could|will|if)\b|[?|]/i;
export const plainResult = t => { t = String(t || ''); const m = WON.exec(t); return !!m && !ODD.test(t) && /^[A-Z0-9]/.test(t.replace(/^No\. \d+ /, '')) && t.slice(0, m.index).trim().split(/\s+/).length < 7 && /[A-Z]/.test(t.slice(m.index + m[0].length)); };
const capsOf = t => new Set(String(t || '').match(/\b[A-Z][a-z]{2,}/g)), SCORE = /\b\d{1,3}\s?[-–]\s?\d{1,3}\b/;
export function resultOf(r) {
  const t = String(r.item.title); if (!PLAIN_RESULT || !isSport(r) || plainResult(t)) return r;
  const near = m => { const c = capsOf(t); return [...capsOf(m.title)].filter(x => c.has(x)).length > 1; }, good = (r.members || []).filter(m => m && !m._opinion && plainResult(m.title) && near(m) && !notAStory(m, outletsOfRow(r))); if (!good.length || !(WON.test(t) || good.length > 1)) return r;
  const m = [...good].sort((a, b) => SCORE.test(b.title) - SCORE.test(a.title) || new Date(b.pubDate) - new Date(a.pubDate))[0]; return { ...r, item: { ...m, cat: r.cat } };
}
// The Morning five, and for the debug report each of Home's top four News entries that is not among them, with the reason
// R140: one writer's blog is none of the five, unless three real outlets carry the story; an outlet's own headline takes its row.
const noBlog = r => { const ms = r.members || []; if (!blogOnly(r.item, ms)) return r;
  const good = ms.filter(m => !isBlog(m) && !m._opinion && !notAStory(m, outletsOfRow(r))); return good.length ? { ...r, item: { ...(leadOf(good) || good[0]), cat: r.cat } } : null; };
export function morningFive(every, passed = []) {
  const rows = every.map(noBlog).filter(Boolean), five = sportsLast(wide(plainFirst(pickFive(rows)))).map(resultOf), all = [...rows.filter(r => r.home != null), ...passed.map(p => p.row)].filter(r => r.home != null && sectionOf(r) === 'general').sort((a, b) => a.home - b.home).slice(0, 4), out = [];
  for (const r of all) { if (five.some(f => f.home === r.home)) continue;
    const p = passed.find(x => x.row === r), n = outletsOfRow(r), twin = five.find(f => linkVia(asEventRow(f), asEventRow(r)));
    out.push({ title: String(r.item.title).slice(0, 120), why: p ? p.why : n < FIVE_MIN_OUTLETS[4] ? `${n} outlet, a place needs ${FIVE_MIN_OUTLETS[4]}` : !twin && five.filter(f => sameSubject(f, r)).length >= MAX.morning ? 'two of the five are about its subject already' : twin ? `same event as "${String(twin.item.title).slice(0, 80)}"` : n < 3 ? '2 outlets, and stories with three or more filled the places above' : `the fifth place went to ${five[4] ? `"${String(five[4].item.title).slice(0, 80)}" (${five[4].cat})` : 'nobody'}` }); }
  return { five, missed: out };
}

// R116.4 — Full day: ranked. Up to 6 News, then the other sections by their best story, 3 each, 12 in all. Two outlets, or
// one with hard news in Energy, Business and AI & Tech.
export const FULL_NEWS = 6, FULL_OTHER = 3, FULL_MAX = 12, SOLO = /^(bloom|business|tech)$/;
export function fullDay(rows, opts) { const { kept, left } = limit(rows, MAX.fullDay), got = fullOf(wide(kept, undefined, rows || []), opts); return left.length && got.length < 6 ? fullOf([...kept, ...left], opts) : got; } // R142
function fullOf(rows, { hard = () => true } = {}) {
  const got = [], per = {};
  for (const r of rows) {
    if (got.length >= FULL_MAX) break; if ((per[r.cat] || 0) >= (r.cat === 'general' ? FULL_NEWS : FULL_OTHER)) continue;
    if (outletsOfRow(r) < 2 && !(SOLO.test(r.cat) && hard(r.item))) continue;
    if (got.some(o => linkVia(asEventRow(o), asEventRow(r)))) continue;
    got.push(r); per[r.cat] = (per[r.cat] || 0) + 1;
  }
  return sportsLast(wide(plainFirst(got, background))).map(resultOf); // R146, R152; best first; the page groups them
}
