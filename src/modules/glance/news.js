// R169: is this headline the day's news? One rule for Today, "What's happening" and the full page. Written in general words, no names.
//   'never'  it is a review, an episode, an outlook, a list, background, or only what somebody said
//   'maybe'  its main point has not happened yet, or it only says how things are; it stands only where nothing has happened
//   'news'   it says that something happened
//   null     it says nothing of the kind: no row. An empty row says "Quiet today".
// Pure, no request. The words of briefing/check.js are not changed: what is missing there is added here only.
import { hasVerb } from '../briefing/check.js';
import { filler } from '../importance/roundup.js';
import { EVENT_RE } from '../importance/formats.js';
import { memo1 } from '../clustering/memo.js';

export const NEWS_ONLY = true;
const re = (...x) => new RegExp(x.join('|'), 'i');
const NEVER = [
  ['episode', re('^(?:essentials?|episodes?|bonus|masterclass|ama|ask me anything|q ?& ?a|in conversation|interview|guest)\\b[^:]{0,30}:', '\\b(?:toolkit|toolbox|protocols?|routines?|playbook|cheat sheet|masterclass|deep dive|explainer|primer)\\b(?: (?:for|to|on|of|into)\\b|\\s*$)', '\\bfor (?:better|improved|optimal|peak|healthy|longer) [a-z]+(?: [a-z]+)?\\s*$', '^(?:optimi[sz]e|master|boost|improve|build|unlock|fix|reset|transform) (?:your|the)\\b')],
  ['outlook', re('\\boutlook (?:for|in) (?:20\\d\\d|the (?:new|coming|next) year)\\s*:', '\\b(?:themes|trends|stocks|things|sectors|names|charts|stories|people|players|teams|questions|shows|movies|films|books) (?:to|we[’\']re|worth) (?:watch|know|follow|watching|expect|buy|own|see|read|try|stream)', '\\b(?:looking|look) ahead\\b', '\\bwhat[’\']s (?:next|ahead|in store)\\b', '\\b(?:forecasts?|predictions?|hopes|wishes|resolutions?) for (?:20\\d\\d|the new year)\\b', '\\bwill make a winner\\b', '\\b(?:winner|millionaire|fortune) by 20\\d\\d\\b')],
  ['offer', re('\\b\\d+(?:%| percent) off\\b', '\\b(?:on sale|deal of the day|lowest price|promo|coupon|bonus code)\\b')],
  ['page', re('\\b(?:schedule|scores|bracket|standings|rankings|depth chart|fan chat|live tracking|wish ?list|playlist|mailbag|tv channels?)\\b\\s*(?:[:,?]|for today\\b)', '\\bwhere to (?:watch|stream|buy|eat)\\b', '^in memoriam\\b', '^an? (?:update|inside look|closer look)\\b')],
  ['money tip', re('^\\$[\\d,]+ in\\b', '\\b(?:\\d+|this|these) [\\w ]{0,24}stocks?\\b.{0,20}\\b(?:that|to|is|are|i[’\'])\\b', '^(?:if|should) (?:a|an|the|you|your)\\b', '\\bmy top (?:play|pick)\\b')],
  ['list', re('\\b(?:top|best|favorite) (?:[\\w-]+ ){1,4}of 20\\d\\d\\b', '\\((?:podcast|video)\\)\\s*$', '\\b(?:running|updated|complete|definitive|master) list\\b', '^(?:the )?\\d+ (?:top|best)\\b', '[:,] how to\\b', '^(?:the )?\\d+ (?:[\\w-]+ ){0,4}(?:that|who|you|we|to|from|for)\\b', '\\b(?:round-?up|linkfest|open thread|week in|month in|year in)\\b(?!.{0,20}\\b(?:jail|prison))', '^(?:the )?(?:week|month|year|decade|best|worst|top|biggest|greatest) (?:in|of)\\b')],
  ['feature', re('\\bturn(?:s|ed|ing)? .{3,60} into an? (?:\\w+ ){0,3}(?:game|art|business|hobby|career|home|toy|book|show|movie|film|brand|passion|side hustle)\\b', '^(?:a|an|the|my|our|one) (?:love letter|tribute|guide|tour|brief|closer|history|visit|walk|day|night|week|year)\\b', '\\b(?:quiet|secret|hidden|untold|surprising|strange|curious|long|enduring) (?:rise|life|lives|story|history|world|power|appeal|cost|joy)s? of\\b', '\\bthe (?:art|science|future|state|power|magic|joy|beauty|problem|trouble) (?:of|with)\\b')],
  ['background', re('\\b(?:next|last|new|final) (?:\\w+ )?frontiers?\\b', '\\bremains? one of\\b', '\\bis (?:one of the|home to)\\b', '\\bby the numbers\\b', '\\b(?:at|in) a glance\\b', '^(?:understanding|inside|behind|beyond|rethinking|exploring|unpacking|decoding)\\b', '\\bexplained\\b', '^analysis\\b', ' [-|–—:] analysis\\s*$')],
];
// Somebody's words and nothing else: the quote is most of the headline, or a show-business name "slams" something in quotation marks.
const QUOTE = /["“]([^"”]{12,})["”]/, SAYS = /\b(?:slams?|slammed|blasts?|blasted|rips?|ripped|roasts?|roasted|shades?|trolls?|claps? back|calls? out|called out|mocks?|mocked|gushes|raves?|opens? up|gets? (?:candid|real|emotional)|weighs? in|hits? back|fires? back|reacts?|jokes?|joked|teases?|admits?|reveals? (?:why|how|what)|reflects?|recalls|remembers|speaks? out)\b/i;
const onlySaid = (t, cat) => { const q = QUOTE.exec(t), rest = q ? t.replace(q[0], ' ') : t, n = x => x.split(/\s+/).filter(w => /\w/.test(w)).length;
  const talk = /^(?:popculture|comedy|sports)$/.test(cat) && !HARD.test(rest); return q ? n(q[1]) * (talk ? 3 : 2) > n(t) || SAYS.test(rest) : talk && SAYS.test(t); };
const HARD = /\b(?:announces?|announced|releases?|released|charged|arrest\w*|sues?|sued|dies|died|dead|killed|divorc\w*|fired|resigns?|quits?|cancel\w*|lawsuit|sentenced|jailed|beats?|wins?|defeats?|signs?|injur\w*|suspended|traded|fined)\b/i;

// What the Briefing's own list of verbs does not know, in the forms a headline uses.
const STEMS = 'acknowledg|apologi[sz]|conced|declin|delet|disabl|authori[sz]|disclos|diagnos|captur|decod|measur|trac|overturn|upload|uncover|discover|open|ship|cheer|thump|recover|deliver|detect|audit|leak|patch|hack|breach|detain|deport|jail|plead|testif|restor|plummet|skyrocket|surpass|exceed|near|notch|shatter|eclips|inch|edg|slump|swell|shrink|outpac|quit|exit|depart|retir|install|ratif|repeal|debut|divorc|honou?r|induct|advanc|qualif|clinch|silenc|outscor|trounc|dominat|rall|scor|throw|identif|link|map|pinpoint|revers|trigger|lash|batter|pummel|pound|soak|strand|flatten|engulf|burn|damag|topple|derail|erupt|rattl|shak|rock|inject|protect|prevent|worsen|heal|spik|rescind|revok|waiv|downgrad|upgrad|reinstat|revis|clos|evict|extradit|summon|assassinat|kidnap|abduct|stab|ambush|shell|bomb|intercept|occup|besieg|liberat|mobili[sz]|divert|rerout|complet|plot|snarl|brac|encourag|urg|lament|renew|conquer|cross|strain|signal|detail|publish|deepen|widen|commemorat|mark|unlock|crack|solv|develop|engineer|creat|reduc|slash|curb|regulat|penali[sz]|probe|subpoena|recus|endors|nominat|unseat|concur|ti';
const MORE = new RegExp(`\\S (?:${STEMS})(?:e?s|ies|ed|ied)\\b(?!\\s*$)|\\b[\\w’']+(?:s|people|men|women|police) (?:${STEMS})e?y?\\b|\\b(?:sank|sunk|shook|shrank|sworn|swore|threw|blew|broke|shut|split)\\b|\\bcoming (?:to|back)\\b`, 'i');
// "Shell to Exit …", "Access to Buy …": the Briefing's list reads this form in small letters only
const WILL = /^[^:]{2,60}? to ([A-Z][a-z]+)\b/, plans = t => { const m = WILL.exec(t); return !!m && (hasVerb(`x ${m[1]}`) || MORE.test(`x ${m[1]}s y`)); };
const COULD = /\b(?:could|may|might|eyes|weighs?|weighing|considers?|considering|mulls?|mulling|ponders?|contemplates?|rumou?rs?|rumou?red|reportedly|set to|expected to|likely|poised to|hopes? to|looks? to|aims? to|plans? to|in talks|probably|almost certainly|(?<=n't |not )rul(?:e|ing) out)\b/i;
// "Oil posts its biggest gain in 5 years as Trump weighs strikes": the first part is the point. "As Trump weighs strikes, oil jumps": the last.
const SIDE = /\s+(?:as|while|amid|after|before|despite|ahead of|even as|with)\s+.*$/i, FIRST = /^(?:as|while|amid|after|with|despite) [^,]{6,80},\s+/i;
export const mainPart = t => { const x = t.replace(FIRST, ''), m = x.replace(SIDE, ''); return m.trim().split(/\s+/).length > 2 ? m : x; };
// "for Improved Physical Health" and "themes to watch" hold a verb but say nothing happened
const bare = t => t.replace(/\b(?:for|of|with|in|the|an?|by|from|your|its|their|and) [a-z]+(?:ed|en)\b(?! (?:by|in|at|after|on|for|to)\b)/gi, ' ').replace(/\bto (?:watch|know|see|read|try|expect|consider|avoid|eat|stream|own|do|be|get|love|remember)\b/gi, ' ');
const IS = /\b(?:is|are|was|were|will|would|can|can't|has|have|had|isn't|aren't|won't)\b/gi; // "… is the canary in the coal mine": a state, not an event
const happened = t => { const x = bare(t).replace(IS, ' '); return hasVerb(x) || EVENT_RE.test(x) || MORE.test(x) || plans(x); };
const ASKS = /^(?:how|why|what|when|where|who|which|inside|meet|the (?:story|rise|fall|case|secret)|a look|one (?:man|woman|family)|from .{3,40} to|here(?:'s| is| are)|this is|i |my |we |our )\b|\b(?:here(?:'s| is| are)|profile|memoir)\b|[:–—] (?:how|why|what|when|where|who)\b|^[A-Z][a-z]+ [A-Z][a-z]+: (?:i|we|you)\b/i;
// an opinion, a question, or how somebody is doing
const VIEW = /\b(?:should(?:n't)?|must|ought to) (?:have|be|not|stop|never|make)\b|^(?:is|are|was|were|do|does|did|can|could|will|would|should|has|have) [^?]*\?|\b(?:is|are) (?:having|looking|feeling|testing the limits|giving .{3,40} (?:makeover|moment))\b|\bexplains? (?:why|how|what)\b|\bbest year ever\b/i;
const judge = memo1(key => { const cat = key.slice(0, key.indexOf('|')), t = key.slice(key.indexOf('|') + 1);
  if (filler(t)) return 'never'; for (const [, r] of NEVER) if (r.test(t)) return 'never'; if (onlySaid(t, cat)) return 'never';
  if (ASKS.test(t) || VIEW.test(t)) return null; const m = mainPart(t); if (COULD.test(m)) return 'maybe'; return happened(m) || happened(t) ? 'news' : hasVerb(bare(t)) ? 'maybe' : null; });
export const newsKind = a => judge(`${(a && a.cat) || ''}|${String((a && a.title) || '').replace(/‘((?:\S+ ){4,}[^‘]*?)’(?!\w)/g, '“$1”').replace(/[‘’]/g, "'").trim()}`);

// A sentence about how a country or a company is, not about what happened
const LASTING = /\bremains? (?:one of|among|home to|a major|a key)\b|\bis (?:one of the|home to|known for|among the (?:world|largest|biggest|most)|considered)\b|\bhas long (?:been|had)\b|\bfor (?:decades|centuries|generations)\b|\b(?:was )?founded in (?:1[6-9]|20)\d\d\b/i;
export const lasting = s => LASTING.test(s);

// R170: is the story about the page's own subject? Only for the pages whose subject can be named; on the others every story is at home.
export const OWN = { bloom: /\b(?:oil|hormuz|tankers?|crude|brent|wti|opec|gas|gasoline|diesel|lng|petroleum|refiner\w*|pipelines?|drill\w*|rigs?|energy|power|electric\w*|grid|ercot|utilit\w+|nuclear|reactors?|solar|wind|batter(?:y|ies)|hydrogen|coal|fuel|uranium|megawatts?|gigawatts?|\d+ ?[mg]w|data cent(?:er|re)s?|barrels?|geothermal|turbines?|offshore|exxon\w*|chevron|shell|bp|aramco|turbines?)\b/i,
  tech: /\b(?:a\.?i\.?|tech\w*|software|hardware|chips?|semiconductors?|robots?\w*|apps?|models?|data|cyber\w*|hack\w*|cloud|internet|online|satellites?|spac\w+|phones?|iphone|android|comput\w+|browser|startups?|openai|anthropic|google|apple|microsoft|nvidia|meta|amazon|tesla|drones?|batter(?:y|ies)|digital|algorithms?|linux|code|video|ev|social media)\b/i,
  health: /\b(?:health\w*|medic\w*|drugs?|diseases?|patients?|hospitals?|doctors?|cancers?|tumou?rs?|vaccin\w*|virus\w*|flu|covid|measles|outbreak|brain|heart|blood|cells?|proteins?|genes?|genetic|therap\w+|diets?|sleep|exercise|fda|cdc|trials?|stud(?:y|ies)|scientists?|researchers?|compounds?|aging|diabetes|alzheimer\w*|pills?|surger\w+|nutrition|vitamins?|treatments?|disorders?|insulin|obesity|kidney|lungs?|liver|bones?|muscles?|infections?|mental|nurses?)\b/i };
// Energy is strict: its feeds carry tariffs and politics too. On the other two a story from the page's own feeds is at home.
export const own = (page, title, cat) => !OWN[page] || OWN[page].test(title) || (page !== 'bloom' && cat === page);

// The first use of a long word list is the slow one: they are read in one at a time, before the first headline, so a tap never waits for all of them
let warm = false;
export function* ready() { if (warm) return; warm = true; for (const r of [...NEVER.map(x => x[1]), SAYS, HARD, MORE, COULD, ASKS, VIEW, EVENT_RE, LASTING, ...Object.values(OWN)]) { yield; r.test('a story of two words'); } yield; hasVerb('a story of two words'); yield; filler('a story of two words'); }
