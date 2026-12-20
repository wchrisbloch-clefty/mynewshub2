// R13 — team visuals + instrumentation (booth live report Dec 20). Node-only, MOCKED.
// (1) UK Basketball showed a "UB" monogram: the CBB teams list had no Kentucky while the CFB list did.
//     A school's crest is shared by its followed teams via the ESPN school id ALREADY in each espnUrl
//     (/id/96/ for both) — no invented id. (2) The report's hero = the PAINTED hero. (3) The live
//     Motley Fool dividend pitch "3 OUTLETS COVERING" (Bloomberg + CNBC Top News) is an R1 false merge:
//     "Wall Street" is not a subject. Bloomberg/CNBC member titles are reconstructed (the report lists
//     only their names). (4) In market recap mode an advice piece does not lead Business over hard news.
import { shareSchoolLogos, fetchTeamLogos } from '../../src/modules/sports/team-logos.js';
import { teamLogoKey } from '../../src/modules/sports/rail-select.js';
import { paintedHero, heroKindOf } from '../../src/modules/debug/imageReport.js';
import { clusterStories } from '../../src/modules/clustering/index.js';
import { importanceScore, adviceKind } from '../../src/modules/importance/index.js';
import { headlineQuality } from '../../src/modules/top-headlines/select.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };

// ── (1) school crest shared across sports
const UKB = { team: 'UK Basketball', league: 'mens-college-basketball', match: 'Kentucky', espnUrl: 'https://www.espn.com/mens-college-basketball/team/_/id/96/kentucky-wildcats' };
const UKF = { team: 'UK Football', league: 'college-football', match: 'Kentucky', espnUrl: 'https://www.espn.com/college-football/team/_/id/96/kentucky-wildcats' };
const CLEM = { team: 'Clemson FB', league: 'college-football', match: 'Clemson', espnUrl: 'https://www.espn.com/college-football/team/_/id/228/clemson-tigers' };
const ROCK = { team: 'Rockets', league: 'nba', match: 'Houston Rockets', espnUrl: 'https://www.espn.com/nba/team/_/name/hou/houston-rockets' };
const UK_HREF = 'https://a.espncdn.com/i/teamlogos/ncaa/500/96.png'; // shape of the CFB list's own href (mock)
const shared = shareSchoolLogos([UKB, UKF, CLEM, ROCK], { [teamLogoKey(UKF)]: UK_HREF });
ok(shared[teamLogoKey(UKB)] === UK_HREF, 'UK Basketball reuses the UK Football crest (same school id 96 from espnUrl)');
ok(!shared[teamLogoKey(CLEM)] && !shared[teamLogoKey(ROCK)], 'other schools / pro teams are not given the Kentucky crest');
ok(Object.keys(shareSchoolLogos([UKB, ROCK], {})).length === 0, 'no resolved crest → nothing shared (monogram stays honest)');
// end-to-end through fetchTeamLogos with a MOCKED ESPN: CFB list has Kentucky, CBB list does not.
const mock = async (url) => ({ ok: true, json: async () => url.includes('college-football')
  ? { sports: [{ leagues: [{ teams: [{ team: { id: '96', displayName: 'Kentucky Wildcats', logos: [{ href: UK_HREF }] } }, { team: { id: '228', displayName: 'Clemson Tigers', logos: [{ href: 'clem.png' }] } }] }] }] }
  : { sports: [{ leagues: [{ teams: [{ team: { id: '2', displayName: 'Auburn Tigers', logos: [{ href: 'aub.png' }] } }] }] }] } });
globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); } };
const got = await fetchTeamLogos([UKB, UKF, CLEM], { fetchImpl: mock });
ok(got[teamLogoKey(UKB)] === UK_HREF && got[teamLogoKey(UKF)] === UK_HREF && got[teamLogoKey(CLEM)] === 'clem.png', 'fetchTeamLogos: UK Basketball resolves although the CBB list lacks Kentucky');

// ── (2) painted hero
const el = (attrs = {}, cls = [], rect = { width: 300, height: 200 }, inner = null) => ({
  hasAttribute: (k) => k in attrs, getAttribute: (k) => attrs[k] ?? null, classList: { contains: (c) => cls.includes(c) },
  getBoundingClientRect: () => rect, querySelector: () => inner });
