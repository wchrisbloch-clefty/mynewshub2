// R66 — Trending rows are TOPICS, not words. Input = the page's stories (cluster reps with their members);
// output = one row per topic: ≥3 stories from ≥2 outlets, only stories ≤72 h old, the newest ≤36 h old.
// A topic is built from stories that share ≥2 specific words (or pass the same-event test) with its lead or
// with ≥2 of its members — a single shared word ("Texas") never builds one. Its label comes from its own
// titles (name + what happened), so it can never be a lone generic word. Pure + node-tested.
import { contentWords, linkVia, GENERIC_WORDS, PLACE_RE, DEMONYM_RE, NAME_WORDS } from '../top-stories/event.js';
import { outletFamily } from '../ranking/family.js';
import { threadOf, THREAD_TOPICS } from './index.js';
import { PROMO_TITLE_RE, STOP_WORDS, reasonLine } from '../trending-v2/entities.js';
import { softForm, deathOf, weatherOf, sameWeather } from '../top-stories/entries.js'; // R90
import { registeredCount } from '../importance/index.js'; // R101
import { memo1 } from '../clustering/memo.js';
import { drain } from '../perf/sliced.js';
import { AREA, CITIES, isWeather } from '../weather/words.js'; // R98

export const TOPIC_MIN_STORIES = 3, TOPIC_MIN_OUTLETS = 2, TOPIC_NEWEST_H = 36, TOPIC_STORY_H = 72, TOPIC_ANCIENT_H = 168;
const H = 3600e3;
export const stemWord = w => { w = String(w || '').toLowerCase().replace(/[’']s$/, ''); if (/ies$/.test(w) && w.length > 5) return w.slice(0, -3) + 'y'; return w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w; };
// ── the generic list ── a bare word of any of these kinds is never a Trending row (singular or plural).
const GENERIC = new Set(('congress senate house white supreme court washington america american usa pentagon capitol government democrat republican gop politician '
  + 'christmas thanksgiving easter halloween hanukkah holiday new-year winter summer spring fall autumn monday tuesday wednesday thursday friday saturday sunday '
  + 'january february march april may june july august september october november december '
  + 'fantasy news sport football basketball baseball hockey soccer golf business finance market stock energy tech technology entertainment culture movie music health science politics world weather podcast video '
  + 'europe asia africa middle-east latin union kingdom states south north east west north-korea south-korea saudi '
  + 'alabama alaska arizona arkansas colorado connecticut delaware hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada hampshire jersey mexico carolina dakota oklahoma oregon pennsylvania rhode tennessee utah vermont wisconsin wyoming boston denver seattle atlanta miami phoenix philadelphia detroit').split(' ').map(stemWord));
export function isGenericTerm(term) {
  const ws = String(term || '').trim().split(/\s+/); if (ws.length !== 1) return false;
  const w = ws[0].toLowerCase().replace(/[^a-z-]/g, ''), s = stemWord(w);
  return GENERIC.has(s) || GENERIC.has(s.replace(/n$/, '')) || GENERIC_WORDS.has(s) || PLACE_RE.test(w) || PLACE_RE.test(s) || DEMONYM_RE.test(w) || DEMONYM_RE.test(s) || NAME_WORDS.has(w) || STOP_WORDS.has(w) || STOP_WORDS.has(s);
}
// words that link stories, but are too common to be the evidence on their own
const WEAK = new Set('stories story season quarterback coach player playoff injury touchdown point night time live start starting game report reveal reacts react reaction fans fan family child woman police death die dies dead kill crash fire need needs know known thing long high back early late good great best free ahead another other because even every five four much next part real right same second seven small three used using week work working worth young years million billion percent thousand hundred dollar cost money'.split(' ').map(stemWord));
const specific = memo1(title => {
  const out = new Set(); title = String(title || '').replace(/\bHQ\b/g, 'headquarters');
  for (const w of contentWords(title)) { const s = stemWord(w); if (!isGenericTerm(s) && !STOP_WORDS.has(s)) out.add(s); }
  // names count too (contentWords leaves them out of sentence-case titles) + 3-letter acronyms (CDC, FTC)
  for (const w of String(title || '').match(/\b[A-Z][A-Za-z&]{2,}\b/g) || []) { const l = w.toLowerCase(); if (l.length === 3 && !/^[A-Z]{3}$/.test(w)) continue; const s = stemWord(l); if (!isGenericTerm(s) && !OPENERS.has(l)) out.add(s); }
  return out;
});
const OPENERS = new Set('the and but for how why what when who are was has had its his her our not you all can may now yet ceo usa nfl nba mlb nhl cfb'.split(' '));
// what happened — the head noun of a label
const HEADS = [
  ['sale', /\b(sale|sell(?:s|ing)?|sold)\b/i], ['testimony', /\b(testif\w+|testimony|hearing|grill\w*)\b/i], ['meeting', /\b(meets?|meeting|met with|talks)\b/i],
  ['verdict', /\b(verdict|guilty|convict\w*|acquitt\w*)\b/i], ['lawsuits', /\b(sues?|sued|lawsuits?|suing)\b/i], ['plan', /\b(plans?|strategy|roadmap)\b/i],
  ['strikes', /\b(air ?strikes?|strikes)\b/i], ['outage', /\b(outages?|down for|power cuts?|without power)\b/i], ['bill', /\b(bill|legislation)\b/i], ['ruling', /\b(ruling|rules that|judge)\b/i],
  ['merger', /\b(merger|acquir\w+|acquisition|takeover|buyout)\b/i], ['recall', /\brecalls?\b/i], ['layoffs', /\b(layoffs?|job cuts)\b/i], ['shooting', /\bshootings?\b/i], ['investigation', /\b(investigat\w+|probe)\b/i],
  ['trade', /\btrad(?:e|es|ed)\b/i], ['injury', /\binjur(?:y|ies|ed)\b/i], ['election', /\belections?\b/i], ['ceasefire', /\b(ceasefire|truce)\b/i], ['tariffs', /\btariffs?\b/i], ['rating', /\bcredit rating\b/i], ['earnings', /\bearnings\b/i], ['launch', /\blaunch(?:es|ed)?\b/i],
  ['pardon', /\bpardon(?:s|ed)?\b/i], ['death', /\b(dies|died|dead at|death of)\b/i], ['deadline', /\bdeadlines?\b/i], ['storm', /\b(storms?|blizzard)\b/i], ['travel', /\btravel(?:ers)?\b/i], // R84
];
const titleText = t => String(t || '').replace(/\s+[-–|]\s+[^-–|]{2,40}$/, '').replace(/\s+/g, ' ').trim();
const NO_NAME = /^(meetings?|meets?|talks|visits?|calls?|holds?|warns?|says|said|inside|first|second|last|next|new|very|good)$/i;
// capitalised runs that can be a topic's NAME ("Red Cross", "CDC", "Hegseth"), trimmed of generic edges
const namesIn = memo1(title => {
  const t = titleText(title).replace(/\b(Trump|Biden|Putin|Netanyahu|Vance|Musk)[-–](?=[A-Z])/g, '$1 '); const out = []; // R84: "Trump-Eisenkot" is two names
  const ws = t.match(/[A-Za-z][A-Za-z'’.&-]*/g) || []; const titleCase = ws.length && ws.filter(w => /^[A-Z]/.test(w)).length / ws.length >= 0.6;
  for (const m of t.matchAll(/\b[A-Z][\w'’.&-]*(?:\s+[A-Z][\w'’.&-]*)*/g)) {
    let run = m[0].replace(/[’']s\b/g, '|').split(/\||\s+/).map(w => (/^(?:[A-Z]\.){2,}$/.test(w) ? w : w.replace(/[.,:;'’-]+$/, ''))).filter(Boolean);
    while (run.length && (OPENERS.has(run[0].toLowerCase()) || isGenericTerm(run[0]) || run[0].length < 3)) run.shift();
    if (titleCase) { const cut = run.map(w => NO_NAME.test(w) || TAIL.has(w.toLowerCase()) || JOIN.has(w.toLowerCase())), i = cut.indexOf(false); if (i < 0) continue; const j = cut.indexOf(true, i); run = run.slice(i, j < 0 ? undefined : j); while (run.length && isGenericTerm(run[0])) run.shift(); run = run.slice(0, 2); } // R99: "Meeting With Oskarin" names Oskarin
    while (run.length && (isGenericTerm(run[run.length - 1]) || run[run.length - 1].length < 3 || HEADS.some(([, re]) => re.test(run[run.length - 1])))) run.pop();
    if (run.length) out.push(run.slice(0, 2).join(' '));
  }
  return out;
});
// a FOREIGN country beside the same event ("Iraq" + strikes) counts as the name; a US state / city never does
const COUNTRY = /\b(venezuela|china|russia|ukraine|iran|israel|gaza|canada|cuba|india|japan|taiwan|korea|syria|iraq|yemen|lebanon|egypt|turkey|germany|france|britain|spain|italy|brazil|argentina|colombia|greenland|panama)\b/gi;
const nameToks = memo1(t => new Set([...namesIn(t).flatMap(x => x.split(' ')).map(stemWord), ...(String(t).match(COUNTRY) || []).map(c => '@' + c.toLowerCase())]));
const headsOf = memo1(t => new Set(HEADS.filter(([, re]) => re.test(t)).map(([h]) => h)));
const top = (m, min) => [...m.entries()].filter(([, v]) => v.n >= min).sort((a, b) => b[1].n - a[1].n || b[0].length - a[0].length);
// R90: did A and B meet? Both names and the meeting verb in ONE clause, side by side ("A, B meet", "A-B talks",
// "meeting between A and B") or with the verb between them ("A hosts B"). A comma in between is another subject; "at / in" is a venue.
const MEETS = /\b(meets?|met|meeting|talks|summit|hosts?|hosted|welcomes?|welcomed)\b/i;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function saysTheyMet(title, a, b) {
  const re = n => new RegExp(`\\b(?:${esc(n)}|${esc(n.split(' ').pop())})\\b`, 'i'), A = re(a), B = re(b);
  return String(title || '').split(/[;:|—]|\s[–-]\s|\b(?:as|while|when|after|before|ahead of)\b/i).some(c => {
    const x = A.exec(c), y = B.exec(c); if (!x || !y || !MEETS.test(c)) return false; const [p, q] = x.index < y.index ? [x, y] : [y, x], mid = c.slice(p.index + p[0].length, q.index);
    return /^(?:[’']s)?\s*(?:,|and|&|[-–]|with)?\s*$/.test(mid) || (!/,|\b(at|in|on|near)\b/.test(mid) && MEETS.test(mid) && mid.split(/\s+/).length <= 7);
  });
}
// 2–4 word label from the topic's own titles → { label, q } (q = what a tap searches for), or null
export const labelOf = (...a) => drain(labelOfGen(...a));
function* labelOfGen(titles, fams = null) {
  const met = (a, b) => { const o = new Set(); titles.forEach((t, i) => { if (saysTheyMet(t, a, b)) o.add(fams ? fams[i] : i); }); return o.size > 1; }; // two outlets say so
  const n = titles.length, min = Math.max(2, Math.ceil(n * 0.34));
  const count = (list, keyOf = x => x.toLowerCase()) => { const m = new Map(); for (const xs of list) { const seen = new Set(); for (const x of xs) { const k = keyOf(x); if (seen.has(k)) continue; seen.add(k); const e = m.get(k) || { n: 0, forms: new Map() }; e.n++; e.forms.set(x, (e.forms.get(x) || 0) + 1); m.set(k, e); } } return m; };
  const form = e => [...e.forms.entries()].sort((a, b) => b[1] - a[1])[0][0];
  // a name used alone counts for the longer name that contains it ("Hegseth" ⊂ "Pete Hegseth")
  const nm = count(titles.map(t => namesIn(t).flatMap(x => x.includes(' ') ? [x, ...x.split(' ')] : [x])));
  const names = []; for (const [k, e] of top(nm, min)) { if (isGenericTerm(k)) continue; const clash = names.findIndex(x => x.k.split(' ').some(w => k.split(' ').includes(w))); if (clash < 0) names.push({ k, n: e.n, f: form(e) }); else if (k.includes(' ') && !names[clash].k.includes(' ') && e.n >= names[clash].n * 0.7) names[clash] = { k, n: e.n, f: form(e) }; }
  yield; const heads = HEADS.map(([h, re]) => [h, titles.filter(t => re.test(t)).length]).filter(([, c]) => c >= min).sort((a, b) => b[1] - a[1]);
  let head = heads.length ? heads[0][0] : null;
  if (head && names[1]) { const own = titles.filter(t => t.toLowerCase().includes(names[0].k)), on = h => own.filter(t => HEADS.find(x => x[0] === h)[1].test(t)).length; if (on(head) < 2) head = (heads.find(([h]) => on(h) > 1) || [null])[0]; } // R90: what happened to THIS name
  const headRe = head && HEADS.find(h => h[0] === head)[1];
  yield; const nameWords = new Set(names.slice(0, 2).flatMap(x => x.k.split(' ').map(stemWord)));
  const lower = t => (titleText(t).replace(/\bheadquarters\b/gi, 'HQ').match(/[A-Za-z][A-Za-z-]+/g) || []);
  const plain = w => { const l = w.toLowerCase(); return (l.length > 3 || /^[A-Z]{2,3}$/.test(w)) && !nameWords.has(stemWord(l)) && !WEAK_MOD.has(stemWord(l)) && !isGenericTerm(l) && !DEMONYM_RE.test(l) && !STOP_WORDS.has(l) && !NAME_WORDS.has(l) && !NOT_NOUN.has(stemWord(l)) && !(headRe && headRe.test(l)) && !/(?:ing|ed|ly)$/.test(l); };
  const mods = top(count(titles.map(t => lower(t).filter(plain)), x => stemWord(x)), min).map(([k, e]) => ({ k, n: e.n, f: form(e), proper: titles.some(t => !allCaps(t)) && titles.filter(t => !allCaps(t)).every(t => !new RegExp(`(^|[^A-Za-z])${form(e).toLowerCase()}`).test(t)) }));
  yield; const lowM = m => (m.proper ? cap(m.f) : low(m.f));
  const low = w => (/^[A-Z]{2,}$|[a-z][A-Z]/.test(w) ? w : w.toLowerCase());
  if (names.length) {
    const a = names[0];
    if (head === 'meeting' && !(names[1] && met(a.f, names[1].f))) { const w = [...NAME_WORDS].find(x => titles.filter(t => new RegExp(`\\b${x}\\b`, 'i').test(t)).length >= min); if (w && met(w, a.f)) return { label: `${cap(w)}-${a.f} meeting`, q: a.f, clean: true }; } // a head of state names a meeting, never a topic alone
    if (names[1] && head === 'meeting' && met(a.f, names[1].f)) return { label: `${a.f}-${names[1].f} meeting`, q: a.f, clean: true };
    if (names[1] && !head && !mods.length) return { label: `${a.f} ${names[1].f}`, q: a.f, clean: false, splice: true }; // R90: for grouping only, never shown
    const mod = mods.find(m => m.n >= Math.max(min, a.n * 0.4)); const parts = [a.f]; if (mod && a.f.split(' ').length + (head ? 2 : 1) <= 4) parts.push(lowM(mod)); if (head) parts.push(head); else if (names[1] && parts.length < 2) parts.push(names[1].f);
    return { label: parts.join(' '), splice: !head && !!names[1] && parts[1] === names[1].f, q: a.f, clean: !!head, head, mod: parts.length > 2 ? parts[1] : null }; // R80: a name + what happened reads; a name + a loose word does not
  }
  // no name: the most repeated word pair ("winter storms"), plus a second one or the head noun
  const pairs = count(titles.map(t => { const w = lower(t).map(x => x.toLowerCase()); const o = []; for (let i = 0; i + 1 < w.length; i++) if (w[i].length > 3 && w[i + 1].length > 3 && (!STOP_WORDS.has(w[i]) || (w[i] === 'trade' && /^(truce|war|deal|talks|pact|tariffs?)$/.test(w[i + 1]))) && /* R99: a trade truce is no sports trade */ !STOP_WORDS.has(w[i + 1]) && !VERBISH.test(w[i]) && !VERBISH.test(w[i + 1]) && !NOT_NOUN.has(stemWord(w[i])) && !NOT_NOUN.has(stemWord(w[i + 1])) && !OPENERS.has(w[i])) o.push(`${w[i]} ${w[i + 1]}`); return o; }), x => x.split(' ').map(stemWord).join(' '));
  const asWritten = capsIn(titles), pr = top(pairs, 2).map(([k, e]) => ({ k, f: form(e).split(' ').map(asWritten).join(' ') })); // R99
  if (!pr.length) { if (mods.length >= 2) return { label: `${cap(lowM(mods[0]))} ${head || lowM(mods[1])}`, q: low(mods[0].f) }; return null; }
  const second = pr.slice(1).find(p => !p.k.split(' ').some(w => pr[0].k.split(' ').includes(w)));
  const hd = head && !pr[0].k.includes(stemWord(head)) ? ` ${head}` : '';
  return { label: cap(pr[0].f + (second ? ` ${second.f}` : hd)), q: pr[0].f.toLowerCase(), clean: !second && !!hd };
}
// R99: how the headlines write a word: capitals come from headlines that are not in Title Case; when all are, a word
// that is no plain news word keeps the capital it was printed with.
const capsIn = titles => { const seen = new Map(), late = new Map();
  for (const t of titles) { const tc = allCaps(t); titleText(t).split(/\s+/).forEach((x, i) => { const w = bare(x).replace(/[’']s$/, ''), l = w.toLowerCase(); if (!l) return; if (tc) { if (!late.has(l)) late.set(l, w); } else if (/^[a-z]/.test(w)) seen.set(l, l); else if (i && !seen.has(l)) seen.set(l, w); }); }
  return w => { const l = w.toLowerCase(); return seen.get(l) || (late.has(l) && !GENERIC_WORDS.has(stemWord(l)) && !BARE.has(stemWord(l)) && !NOT_NOUN.has(stemWord(l)) && !HEADS.some(([, re]) => re.test(l)) ? late.get(l) : w); };
};
// a Title Case headline (its capitals say nothing about which words are names)
const allCaps = t => { const w = (String(t).match(/[A-Za-z]{4,}/g) || []).filter(x => !STOP_WORDS.has(x.toLowerCase())); return w.length > 0 && w.filter(x => /^[A-Z]/.test(x)).length / w.length >= 0.8; };
// verbs and adjectives that would end a label badly ("Serbian injure", "Collins torn")
const NOT_NOUN = new Set('extend shoot shot withdraw hear force suspend injure kill hurt wound torn tear fire hire sign beat edge pass block approve reject win lose lost fall fell rise rose jump drop soar slump slide surge gain climb cut raise lower urge vow seek seen join quit exit leave left hold held send sent give given make take find found face push pull call ask tell told show open close begin start stop end move bring brought keep kept lead led meet met rule play pick name nam add set put run ran go gone come came grow grew spend spent buy bought pay paid agree accuse claim deny reveal announce confirm expect remain become became star veteran former major massive huge deadly fatal rare biggest top old young dead alive likely able dozen thousand hundred million billion several many immediate annual final initial planned upcoming'.split(' ').map(stemWord));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const VERBISH = /^(says?|said|with|from|over|after|before|into|amid|that|this|their|will|have|has|been|could|would|should|than|what|when|where|here|your|about|more|most|across|against|threat\w*|warns?|makes?|takes?|gets?|goes|keeps?|leaves?|without|begins?|continues?|\w+ing|\w+ed)$/;
const WEAK_MOD = new Set('near says said year week report time thing people story detail way latest warn threaten need want ahead amid against first last next more than what will have with from over into your this that their official leader record deal'.split(' ').map(stemWord));

// ── R80: what the reader SEES. The compact noun phrase stays only when it reads cleanly (one name or one
// phrase, plus what happened). Otherwise the lead headline, cut at a natural boundary, ≤6 words, sentence case.
const TAIL = new Set('a an the of to in on at by for from with as and or but nor after before over under into amid against near is are was were be been has have had will would could should may might can its his her their this that than who which what when where why how not no more up out off about between during while since if so says say said new next toward towards'.split(' '));
const JOIN = new Set('to of in on at by for from with as and or but after before over under into amid against near toward towards during while since if because without through'.split(' '));
const ABBR = /^(U\.?S\.?A?|U\.?K\.?|U\.?N\.?|E\.?U\.?|D\.?C\.?|[A-Z]{2}\.?|Calif|Fla|Tex|Va|Pa|Ga|Mass|Ill|Mich|Wash|Ky)\.?$/;
const KICKER = /^(breaking( news)?|exclusive|report|reports?|live|live updates?|updates?|watch|video|analysis|opinion|explainer|in pictures|photos?|sources?|just in|developing|fact check|what to know)\s*[:|–—-]\s*/i;
// R84: "Marlow Quist, tough-guy movie star and director, dies at 96" → "Marlow Quist dies at 96"
// R99: "Trump, After Meeting With Oskarin, Warns Iran" → "Trump Warns Iran". Without its main clause it is no label.
const OPENING = /^([A-Z][^,]{1,40}), (?:after|before|while|as|amid|following|during|when|once|since|facing|speaking|despite)\b[^,]*, (?=\w)/i, IN_OPENING = /^[^,]{1,40}, (?:after|before|while|as|amid|following|during|when|once|since|facing|speaking|despite)\b[^,]*$/i;
const APPOSITIVE = /^((?:[A-Z][\w'’.-]+ ){1,2}[A-Z][\w'’-]+), [^,]{4,80}(?:,[^,]{3,40})?, (?=(?:has |is |was )?(?:dies|died|dead|says|said|killed|arrested|charged|resigns|wins|to|will)\b)/;
// R84: is a CUT headline a complete phrase? Never one that ends on a verb still waiting for its object ("… to move"),
// a comparative, "… purchase of", an unfinished "says …" or "… who illegally voted", or that is only names.
const ENDS_OK = new Set('die dies ends end slip slips fall falls rise rises drop drops resign resigns retire retires climb climbs slide slides jump jumps tumble tumbles surge surges reopen reopens win wins lose loses crash crashes collapse collapses begin begins start starts killed injured arrested charged indicted convicted sentenced fired pardoned delayed canceled cancelled'.split(' '));
const PHRASAL = new Set('on to into at with for from in off out up over'.split(' '));
const COMPARATIVE = /^(colder|warmer|higher|lower|bigger|smaller|stronger|weaker|better|worse|larger|later|earlier|faster|slower|tougher|more|less|fewer|heavier|deeper|wider|planned|likely|able|set|due|ready)$/;
const SAYS = /\b(says?|said|warns?|claims?)\b/i, ACTS = /\b(is|are|was|were|will|would|could|can|to|has|have|(?!(?:planned|proposed|alleged|disputed|limited|united|armed|delayed)\b)\w{3,}(?:es|ed|s)|won|hit|set|cut)\b/i;
// R90: a cut right before the words that complete it loses the point ("killed … hours | before Christmas ceasefire").
const TIMEW = /^(hours?|days?|minutes?|weeks?|months?)$/i, COUNTED = /^(\d[\d.,]*|a|an|one|two|three|four|five|six|seven|eight|nine|ten|several|few|many|last|past|next|first|final|christmas|holiday)$/i;
// R99: … and so does a verb + object cut before what it is about ("draw a line | at …", "sparks backlash | over …", "pulling stake | in …").
const OBJECT = /^(lines?|backlash|fears?|concerns?|questions?|doubts?|alarms?|pressure|outrage|anger|fury|criticism|protests?|fights?|battles?|war|case|charges?|claims?|lawsuits?|suit|feud|dispute|debate|clash\w*|stakes?|shares?|interest|investments?|confidence|control|role|access|support|vote|votes|probe|investigation|response|threats?|warnings?|limits?|curbs?|blame|attention|focus|money|cash|step|steps|path|door|way|aim|eyes?|sights?)$/i;
const losesPoint = (full, k) => { if (k >= full.length) return false; const w = bare(full[k - 1]), n = bare(full[k]).toLowerCase(); return (k > 2 && OBJECT.test(w) && /^(at|over|against|from|with|to|in|on|about|between)$/.test(n)) || (/\bbetween\b(?!.*\band \w)/i.test(full.slice(0, k).join(' ')) && n === 'and') || (TIMEW.test(w) && /^(before|after)$/.test(n)) || (/^(ties|talks|deal|ground)$/i.test(w) && /^(with|to|over)$/.test(n)); };
// R99: a label never says a word twice, never starts on what was done ("Fatally shot") and never drops who did it.
const twice = l => { const w = l.toLowerCase().split(/[^a-z0-9.]+/).filter(x => x.length > 2 && !TAIL.has(x)).map(stemWord); return new Set(w).size < w.length; };
const says = l => !twice(l) && !/^(?:\w+ly (?:\w+ed|shot|hit|hurt|cut)|(?:extend|shot|killed|arrested|charged|injured|pulling|sparks?|draws?)) ?\b/i.test(l);
// is a name written small, or is the label otherwise unfinished? (the tests scan every label with it)
export function unfinished(label, titles) {
  if (!says(label) || IN_OPENING.test(label) || /\bbetween\b(?!.* and )/i.test(label) || (OBJECT.test(label.split(' ').pop()) && /\b(draws?|sparks?|faces?|pull\w*|raises?|loses?)\b/i.test(label))) return true;
  const caps = capsIn([...titles].filter(t => /[A-Z]/.test(t))); return label.split(' ').some(w => /^[a-z]/.test(w) && caps(w) !== w);
}
export function dangles(text) {
  const ws = String(text || '').split(/\s+/).map(w => bare(w).toLowerCase()), last = ws[ws.length - 1]; if (!last) return true;
  if (TAIL.has(last) || COMPARATIVE.test(last) || JOIN.has(last) || (TIMEW.test(last) && !COUNTED.test(ws[ws.length - 2] || ''))) return true;
  if (!ENDS_OK.has(last) && ((NOT_NOUN.has(stemWord(last)) && !/^(star|veteran|hour|people|million|billion|thousand|hundred|dozen|major|play|move[sr]|call|pick|plan|run|lead|cut|name|rule|tear|fire)s?$/.test(last)) || (VERBISH.test(last) && !/(?:ing|bed|feed|seed|speed|need|reed|breed)$/.test(last)))) return true;
  const rel = /\b(who|which|that|whose)\b(.*)$/i.exec(text); if (rel) return true;
  const say = SAYS.exec(text); return !!say && !ACTS.test(text.slice(say.index + say[0].length));
}
const bare = w => w.replace(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}.%]+$/gu, '');
// → { text, whole } — whole = it ends where the headline itself has a boundary
function clip(title, max) {
  let t = titleText(title); for (let i = 0; i < 2; i++) t = t.replace(KICKER, ''); t = t.replace(/^[‘'“"]+|[’'”"]+$/g, '').replace(APPOSITIVE, '$1 ').replace(OPENING, '$1 ');
  const segs = t.split(/(?::|;|,| [–—|-]|[—–])\s+/).map(s => s.trim()).filter(Boolean); let s = segs[0] || t;
  if (s.split(/\s+/).length < 3 && segs[1]) s = t; // "LeBron James: …" — a bare name is not a label
  // "Flood-Control" is two words: counted as one, a six-word label could be a whole headline, seen twice on the page
  const full = s.split(/\s+/); let room = 0, used = 0; while (room < full.length && (used += bare(full[room]).split('-').filter(Boolean).length || 1) <= max) room++;
  let k = full.length, whole = k <= room; max = Math.max(3, room);
  if (!whole) { k = max; while (k >= 3 && !JOIN.has(bare(full[k]).toLowerCase())) k--; if (k >= 3) whole = true; else k = max; }
  const dangling = () => { const w = bare(full[k - 1]); return !w || TAIL.has(w.toLowerCase()) || (k < full.length && (ABBR.test(w) || /[’']s$/.test(w) || (!whole && /^[A-Z][a-z]/.test(w) && /^[A-Z][a-z]/.test(bare(full[k])) && !allCaps(t)))); }; // …nor half a name
  while (k > 2 && dangling()) k--;
  let lost = losesPoint(full, k); // R90: run on to the next complete phrase, up to 10 words
  if (lost) for (let e = k + 2; e <= Math.min(10, full.length); e++) if ((e === full.length || JOIN.has(bare(full[e]).toLowerCase())) && !TAIL.has(bare(full[e - 1]).toLowerCase()) && !losesPoint(full, e)) { k = e; whole = true; lost = false; break; }
  const out = full.slice(0, k).join(' ').replace(/[\s,:;–—-]+$/, '').replace(/^["“‘']|["”]$/g, '');
  return { text: out.charAt(0).toUpperCase() + out.slice(1), whole, ok: lost || IN_OPENING.test(out) || !says(out) ? false : k === full.length && full.length === t.split(/\s+/).length ? !/\b(who|which|that)\b/.test(out) : !dangles(out) && !(k < full.length && bare(full[k]).toLowerCase() === 'to' && !ACTS.test(full.slice(1, k).join(' '))) && !(k < full.length && PHRASAL.has(bare(full[k]).toLowerCase()) && /[^s]s$/.test(full[k - 1]) && !ENDS_OK.has(full[k - 1]) && !ACTS.test(full.slice(1, k - 1).join(' '))) }; // "plan leans | on …"
}
// The lead's headline is the label. Another headline of the same topic is used only when the lead's says
// nothing once cut (names only), breaks mid-phrase, asks a question, or is in Title Case and a plain one exists.
// Words are never re-cased, so a name can never lose its capital.
// R84: null when no headline of the topic can be cut to a complete phrase (→ nounLabel).
export function clipHeadline(title, others = [], max = 6) {
  const rate = (t) => { const c = clip(t, max), ws = c.text.split(/\s+/).map(bare); return { ...c, n: (c.whole ? 2 : 0) + (ws.slice(1).some(w => /^[a-z]{3,}/.test(w) && !TAIL.has(w)) || allCaps(t) ? 2 : 0) + (allCaps(t) ? 0 : 1) + (/^(why|how|what|who|when|where|is|are|can|will|did|does|should)\b/i.test(c.text) ? -2 : 0) + (ws.length < 3 ? -1 : 0) + (c.ok ? 0 : -8), ok: c.ok }; };
  let best = rate(title); for (const t of others.slice(0, 12)) { const r = rate(t); if (r.n > best.n) best = r; }
  return best.ok ? best.text : null;
}
export function isCleanLabel(lb, titles) {
  if (!says(String(lb.label))) return false;
  { const a = lb.q && esc(lb.q), re = a && new RegExp(`(?:^|[:,] )${a} (?:and|&) [A-Z]|\\b[A-Z][\\w.]+ (?:and|&) ${a}\\b(?! [A-Z])`, 'i'); if (re && !/meeting$/.test(lb.label) && titles.filter(t => re.test(titleText(t))).length > 1) return false; } // R99: "U.S. and China extend …" keeps both
  const ws = String(lb.label).split(/\s+/); const last = ws[ws.length - 1];
  if (ws.length < 2 || ws.length > 5 || ABBR.test(last) || PLACE_RE.test(last.toLowerCase()) || !lb.clean || lb.head === 'death') return false; // R84: a death reads as its headline ("… dies at 96")
  // the loose word must sit beside the name or the event in a headline ("measles plan", never "sprain injury")
  const flat = titles.map(t => titleText(t).replace(/\bheadquarters\b/gi, 'HQ').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).map(stemWord).join(' '));
  if (lb.mod && !flat.some(t => [[lb.mod, lb.head], [lb.q.split(' ').pop(), lb.mod]].some(([x, y]) => ` ${t} `.includes(` ${stemWord(x)} ${stemWord(y)} `)))) return false;
  // every capitalised run in the label must stand like that in a headline ("LeBron James Durant" never does)
  const text = titles.map(titleText).join(' | '); return (lb.label.match(/\b[A-Z][\w'’.&]*(?:\s+[A-Z][\w'’.&]*)+/g) || []).every(r => text.includes(r) || (/\bHQ$/.test(r) && text.includes(r.replace(/ HQ$/, ''))));
}
// R84 (c): the topic's most repeated noun phrase + what happened ("Kansas mayor pardon", "Winter storm travel")
export function nounLabel(lb, titles) {
  const n = new Map(); let best = null;
  for (const t of titles) { const seen = new Set(), ws = titleText(t).split(/\s+/);
    for (let i = 0; i + 1 < ws.length; i++) { if (/[,:;.!?]$/.test(ws[i])) continue; const a = bare(ws[i]).replace(/[’']s$/, ''), b = bare(ws[i + 1]).replace(/[’']s$/, ''), k = `${a} ${b}`.toLowerCase();
      if (a.length < 3 || b.length < 3 || seen.has(k) || [a, b].some(w => { const l = w.toLowerCase(); return TAIL.has(l) || JOIN.has(l) || VERBISH.test(l) || NOT_NOUN.has(stemWord(l)) || NAME_WORDS.has(l) || STOP_WORDS.has(l) || /\d/.test(l); }) || HEADS.some(([h, re]) => h !== 'storm' && re.test(b))) continue;
      seen.add(k); const e = n.get(k) || { c: 0, f: `${a} ${b}`, low: 0 }; e.c++; if (!allCaps(t) && i) e.f = `${a} ${b}`; n.set(k, e); } }
  for (const e of n.values()) if (e.c > 1 && (!best || e.c > best.c)) best = e;
  const base = best ? best.f : lb.name || lb.q, head = HEADS.map(([h, re]) => [h, titles.filter(t => re.test(t)).length]).filter(([h, c]) => c > 1 && !base.toLowerCase().includes(h.replace(/s$/, ''))).sort((a, b) => b[1] - a[1])[0];
  if (!head && base.split(' ').length < 2) return null;
  return cap(base) + (head ? ` ${head[0]}` : '');
}
export const displayLabel = (lb, lead, titles) => (isCleanLabel(lb, titles) && !dangles(lb.label) ? cap(lb.label) : clipHeadline(lead, titles) || [nounLabel(lb, titles), lb.splice ? null : cap(lb.label)].find(l => l && says(l)) || null);

// R90: a label of generic words only ("Severe storm") needs a place from its own headlines.
const BARE = new Set('severe winter summer spring fall heavy strong major deadly massive powerful dangerous big storm snow snowstorm blizzard rain flood flooding wind cold heat weather tornado hurricane travel delay outage power holiday christmas warning alert condition temperature high low ice icy freeze strike shooting crash fire price'.split(' ').map(stemWord));
const isBare = l => l.split(/[\s-]+/).every(w => BARE.has(stemWord(bare(w))) || TAIL.has(w.toLowerCase()));
const CITY = /\b((?:North|South|East|West|Central|New|San|Los|Las|Fort|St\.) )?([A-Z][a-z]{3,})\b/g;
const placeIn = titles => { const m = new Map(); for (const t of titles) for (const p of new Set([...titleText(t).matchAll(CITY)].filter(x => { const w = (x[1] || '') + x[2], l = x[2].toLowerCase(); return PLACE_RE.test(l) || w.toLowerCase().match(AREA) || CITIES.test(w); }).map(x => (x[1] || '') + x[2]))) m.set(p, (m.get(p) || 0) + 1); const [b] = [...m].sort((a, z) => z[1] - a[1]); return b && b[1] >= Math.max(2, titles.length * 0.3) ? b[0] : null; };
// R90: one group, two events. Stories that say x and not y, and stories that say y and not x, that share no word at
// all: two topics. A headline with both is a BRIDGE: counted once, in the topic it matches best; it never leads.
const wordsOf = memo1(t => [...specific(t)].filter(w => !WEAK.has(w) && !NAME_WORDS.has(w)));
const akin = (t, g) => { const w = new Set(wordsOf(t)); let n = 0; for (const s of g.slice(0, 8)) for (const x of wordsOf(s.title)) if (w.has(x)) n++; return n / Math.min(8, g.length); };
const strangers = (A, B) => { const a = A.slice(0, 8), b = B.slice(0, 8), most = a.length * b.length * 0.1; let n = 0; for (const s of a) { const w = new Set(wordsOf(s.title)); for (const o of b) if (wordsOf(o.title).some(x => w.has(x)) && ++n > most) return false; } return true; };
function* twoEvents(st, least) {
  const c = new Map(); for (const s of st) for (const w of nameToks(s.title)) if (w[0] !== '@' && !NAME_WORDS.has(w) && !isGenericTerm(w)) { let l = c.get(w); if (!l) c.set(w, l = new Set()); l.add(s); }
  const N = [...c].filter(([, l]) => l.size >= least).sort((a, b) => b[1].size - a[1].size).slice(0, 12); let best = null;
  for (let i = 0; i < N.length; i++) { yield; for (let j = i + 1; j < N.length; j++) {
    const X = N[i][1], Y = N[j][1], A = [...X].filter(s => !Y.has(s)), B = [...Y].filter(s => !X.has(s)), m = Math.min(A.length, B.length);
    if (A.length < 2 || m < least || (best && m <= best.m)) continue; yield; if (!strangers(A, B)) continue;
    best = { m, A, B, both: new Set([...X].filter(s => Y.has(s))) };
  } }
  return best;
}
function* splitTopic(st, off = new Set(), depth = 0) {
  const p = depth < 4 && st.length > 3 && st.filter(s => isWeather(s.title)).length < st.length / 2 ? yield* twoEvents(st, 2) : null;
  if (!p) { const q = yield* twoEvents(st, 1); if (q) { const x = new Set([...off, ...q.both, ...q.B]); if (st.filter(s => !x.has(s)).length > 1) off = x; } return [{ st, off }]; } // one stray story: it and its bridges never name the row
  const inA = new Set(p.A), inB = new Set(p.B), A = [], B = []; for (const s of st) (inA.has(s) ? A : inB.has(s) ? B : akin(s.title, p.A) >= akin(s.title, p.B) ? A : B).push(s);
  yield; const o = new Set([...off, ...p.both]); return [...yield* splitTopic(A, o, depth + 1), ...yield* splitTopic(B, o, depth + 1)];
}

const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// items: cluster reps. opts: isAlt(source), now, max, boost(topic) → factor (CB's lanes / My Teams), rejected[]
export function* topicRowsGen(items, { isAlt = () => false, now = Date.now(), max = 10, boost = null, rejected = null } = {}) {
  // 1. stories: every member of every cluster, once per headline + outlet
  const units = []; const seen = new Set(); let stale = 0, looked = 0, hash = 0; const inFams = new Set();
  for (const a of items || []) {
    if (!a || !a.title) continue;
    const mem = [a, ...(a._clusterMembers || a._members || []), ...(a._dups || [])]; const st = []; // _dups = the same headline from other outlets, folded into this row
    for (const m of mem) { if (++looked % 12 === 0) yield; // R76: by story, not by cluster (one cluster holds up to 60)
      if (!m || !m.title || isAlt(m.source) || PROMO_TITLE_RE.test(m.title)) continue;
      const fam = outletFamily(m.source, m.title); if (!fam) continue;
      const age = (now - new Date(m.pubDate).getTime()) / H;
      if (!Number.isFinite(age) || age > TOPIC_ANCIENT_H || age < -2) continue; // wrong dates + week-old items never count
      if (age > TOPIC_STORY_H) { stale++; continue; }
      const k = `${fam}|${titleText(m.title).toLowerCase().slice(0, 80)}`; if (seen.has(k)) continue; seen.add(k); inFams.add(fam);
      if (rejected) { let h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619); hash = (hash + (h >>> 0)) >>> 0; } // R90: a sum, so the order never matters
      st.push({ title: m.title, fam, ageH: Math.max(0, age), cat: m.cat || a.cat, src: m });
    }
    if (st.length) { units.push({ title: st[0].title, cat: a.cat, source: a.source, st, sp: specific(st[0].title), nm: nameToks(st[0].title), hd: headsOf(st[0].title), th: threadOf(st[0].title), rep: a }); }
  }
  // 2. group: bigger clusters lead; join on the lead or on ≥2 members (never by a chain)
  units.sort((x, y) => y.st.length - x.st.length || x.st[0].ageH - y.st[0].ageH);
  const df = new Map(); for (const u of units) for (const w of u.sp) df.set(w, (df.get(w) || 0) + 1);
  const common = Math.max(12, units.length * 0.02);
  const strong = w => !WEAK.has(w) && (df.get(w) || 0) <= common * 3;
  const linked = (u, v) => {
    if (u.th && u.th === v.th) return true;
    let s = 0, any = 0, name = false; for (const w of u.sp) if (v.sp.has(w)) { any++; if (strong(w)) { s++; if (u.nm.has(w) && v.nm.has(w)) name = true; } }
    if (!name) for (const c of u.nm) if (c[0] === '@' && v.nm.has(c)) name = true;
    if (s >= 2 || (name && [...u.hd].some(h => v.hd.has(h)))) return true; // two real words, or one NAME + the same thing happening
    return any > 0 && s >= 1 && !!linkVia({ title: u.title, cat: u.cat, source: u.source, members: [] }, { title: v.title, cat: v.cat, source: v.source, members: [] });
  };
  const ix = new Map(); const groups = [];
  let c = 0;
  for (const u of units) {
    const cand = new Map(); const keys = [...u.sp, ...[...u.nm].filter(x => x[0] === '@')]; if (u.th) keys.push('#' + u.th);
    for (const w of keys) for (const g of ix.get(w) || []) cand.set(g, (cand.get(g) || 0) + 1);
    let g = null;
    for (const [x] of [...cand.entries()].sort((p, q) => q[1] - p[1]).slice(0, 12)) { yield; if (linked(x.us[0], u) || x.us.slice(1, 20).filter(v => linked(v, u)).length >= 2) { g = x; break; } }
    if (!g) { g = { us: [] }; groups.push(g); }
    g.us.push(u);
    for (const w of keys) { let l = ix.get(w); if (!l) ix.set(w, l = new Set()); l.add(g); }
    if (++c % 4 === 0) yield;
  }
  // 3. label, gate, collapse
  const rows = []; const rej = (term, reason) => { if (rejected && !rejected.some(r => r.term === term)) rejected.push({ term, reason }); };
  const topics = [];
  for (const g of groups) {
    const all = g.us.flatMap(u => u.st); if (all.length < TOPIC_MIN_STORIES) continue;
    const th = g.us.map(u => u.th).find(Boolean) || null, reg = th && THREAD_TOPICS.find(t => t.id === th), parts = reg ? [{ st: all, off: new Set() }] : yield* splitTopic(all);
    const from = parts.length > 1 ? ((yield* labelOfGen(all.map(s => s.title))) || { label: titleText(all[0].title).slice(0, 48) }).label : null;
    for (const p of parts) { // R99: two of a topic's stories match a curated label → it names the row
      const by = new Map(); if (!reg) for (const s of p.st) { const t = threadOf(s.title); if (t) by.set(t, (by.get(t) || 0) + 1); } const [t2] = [...by].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]); const own = reg || (t2 && THREAD_TOPICS.find(x => x.id === t2[0]));
      topics.push({ ...p, reg: own, th: own ? own.id : parts.length > 1 ? threadOf(p.st.find(s => !p.off.has(s)).title) : th, from, g }); } yield;
  }
  for (const { st, off, reg, th, from, g } of topics) {
    if (st.length < TOPIC_MIN_STORIES) continue;
    const fams = new Set(st.map(s => s.fam)); if (fams.size < TOPIC_MIN_OUTLETS) continue;
    // R90: who may name the row: never a bridge; a reaction / retrospective / listicle only when there is no news; a death first
    const own = st.filter(s => !off.has(s)), news = []; let dead = null, k = 0; for (const s of own) { if (++k % 5 === 0) yield; if (!softForm(s.title)) news.push(s); dead = dead || deathOf(s.title); } const who = dead && dead.split(' ').pop(); yield;
    const death = who && st.filter(s => s.title.toLowerCase().includes(who)).length >= st.length / 2 ? own.filter(s => deathOf(s.title) === dead) : null, may = new Set(reg ? st : death || (news.length ? news : own));
    const base = [...(news.length > 2 ? news : own)], lb = reg ? { label: reg.label, q: reg.q || reg.label.split(' ')[0], reg: true } : (yield* labelOfGen(base.map(s => s.title), base.map(s => s.fam))) || (death ? { label: `${cap(who)} death`, q: cap(who), head: 'death' } : null); yield;
    const short = reasonLine(titleText(st[0].title), 48);
    if (!lb) { rej(short, 'incoherent'); continue; }
    if (isGenericTerm(lb.label)) { rej(lb.label, 'generic'); continue; }
    const newest = Math.min(...st.map(s => s.ageH)); if (newest > TOPIC_NEWEST_H) { rej(lb.label, 'stale'); continue; }
    const words = lb.label.toLowerCase().split(/[\s-]+/).map(stemWord); const q = lb.q.toLowerCase();
    const has = t => { const l = t.toLowerCase(); return words.filter(w => l.includes(w)).length + (l.includes(q) ? 2 : 0); };
    const pts = new Map(st.map(s => [s, has(s.title)])); const ranked = st.filter(s => may.has(s)).sort((x, y) => pts.get(y) - pts.get(x) || x.ageH - y.ageH); yield; const lead = ranked[0];
    if (!reg && !words.some(w => lead.title.toLowerCase().includes(w))) { rej(lb.label, 'incoherent'); continue; }
    if (!reg && st.filter(s => pts.get(s) > 0).length < st.length * 0.6) { rej(lb.label, 'incoherent'); continue; }
    const all = ranked.map(s => s.title), clean = !death && (!!lb.reg || (isCleanLabel(lb, all) && !dangles(lb.label))); const cats = new Map(); for (const s of st) cats.set(s.cat, (cats.get(s.cat) || 0) + 1); yield;
    const show = lb.reg ? lb.label : death ? clipHeadline(lead.title, all) || `${cap(who)} dies` : displayLabel(lb, lead.title, all); if (!show) { rej(lb.label, 'incoherent'); continue; }
    if (from) rej(show, `split-from:${from}`);
    rows.push({ term: lb.label, clean, death: !!death, gs: new Set(from ? [g] : []), show, q: lb.q, st, lead: lead.title, outlets: fams.size, stories: st.length, newestAgeH: Math.round(newest * 10) / 10, cat: [...cats.entries()].sort((x, y) => y[1] - x[1])[0][0] || null, threadId: th || `t:${slug(lb.label)}`, words });
    yield;
  }
  const score = r => r.outlets * (r.newestAgeH <= 3 ? 1.5 : r.newestAgeH <= 12 ? 1.2 : 1) * (boost ? boost(r) : 1);
  for (const r of rows) r._score = score(r);
  rows.sort((a, b) => b._score - a._score);
  // one row per thread: the same thread id, the same name + what happened, or mostly the same words
  // R84: … or the same EVENT: ≥half of the smaller row's headlines, or leads that share ≥2 rare words (in ≤5% of the
  // stories), or one rare name beside the same head of state in most headlines of both ("Trump" + "Eisenkot").
  const rare = Math.max(12, units.length * 0.05), uncommon = w => strong(w) && (df.get(w) || 0) <= rare;
  const heads = r => new Set(r.st.map(s => titleText(s.title).toLowerCase())), most = (r, w) => r.st.filter(s => s.title.toLowerCase().includes(w)).length >= r.st.length / 2;
  const weather = r => r.st.filter(s => isWeather(s.title)).length >= r.st.length / 2, areas = r => { const m = new Map(); for (const s of r.st) for (const w of new Set((s.title.toLowerCase().match(AREA) || []).map(x => x.slice(0, 6)))) m.set(w, (m.get(w) || 0) + 1); return [...m].filter(([, n]) => n >= Math.max(2, r.st.length * 0.3)).map(([w]) => w); };
  const wxs = new Map(), wx = p => { if (!wxs.has(p.st)) wxs.set(p.st, weatherOf({ members: p.st.map(s => s.src) })); return wxs.get(p.st); }; // R98
  const sameEvent = (o, r) => {
    if (weather(r)) { const z = areas(r), wr = wx(r); if (o.parts.some(p => weather(p) && ((!wr?.local && !wx(p)?.local && areas(p).some(w => z.includes(w))) || sameWeather(wr, wx(p))))) return true; } // one weather system: snow, wind and travel rows about the same area; R98: the same rule as Top Stories
    const a = heads(o), b = heads(r); let n = 0; for (const t of b) if (a.has(t)) n++; if (n && n >= Math.min(a.size, b.size) / 2) return true;
    const x = specific(r.lead); return o.leads.some(l => { const y = specific(l), sh = [...x].filter(w => y.has(w) && uncommon(w)); if (sh.length > 1) return true;
      return sh.length === 1 && nameToks(r.lead).has(sh[0]) && nameToks(l).has(sh[0]) && [...NAME_WORDS].some(w => most(o, w) && most(r, w)) && most(o, sh[0]) && most(r, sh[0]); });
  };
  const out = [];
  for (const r of rows) {
    yield; const same = out.find(o => ![...r.gs].some(g => o.gs.has(g)) && (o.threadId === r.threadId || sameEvent(o, r) || (o.q.toLowerCase() === r.q.toLowerCase() && r.words.filter(w => o.words.includes(w)).length >= Math.min(2, r.words.length)) || r.words.every(w => o.words.includes(w)) || o.words.every(w => r.words.includes(w))));
    if (same) { for (const g of r.gs) same.gs.add(g); if (r.death && !same.death) { same.show = r.show; same.death = same.clean = true; } rej(r.term, `collapsed-into:${same.term}`); same.st = same.st.concat(r.st); same.stories = same.st.length; same.outlets = new Set(same.st.map(s => s.fam)).size; same.newestAgeH = Math.min(same.newestAgeH, r.newestAgeH); if (r.clean && !same.clean) { same.show = r.show; same.clean = true; } same.leads.push(r.lead); same.parts.push(r); if (!same.mergedFrom.includes(r.threadId)) same.mergedFrom.push(r.threadId); continue; }
    r.leads = [r.lead]; r.parts = [{ st: r.st }]; r.mergedFrom = [r.threadId]; out.push(r);
  }
  yield; for (let i = out.length - 1; i >= 0; i--) if (isBare(out[i].show)) { yield; const r = out[i], p = placeIn(r.st.map(s => s.title)); if (p) r.show = `${p} ${r.show.charAt(0).toLowerCase()}${r.show.slice(1)}`; else { rej(r.show, 'generic'); out.splice(i, 1); } } // R90
  yield; out.sort((a, b) => score(b) - score(a)); yield;
  // the booth's audit: why the old one-word rows are gone (generic / collapsed / incoherent)
  if (rejected) {
    const wc = new Map(); let n = 0; for (const u of units) { if (++n % 25 === 0) yield; for (const w of String(u.title).match(/\b[A-Z][a-zA-Z]{3,}\b/g) || []) if (!OPENERS.has(w.toLowerCase()) && !STOP_WORDS.has(w.toLowerCase())) { const e = wc.get(w) || new Set(); e.add(u); wc.set(w, e); } }
    yield;
    for (const [w, us] of [...wc.entries()].filter(([, s]) => s.size >= 3).sort((a, b) => b[1].size - a[1].size).slice(0, 25)) {
      if (isGenericTerm(w)) { rej(w, 'generic'); continue; }
      const into = out.find(r => r.words.includes(stemWord(w))); rej(w, into ? `collapsed-into:${into.term}` : 'incoherent');
    }
    if (stale) rejected.staleStories = stale;
    rejected.input = { stories: seen.size, outlets: inFams.size, hash: hash.toString(16) };
    yield;
  }
  // R101: a topic made of one page story carries that story's own outlet number (importance: registerCount)
  for (const r of out) { const n = r.st.map(s => registeredCount([s.src.link])), m = Math.max(...n.map(x => x || 0)); if (m && n.filter(x => x === m).length >= n.length * 0.6) r.outlets = m; }
  return out.slice(0, max).map(r => ({ term: r.show, compact: r.term, key: r.q.toLowerCase(), q: r.q, cat: r.cat, stories: r.stories, outlets: r.outlets, newestAgeH: r.newestAgeH, threadId: r.threadId, mergedFrom: r.mergedFrom, lead: r.lead, words: r.words, titles: new Set(r.st.map(s => titleText(s.title).toLowerCase())),
    _topic: true, signals: ['news'], extCount: 2, matchedKey: r.threadId, matchedTitle: r.lead, _score: score(r), why: topicWhy(r), reason: topicWhy(r) }));
}
export const ageText = h => h < 1 ? 'just now' : `${Math.round(h)}h`;
export function topicWhy(r) { return `${r.outlets} outlets · ${ageText(r.newestAgeH)} · lead: ${reasonLine(r.lead, 60)}`; }
export function topicRows(items, opts) { return drain(topicRowsGen(items, opts)); }
