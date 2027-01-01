// Round 27 — WHAT MAY STAND HIGH ON A PAGE. One file for Health, AI & Tech and Pop Culture (and for the wide scan on every page), asked by Top
// Stories, Top now, Top Headlines, Also moving, Today and "What's happening". General words, no names. It loads with the page, not on the first load.
// A story gets `_low`:
//   0  it may stand anywhere
//   1  it waits behind the news: advice, praise of an old show, "what to expect", a company about itself …
//   2  a buying guide, a product test, a coupon: it waits, and leaves Also moving too
//   3  Latest only: off the page's subject, a search result that has not earned its place, a digest, a podcast on Health
// Nothing is deleted except search results off the subject. Pure, node-tested (test/visual/standing-r175.test.mjs).
import { drain } from '../perf/sliced.js';
import { memo1 } from '../clustering/memo.js';
import { mayBeSame, sameStoryStrong } from '../clustering/index.js';
import { isRoundup } from '../importance/roundup.js';
import { expandMembers } from '../importance/index.js';
import { outletFamily } from '../ranking/family.js';
import { OWN } from '../glance/news.js';
import { isSportsContent, isGame } from '../lanes/index.js';

export const WIDE_EARNS = true;  // R175
export const NEWS_LEADS = true;  // R176
export const CHIPS_TOO = true;   // R177
export const HEALTH_H = NEWS_LEADS ? 48 : 24; // R176.5: Today and the button look this far back on Health, behind everything newer
export const STRICT = new Set(['health', 'tech', 'popculture']);
export const ENOUGH = 15;        // a page is never emptier than this because of R175

// The app's own search words, two or three that fit only the subject. CB's keywords are a different list and are not read here.
const SEARCH = {
  health: ['FDA approval', 'clinical trial', 'CDC', 'disease outbreak'],
  tech: ['AI model launch', 'chip export', 'AI regulation', 'data breach'],
  popculture: ['box office', 'new album', 'movie trailer', 'series renewed'],
  'popculture:shows': ['box office', 'movie trailer', 'series renewed', 'streaming premiere'],
  'popculture:music': ['new album', 'world tour', 'new single', 'music awards'],
  'popculture:books': ['new novel', 'bestseller list', 'book adaptation', 'literary prize'],
  'popculture:comedy': ['comedy special', 'stand-up comedian', 'new sitcom', 'late-night host'],
};
export const searchWords = (cat, chip = 'all') => (WIDE_EARNS && (SEARCH[`${cat}:${chip}`] || SEARCH[cat])) || null;

const re = (...x) => new RegExp(x.join('|'), 'i');
// ── on the subject? ──
// never a story of these pages, whatever the other words are
const PAGE_JUNK = re('\\b24/7\\b', '\\blive ?stream(?:ing)?\\b(?= ?(?:free|online|info|:|$))', '\\b(?:news|tv|video) stream\\b', '\\bwatch live\\b', '\\bstream(?:ing)? online free\\b',
  '\\b(?:tv|broadcast|game) schedule\\b', '\\btv channels?,', '\\bstarting line-?ups?\\b', '\\btip-?off time\\b',
  '\\bcars? (?:on offer|auctions?|for sale)\\b', '\\bauction\\b.{0,40}\\bcars?\\b', '\\bcollector cars?\\b');
