// AV.2 J1c (D3 + B3) — CONTENT-based lane rules, shared by the hero, Top Stories and Top Headlines on
// every page (and Sports' hero/grid). A feed's category is not enough: a general feed carries a soccer
// relegation story, an ESPN feed carries "(Dec 13, 2026) Live Score" auto pages, a TV feed carries
// "Daily Listings". Nothing here deletes an item — a rejected item stays in Latest. Pure.

import { memo1 } from '../clustering/memo.js';
import { isStorm, JOINED_COUNT } from '../weather/words.js'; // R148
import { isHardText } from '../importance/index.js';

// Entertainment / celebrity (Pop Culture ALLOWS it).
export const CELEB_RE = /\b(strictly|dancing with the stars|love island|bake off|x factor|american idol|the voice|bachelor(?:ette)?|kardashians?|charlie sheen|denise richards|taylor swift|travis kelce|beyonc[eé]|red carpet|celebrit(?:y|ies)|reality (?:tv|star|show)|soap star|eastenders|coronation street|emmerdale)\b/i;
// High-school / club game threads (game pages live in Sports' Latest only).
export const GAMETHREAD_RE = /\b(?:boys|girls)'?\s+(?:soccer|basketball|football|volleyball|baseball|softball|wrestling|hockey|lacrosse)\b|\bgame cent(?:er|re|ral)\b|\blive updates?\b|\blive blog\b|\blive scores?\b|\bmatch thread\b|\bvs\.?\s.+[-–—]\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},\s*\d{4}/i;
// ESPN-style auto pages: "Team A vs. Team B (Dec 13, 2026) Live Score / Game Analysis / Recap / Highlights / Preview".
export const AUTOPAGE_RE = /\((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},\s*\d{4}\)|\b(?:live score|game analysis|game recap|game highlights|game preview|box score)\b/i;
// TV / listings pages and meme / photo-reaction items.
export const LISTINGS_RE = /\b(daily listings|tv listings|sportswatch|what'?s on tv|tv schedule|channel guide|how to watch)\b/i;
export const MEME_RE = /\b(photo of (?:the )?crowd|is embarrassing|goes viral|went viral|viral (?:video|photo|clip)|internet reacts|fans react|twitter reacts|social media reacts|memes?)\b/i;
// Wagering framings — never a headline, even for a followed team (they stay in Latest).
export const BETTING_RE = /\b(picks?|odds|spreads?|predictions?|parlays?|dfs|promo(?: code)?|best bets?|betting|player props?)\b/i;
export const PODCAST_RE = /\b(podcast|episode \d+|48 hours|case by case)\b/i;
// R145 — A PREVIEW IS NOT NEWS. "Clemson Tigers favored in Pop-Tarts Bowl …" stood third in Top Stories: its title has no
// betting word, only its address (/outkick-betting/) and its summary do. Named bowl games, "<team> vs. <team>" previews,
// "where to watch" and "favored in the …" are sports, whatever feed they came through.
export const PREVIEWS = true;
const WAGER_AT = /\/(?:[\w-]+-)?betting\/|\/odds\//i, WAGER_SAYS = /\bbetting (?:preview|guide|breakdown|picks?|tips?|advice|odds|lines?)\b/i;
// a law on betting, a point-shaving indictment and the police plan for the Super Bowl are news
const WAGER_NEWS = /\b(?:betting|gambl|wager|sportsbook|(?:point|match)[- ](?:shav|fix))/i, LAW = /\b(?:laws?|legal|lawmaker|legislat|senat|congress|governor|court|judge|indict|charged|arrest|convict|sentenced|prosecut|fbi|doj|lawsuit|sues)/i, PLAN = /\bsuper bowl\b.*\b(?:security|police|traffic|roads?|council)\b|\b(?:security|police|traffic|council)\b.*\bsuper bowl\b/i;
const newsAnyway = memo1(t => PREVIEWS && ((WAGER_NEWS.test(t) && LAW.test(t)) || PLAN.test(t)));
const BOWL = /\b(?:rose|sugar|orange|cotton|peach|fiesta|citrus|alamo|gator|holiday|liberty|sun|texas|arizona|music city|las vegas|la|pinstripe|military|armed forces|first responder|independence|new mexico|new orleans|hawai.?i|frisco|fenway|birmingham|boca raton|cure|camellia|myrtle beach|gasparilla|veterans|xbox|celebration|potato|pop[- ]tarts|cheez-it|mayo|reliaquest|gameabove(?: sports)?|68 ventures|rate|sports) bowl\b(?! (?:parade|flea|concert|stadium))/i;
const VERSUS = /[A-Z][\w.&'’-]+ vs?\.? (?:No\. \d+ )?[A-Z]/, NEXT = /\b(?:preview|matchup|kick-?off|tip-?off|(?:start|game) time|how to watch|line-?ups?|injury report)\b/i, NOT_GAME = /\b(?:trial|court|case|lawsuit|debate|race|senat\w*|elections?|primary|governor|polls?|candidates?|voters?|house|iphone|galaxy|specs)\b/i;
const FAVORED = /\bfavou?red (?:in|over|against|to (?:win|beat)|by \d).*\b(?:bowl|games?|matchup|opener|championship|playoffs?|finals?|cup|derby|fight|points)\b/i;
const WHERE = /\bwhere to watch\b(?!.*\b(?:fireworks?|parade|ball drop|eclipse|meteor|aurora|northern lights|launch|movies?|films?|series|season|debate|speech|address|hearing|awards?|oscars?|emmys?|grammys?|globes|christmas|concert|special)\b)/i;
const game = memo1(t => PREVIEWS && !newsAnyway(t) && (WHERE.test(t) ? 'where' : BOWL.test(t) || (!NOT_GAME.test(t) && VERSUS.test(t) && NEXT.test(t)) ? (NEXT.test(t) || FAVORED.test(t) ? 'preview' : 'game') : FAVORED.test(t) && !NOT_GAME.test(t) ? 'preview' : null));
const said = a => String((a && a.title) || '');
// betting by its address or its own summary, or a "where to watch": never in a news block, however many outlets carry it
const wagerAt = memo1(u => WAGER_AT.test(u.replace(/[?#].*$/, '')));
export const isWager = a => PREVIEWS && !!a && !newsAnyway(said(a)) && (game(said(a)) === 'where' || wagerAt(String(a.link || a.url || '')) || WAGER_SAYS.test(String(a.desc || '')));
// … and any preview at all: a followed team gives it no points in the News ranking, and Top now passes it over
export const isPreview = a => isWager(a) || game(said(a)) === 'preview' || (PREVIEWS && isSportsContent(a) && /^(?:betting|listings)$/.test(everyLane(said(a))));
// … any of these is a sports story to the label too: it never reads "News"
export const isGame = a => isPreview(a) || !!game(said(a));
// Sports CONTENT, whatever the feed: leagues, the game's own vocabulary, and team nicknames.
export const SPORTS_RE = new RegExp('\\b(?:' + [
  'nfl|nba|mlb|nhl|mls|wnba|ncaa|big ten|big 12|premier league|champions league|la liga|serie a|bundesliga|ligue 1|fifa|uefa',
  'relegation|touchdown|quarterback|qb|wide receiver|linebacker|running back|head coach|coordinator|playoffs?|postseason|super bowl|world series|stanley cup|march madness|bowl game|fake punt|field goal|hat[- ]trick|midfielder|goalkeeper|transfer window|draft pick|injured reserve|halftime|coin toss|tailgat\\w*|army-navy game|game day|starting lineup',
  '(?:catch|receptions?|rushing|receiving|passing|sacks?|strikeout|home run) (?:record|yards)|franchise (?:record|tag)|(?:eagles|falcons|vikings|bears|dolphins|saints|browns|lions|panthers) (?:win|beat|lose|coach|fans|offense|defense)', // R116: "… denied franchise catch record"
  'man(?:chester)? united|man(?:chester)? city|tottenham|real madrid|fc barcelona|bayern munich',
  // team nicknames that are NOT ordinary news words ("rockets", "bills", "heat", "giants", "commanders",
  // "cardinals"… are left out on purpose — a war story about rockets must never read as sports).
  'texans|cowboys|patriots|steelers|packers|49ers|niners|ravens|bengals|jaguars|colts|broncos|raiders|chargers|buccaneers|seahawks',
  'lakers|celtics|knicks|76ers|sixers|cavaliers|pistons|pacers|timberwolves|trail blazers|clippers|mavericks|grizzlies|pelicans|raptors|nuggets',
  'astros|yankees|red sox|dodgers|mets|phillies|white sox|orioles|blue jays|mariners|padres|brewers|diamondbacks|marlins',
].join('|') + ')\\b', 'i');

const SOFT_CAT = /^(popculture|comedy|entertainment|culture|lifestyle|music|podcasts?)$/i;
const lc = s => String(s || '').trim().toLowerCase();

// AV.2 B3: celebrity NAMES learned from the Pop Culture feeds' own recent titles — a two-word proper name
// that appears in ≥2 entertainment headlines. Pure; the caller passes the Pop Culture titles.
const NAME_PAIR = /\b([A-Z][a-z]{2,})\s+([A-Z][a-z]{2,})\b/g;
const NOT_NAME = /^(The|This|That|What|Why|How|New|First|Last|Best|Top|Big|Next|Live|Watch|Season|Episode|Netflix|Disney|Taylor|Grammy|Oscar|Emmy|Golden|Box|Office)$/;
export function namePairs(title) {
  const out = []; let m; NAME_PAIR.lastIndex = 0;
  while ((m = NAME_PAIR.exec(String(title || '')))) { if (!NOT_NAME.test(m[1])) out.push(`${m[1]} ${m[2]}`.toLowerCase()); }
  return out;
}
// A Title-Case headline ("Major Explosion And Emergency Evacuation") capitalises EVERY word, so its word
// pairs are not names — learn only from sentence-case titles, where capitals actually mark names.
export function isTitleCase(title) {
  const w = String(title || '').split(/\s+/).filter(x => /^[A-Za-z]{4,}$/.test(x));
  if (w.length < 4) return false;
  return w.filter(x => /^[A-Z]/.test(x)).length / w.length >= 0.8;
}
export function celebNamesFrom(popTitles = [], minHits = 2) {
  const n = new Map();
  for (const t of popTitles) { if (isTitleCase(t)) continue; for (const p of new Set(namePairs(t))) n.set(p, (n.get(p) || 0) + 1); }
  return new Set([...n].filter(([, c]) => c >= minHits).map(([p]) => p));
}
// "X and Y recall … plane / marriage / divorce" — a celebrity memoir framing, not hard news.
export const RECALL_RE = /\brecalls?\b.{0,60}\b(plane|flight|marriage|divorce|romance|wedding|split|affair|feud)\b/i;

// R76: the title half of the rule, once per headline (a dozen patterns, asked again on every render).
const everyLane = memo1(t => BETTING_RE.test(t) ? 'betting' : PODCAST_RE.test(t) ? 'podcast' : AUTOPAGE_RE.test(t) ? 'auto-page' : LISTINGS_RE.test(t) ? 'listings' : MEME_RE.test(t) ? 'meme' : GAMETHREAD_RE.test(t) ? 'gamethread' : null);
const celebTitle = memo1(t => CELEB_RE.test(t) || RECALL_RE.test(t));
const sportsTitle = memo1(t => (SPORTS_RE.test(t) || !!game(t)) && !newsAnyway(t));
export function isSportsContent(a) {
  return lc(a && a.cat) === 'sports' || sportsTitle(String((a && a.title) || ''));
}

// R148: "(live updates)" on a storm or other hard news is a news page; on a game it is a game thread
const LIVE_PAGE = /\blive (?:updates?|blog)\b/gi;
const newsLive = (a, t) => JOINED_COUNT && everyLane(t) === 'gamethread' && !isSportsContent(a) && !VERSUS.test(t) && !everyLane(t.replace(LIVE_PAGE, '')) && (isStorm(t) || isHardText(t.toLowerCase()));

// Why an item may NOT lead (hero / Top Stories / Top Headlines) on `lane`, or null when it may.
//   lane: 'general' (Home) | 'sports' | 'popculture' | 'business' | 'finance' | 'tech' | 'bloom' | 'health' | …
//   ctx: { families (distinct outlet families), ageMin, myTeam (about a followed team), sportsBreaking }
// Returns { ok:true, myTeam? } | { ok:false, reason }.
export function laneVerdict(a, lane = 'general', ctx = {}) {
  const t = String((a && a.title) || '');
  const every = isWager(a) ? 'betting' : newsAnyway(t) || newsLive(a, t) ? null : everyLane(t); if (every) return { ok: false, reason: every };
  if (lane === 'sports') return { ok: true };
  if (lane === 'popculture') return { ok: true };
  if (celebTitle(t)) return { ok: false, reason: 'celebrity' };
  // B3: a name the Pop Culture feeds are talking about is celebrity on a hard-news page — unless the
  // story is genuinely wide (≥5 outlet families: a famous actor's death is news).
  if (ctx.celebNames && ctx.celebNames.size && (ctx.families || 0) < 5 && namePairs(t).some(p => ctx.celebNames.has(p))) return { ok: false, reason: 'celebrity' };
  if (isSportsContent(a)) {
    // Sports leads a non-Sports page only by exception: (a) breaking AND about a followed team
    // (shown with ★ My Team), or (b) ≥8 distinct outlet families within 2h.
    if (ctx.myTeam && ctx.sportsBreaking) return { ok: true, myTeam: true };
    if ((ctx.families || 0) >= 8 && (ctx.ageMin == null || ctx.ageMin <= 120)) return { ok: true };
    return { ok: false, reason: 'routine-sports' };
  }
  if (SOFT_CAT.test(lc(a && a.cat))) return { ok: false, reason: 'soft-cat' };
  return { ok: true };
}
