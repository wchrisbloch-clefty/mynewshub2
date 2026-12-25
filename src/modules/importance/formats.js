// R79 — photo galleries, quizzes, listicles and "Watch:" pages are FORMATS, not news. They may sit in a list;
// they do not lead a page while a real news story is nearly as widely covered. Pure, node-tested.
import { memo1 } from '../clustering/memo.js';
const FORMAT = [
  ['gallery', /^(in (pictures|photos|images)|photos?|pictures|gallery|photo (gallery|essay)|the week in pictures)\s*[:|–—-]|^(in (pictures|photos)|photo gallery)\b|\b(in pictures|in photos|photo gallery|photo essay)\s*$|[:|]\s*(photos|gallery)\s*$|^\d+ (photos|pictures|images)\b/i],
  ['video', /^(watch|video)\s*[:|]|^watch .{0,60}\b(?:in full|full .{0,30}(?:message|speech|address|interview|remarks)|the moment|highlights)\b/i],
  ['quiz', /^(the )?((news|weekly|daily|history|sports|pop culture|holiday) )?quiz\b\s*([:?|]|of the\b|$)|\bquiz of the (week|day|year)\b|\btake (our|the|this)\b.{0,30}\bquiz\b/i],
  ['listicle', /^(the )?(\d+ )?(best(?! (buy|western))|worst|top \d+)\b.{0,60}\b(of|for|to (watch|read|buy|try|see|do|play|stream|visit)|you can)\b|^(the )?\d+ (best|worst|things|ways|moments|times|reasons|books|movies|films|shows|gifts|recipes)\b|\branked\s*$|\branked\s*[:,(]|, ranked\b|^ranking\b/i],
  ['listicle', /^[A-Z][\p{L}.'’-]+(?: [A-Z][\p{L}.'’-]+){0,3}[’']s? (?:(?:top|best|greatest) \d+|\d+ (?:best|greatest|top|most \w+))\b(?!.{0,80}\b(?:resign|quit|fired|killed|die[sd]?|arrested|charged))/u], // R96: "<name>'s top 3 … roles"
];
const LIVE = /^(live )?updates?\s*[:|–—-]?\s*|^live( updates?| blog)?\s*[:|–—-]\s*|\s*[:|–—-]\s*live (updates?|blog)\s*$/gi;
// → 'gallery' | 'video' | 'quiz' | 'listicle' | 'live' | null
export const formatOf = memo1(title => {
  const t = String(title || '').trim(); for (const [k, re] of FORMAT) if (re.test(t)) return k;
  const rest = t.replace(LIVE, '').trim(); if (rest !== t && rest.split(/\s+/).filter(w => w.length > 2).length < 3) return 'live'; // "Live updates: Iran" says nothing happened
  return null;
});
// R109: titles that are not a news story by themselves. 'show' = an issue, episode or product name; 'tip' = a price guess
// about one stock. A real event about a company (earnings, a deal, a lawsuit, an IPO filing) is neither.
const MON = '(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\\.?', re = (...x) => new RegExp(x.join('|'), 'i');
const SHOW = re('[|–—]\\s*[^|]{0,40}\\b\\d{1,2}[./]\\d{1,2}[./](?:20)?\\d\\d\\s*$', `^(?:the )?latest\\b.{0,60}\\bfor ${MON} \\d`, `[|–—]\\s*[^|]{0,40}\\b${MON} \\d{1,2}(?:, 20\\d\\d)?\\s*$`,
  '^\\[(?!(?:breaking|updated?|exclusive|live|watch|video|photos?|opinion|analysis)\\b)[a-z][\\w .&-]{2,24}\\]\\s',
  '^(?:the )?(?:morning|evening|midday|afternoon|nightly|daily|weekly|weekend|friday|sunday) (?:wire|risk report|brief(?:ing)?|edition|rundown|report|newsletter|digest|download|recap|round-?up|bid|show|dispatch|memo|update)\\s*[:|–—]',
  '^out now\\s*:', '\\b(?:end[- ]of[- ]year|annual|special|print|digital|quarterly) supplement\\b', '\\b(?:episode|ep\\.?) #?\\d+\\b', '\\bpodcast\\s*$', '^podcast\\s*[:|–—]');
const STOCK = '(?:stocks?|shares)', TIP_STOCK = re(`\\b${STOCK}\\b.{0,40}\\b(?:fair|intrinsic) value\\b`, `\\b${STOCK}\\b.{0,30}\\b(?:under|over)valued\\b`, `\\b(?:under|over)valued\\b.{0,20}\\b${STOCK}\\b`,
  `^(?:is|are) .{2,50}\\b${STOCK}\\b.{0,60}\\?\\s*$`, `\\bexpects? .{2,50}\\b${STOCK}\\b.{0,20}\\bto (?:jump|rise|soar|climb|surge|gain|fall|drop|double|rally|hit)\\b`,
  `\\b${STOCK} (?:could|may|might|can|will|is set to)\\b.{0,40}\\b(?:\\d+%|double|triple|soar|surge|skyrocket|crash)`, `^where will .{2,50}\\b${STOCK}\\b`, `\\b${STOCK}\\b.{0,30}\\b(?:is|looks?) (?:a |still )?(?:cheap|a steal|a bargain|attractive)\\b`);
const TIP_OTHER = re('^can .+\\bturn (?:its|their)\\b.+\\binto\\b.+\\?\\s*$', "^(?:is|are) .{2,60}\\b(?:a|an) (?:\\w+[- ])?(?:buy|sell|hold)\\b", '\\bprice targets?\\b', '^better buy\\s*:',
  '^if you(?:\\W?d)? (?:had )?invested\\b', '^(?:should|time to) (?:you |investors )?(?:buy|sell)\\b', '\\bwhat .{3,60}\\b(?:reveals?|tells? us|teach(?:es)? us)\\b');
// Readying one of these long lists takes milliseconds the first time, so a title sees one only when it has a word from it.
const HAS_STOCK = /stock|shares/i, HAS_OTHER = /^can |buy|sell|hold|price target|invested|reveal|tells? us|teach/i, isTip = t => (HAS_STOCK.test(t) && TIP_STOCK.test(t)) || (HAS_OTHER.test(t) && TIP_OTHER.test(t));
// isShow alone runs on every headline at startup: a cheap look first (every SHOW form has one of these), and never the tip list.
const MAYBE_SHOW = /[|–—:[\d]|podcast|supplement|episode/i;
export const isShow = memo1(t => { t = String(t || '').trim(); return MAYBE_SHOW.test(t) && SHOW.test(t); });
// R117: opinion, how-to tips, forum threads, reviews of the year and a blogger's notes. They stay in Latest and never lead.
const MORE = [
  ['opinion', /^in (?:defen[cs]e|praise) of\b|\bthe dark(?:er)? side of\b|\b(?:could|may|might|will) (?:be|prove) (?:his|her|their|its) (?:own )?(?:downfall|undoing)\b|^the case for\b|^(?:the )?(?:folly|tyranny|hypocrisy|cult|myth) of\b|^(?:dear|let[’']s|enough (?:with|of)|it[’']s time (?:to|for|we)|why (?:i|we|you))\b|^(?:is it|would it be|am i|is it ever) (?:\w+ )?(?:fair|rude|ok(?:ay)?|wrong|normal|selfish|weird|too late)\b.*\?|\b(?:moneyist|dear (?:abby|annie|prudence)|ask amy|miss manners|advice column(?:ist)?|agony aunt)\b/i],
  ['tips', /^(?:the |my |our )?(?:\d+|two|three|four|five|six|seven|eight|nine|ten)\+? (?:[\w-]+ ){0,2}(?:tips?|tricks|hacks|(?:rules|habits|mistakes|steps) (?:to|for|that|you|people))\b|^(?:[\w-]+ )?tips (?:to|for|on)\b|\b(?:how to|to) get the most (?:out of|from)\b|\beverything to (?:look for|know|consider|expect)\b|^this is (?:what|how|why)\b|\b(?:gift|buying|buyer[’']s|beginner[’']s) guide\b|^(?:a|the)(?: \w+)? guide to\b/i],
  ['forum', /\((?:19|20)\d\d\)$|^(?:ask|show|tell|launch) hn\b|^(?:ama|aita|eli5|cmv|til)\b ?[:|,–—]?|^\[[dprn]\] |(?<!\b(?:an?|the|new|common) )\bthread\s*(?:$|[:|(–—]|and disc)|\b(?:games?|match|week \d+|episode|live|open|general|daily|weekly|race|\w+day) discussion\b(?=\s*(?:$|[:|,(–—]))/i],
  ['year', /^the year (?:every|that|when|in|of|we|ai)\b|\b(?:finally (?:broke|went|came|got|became|took|made|grew|had)|broke through|went mainstream|came of age|had (?:its|his|her|their) moment)\b.{0,40}\bin 20\d\d\b|\b(?:the )?year in review\b|\b20\d\d in review\b|^(?:the )?(?:\d+ )?(?:biggest|best|worst|top|most \w+) (?:[\w-]+ ){0,3}\w+s of 20\d\d\b|^(?:our|my|\d+|the|top|bold)\b.{0,30}\b(?:predictions|trends)\b.{0,20}\b20\d\d\b/i],
  ['notes', /^(?:some |my |a few )?(?:notes|thoughts|musings|reflections|ramblings|lessons) (?:on|from|about|learned)\b|^(?:building|writing|rewriting|learning|using|making) (?:a|an|my|your)\b(?!.*\b(?:says?|kills?|will|costs?|is|was|are|could)\b)|\bQ&A part\b|, definitions and uses\b|^(?:a )?(?:brief |short )?history of\b|\bgift that keeps on giving\b/i],
  ['opinion', /^(?:I|I[’'](?:m|ve|d|ll)|My) [a-z]/], // the first person, as printed: not I-10, not "My Chemical …"
];
// "Surname: a judgment" is a columnist. "Police: …" and "Zelensky: Russia must …" say what somebody reported.
const BY = /^(?!(?:police|report|reports|watch|live|breaking|exclusive|update|study|poll|sources?|officials|video|photos|court|judge|lawyer|sheriff|governor|president|filing|filings|memo|emails?|survey|documents?|data|docs)\b)[A-Z][\w'’-]+(?: [A-Z][\w'’-]+)?: /i, JUDGE = /\b(?:downfall|undoing|deserves?|overrated|underrated|embarrass\w*|disgrace|mess|genius|folly|nightmare|time (?:to|for)|here[’']s (?:why|how)|no longer|biggest (?:mistake|problem)|wrong|right (?:call|move)|need(?:s)? to (?:move on|wake up|stop|learn)|can[’']t (?:afford|keep)|should have|better off)\b/i;
const MAYBE_MORE = /^(?:I|My)\b|\d\d\)$|^(?:in |the |this is |dear|let|enough|it|why|is |would|am|\d|two|three|four|five|six|seven|eight|nine|ten|ask|show|tell|launch|a|cmv|eli|til|\[|our|top|bold|best|worst|biggest|most|some|notes|thoughts|musings|reflections|ramblings|lessons|building|writing|rewriting|learning|using|making|history|brief|short|folly|tyranny|hypocrisy|cult|myth)|: |dark|be his|be her|be their|be its|prove|money|dear|amy|manners|advice|agony|tips|the most|everything|guide|20\d\d|year|finally|q&a|uses|gift|thread|discussion/i;
const moreForm = t => { if (!MAYBE_MORE.test(t)) return null; for (const [k, r] of MORE) if (r.test(t)) return k; const m = BY.exec(t); return m && (JUDGE.test(t.slice(m[0].length)) || /^(?:why|how)\b/i.test(t.slice(m[0].length))) ? 'opinion' : null; };
// → 'show' | 'tip' | 'opinion' | 'tips' | 'forum' | 'year' | 'notes' | null
export const thinForm = memo1(t => { t = String(t || '').trim(); return isShow(t) ? 'show' : isTip(t) ? 'tip' : moreForm(t); });
// one full name in both titles ("Clint Eastwood") — the gallery belongs to that news story
const namesOf = memo1(t => new Set((String(t || '').replace(/^[^:]{3,16}:\s*/, '').replace(/[’']s\b/g, '').match(/\b[A-Z][\p{L}'’-]+(?= [A-Z])/gu) || []).map(w => { const m = new RegExp(`\\b${w} ([A-Z][\\p{L}'’-]+)`, 'u').exec(String(t).replace(/[’']s\b/g, '')); return m ? `${w} ${m[1]}`.toLowerCase() : ''; }).filter(Boolean)));
export const sharesName = (a, b) => { const x = namesOf(a), y = namesOf(b); for (const n of x) if (y.has(n)) return true; return false; };
// R117: a lone outlet's headline fills a slot only when it says something happened ("… Christmas carols" does not)
export const HAPPENED = /\b(?:warn|urge|sue|compromise|unveil|award|secure|open|begin|start|complete|delay|halt|face|set|join|build|add|report|rise|fall|jump|drop|surge|slip|gain|climb|cut|raise|plan|seek|buy|sell|launch|release|expand|agree|approve|reject|block|order|charge|file|name|hire|lose|beat|hit|say|get|take|make|move|shut|close|end|stop|pass|pause|double|recall|settle|test|find|show|sign|announce|acquire|raise|invest|propose|scrap|restart|reopen|deepen|conclude|widen|spread|grow|return|resign|arrest|kill|strike|collapse|vote|rule|extend|suspend|resume|threaten|accuse|deny|den(?:ie)|back|slow|speed|ease|tighten|unlock)(?:s|es|d|ed)?\b|\b(?:sued|wins?|ban(?:s|ned)|won|fell|rose|built|bought|sold|said|found|lost|took|made|began|is|are|was|were|will|to [a-z]{3,})\b/i;
export const EVENT_RE = /\b(explosions?|explodes?|blasts?|evacuat\w*|earthquake|shooting|shooter|gunman|airstrikes?|missiles?|hostages?|wildfire|hurricane|tornado|derail\w*|collapse[sd]?|crash(?:es|ed)?|terror\w*|attacks?|outbreak|manhunt|assassinat\w*|coup|killed|dies|died|dead|resigns?|fired|arrested|indicted|ceasefire|invasion|strikes?|sanctions?|talks|summit|deal|election|vote|ruling|ruled|out for|placed on ir|injured reserve|traded|trade|signs?|hired)\b/i;
// "Trump Taps Agen", "Storm Lashes Northeast": a word in -s with something after it that is not "of", "in", "and"…
const DOES = /\b(?:has|have|can|will)\b|[\w.] (?!christmas|news|sports|series|business|texas|its|this|his|us\b)[a-z-]{2,}s (?!of |in |and |for |on |from |behind |& |[-–—|])\S/i;
// a short title with no verb and no event in it ("Target's Agent Autonomy Ladder") is a label: it is shown, but it does not lead
export const isLabel = memo1(t => { t = String(t || ''); return !(HAPPENED.test(t) || DOES.test(t) || EVENT_RE.test(t) || /\b(?:ipo|lawsuit|filing|recall|layoffs)\b/i.test(t) || t.trim().split(/\s+/).length > 8); });
