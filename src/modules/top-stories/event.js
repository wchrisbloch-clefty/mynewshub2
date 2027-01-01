// R2 — Top Stories topic spread + same-event merge (booth live report Dec 20: all six Top Stories were
// Capitol Hill, and three of them were angles of ONE event — the Lutnick Senate Banking hearing).
import { linkNames as entityTokensRaw, linkText } from '../clustering/entity.js';
import { drain, phase } from '../perf/sliced.js'; // R68
import { memo1 } from '../clustering/memo.js';
import { isRoundup, firstPart } from '../importance/roundup.js'; // R139, R182
import { isStorm, areasIn, CITIES } from '../weather/words.js'; // R181
// R59: the merge pass is O(n²) over pair checks, and every check recomputed the same per-TITLE features
// (content words, subject names, capitalised runs, entities, event classes) with regexes — on a 200-row
// live pool that was ~0.7 s on desktop (≈1.6 s on iPad), long enough to block the first "More" tap.
// Each feature is a pure function of the title string, so it is computed once and reused (read-only).
// R76: one cache per kind (memo1 keeps two generations, so a big pool can't wipe it mid-loop).
const _kinds = new Map();
function memo(kind, title, fn) {
  let f = _kinds.get(kind); if (!f) _kinds.set(kind, f = memo1(fn));
  return f(String(title || ''));
}
const entityTokens = t => memo('ent', t, entityTokensRaw);

// (b) Topic key: a story's beat. Only beats that produce many distinct same-day headlines need a key;
// everything else is null (no cap beyond the existing per-entity one).
const CONGRESS_RE = /\b(?:sen|rep)\.\s|\b(senate|senators?|congress(?:ional|man|woman)?|capitol hill|lawmakers|speaker johnson|house (?:votes?|passes|passed|approves|republicans|democrats|speaker|panel|committee))\b/i;
export function topicKeyOf(title) {
  const t = String(title || '');
  if (CONGRESS_RE.test(t)) return 'us-congress';
  return null;
}

// (c) Same-event merge — R14 rewrite. R2c linked two candidates on ONE shared name plus EITHER the
// topic key OR any other shared word; live, `topic:us-congress` alone fused a Senate export-control
// story with a Kennedy transcript and a Lutnick op-ed (14 members), and `word:trump` alone pulled a
// Tim Scott Epstein quote into another. A link now needs ONE of:
//   • an identical member article URL                                   → via `url:same+member`
//   • ≥2 shared non-name content words (stopwords + person names out)    → via `words:<w1>+<w2>`
//   • one shared named entity + one shared EVENT class                   → via `entity:<e>+event:<class>`
// A topic key or a person-name word is never enough on its own. Transcripts / Sunday-show pages /
// opinion never link (R14 b). Every `via` is a pair, so the booth can audit it.
const COMMON = new Set('trump biden harris vance musk putin america american states united china russia ukraine israel texas california'.split(' '));
// person names that head many unrelated stories — never content words, never the shared entity
export const NAME_WORDS = new Set('trump trumps biden harris vance musk putin obama pelosi schumer johnson mcconnell netanyahu zelensky xi'.split(' '));
const STOP = new Set(('anti semi multi ultra about after amid says said over with from this that will senate house bill bills vote votes their what when into '
  + 'than they them were been have has had more most some just only also could would should being which while where there these those '
  + 'congress lawmakers senators senator rushes rush tighten tightens news report reports first last year years week today amid aftermath').split(' '));
