// R79 — photo galleries, quizzes, listicles and "Watch:" pages are FORMATS, not news. They may sit in a list;
// they do not lead a page while a real news story is nearly as widely covered. Pure, node-tested.
import { memo1 } from '../clustering/memo.js';
const FORMAT = [
  ['gallery', /^(in (pictures|photos|images)|photos?|pictures|gallery|photo (gallery|essay)|the week in pictures)\s*[:|–—-]|^(in (pictures|photos)|photo gallery)\b|\b(in pictures|in photos|photo gallery|photo essay)\s*$|[:|]\s*(photos|gallery)\s*$|^\d+ (photos|pictures|images)\b/i],
  ['video', /^(watch|video)\s*[:|]/i],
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
// → 'show' | 'tip' | null
// isShow alone runs on every headline at startup: a cheap look first (every SHOW form has one of these), and never the tip list.
const MAYBE_SHOW = /[|–—:[\d]|podcast|supplement|episode/i;
export const isShow = memo1(t => { t = String(t || '').trim(); return MAYBE_SHOW.test(t) && SHOW.test(t); });
export const thinForm = memo1(t => (isShow(t) ? 'show' : isTip(String(t || '').trim()) ? 'tip' : null));
// one full name in both titles ("Clint Eastwood") — the gallery belongs to that news story
const namesOf = memo1(t => new Set((String(t || '').replace(/^[^:]{3,16}:\s*/, '').replace(/[’']s\b/g, '').match(/\b[A-Z][\p{L}'’-]+(?= [A-Z])/gu) || []).map(w => { const m = new RegExp(`\\b${w} ([A-Z][\\p{L}'’-]+)`, 'u').exec(String(t).replace(/[’']s\b/g, '')); return m ? `${w} ${m[1]}`.toLowerCase() : ''; }).filter(Boolean)));
export const sharesName = (a, b) => { const x = namesOf(a), y = namesOf(b); for (const n of x) if (y.has(n)) return true; return false; };
