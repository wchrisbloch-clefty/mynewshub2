// R139 — A ROUNDUP JOINS NOTHING. NPR's daily newsletter ("U.S. launched strike on Cuba. And, Megaspeed charged …") names
// two events, so it matched both and one entry swallowed the other. Every place that groups stories asks this one
// function. Pure, node-tested (test/visual/roundup-r139.test.mjs).
import { memo1 } from '../clustering/memo.js';
import { HAPPENED, EVENT_RE } from './formats.js';
import { familySet } from '../ranking/family.js';

// the address: a /newsletters/ folder, or a newsletter's own name in the last part. What follows "?" says who sent the reader, not what the page is.
const ADDRESS = /\/newsletters?\/|\/up-first|-newsletter\/?$|[/-](?:morning|evening|daily|weekly|news|first)-(?:newsletter|round-?up|digest|briefing|open)\b|\d\/briefing\//i;
const NAME = '(?:up first|(?:(?:morning|evening|daily|weekly|weekend|news|world) )+(?:newsletter|brief(?:ing)?s?|round-?up|digest|wrap(?:-?up)?|headlines)|newsletter|daily open)';
const MARK = new RegExp(`^(?:the )?${NAME}\\s*(?:[:|–—]|-\\s|$)|[:|–—-]\\s*(?:the )?${NAME}\\s*$|\\bdaily open\\s*:`, 'i');
const OTHER = /\b(?:and|&|plus|in) (?:other|more) (?:top )?(?:news|headlines|stories)\s*$/i;
const MORE = /,?\s+(?:and|&|plus) more\s*$/i;
// "A. And, B" is how newsletters write it; without the comma ("A. Plus B") each part has to state an event of its own
const STRONG = /(?:[.;!?:]["'”’)]*|\s[–—-]|,)\s+(?:(?:and|also)(?=,\s)|plus(?=[,:]\s))[,:]\s+/i, WEAK = /(?:[.;!?]["'”’)]*\s+(?:And|Plus|Also)|;\s+(?:and|plus|also)|,\s+plus)\s+/;
// R176: several topics in one newsletter title: each with its little picture, or one after the other with semicolons
const DIGEST = /\p{Extended_Pictographic}[^,;]*[,;].*\p{Extended_Pictographic}|;[^;]+;/u;
const ABBR = /\b(?:[A-Z]|Jr|Inc|Corp|Co)$/;
const DULL = new Set('the and for with from that this after over amid into about says said say new more than what how why when who where has have had was were are will would could its his her their they them not but out off you your our plus also trump trumps biden vance putin musk'.split(' ')); // a head of state is in every other headline
const words = t => new Set((t.toLowerCase().replace(/[’']s\b/g, '').match(/[a-z]{3,}|\d{2,}/g) || []).filter(w => !DULL.has(w)).map(w => w.replace(/(?:es|s|ed|ing)$/, '').replace(/e$/, '')));
const apart = (a, b) => { const x = words(a), y = words(b); if (!x.size || y.size < 2) return false; for (const w of y) if (x.has(w)) return false; return true; };
// states an event, with a subject before the verb ("raises wages" is still the company of the first part)
const event = t => (HAPPENED.test(t) || EVENT_RE.test(t)) && !HAPPENED.test(t.trim().split(/\s+/)[0]);
const byTitle = memo1(t => {
  const s = t.trim(), bare = s.replace(/\s+[-–|]\s+[^-–|]{2,30}$/, ''); // " - NPR"
  if (DIGEST.test(s) || MARK.test(s) || OTHER.test(s) || OTHER.test(bare)) return true;
  let m = STRONG.exec(s); if (m) return apart(s.slice(0, m.index), s.slice(m.index + m[0].length));
  m = WEAK.exec(s); if (m) { const a = s.slice(0, m.index), b = s.slice(m.index + m[0].length); return !(s[m.index] === '.' && ABBR.test(a)) && event(a) && event(b) && /[A-Z]/.test(b) && apart(a, b); }
  if (!MORE.test(bare)) return false;
  const p = bare.replace(MORE, '').split(/[,;]\s+/); return p.length > 1 && p.every(event) && p.every((x, i) => !i || apart(p[0], x));
});
const byAddress = memo1(u => ADDRESS.test(u.replace(/[?#].*$/, '')));
export const isRoundup = a => !!a && (byTitle(String(a.title || '')) || byAddress(String(a.link || a.url || '')));

// what people said about it, not what happened. Only a preference: it may stand when the story has no other headline.
const REACTS = /\bdraws? (?:\S+ ){0,4}(?:cheers|rebukes?|criticism|backlash|praise|condemnation|reactions?|outrage|applause|fury|anger)\b|\b(?:concerned|alarmed|outraged|worried)["'”’]? (?:after|over|by|about)\b|\b(?:condemn|denounce|decrie|applaud|cheer)s?\b|\bcalls? for (?:restraint|calm)\b/i;
export const reacts = memo1(t => REACTS.test(t));

// R146: how it came to this, not what happened ("U.S. Attack on Cuba Comes After Year of Economic Crisis"). "US strikes Cuba
// after months of threats" says what happened: the strike is its verb.
export const BACKGROUND = true;
const BEFORE = /\b(?:comes?|came|caps?|capped|follow(?:s|ed)) (?:(?:after|amid|on|at|off|the|end|heels|of|an?|more|than|nearly|almost|about|over|many|several|long|\d+|two|three) )*(?:years?|months?|weeks?|decades?)\b|\bwhat led (?:up )?to\b|\bhow we got here\b|\b(?:years?|months?|weeks?|decades?)[- ]in the making\b|\bthe (?:long )?(?:road|path|run-?up|events? leading) to\b|\b(?:a|the) (?:brief |short |long )?(?:timeline|history) of\b|^(?:timeline|background)\b/i;
export const background = memo1(t => BACKGROUND && BEFORE.test(t));

// R164: a list of the year's stories ("This Year's Biggest News Stories") and what a month on the market teaches investors. Neither is
// news: no place in Top Stories or in a briefing; both stay in Latest. "This year's biggest storm hits Houston" is news.
export const LISTS_WAIT = true;
const LIST = '(?:stories|headlines|news|moments|articles|photos|pictures|images|videos|reads|interviews|surprises|trends|winners|losers|deals|movies|films|shows|books|songs|albums|podcasts|recipes|games|quotes|names|searches|lessons|failures|breakthroughs|discoveries|products|gadgets|events)';
const BIG = '(?:biggest|best|worst|top|greatest|wildest|defining|most[- ](?:popular|read|watched|viewed|shared|searched|memorable|important|talked[- ]about|streamed|clicked|loved|unforgettable|surprising))', OF_YEAR = "(?:of|in|from) (?:the year\\b(?!['’]s)|(?:19|20)\\d\\d\\b)";
const YEARLY = new RegExp(`\\b(?:this|the|last|past) year['’]s (?:\\d+ )?${BIG} (?:[a-z-]+ ){0,2}?${LIST}\\b|^(?:(?:the|our|here are|a look back at) )*(?:\\d+ )?${BIG} (?:[a-z-]+ ){0,4}?${LIST}\\b(?: [a-z-]+){0,3} ${OF_YEAR}|^(?:the |our )?(?:\\d+ )?most[- ](?:popular|read|watched|viewed|searched)\\b.{2,40} ${OF_YEAR}|\\b(?:stories|moments|photos|headlines) (?:that|which) (?:defined|shaped|made|marked) (?:the year|20\\d\\d)\\b|\\b(?:the year|20\\d\\d) in (?:review|pictures|photos|news|headlines)\\b`, 'i');
const TEACHES = /\blessons?\b.{0,30}\b(?:investors?|investing|stock market|portfolio|retire\w*)\b|\b(?:investors?|investing|stock market)\b.{0,30}\blessons?\b/i;
export const lookBack = memo1(t => (!LISTS_WAIT || !/year|20\d\d|lesson/i.test(t) ? null : YEARLY.test(t) ? 'year' : TEACHES.test(t) ? 'tip' : null));

// R171: an outlook, a prediction about one stock, a review of a car or a product, somebody else's links, a gallery. They wait behind the
// news in Top Stories and Top now, and stay in Latest. "OPEC cuts its demand outlook for 2027" is news.
export const FILLERS_WAIT = true;
const WAITS = /^(?:\S+ ){1,5}outlook(?: (?:for|in) .{2,30})?(?::|$)|\b(?:themes|trends|stocks|sectors) to watch\b|^predictions?:|\breview(?:ed)?:|^(?:first drive|hands.on|we tried|(?:we )?tested)\b|\b(?:sounds|drives|handles) like an? |^around the web\b|^see the photos\b/i;
// R184: this week's list of songs or films, a list of stocks, a count from an old show, praise of an old line, what a series should do next
export const LISTS_TOO = true;
const TIP = /\b(?:songs?|albums?|movies|films|shows|music|books|streaming)\b.{0,40}\bthis (?:week(?:end)?|month)$|\b(?:\d+|three|five|ten) (?:[\w&-]+ ){0,4}(?:stocks|etfs) (?:for|to|that|i|you|with)\b|\bgrow your (?:wealth|money)\b|^(?:\d+|ten) times (?!more|as |the |higher|larger)|\bthe (?:best|greatest) (?:\S+ ){0,3}(?:lines?|quotes?|scenes?|jokes?)\b|\b(?:season \d+|sequel|series|franchise)\b.{0,30}\b(?:should|needs? to|can only)\b/i;
export const tip = memo1(t => LISTS_TOO && TIP.test(t));
export const filler = memo1(t => (tip(t) || FILLERS_WAIT && WAITS.test(t) && !/\b(?:cuts?|raises?|lowers?|trims?) .*outlook\b/i.test(t)) && 'filler');

// ONE MILITARY STRIKE, ONE ENTRY: "Trump's Cuba strikes draw …" and "UK 'concerned' after US military strike on Cuba"
// share only a place and an action, so no word rule joins them. → "who>where", or null. The place has to be what was
// struck, and somebody else has to have struck it, so labour strikes, "strikes a deal", travel and baseball say null.
const LAND = '((?:cuba|venezuel|iran|iraq|syria|yemen|leban|gaza|israel|ukrain|russia|chin(?=a|ese)|taiwan|mexic|colombia|panama|nigeria|somali|sudan|libya|afghan|pakistan|india|greenland)\\w{0,4})\\b', ACT = '(?:air)?(?:strikes?|attacks?|bombings?|military (?:action|operation)s?)';
const HITS = [`\\b${ACT} (?:on|in|against) (?:[a-z-]+ ){0,3}?${LAND}`, `\\b(?:strikes|struck|forces strike|bombs|bombed|attacks|attacked) (?:(?:[a-z]+ ){0,2}(?:targets|sites|bases) in )?${LAND}`,
  `(?:['’]s|\\b(?:us|american|after|over|on|the|amid)) ${LAND} ${ACT}\\b(?! (?:an?|the|its|back|at|on|in|us|${LAND})\\b)`, `\\b${LAND} says .*(?:\\b(?:killed|dead|injured|wounded) in .*\\b${ACT}\\b|\\b${ACT} (?:killed|hit)\\b)`].map(x => new RegExp(x));
const MILITARY = /strike|struck|bomb|military|(?:us|american) attack/, OTHERWISE = /\b(?:weigh|consider|mull|could|threatens|tariff|trade|sanction|cyber|travel|touris|flight|airline|cruise|baseball|oil|stock|futures|market|worker|union|poll)/, WHO = new RegExp(`\\b(?:us|american|pentagon|trump|hegseth)\\b|\\b${LAND}`, 'g');
const plain = t => t.toLowerCase().replace(/\bu\.\s?s\.?(?![a-z])/g, 'us'), key = w => w.slice(0, 4);
export const strikeOf = memo1(t => {
  t = plain(t); if (!MILITARY.test(t) || OTHERWISE.test(t)) return null;
  for (const re of HITS) { const m = re.exec(t); if (!m) continue;
    const at = key(m[1]), who = [...t.matchAll(WHO)].filter(x => !x[1] || key(x[1]) !== at), by = who.filter(x => x.index < m.index).pop() || who[0], site = /\b(?:hospital|school|church|mosque|hotel|camp|embassy)\b/.exec(t);
    return by ? `${by[1] ? key(by[1]) : 'us'}>${at}${site ? `:${site[0]}` : ''}` : null; }
  return null;
});
// "U.S." and "Cuba" are also in the ball game and the travel advice: beside a strike, "U.S." is not a name two stories share
// R181: and "New York" is one name, not two: a truck that blew up there and a law of that state are two stories
export const offStrike = (a, b) => { const f = r => r.test(a) && r.test(b); return f(/\bU\.S\b/) && strikeOf(a) !== strikeOf(b) || f(/New York/); }; // taken away as 1
// … and the headline that opens with who struck says it best ("Cuba says 12 killed in U.S. strikes" is what came after)
export const struckFirst = t => { const s = strikeOf(t), m = s && plain(t).match(WHO); return !!m && plain(t).startsWith(m[0]) && s.startsWith(/^(?:us|am|pe|tr|he)/.test(m[0]) ? 'us' : key(m[0])); };

// R182: "X happens as Y weighs Z" is about X. What follows is left out when it brings in a place the first part does not have:
// "UK pulls embassy staff from Iran as Trump weighs strikes" is about Iran as a whole. "Cuba, Iran" is about the first of them.
export const FIRST_PART = true;
const TAIL = /\s(as|while)\s(?:\S+\s){1,3}?(?:weigh|mull|consider|threaten)\w*\s.*|, (?:replac|succeed)ing\s.*|,?\sfrom\s.+\sto\s.+\sto\s.*/i, LANDS = new RegExp(`\\b${LAND}`, 'gi'), PAIR = new RegExp(`\\b${LAND}, ${LAND}`, 'i');
export const firstPart = memo1(t => { if (!FIRST_PART) return t; const m = TAIL.exec(t), s = m && t.slice(0, m.index);
  return (s && s.split(' ').length > 2 && (!m[1] || (m[0].match(LANDS) || []).some(w => !s.toLowerCase().includes(key(w.toLowerCase())))) ? s : t).replace(PAIR, '$1'); });

// R140: one writer's blog or newsletter. It may lead AI & Tech; on Home and in the Morning five only what three real outlets carry.
const HOST = /^https?:\/\/(?:[\w-]+\.)*(?:(?:substack|medium|beehiiv|wordpress|blogspot|buttondown|tumblr|thezvi|stratechery)\.com|(?:ghost|github)\.io|simonwillison\.net|platformer\.news|oneusefulthing\.org|latent\.space)\//i;
const WRITER = /\b(?:simon willison|import ai|latent space|one useful thing|don['’]t worry about the vase|platformer|stratechery|substack)\b/i;
export const isBlog = a => !!a && (HOST.test(String(a.link || a.url || '')) || WRITER.test(String(a.source || '')) || WRITER.test((/[-–—|] ([^-–—|]{3,40})$/.exec(String(a.title || '')) || [])[1] || ''));
export const blogOnly = (a, members) => isBlog(a) && familySet((members || []).filter(m => !isBlog(m))).size < 3;