const stem = w => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) ? w.slice(0, -1) : w;
// R81: the stems above are for matching only; in a report they are written as words ("inventorie" → "inventory").
export const readableVia = via => String(via || '').replace(/\b[a-z]+ie\b/g, w => (w === 'serie' ? 'series' : /^(movie|cookie|zombie|rookie|selfie|calorie|prairie|genie|die|lie|tie|pie|brownie|hoodie|indie|eerie)$/.test(w) ? w : w.slice(0, -2) + 'y'));
// In a SENTENCE-case headline the capitalised words are names (Lutnick, Nvidia) — entities, not content
// words. A Title Case headline capitalises everything, so there nothing can be told apart and only the
// stop/name lists apply.
function names(title) {
  const ws = String(title || '').match(/[A-Za-z][A-Za-z'’-]{3,}/g) || [];
  const caps = ws.filter(w => /^[A-Z]/.test(w)).length;
  if (!ws.length || caps / ws.length >= 0.6) return new Set();
  return new Set(ws.slice(1).filter(w => /^[A-Z]/.test(w)).map(w => stem(w.toLowerCase().replace(/[’']s$/, ''))));
}
export function contentWords(title) { return memo('cw', title, contentWordsRaw); }
function contentWordsRaw(title) {
  title = linkText(title); // R113
  const nm = names(title);
  return new Set((String(title || '').toLowerCase().replace(/[’']s\b/g, '').match(/[a-z]{4,}/g) || [])
    .map(stem).filter(w => !STOP.has(w) && !NAME_WORDS.has(w) && !nm.has(w)));
}
// event classes — different words for ONE kind of event (a hearing is "testimony", "dodging", "grilled")
const EVENT_CLASS = {};
for (const [cls, ws] of Object.entries({
  hearing: 'hearing testimony testify testifie testified dodging dodge dodged grilled grill grilling questioned questioning confirmation',
  'export-controls': 'export exports control controls restrict restricts restricted restriction restrictions crackdown crackdowns curb curbs', // R53: one event, many words
  veto: 'veto vetoe vetoed', sanctions: 'sanction sanctions', tariffs: 'tariff tariffs', indictment: 'indicted indictment charged arraigned',
  shutdown: 'shutdown', impeachment: 'impeach impeachment impeached', subpoena: 'subpoena subpoenaed', resignation: 'resign resigns resigned resignation',
  strike: 'strike strikes airstrike airstrikes attack attacks attacked', protest: 'protest protests protester protesters', conviction: 'convicted convict convicts conviction guilty sentenced verdict', meeting: 'meet meets meeting meetings', ceasefire: 'ceasefire truce', 'box-office': 'boxoffice',
})) for (const w of ws.split(' ')) EVENT_CLASS[w] = cls;
const eventClasses = t => memo('ev', t, eventClassesRaw);
const eventClassesRaw = t => new Set((String(t || '').toLowerCase().replace(/\bbox office\b/g, 'boxoffice').match(/[a-z]+/g) || []).map(w => EVENT_CLASS[w] || EVENT_CLASS[stem(w)]).filter(Boolean));
import { isSourceMaterial } from '../clustering/entity.js';
import { isEvergreen } from '../evergreen/index.js'; // R41
const OPINION_TITLE = /\b(needs to go|must go|op-ed|opinion|column|editorial|letters?:)\b|[|｜]\s*[A-Z][\p{L}.'’-]+(?:\s+[A-Z][\p{L}.'’-]+){1,3}\s*$/u;
const sideOf = t => memo('side', t, x => isSourceMaterial(x) || OPINION_TITLE.test(String(x || '')));
// R22: generic words never make a pair (live false merges rested on face+action, police+shot, student+
// school, killed+before, star+during, chip+stock, stock+market, name+change …). Plus, per feed, the top 3%
// most frequent content words (document frequency across the current rows) are treated as generic.
export const GENERIC_WORDS = new Set(('face action month police shot killed kill before star during student school stock market '
  + 'hundred annual change name death dead mother former federal launching launch online year arrest arrested charged charge home '
  + 'found woman man people new says amid area city county state officials report people million billion '
  // R29: generic news verbs / nouns — evidence of NOTHING on their own (live: down+wedding, tell+court,
  // exclusive+source, sign+deal). Plural/singular folded by stem().
  + 'down tell tells told court source sources sign signs signed deal deals rail traffic exclusive scoop '
  + 'call calls back backs make makes take takes give gives show shows plan plans move moves rise rises fall falls '
  + 'drop drops hit hits cut cuts push pushes face faces raise raises win wins lose loses lead leads open opens close '
  + 'group company companies brand brands asset assets future futures earning earnings unit units share shares price prices '
  + 'deal record life live video watch look biggest best top most still again first second third world global national local '
  + 'government industry official officials agency head leader leaders member members '
  + 'against within without across toward towards upon over under about around between among during amid despite '
  // R53: adjectives / determiners are never evidence or an entity (live N1: longtime+anchor), and a
  // generic verb never completes a pair (live N2: venezuela+help). ('chip' is no longer generic: the
  // chip-export bill was split into 4 clusters; chip+stock stays blocked by 'stock'.)
  + 'longtime former latest major last big help helps helped helping want wants wanted spark sparks sparked fight fights '
  // R57: 'account' alone is not evidence (live: Trump accounts vs a bank account)
  + 'account accounts '
  // R67: live weak links (winter+threaten, sell+stake, here+think, …+policy, …+china, openai+model, roblox+child)
  + 'here think your policy china sell sells stake stakes winter threaten threatens model models child children say year week report').split(' ').map(stem));
// R57: a pronoun / determiner is NEVER an entity (live: entity:this+word:account).
const PRONOUN_RE = /^(this|that|these|those|here|there|what|who|whom|whose|how|why|when|where|which|it|its|one|ones|they|them|their|we|our|you|your|he|she|his|her|i|my|me)$/;
// R53: a PLACE name is never the linking entity on its own (Venezuela + one verb is not one event).
export const PLACE_RE = /^(venezuela|china|russia|ukraine|iran|israel|gaza|mexico|canada|cuba|india|japan|taiwan|korea|syria|iraq|yemen|lebanon|egypt|turkey|germany|france|britain|england|spain|italy|brazil|argentina|colombia|chile|peru|panama|greenland|texas|florida|california|ohio|georgia|virginia|houston|dallas|austin|chicago|york|london|paris|beijing|moscow|washington|europe|africa|asia|america)$/;
// R29: capitalised COMMON nouns are never an "entity" (live: democrats, brands, assets, futures,
// companies, earnings, stock, units, former …). A token is a proper NAME only if it isn't generic/
// frequent AND it is never written lower-case in either title AND it is capitalised MID-sentence in a
// sentence-case title, or sits inside a ≥2-word capitalised run.
const COMMON_NOUN_ENT = new Set('democrat democrats republican republicans former exclusive christmas congress senate house court police watch scoop video breaking update live analysis opinion new'.split(' '));
function capRuns(title) { return memo('cap', title, capRunsRaw); }
function capRunsRaw(title) { return (linkText(title).match(/\b[A-Z][\w'’.&-]*(?:\s+[A-Z][\w'’.&-]*)+/g) || []).map(r => r.toLowerCase().replace(/[’']s\b/g, '')); }
function isSentenceCase(title) { return memo('sc', title, isSentenceCaseRaw); }
function isSentenceCaseRaw(title) { const ws = String(title || '').match(/[A-Za-z][A-Za-z'’-]{3,}/g) || []; const caps = ws.filter(w => /^[A-Z]/.test(w)).length; return ws.length && caps / ws.length < 0.6; }
const lowerUseOf = memo1(k => { const [e, t] = k.split('\u0000'); return new RegExp(`(^|[^A-Za-z])${e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`).test(t); });
export function properName(ent, a, b, frequent) {
  const e = String(ent || '').toLowerCase(); if (!e || e.length < 3) return false;
  if (COMMON_NOUN_ENT.has(e) || GENERIC_WORDS.has(stem(e)) || (frequent && frequent.has(stem(e)))) return false;
  const lowerUse = t => String(t || '').includes(e) && lowerUseOf(e + '\u0000' + t); // a lower-case use = a common word (R59: memoized)
  if (lowerUse(a) || lowerUse(b)) return false;
  // inside a ≥2-word capitalised run in a SENTENCE-case title (Title Case capitalises everything, so there only KNOWN_NAMES count)
  const inRun = t => isSentenceCase(t) && capRuns(t).some(r => { const ws = r.split(/\s+/); return ws.length >= 2 && ws.includes(e); });
  const midSentence = t => isSentenceCase(t) && String(t || '').split(/\s+/).slice(1).some(w => w.replace(/[^A-Za-z'’-]/g, '').replace(/[’']s$/, '').toLowerCase() === e && /^[A-Z]/.test(w.replace(/^[^A-Za-z]+/, '')));
  return midSentence(a) || midSentence(b) || inRun(a) || inRun(b) || KNOWN_NAMES.has(e);
}
// names known to be names whatever the casing (companies the feed writes in Title Case headlines)
const KNOWN_NAMES = new Set('nvidia openai anthropic lutnick dunesday kerch newsom valli spacex alphabet google microsoft apple amazon meta tesla roblox snapchat shopify maradona hegseth'.split(' '));
// R29 (Valli): a 'Watch:' / look-back / video item about a person links to that person's news event when
// the SAME full name (≥2 capitalised words) is in both titles (24 h window via mergeSameEvent's hours).
const LOOKBACK_RE = /^\s*(watch|video|photos|in photos|look back|from the archives|from our archives|listen|throwback)\b|\ba look back\b|\blook(?:ing)? back at\b|\bin photos\b|\bthrowback\b/i; // R41: archives / listen / throwback too
function sharedFullName(a, b) {
  const ra = capRuns(a).filter(r => r.split(/\s+/).length >= 2); const rb = capRuns(b).join(' | ');
  for (const r of ra) { const ws = r.split(/\s+/); for (let i = 0; i + 1 < ws.length; i++) { const pair = ws[i] + ' ' + ws[i + 1]; if (!GENERIC_WORDS.has(stem(ws[i])) && !GENERIC_WORDS.has(stem(ws[i + 1])) && !/^(a|the|watch|look)$/.test(ws[i]) && rb.includes(pair)) return pair; } }
  return null;
}
// R76: this pre-pass ran the WHOLE merge a second time and then read `.kept` / `.collapsed` off its result — fields
// a merge never returns — so it always answered "no frequent words". The answer is unchanged; the second merge is gone.
export function frequentWordsByEvent() { return new Set(); }
export function frequentWords(rows, { share = 0.03 } = {}) {
  // R53: document frequency per EVENT, not per title. A hot story covered by 30 outlets repeats its own
  // vocabulary (chip, export, control) 30 times — counted per title that made the story's words
  // "generic" and split it into 7 clusters. Rows that share ≥2 other content words with an earlier row
  // carrying the word are the SAME context and count once.
  const df = new Map(); const ctx = new Map(); // word → [context word-sets]
  for (const r of rows || []) {
    const ws = contentWords(r && r.title);
    for (const w of ws) {
      const others = [...ws].filter(x => x !== w);
      const list = ctx.get(w) || []; ctx.set(w, list);
      if (list.some(c => others.filter(x => c.has(x)).length >= 2)) continue;
      list.push(new Set(others)); df.set(w, (df.get(w) || 0) + 1);
    }
  }
  const ranked = [...df.entries()].filter(([, n]) => n > 1).sort((x, y) => y[1] - x[1]);
  return new Set(ranked.slice(0, Math.ceil(ranked.length * share)).map(([w]) => w));
}
const SPORTS_LANE = c => String(c || '').toLowerCase() === 'sports';
const SOFT_LANE = c => /^(popculture|comedy|entertainment|lifestyle|music|culture)$/i.test(String(c || ''));
const BIZ_LANE = c => /^(business|finance|bloom|tech)$/i.test(String(c || ''));
const laneOfCat = c => SPORTS_LANE(c) ? 'sports' : SOFT_LANE(c) ? 'soft' : BIZ_LANE(c) ? 'business' : 'news';
const HUB_RE = /^(ap|ap news|associated press|reuters|google news)\b/i;
// R35: demonyms and capitalised common nouns are never link evidence (americans+season, ukrainian+strike,
// entity:power, entity:americans). Subject names = capitalised tokens that are neither (sentence case: any
// position; Title Case can't tell names apart, so none) — plus tokens with internal caps/& (AT&T, OpenAI).
export const DEMONYM_RE = /^(american|americans|ukrainian|ukrainians|russian|russians|chinese|israeli|israelis|palestinian|palestinians|british|briton|britons|european|europeans|iranian|iranians|indian|indians|mexican|mexicans|canadian|canadians|german|germans|french|japanese|korean|koreans|saudi|saudis|syrian|syrians|venezuelan|venezuelans|cuban|cubans|turkish|african|africans|asian|asians|latino|latinos|arab|arabs|kurdish|afghan|afghans|polish|italian|italians|spanish|greek|swiss|dutch|irish|scottish|welsh|australian|australians)$/;
// R164: ONE TARIFF, ONE STORY. Who, which way, against which country and on which goods: "hikes Canada auto tariffs", "raises tariffs on
// Canadian cars and auto parts" say the same. `key` joins (only a rise that is stated, never one that is weighed); beside
// such a headline, one that names another country, other goods or another government is another story whatever words they share.
export const TARIFFS = true;
const GOODS = 'auto=cars?|autos?|automobiles?|vehicles?|evs;truck=trucks?;metal=steel|alumini?um;copper=copper;wood=lumber|timber|wood;dairy=dairy|milk|cheese;fuel=oil|gas|energy|electricity;chip=chips?|semiconductors?;drug=drugs?|pharma\\w*;farm=beef|wheat|farm|food;film=movies|films'.split(';').map(x => [x.split('=')[0], new RegExp(`\\b(?:${x.split('=')[1]})\\b`)]);
const landsOf = s => (s.match(/[a-z]+/g) || []).filter(w => w === 'eu' || PLACE_RE.test(w.replace(/(?:i?an|ese)$/, '')) || PLACE_RE.test(w) || DEMONYM_RE.test(w)).map(w => (/^(?:eu|ger|fr|ital|spa|dut|iri|pol|gre)/.test(w) ? 'euro' : w.slice(0, 4))).filter(w => !/amer|wash/.test(w)), goodsOf = s => GOODS.filter(([, r]) => r.test(s)).map(g => g[0]), OURS = /\b(?:trump|us|white house|washington|americans?)\b/;
export const tariffOf = memo1(t => {
  if (!TARIFFS || !/tariff|\bduties\b/i.test(t)) return null; const all = t.toLowerCase().replace(/u\.\s?s\.?(?![a-z])/g, 'us'), s = all.split(/[,;:–—]\s|\s(?:as|after|amid|while|despite|over)\s/).find(x => /tariff|duties/.test(x)) || '';
  const m = /\b(?:(rais|hik|boost|increas|lift)|(?:impos|slap|hit|put|plac|announc|cut|lower|eas|end|paus|delay|drop|scrap))(?:e|es|s|ed|ting|ing)?\b/.exec(s), pre = m ? s.slice(0, m.index) : s, post = m ? s.slice(m.index) : s, rest = all.slice(all.indexOf(post));
  const by = landsOf(pre), who = OURS.test(pre) ? by.length ? '' : 'us' : m && by.length === 1 ? by[0] : '', at = landsOf(post).filter(x => x !== who), on = goodsOf(post);
  const told = m && m[1] && all.startsWith(s) && !/\b(?:could|may|might|would|if|why|how|not|threat\w*|weigh\w*|consider\w*|mull\w*|vows?|wants?|urge\w*|plans?)\b/.test(pre);
  return { who: who ? [who] : [], at: landsOf(rest), on: goodsOf(rest), key: told && who && at.length && on.length ? `${who}>${[...new Set(at)].sort()}:${on}` : null };
});
// R178: ONE STORY IS ONE STORY, AND ONLY THEN. The same act, the same places and the same number of dead on the same occasion is one story however
// it is worded ("Russian attacks kill six in Ukraine during new year ceasefire"). Every name in the headline is part of the key.
export const SAME_TOLL = true, OTHER_STAR = true;
const NUMBERS = 'one two three four five six seven eight nine ten eleven twelve'.split(' '), COUNT = `(\\d+|${NUMBERS.join('|')})`, FOLK = '(?: (?:more )?(?:people|civilians|soldiers|children|men|women))?';
const TOLL = new RegExp(`\\bkill(?:s|ed|ing)? (?:at least )?${COUNT}\\b(?! (?:hurt|injured))|\\b${COUNT}${FOLK} (?:are |were )?(?:killed|dead|die|died)\\b`);
const ACTS = [['war', /\b(?:attacks?|strikes?|shell\w*|drones?|missiles?|bomb\w*|ceasefire|truce)\b/], ['shooting', /\b(?:shooting|shot|gunm[ae]n|gunfire)\b/], ['crash', /\bcrash\w*\b/], ['fire', /\b(?:fire|blaze)\b/]];
const OCCASION = /\b(?:ceasefire|truce|new year|christmas|thanksgiving|easter|parade|festival|wedding|funeral|concert|rally)\b/g, SEAT = { kyiv: 'ukraine', kiev: 'ukraine', moscow: 'russia', jerusalem: 'israel', tehran: 'iran', beijing: 'china' };
const tollKey = memo1(t => { const s = t.toLowerCase().replace(/nye\b/g, 'new year'), m = SAME_TOLL && TOLL.exec(s); if (!m) return null;
  const act = ACTS.find(x => x[1].test(s)), when = [...new Set(s.match(OCCASION))].map(w => (w === 'truce' ? 'ceasefire' : w)).sort(), at = [...new Set([...entityTokens(linkText(t))].map(w => SEAT[w] || (DEMONYM_RE.test(w) ? w.replace(/n$/, '') : w)))].sort();
  return act && when.length && at.length ? `${NUMBERS.indexOf(m[1] || m[2]) + 1 || m[1] || m[2]} dead:${act[0]}:${when}:${at}` : null; });
// … and the same show, holiday or format is not the same story when the main person is another one ("X Announces New Album", "Y Announces New Album").
const FORMAT = /^(?:official|rated$|very$|free|stream|minute|thriller|announc|album|single|song|track|tour|date|special|perform|season|series|episode|trailer|teaser|film|movie|releas|shar|reveal|unveil|music|host|return|upcoming|debut|final|before|ahead|next|eve$|nye$|party|night|have$|coverage|christmas|thanksgiving|halloween|(?:for|the|and|with|from|his|her|january|february|march|april|may|june|july|august|september|october|november|december)$)/, plain = w => FORMAT.test(w) || STOP.has(w) || GENERIC_WORDS.has(stem(w)); // the words no pair may rest on, and those of a show
const wordsIn = t => new Set((t.toLowerCase().replace(/[’']s\b/g, '').match(/[a-z0-9]{3,}/g) || [])), HOLIDAY = /\bnye\b|\b(?:new year|christmas|thanksgiving|halloween)/i, SHOWN = /(?:^|[\s(])['‘"“]([A-Z].{2,40}?)['’"”](?=$|[\s,.:;!?)])/g;
const starOf = memo1(t => { const m = /^([A-Z][\w.’'-]+)(?: (?:(?:de|del|von|van|la) )?([A-Z][\w.’'-]+))?/.exec(t); if (!m) return null;
  const head = [...wordsIn(`${m[1]} ${m[2] || ''}`)].filter(w => !plain(w)); return { head, two: /^[A-Z][a-z]+ [A-Z][a-z]+ [A-Z]?[a-z]+(?:s|ed)\b/.test(t), words: wordsIn(t), day: HOLIDAY.test(t), shown: new Set([...t.matchAll(SHOWN)].flatMap(x => [...wordsIn(x[1])])) }; });
export const starApart = (a, b) => { if (!OTHER_STAR) return false; const x = starOf(a), y = x && starOf(b); if (!y || !x.head.length || !y.head.length || x.head.some(w => y.head.includes(w))) return false;
  const inY = x.head.filter(w => y.words.has(w)).length, inX = y.head.filter(w => x.words.has(w)).length, none = !inY && !inX; if (!none && !(x.day && y.day && inY === x.head.length && inX === y.head.length)) return false;
  for (const w of x.words) if (y.words.has(w) && !plain(w) && (none ? !(x.two && y.two && x.shown.has(w) && y.shown.has(w)) : !x.head.includes(w) && !y.head.includes(w))) return false;
  return true; };
// R181: two storms in two countries are two stories, whatever words they share ("storm", "rain", "travel"), unless they carry one name.
// North America is one place to a storm.
export const TWO_STORMS = true;
const AMERICA = /\b(?:u\.s\.|us|texas|florida|california|ohio|georgia|virginia|houston|dallas|austin|chicago|york|canad\w+|mexic\w+)(?!\w)/g, FAR = /\b(?:indonesia|philippines|pakistan|australia|new zealand|vietnam|ireland)/g;
const stormAt = memo1(t => { const s = t.toLowerCase(); if (!isStorm(t) && !/hurricane|typhoon|cyclone/.test(s)) return null; const at = [...landsOf(s.replace(AMERICA, ' ').replace(/\b(?:uk|england|london|scotland|wales)\b/g, 'britain').replace(/\bparis\b/g, 'france')), ...(s.match(FAR) || [])]; if (s.match(AMERICA) || areasIn(t).length) at.push('us');
  return at.length ? { at, name: (/(?:torm|cane|hoon|clone) ([A-Z]\w+)/.exec(t) || [])[1] } : null; });
export const stormApart = (a, b) => { const x = TWO_STORMS && stormAt(a), y = x && stormAt(b); return !!y && !x.at.some(p => y.at.includes(p)) && !(x.name && y.name === x.name); };
// R182: one of them has a second part, and their first parts share no word that says anything: two stories
const told = memo1(t => [...wordsIn(t.replace(/white house/i, ' '))].filter(w => !plain(w)));
const sideApart = (a, b) => { const x = firstPart(a), y = firstPart(b); return (x !== a || y !== b) && !told(x).some(w => told(y).includes(w)); };
// R183: a storm in one state is one story that day; a town's own, and what a storm did to a game, are not
export const ONE_STORY = true;
const stormKey = t => { if (!ONE_STORY) return null; const s = t.split(/ (?:amid|due to|because of|after|as) /i)[0], at = [...new Set(areasIn(s))]; return at.length === 1 && /\b(?:storms?|blizzards?)\b/i.test(s) && isStorm(s) && !t.split(/[^\w.]+/).some((w, i, l) => CITIES.test(w) || CITIES.test(`${w} ${l[i + 1]}`)) && !/\b(?:County|Parish)\b/.test(t) ? `storm:${at}` : null; };
// R180: a company that gave data away by mistake; the same ban in the same country; a bill on the same goods and country about to be law
const factKey = memo1(t => { const g = stormKey(t); if (g) return g; const s = t.toLowerCase(), m = /^(\S+) (?:says it )?['‘“]?(?:mistaken|unintentional|accidental)ly['’”]? (?:sent|shared|exposed|leaked)\b.*?\b(chat|location|password)/.exec(s), at = [...new Set(landsOf(s.replace(/\buk\b/, 'britain')))].sort(), b = /\b(smoking|vaping|phone)[- ]ban\b/.exec(ONE_STORY ? s.replace(/smoke-?free generation/, 'smoking ban') : s), on = /\bbecomes? law\b/.test(s) ? goodsOf(s) : [];
  return m ? m[1] + m[2] : at.length && (b || on.length) ? `${b ? b[1] : on}:${at}` : null; });
export const tariffKey = t => (tariffOf(t) || {}).key || tollKey(t) || factKey(t);
export const tariffApart = (a, b) => { const k = factKey(a); if (k && k === factKey(b)) return false; const x = tariffOf(a), y = x && tariffOf(b); return stormApart(a, b) || sideApart(a, b) || starApart(a, b) || !!y && !!(x.key || y.key) && ['who', 'at', 'on'].some(k => x[k].length && y[k].length && !x[k].some(v => y[k].includes(v))); };
const COMMON_ENTITY = new Set('power project energy grid service customer firm access high clean data market trade tariff season holiday strike city state plan deal report rule rules sector industry company group people world nation country region'.split(' ').map(stem));
function subjectNames(title) { return memo('subj', title, subjectNamesRaw); }
function subjectNamesRaw(title) {
  const t = linkText(title);
  const toks = t.match(/[A-Za-z][\w&'’.-]*/g) || [];
  const words = toks.filter(w => /[A-Za-z]{3,}/.test(w));
  const caps = words.filter(w => /^[A-Z]/.test(w)).length;
  const titleCase = words.length && caps / words.length >= 0.6;
  const out = new Set();
  toks.forEach((w, i) => {
    const bare = w.replace(/[’']s$/, '').replace(/[.,:;!?]+$/, '');
    const lw = bare.toLowerCase();
    const special = /[a-z][A-Z]|&/.test(bare) || /^[A-Z]{2,}[a-z]*$/.test(bare) && bare.length >= 3; // OpenAI, AT&T, HFD, NYC
    if (!/^[A-Z]/.test(bare)) return;
    if (titleCase && !special) return;
    if (lw.length < 3 || /^(u\.?s|uk|u\.k|eu|ai|us)\.?$/.test(lw)) return;
    if (DEMONYM_RE.test(lw) || COMMON.has(lw) || NAME_WORDS.has(lw) || COMMON_NOUN_ENT.has(lw) || GENERIC_WORDS.has(stem(lw)) || COMMON_ENTITY.has(stem(lw))) return;
    if (/^(watch|listen|exclusive|scoop|breaking|update|live|opinion|analysis|says|the|a|an|how|why|what|when|who|is|are|it|in|on|at|up|to|for|and|but|this|that|these|those|top|new|more|after|before|table|from|making|severe)$/.test(lw)) return;
    if (i === 0 && !special && /^(he|she|they|we|you|i)$/.test(lw)) return;
    out.add(lw);
  });
  return out;
}
// R67 (c): an identical quoted phrase of ≥4 words in both titles is one event ("Get your a** up here").
export const NOT_A_NAME = /\b(white house|new york|new jersey|united states|united kingdom|wall street|prime minister|middle east|south korea|north korea|los angeles|san francisco|trump|biden|vance|musk|putin|christmas|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/;
const RELATION_WORDS = new Set(['model', 'child'].map(stem));
const quotesOf = t => memo('q', t, quotesRaw);
function quotesRaw(title) {
  const t = String(title || '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  const out = new Set();
  for (const re of [/"([^"]+)"/g, /(?:^|[\s(:])'(.+?)'(?=$|[\s.,;:!?)])/g]) for (const m of t.matchAll(re)) {
    const ws = m[1].toLowerCase().replace(/[^a-z0-9* ]+/g, '').trim().split(/\s+/);
    if (ws.length >= 4) out.add(ws.join(' '));
  }
  return out;
}
// R67 (d): the same CANONICAL EVENT KEY. One registry line per event that outlets describe in different
// words; every pattern must match. (Was `topic:<class>+word:<any word>`, which linked on "policy"/"china".)
const EVENT_KEYS = [
  { id: 'chip-export-bill', all: [/\b(chips?|semiconductors?|nvidia|a\.?i\.?|export[- ]controls?)(?!\w)/i, /\b(congress|senate|house|lawmakers|bill|legislation)\b/i, /\b(exports?|crackdown|curbs?|restrict\w*)\b|\bkeep\b.*\bout of\b/i, /\b(pass\w*|approv\w*|targets?|tighten\w*|sends?|clears?|crackdown)\b/i] },
  { id: 'cdc-measles-plan', all: [/\bCDC\b/, /\bmeasles\b/i, /\b(plans?|strategy|roadmap|elimination)\b/i] },
];
const eventKeyOf = t => memo('ek', t, x => (EVENT_KEYS.find(k => k.all.every(re => re.test(String(x || '')))) || {}).id || null);
// R76: everything linkVia reads about ONE title, computed once (it used to build 12 sets per pair).
const NONE = new Set();
const plainWord = w => !GENERIC_WORDS.has(w) && !DEMONYM_RE.test(w) && !COMMON_ENTITY.has(w);
const factsOf = memo1(t => {
  const words = contentWords(t), subj = subjectNames(t);
  return { t, look: LOOKBACK_RE.test(t), quotes: quotesOf(t), side: sideOf(t), key: eventKeyOf(t) || tariffKey(t), words, list: [...words], subj, subjL: [...subj],
    ents: new Set([...entityTokens(t)].filter(e => e.length >= 4 && !COMMON.has(e) && !NAME_WORDS.has(e))),
    plain: new Set([...words].filter(plainWord)), events: eventClasses(t), runs: capRuns(t).length > 0 };
});
const linksOf = new WeakMap();
function linkSet(members) { if (!members) return NONE; let s = linksOf.get(members); if (!s) linksOf.set(members, s = new Set(members.map(m => m && m.link).filter(Boolean))); return s; }
const meets = (a, b) => { if (a.size > b.size) { const t = a; a = b; b = t; } for (const x of a) if (b.has(x)) return true; return false; };
export function linkVia(a, b, { frequent = null, related = false } = {}) {
  if (isRoundup(a) || isRoundup(b)) return null;
  if (meets(linkSet(a.members), linkSet(b.members))) return { entity: null, via: 'url:same+member' };
  const A = factsOf(String(a.title || '')), B = factsOf(String(b.title || ''));
  if (A.look !== B.look) {
    const nm = sharedFullName(a.title, b.title) || sharedFullName(b.title, a.title);
    if (nm) return { entity: nm, via: `person:${nm.replace(/\s+/g, '-')}+lookback` };
  }
  if (A.quotes.size) for (const q of B.quotes) if (A.quotes.has(q)) return { entity: null, via: `quote:${q.replace(/\s+/g, '-').slice(0, 40)}` };
  if (A.side || B.side || tariffApart(A.t, B.t)) return null;
  if (A.key && A.key === B.key) return { entity: null, via: `key:event+${A.key}` };
  // R22 (c): no cross-lane link (sports / news / business / culture) unless a hub/wire source bridges them
  if (a.cat && b.cat && laneOfCat(a.cat) !== laneOfCat(b.cat) && !HUB_RE.test(String(a.source || '')) && !HUB_RE.test(String(b.source || ''))) return null;
  let ent0 = null; for (const e of A.ents) if (B.ents.has(e) && properName(e, a.title, b.title, frequent)) { ent0 = e; break; } // R29: a real proper name only
  const ent = ent0 && !DEMONYM_RE.test(ent0) && !COMMON_ENTITY.has(stem(ent0)) && !PLACE_RE.test(ent0) && !PRONOUN_RE.test(ent0) && !GENERIC_WORDS.has(stem(ent0)) ? ent0 : null; // R35: demonyms / common nouns are never the entity; R53: nor a place or an adjective
  // R35 (a): DIFFERENT SUBJECTS — both titles name someone/something specific and share none of it
  // (Coinbase vs AT&T breaches; NYC hospital vs HFD apartment fire; Spain's DGT vs Duke/CMU) → not one event.
  if (!ent && A.subj.size && B.subj.size && !meets(A.subj, B.subj)) return null;
  const rare = w => !GENERIC_WORDS.has(w) && !(frequent && frequent.has(w));
  const ng = w => A.plain.has(w) && !(frequent && frequent.has(w));
  const sharedAll = A.list.filter(w => B.words.has(w) && !DEMONYM_RE.test(w));
  const sharedNG = sharedAll.filter(ng);
  const count = P => { if (!frequent || !frequent.size) return P.size; let n = 0; for (const w of P) if (!frequent.has(w)) n++; return n; };
  const ratio = sharedNG.length / Math.max(1, Math.min(count(A.plain), count(B.plain)));
  // R35 (b): words alone link on REAL shared evidence — ≥3 shared content stems incl. ≥2 distinctive, or
  // 2 distinctive stems that make up ≥half of the shorter title's distinctive words. Two common words
  // shared by two different stories (firms+access, vows+against, crude+high, clean+energy) are not enough.
  if (sharedNG.length >= 2 && sharedAll.length >= 3) return { entity: ent, via: `words:${sharedNG.slice(0, 3).join('+')}` };
  if (sharedNG.length >= 2 && ratio >= 0.5) return { entity: ent, via: `words:${sharedNG[0]}+${sharedNG[1]}` };
  if (ent && sharedNG.length >= 2) return { entity: ent, via: `words:${sharedNG.slice(0, 2).join('+')}+entity:${ent}` }; // R67 (b): two real words AND a name
  if (sharedNG.length && A.runs && B.runs) { const nm = sharedFullName(a.title, b.title); // R67 (b): a full name (≥2 words) + a real word
    const w = nm && !NOT_A_NAME.test(nm) && sharedNG.find(x => !nm.split(' ').map(stem).includes(x)); if (w) return { entity: nm, via: `words:${nm.replace(/\s+/g, '-')}+${w}` }; }
  if (ent) for (const c of A.events) if (B.events.has(c)) return { entity: ent, via: `entity:${ent}+event:${c}` };
  // R67: one shared entity + one shared WORD is a relation, not an event (→ the thread layer's "+N related").
  // `model` / `child` are too generic to MERGE on, but beside a shared company name they do mark a related
  // angle (OpenAI models; the two Roblox child-safety suits). A head of state relates to everything → never.
  if (related && ent && !NOT_A_NAME.test(ent)) { const w2 = A.list.find(w => B.words.has(w) && w !== stem(ent) && w !== ent && (rare(w) || RELATION_WORDS.has(w))); if (w2) return { entity: ent, via: `entity:${ent}+word:${w2}`, related: true }; }
  return null;
}
export function mergeSameEvent(rowsIn, opts) { return drain(mergeSameEventGen(rowsIn, opts)); }
export function* mergeSameEventGen(rowsIn, { hours = 6, frequent: freqIn = null } = {}) {
  // R41: news rows first (stable), so a group's LEAD is never an archive / look-back piece
  const rows = [...(rowsIn || [])].filter(r => !isEvergreen(r && r.title)).concat((rowsIn || []).filter(r => isEvergreen(r && r.title)));
  const n = rows.length;
  const ts = rows.map(r => new Date(r.pubDate).getTime());
  const parent = rows.map((_, i) => i);
  const links = []; // R7: every merge edge, for the booth's mergedEvents[] audit
  const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  // R22 (b): NO transitive chaining. Rows are taken in order (the first of a group is its LEAD); a row
  // joins a group only if it links to the group's lead or to ≥2 of its members.
  const frequent = freqIn;
  // R68: a pair can only link if it shares a word, a name, a member link, a quote or an event key — so only
  // those pairs are ever checked. R76: posting lists instead of a set per row, and only the GROUPS that hold such
  // a row are visited (every group × every member was the long step). Same result as the full O(n²) scan.
  phase('merge-index'); const IX = new Map(), KEYS = new Array(n), near = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) { const r = rows[i]; if (i % 12 === 11) yield;
    const t = String(r.title || ''), f = factsOf(t);
    const ks = new Set([...f.words, ...[...entityTokens(t)].map(e => 'e' + e), ...capRuns(t).flatMap(x => x.split(/\s+/).map(w => 'c' + w)), ...[...f.quotes].map(q => 'q' + q), ...linkSet(r.members)]);
    if (f.key) ks.add('k' + f.key);
    KEYS[i] = [...ks].map(k => { let l = IX.get(k); if (!l) IX.set(k, l = []); l.push(i); return l; });
  }
  const pair = new Map(); // each pair is judged once, in the order it first came up
  let work = 0;
  const lk = (i, j) => { const k = i < j ? i * n + j : j * n + i; let v = pair.get(k); if (v === undefined) { work += 12; const within = !(Number.isFinite(ts[i]) && Number.isFinite(ts[j]) && Math.abs(ts[i] - ts[j]) > hours * 3600e3); pair.set(k, v = within ? linkVia(rows[i], rows[j], { frequent }) : null); } return v; };
  phase('merge-pairs'); const groupsL = [], gOf = new Int32Array(n).fill(-1); // [{lead, members:[idx]}]
  // the groups below `max` that hold a row sharing something with row i (marked in `near`), first group first
  const groupsNear = (i, max) => { const s = new Set(); for (const l of KEYS[i]) { work += l.length; for (const j of l) if (j !== i && near[j] !== i) { near[j] = i; const g = gOf[j]; if (g >= 0 && g < max) s.add(g); } } return [...s].sort((x, y) => x - y); };
  const LIMIT = 1200;
  for (let i = 0; i < n; i++) {
    if (work > LIMIT) { work = 0; yield; }
    let joined = -1;
    for (const gi of groupsNear(i, groupsL.length)) {
      const g = groupsL[gi]; const hits = [];
      const viaLead = near[g.lead] === i && lk(g.lead, i);
      for (const m of g.members) if (near[m] === i && lk(m, i)) hits.push(m);
      if (work > LIMIT) { work = 0; yield; }
      if (viaLead || hits.length >= 2) { joined = gi; for (const m of hits) { const l = lk(m, i); links.push({ i: m, j: i, entity: l.entity, via: l.via }); } break; }
    }
    if (joined >= 0) { groupsL[joined].members.push(i); parent[i] = groupsL[joined].lead; gOf[i] = joined; } else { gOf[i] = groupsL.length; groupsL.push({ lead: i, members: [i] }); }
  }
  // R53: second pass, order-independent — a later group whose lead links to an earlier group's lead or to
  // ≥2 of its (now complete) members is the same event (live: "US House unanimously passes export-control
  // bill…" linked 4 of the 6 chip-export rows but not the lead, and became a 2nd cluster). Same ≥2 rule.
  near.fill(-1);
  for (let gi = groupsL.length - 1; gi > 0; gi--) {
    const g = groupsL[gi]; if (work > LIMIT) { work = 0; yield; }
    for (const hi of groupsNear(g.lead, gi)) {
      const h = groupsL[hi]; const hits = [];
      for (const m of h.members) if (near[m] === g.lead && lk(m, g.lead)) hits.push(m);
      if (work > LIMIT) { work = 0; yield; }
      if ((near[h.lead] === g.lead && lk(h.lead, g.lead)) || hits.length >= 2) {
        for (const m of hits) { const l = lk(m, g.lead); links.push({ i: m, j: g.lead, entity: l.entity, via: l.via + '+pass2' }); }
        for (const m of g.members) { h.members.push(m); parent[m] = h.lead; gOf[m] = hi; }
        g.members = []; break;
      }
    }
  }
  yield; const groups = new Map(), byG = new Map();
  rows.forEach((r, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); });
  for (const l of links) { const g = find(l.i); if (!byG.has(g)) byG.set(g, []); byG.get(g).push({ a: (rows[l.i].title || '').slice(0, 90), b: (rows[l.j].title || '').slice(0, 90), entity: l.entity, via: l.via }); }
  return [...groups].map(([g, rs]) => ({ keys: rs.map(r => r.key), rows: rs, members: rs.flatMap(r => r.members || []), links: byG.get(g) || [] }));
}

// R14 (c): after clustering, two RENDERED rows (Top Stories / Top Headlines) that share ≥3 content
// words or ≥1 identical member URL are one story — keep the first (higher-ranked), drop the rest.
// `membersOf(row)` returns the row's member items (links). Returns { kept, collapsed:[{kept,dropped,via}] }.
export function collapseRendered(rows, { membersOf = r => r._members || r._clusterMembers || [r] } = {}) {
  const kept = [], collapsed = [];
  for (const r of rows || []) {
    const w = contentWords(r && r.title); const urls = new Set(membersOf(r).map(m => m && m.link).filter(Boolean));
    const dup = kept.find(k => { const kw = contentWords(k.title); let n = 0; for (const x of w) if (kw.has(x)) n++; return n >= 3 && !stormApart(k.title, r.title) || membersOf(k).some(m => m && m.link && urls.has(m.link)); });
    if (dup) collapsed.push({ kept: String(dup.title || '').slice(0, 80), dropped: String(r.title || '').slice(0, 80) }); else kept.push(r);
  }
  return { kept, collapsed };
}