const hidden = el({ 'data-card-tier': 'lead', 'data-img-src': 'spun.jpg' }, ['snap-lead'], { width: 0, height: 0 });
const sportsHero = el({ 'data-card-tier': 'lead', 'data-img-src': 'yahoo.jpg' }, ['sports-hero']);
const doc = { querySelectorAll: (q) => q.includes('data-card-tier') ? [hidden, sportsHero] : [], querySelector: () => null };
ok(paintedHero(doc) === sportsHero, 'images[0] / heroKind read the VISIBLE hero (Sports .sports-hero), not the first image card');
ok(heroKindOf(sportsHero, () => true) === 'photo', 'photo hero on screen → heroKind "photo" (was "none")');
ok(heroKindOf(el({}, ['sports-hero', 'sports-hero-noimg']), () => false) === 'generic', 'text hero → "generic"');
ok(heroKindOf(null, () => true) === 'none', 'no hero → "none"');

// ── (3) Motley Fool false merge
const T = (min) => new Date(Date.parse('2026-12-20T19:00:00Z') - min * 60000).toISOString();
const it = (title, source, cat, min) => ({ title, source, cat, pubDate: T(min), link: 'https://x/' + encodeURIComponent(source + title) });
const MF = "Wall Street's 'Shadow Banks' Are Quietly Paying Up to 11% in Dividends...";
for (const [b, c] of [
  ["Wall Street's Shadow Banks Face Redemption Wave as Private Credit Cracks", 'Shadow banks are quietly reshaping Wall Street lending'],
  ['Wall Street Banks Pile Into Private Credit Lending', 'Wall Street ends higher as Nvidia leads tech rebound'],
]) {
  const cl = clusterStories([it(MF, 'The Motley Fool', 'business', 30), it(b, 'Bloomberg', 'business', 40), it(c, 'CNBC Top News', 'business', 50)]);
  const mf = cl.find(x => (x._clusterMembers || [x]).some(m => m.source === 'The Motley Fool'));
  ok((mf._clusterMembers || [mf]).length === 1, `Motley Fool pitch stands alone (not merged with "${b.slice(0, 40)}…")`);
}
// not over-tightened: one Wall Street EVENT worded two ways still merges (bigram path)
const same = clusterStories([it('Wall Street banks report record trading revenue as volatility surges', 'Bloomberg', 'business', 10), it('Wall Street banks report record trading revenue amid volatility', 'CNBC Top News', 'business', 12)]);
ok(same.length === 1, 'the same Wall Street event from two outlets still merges');
// two genuinely shared names still merge (rule 1 unchanged)
const buf = clusterStories([it('Warren Buffett hands Berkshire reins to Greg Abel', 'Reuters', 'business', 10), it('Berkshire: Warren Buffett steps back, Abel takes over', 'CNBC Top News', 'business', 20)]);
ok(buf.length === 1, 'Buffett + Berkshire (two real names) still merge');

// ── (4) recap-mode Business hero
ok(adviceKind(MF) === 'advice' && headlineQuality(MF) === null, 'the pitch is advice (for the hero); the R9 Top Headlines gate is unchanged');
ok(!adviceKind('Treasury yields rise to 5% as stocks slide') && !adviceKind('Brent yields 4% gain'), 'market news with a % is not advice');
ok(headlineQuality('3 Stocks to Buy Before 2027') === 'listicle', 'R9 listicle gate still works after the move');
const now = Date.parse('2026-12-20T19:00:00Z');
const pitch = { title: MF, cat: 'business', pubDate: T(30), _clusterMembers: [it(MF, 'The Motley Fool', 'business', 30), it('Shadow banks pay up to 11% in dividends', 'Yahoo Finance', 'business', 35), it('These shadow banks pay up to 11% in dividends', 'Nasdaq', 'business', 40)] };
const hard = { title: 'Oil posts weekly loss as Iran talks resume; stocks end mixed', cat: 'business', pubDate: T(720), _clusterMembers: [it('Oil posts weekly loss as Iran talks resume; stocks end mixed', 'Reuters', 'business', 720), it('Oil falls for the week as Iran talks resume', 'CNBC Top News', 'business', 730)] };
const ctxRecap = { now, cat: 'business', marketRecap: true, marketTrigger: true };
const sp = importanceScore(pitch, ctxRecap), sh = importanceScore(hard, ctxRecap);
ok(sp.parts.pen.includes('advice-in-recap'), `recap mode marks the pitch advice-in-recap (pen ${sp.parts.pen.join(',')})`);
const spNoPen = sp.score + 20;
ok(spNoPen > sh.score, `fixture is live-shaped: without the recap penalty the 3-outlet pitch would lead (${spNoPen} > ${sh.score})`);
ok(sh.score > sp.score, `recap: hard market news ${sh.score} beats the 30-min-old pitch ${sp.score}`);
ok(!importanceScore(pitch, { now, cat: 'business' }).parts.pen.includes('advice-in-recap'), 'regular session: no recap penalty');
console.log(fail ? `\nFAIL (${fail})` : '\nR13 TEAM VISUALS + INSTRUMENTATION: ALL PASS'); process.exit(fail ? 1 : 0);