const FARM = re('\\b(?:swine|pigs?|hogs?|poultry|broilers?|livestock|cattle|cows?|dairy (?:cows?|farm\\w*|herds?)|calves|beef producers?|crops?|soybeans?|corn (?:yield|acre)\\w*|no-?till|agronom\\w*|fertili[sz]er|feedlot|acreage|farmers?|veterinar\\w*)\\b');
const SALON = re('\\b(?:hair|nail|tanning|beauty|barber) (?:lounge|salon|shop|studio|bar)s?\\b', '\\bsalons?\\b', '\\bskin-?care\\b', '\\bbeauty (?:secrets?|sleep|tips?|routines?|products?|brands?|awards?|industry)\\b', '\\bin beauty\\b', '\\bbeauty (?:&|and) wellness\\b', '\\bface yoga\\b');
const SICK = re('\\b(?:outbreak|bird flu|avian flu|h5n1|infect\\w*|virus|human|people|workers?|patients?)\\b'); // bird flu on a farm is health news
const SHOW = re('\\bhalf-?time (?:show|perform\\w*|headlin\\w*)\\b', '\\b(?:documentary|docuseries|biopic|film|movie|series|album)\\b'); // the show at the game is pop culture
const HEALTH = re('\\b(?:health\\w*|medic\\w*|drugs?|pharma\\w*|diseases?|patients?|hospitals?|doctors?|physicians?|clinics?|clinical|cancers?|tumou?rs?|vaccin\\w*|virus\\w*|viral|flu|influenza|covid\\S*|measles|polio|malaria|cholera|dengue|hiv|aids|hepatitis|tubercul\\w*|outbreaks?|epidemics?|pandemics?|brains?|hearts?|cardi\\w*|strokes?|blood|cells?|proteins?|genes?|genetic\\w*|genom\\w*|rna|dna|therap\\w+|diets?|dietary|sleep|exercise|fda|cdc|nih|who|nhs|medicare|medicaid|trials?|aging|ageing|longevity|dementia|alzheimer\\w*|parkinson\\w*|autis\\w*|adhd|als|diabet\\w*|insulin|pills?|antibiotics?|opioids?|fentanyl|overdos\\w*|addict\\w*|surg\\w+|organs?|transplants?|donors?|nutrition\\w*|vitamins?|supplements?|treatments?|treats?|cures?|disorders?|syndromes?|symptoms?|obes\\w*|weight[- ]loss|kidneys?|lungs?|livers?|bones?|muscles?|skin|infect\\w*|bacteri\\w*|microb\\w*|gut|immun\\w*|allerg\\w*|asthma|mental|depress\\w*|anxiety|psychi\\w*|suicid\\w*|nurs(?:e|es|ing)|midwi\\w*|births?|pregnan\\w*|abortions?|ivf|fertility|babies|infants?|smok(?:e|ing|ers?)|tobacco|cigarettes?|vap(?:e|es|ing)|nicotine|alcohol|caffeine|cannabis|sugar|ultra-?processed|salmonella|listeria|e\\. ?coli|recall\\w*|biotech\\w*|scans?|screenings?|disabilit\\w*|wellness|fitness|life expectancy)\\b');
const TECH = re('\\b(?:a\\.?i\\.?|ai-\\w+|artificial intelligence|machine learning|agi|llms?|chatbots?|deepfakes?|tech\\w*|software|hardware|chips?|chipmak\\w*|semiconductors?|processors?|gpus?|quantum|comput\\w+|supercomput\\w+|robot\\w*|humanoids?|automation|apps?|app store|data|databases?|cyber\\w*|hack\\w*|malware|ransomware|phishing|breach(?:es)?|passwords?|encrypt\\w*|privacy|spyware|cloud|internet|broadband|wi-?fi|5g|online|websites?|web|browsers?|search engine|satellites?|space\\w*|rockets?|orbit\\w*|astronauts?|lunar|nasa|telescopes?|smartphones?|phones?|iphones?|ipads?|android|laptops?|tablets?|headsets?|wearables?|smart ?(?:glasses|watch\\w*|home)|operating system|linux|open[- ]source|code|coding|coders?|developers?|programm(?:er|ing)\\w*|startups?|alphabet|windows|amd|intel|tsmc|samsung|sony|nintendo|roblox|facebook|instagram|whatsapp|tiktok|youtube|aws|compilers?|javascript|python|drones?|batter(?:y|ies)|digital|algorithms?|evs?|electric (?:cars?|vehicles?)|self-driving|driverless|autonomous|robotaxis?|waymo|crypto\\w*|bitcoin|blockchain|social media|social network\\w*|streaming service|video games?|consoles?|gadgets?|ces)\\b');
/** Is this story about the page's own subject? `a` or a title. Other pages: everything but pages that are no story at all. */
const titleOn = memo1(key => { const i = key.indexOf('|'), page = key.slice(0, i), t = key.slice(i + 1);
  if (PAGE_JUNK.test(t)) return false;
  if (page === 'health' || page === 'popculture') { if (SALON.test(t) || (FARM.test(t) && !SICK.test(t))) return false; }
  if (page === 'popculture') return !(isSportsContent({ title: t }) || isGame({ title: t })) || SHOW.test(t);
  return page === 'health' ? HEALTH.test(t) || OWN.health.test(t) : page === 'tech' ? TECH.test(t) || OWN.tech.test(t) : true; }, 3000);
// a feed that is a health section and nothing else: its headlines may say "ban starts for under-18s" and no health word
const HEALTH_DESK = /\b(?:health|medical|medicine|stat)\b/i;
export const onSubject = (page, a) => { const t = String((a && a.title) || a || ''); if (titleOn(`${page}|${t}`)) return true;
  return page === 'health' && !!a && !a._wide && HEALTH_DESK.test(`${a._feedName || ''} ${a.source || ''}`) && !PAGE_JUNK.test(t) && !SALON.test(t) && !(FARM.test(t) && !SICK.test(t)); };

// ── news, or something that waits behind it? ──
const SHOPPING = re('\\b(?:promo|coupon|discount|voucher|referral) codes?\\b', '\\bcoupons?\\b', '\\b\\d+(?:%| percent) off\\b', '\\bgifts? (?:you|for|to|under|ideas?|guide)\\b', '\\b(?:best|top|today[’\']?s|early) (?:\\w+ ){0,3}deals\\b', '\\bdeals? (?:of the day|for (?:january|february|march|april|may|june|july|august|september|october|november|december))\\b',
  '^(?:the )?(?:\\d+ )?best\\b.{2,70}(?:\\(20\\d\\d\\)|\\b(?:of|for|in) 20\\d\\d\\b.*|,? (?:tested|reviewed|according to)\\b.*)$', '^(?:the )?(?:\\d+ )?best [^:,]{2,50} (?:for (?:your|you|home|travel|kids|beginners|work|sleep|gaming|most people|every\\w*|men|women)|you can buy|to buy)\\b', '\\b(?:buying|buyer[’\']?s|gift|shopping) guide\\b', '^(?:we|i) (?:tested|tried)\\b', '\\b(?:we|i)[’\']?(?:ve)? tested\\b');
const TEST = re('\\breview\\s*[:–—]', '[:–—]\\s*(?:\\w+ )?review\\s*$', '\\b(?:gadget|product|hands-on) (?:test|review)\\b', '^hands[- ]on\\b'); // on Pop Culture a film review is no product test: it waits, and may still move
const WAITS = re('\\bwhat to (?:expect|know|watch for|look for)\\b', '^meet the (?:new|next|latest)\\b', '\\beverything (?:we know|you need to know|coming|new)\\b', '\\bhere[’\']?s (?:what|everything|how|why)\\b', '\\ball the (?:new|best|biggest)\\b',
  // a look back at a year
  '[’\']s (?:\\w+ ){0,2}year (?:came|was|in|ended|of)\\b', '\\b(?:big|biggest|long|wild|rough|tough|banner|breakout|strange|worst|best) year (?:came|ended|in|for|of|was)\\b', '\\bthe year (?:in|that was|of)\\b', '\\b20\\d\\d (?:in review|was the year)\\b', '\\blook(?:ing|s)? back (?:at|on)\\b', '\\bof 20\\d\\d,? ranked\\b',
  // rankings and praise of a show or a film
  '\\b(?:most[- ](?:watched|streamed|popular|loved|underrated|rewatchable)|greatest|best|highest[- ]rated|scariest|funniest)\\b.{0,60}\\b(?:of all time|ever made|in history|of the (?:decade|century))\\b', '\\bmasterpieces?\\b', '\\bunderrated\\b', '\\bcult classic\\b', '\\bstill (?:holds up|the best)\\b', '\\bholds? up\\b.{0,20}\\b(?:today|later)\\b', '\\bperfect (?:binge|watch|weekend)\\b', '\\bmust-?(?:see|watch|read)\\b', '\\bworth (?:watching|streaming|reading|a watch|your time)\\b', '\\bis like if\\b', '\\branked\\b', '^(?:the |these |here are )?\\d+ (?:[\\w-]+ ){1,4}(?:that|who|who\'ve|you|to|perfect|every)\\b', '\\b(?:shows|movies|films|books|series|songs) (?:like|to (?:watch|stream|read|binge))\\b', '\\b\\d+[- ](?:part|episode|season)\\b.{0,50}\\b(?:is|was|deserves)\\b',
  // R180: a list, a guide, a gallery, a quiz, an old film that is free to stream
  '\\bmost[- ]anticipated\\b', '\\b(?:complete|ultimate|full|definitive) guide\\b', '\\bpremiere dates\\b', '\\bnew (?:releases|arrivals) (?:coming|in|on|for)\\b', '\\byear in review\\b', '^(?:the )?top\\b.{2,40}\\bof 20\\d\\d\\b', '\\b(?:red carpet|celeb\\w*|backstage) (?:photos|pics|pictures)\\b', '\\bphotos(?: \\([^)]*\\))?$', '\\btop \\d+ (?:[\\w-]+ ){0,2}(?:looks|moments|songs|movies|films|shows|albums|books|games)\\b',
  '^(?:the |these |here are |only |just )?\\d+ (?:[^ :]+ ){0,5}(?:movies|films|shows|series|books|novels|songs|hits|albums|moments|celebs|celebrities|couples|looks|games|episodes|characters|actors)\\b(?! (?:cancel|pull|remov|delay|win|won|nominat|add|renew|set|to))', '^(?:the )?best\\b.{2,60}\\b(?:moments|releases|looks)\\b', '\\b(?:greatest|best) (?:episode|scene|season) is\\b', '\\bgold standard\\b', '\\bas good as\\b',
  '\\bfree streaming\\b', '\\bstreaming (?:for )?free\\b', '\\bvibes?$', '^we(?:\'ll| can) guess\\b', '\\bbased on your\\b', '^(?:ask|show|tell) hn\\b', '^what if\\b', '^how to\\b', '\\bsound advice\\b', '^take (?:stock|care|control|charge) of your\\b',
  // the crowd's reaction
  '\\b(?:people|fans|viewers|readers|everyone|the internet|social media|users) (?:are|is|can(?:no|[’\'])t|have|has) (?:\\w+ )?(?:los\\w*|freak\\w*|obsessed|divided|roast\\w*|stop\\w*|go\\w*|lov\\w*|call\\w*|convinced|thoughts|not (?:ok\\w*|happy))\\b', '\\blosing (?:it|their minds?)\\b',
  // a company about itself
  '^\\[(?:video|webinar|sponsored|podcast|watch)\\]', '\\b(?:inside|first) look at\\b.{0,40}\\b(?:portfolio|line-?up|range|collection|products?)\\b', '\\bopens? (?:\\w+ ){0,2}nominations\\b', '\\bannounces? the (?:20\\d\\d )?\\S+ ?(?:list|awards?|honorees|100|50)\\b', '\\bas (?:\\w+ ){0,3}ambassador\\b', '\\b(?:partners?|teams? up|joins? forces|collaborates?) with\\b.{0,60}\\b(?:ambassador|campaign|to (?:offer|bring|help|deliver))\\b', '\\b(?:proud|pleased|excited|thrilled) to (?:announce|share)\\b', '\\bsponsored\\b');
const ADVICE = re('\\b(?:habits?|hacks|tips|rituals?|resolutions?)\\b', '\\b(?:coach|trainer|dietitian|dietician|nutritionist|instructor|influencer|guru)s?\\b.{0,20}\\b(?:says?|shares?|explains?|recommends?|reveals?|swears?)\\b', '\\bexperts? (?:share|reveal|recommend|explain)s?\\b', '\\baccording to (?:experts?|doctors?|dietitians?|trainers?|a (?:doctor|dietitian|trainer))\\b', '\\bworth (?:eating|drinking|trying|taking)\\b', '\\bhealthier (?:year|you|life|20\\d\\d)\\b', '\\b(?:ways|steps|exercises|foods|drinks|reasons|stretches|moves) (?:to|that|for)\\b', '^(?:\\d+|how|why|should|can|is|are|do|does|what)\\b.{0,90}\\b(?:you|your)\\b', '^how to\\b', '\\bevery single day\\b', '\\bwe (?:demand|need|must|should|owe|deserve)\\b', '\\bdeserves? (?:the|a|our|more|better)\\b', '\\bthe (?:lost )?art of\\b');
// something did happen: these words win over the softer shapes above ("Becomes the Most-Watched Series of All Time")
// what somebody thinks somebody should do
const SHOULD = /\bsays?\b.{0,60}["“'‘ ](?:needs? to|should|must|ought to|has to|have to)\b/i;
const DID = re('\\b(?:dies|died|dead at|killed|charged|arrest(?:s|ed)|sued|sues|indicted|sentenced|recall(?:s|ed)|approv(?:es|ed)|bans?|banned|hacked|breach(?:es|ed)|outbreak|acquir(?:es|ed)|resigns?|resigned|fired|bans?|signs? .{0,30}\\b(?:law|bill|legislation)|becomes?|breaks? .{0,20}records?|overtakes?|surpass(?:es|ed))\\b');
const WIRE = /\b(?:pr ?newswire|business ?wire|globe ?newswire|access(?:wire| newswire)|ein ?presswire|newsfile|prweb|pr\.com)\b/i;
const low = memo1(key => { const i = key.indexOf('|'), page = key.slice(0, i), t = key.slice(i + 1);
  if (SHOPPING.test(t) && !/\b(?:law|court|senate|congress|lawsuit)\b/i.test(t)) return 2;
  if (TEST.test(t)) return page === 'popculture' ? 1 : 2;
  return !DID.test(t) && (WAITS.test(t) || (page === 'health' ? ADVICE : SHOULD).test(t)) ? 1 : 0; }, 3000);
/** 0, 1 or 2 by its own words */
export const fillerOf = (page, a) => (!STRICT.has(page) || !NEWS_LEADS ? 0 : WIRE.test(`${(a && a.source) || ''} ${(a && a.link) || ''}`) ? 1 : low(`${page}|${String((a && a.title) || '').replace(/^[A-Z]\w+\+: /, '').replace(/[‘’]/g, "'")}`));

// The three shows on Health are podcasts: an episode is no news story
const PODCASTS = new Set(['Huberman Lab', 'Peter Attia — The Drive', 'FoundMyFitness']);
export const isPodcast = a => !!a && (PODCASTS.has(a._feedName) || PODCASTS.has(a.source));

/** What one story of the page's own feeds may do (see the top of this file). A story several outlets carry is as good as its best headline. */
export function levelOf(page, a) {
  if (!NEWS_LEADS || !STRICT.has(page) || !a) return 0;
  if (isRoundup(a) || (page === 'health' && isPodcast(a))) return 3;
  const ms = expandMembers(a); if (![a, ...ms].some(m => onSubject(page, m))) return 3;
  const n = fillerOf(page, a); return n && ms.length > 1 && ms.some(m => m !== a && !fillerOf(page, m) && onSubject(page, m)) ? 0 : n;
}

const at = a => new Date((a && a.pubDate) || 0).getTime() || 0;
// known: does the app know this outlet as a news source? An aggregator is no outlet.
const named = (known, s) => !!outletFamily(s) && known(s);
/** R175: a search result stands by what it says and who says it */
function earns(page, x, base, known) {
  if (named(known, x.source) || (x.outlets || []).some(o => named(known, o))) return true;
  return base.some(b => named(known, b.source) && mayBeSame(x, b) && sameStoryStrong(x, b));
}

/** The page's rows and the search results → the same rows, each with its `_low`. `all`: the page's rows before a chip chose among them. */
export const stand = (...a) => drain(standGen(...a));
export function* standGen(page, base, wide, known, chip = 'all') { // it may pause between stories, so a tap never waits for it
  // the copies inside a story carry their own mark, so a module that looks inside finds the same answer
  const inner = l => l.map(m => { const n = m && m.title ? fillerOf(page, m) : 0; return n ? { ...m, _low: n } : m; });
  const mark = (a, l) => (l ? { ...a, _low: l, ...(a._clusterMembers ? { _clusterMembers: inner(a._clusterMembers) } : null), ...(a._dups ? { _dups: inner(a._dups) } : null) } : a), strict = STRICT.has(page) && NEWS_LEADS;
  // R180: a story that stands because of a better headline in it also shows that headline, not the list or the gallery in front of it
  const face = a => { const ms = expandMembers(a); if (ms.length < 2 || !ms.some(x => fillerOf(page, x))) return a; const m = fillerOf(page, a) ? ms.find(x => x !== a && x.title && x.link && !fillerOf(page, x) && onSubject(page, x)) : null;
    const bare = ({ _clusterMembers, _dups, ...x }) => x, all = inner((m ? [m, ...ms.filter(x => x !== m)] : ms).map(bare)); // the copies that wait keep their mark, so no module puts one in front again
    return { ...a, ...(m ? { title: m.title, link: m.link, source: m.source, desc: m.desc || '', pubDate: m.pubDate, img: m.img || a.img } : null), _dups: undefined, _clusterMembers: all }; };
  let rows = base, extra = wide, n = 0;
  if (strict) { rows = []; for (const a of base) { if (n++ % 6 === 0) yield; const l = levelOf(page, a); rows.push(l ? mark(a, l) : face(a)); } }
  if (WIDE_EARNS) {
    const off = []; // a chip is a small page anyway: there it is only never empty
    extra = [];
    for (const { _low, ...x } of wide) { if (n++ % 3 === 0) yield; if (!onSubject(page, x) || isRoundup(x)) off.push({ ...x, _low: 3 }); else extra.push(mark(x, earns(page, x, base, known) ? fillerOf(page, x) : 3)); }
    const short = (chip === 'all' ? ENOUGH : 1) - rows.length - extra.length; if (short > 0) extra.push(...off.slice(0, short));
  } else extra = wide.map(({ _low, ...x }) => x);
  // R177: where nothing else is there, what there is stays (Health has no chips, and its podcasts never lead)
  if (CHIPS_TOO && strict && page !== 'health' && rows.length + extra.length && ![...rows, ...extra].some(a => (a._low || 0) < 3)) rows = rows.map(a => mark(a, 1));
  return { rows, extra };
}

/** R176.4: what several outlets really carry, then one outlet's story, then (Health) yesterday's, then what waits. The order inside each holds. */
export function severalFirst(rows, now = Date.now()) {
  if (!NEWS_LEADS) return rows; const age = r => now - Math.max(at(r), ...(r._members || []).map(at)), of = r => (r._low ? 3 : age(r) > 864e5 ? 2 : ((r._impParts || {}).outlets || 1) > 1 ? 0 : 1);
  return [0, 1, 2, 3].flatMap(k => rows.filter(r => of(r) === k));
}
