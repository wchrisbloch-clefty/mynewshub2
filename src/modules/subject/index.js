// R142 — ONE SUBJECT, A LIMITED NUMBER OF PLACES. "US strikes Cuba", "Democrats … over Trump's Cuba strikes" and "Oil
// falls as market shrugs off U.S. strike on Cuba" are three stories (nothing here ever merges them or adds an outlet), but
// one subject: they share a real name or place AND the same kind of event. A subject gets so many places per block; what
// gives one up is listed under "+N more on: …". Pure, node-tested (test/visual/subject-r142.test.mjs).
import { memo1 } from '../clustering/memo.js';
import { linkNames } from '../clustering/entity.js';
import { ONE_STORY, stormApart, tariffKey, properName, PLACE_RE, DEMONYM_RE, NAME_WORDS, NOT_A_NAME } from '../top-stories/event.js';
import { strikeOf, struckFirst, reacts, background, isRoundup, lookBack, firstPart } from '../importance/roundup.js';
import { familySet } from '../ranking/family.js';
import { STORM_WORDS, NOR, isStorm, deadlyStorm, areasIn, overlap } from '../weather/words.js'; // R144

export const MAYBE_OWN = true; // R155
export const SUBJECT_LIMITS = true; // off = every block fills as before
export const MAX = { top: 2, topHuge: 3, headlines: 1, topNow: 1, trending: 2, alsoMoving: 1, morning: 2, fullDay: 3, run: 2 }, HUGE = 25;

// the kind of event, first match wins: a storm that kills people is a storm, a vote about the strikes is about the strikes
const WAR = /\b(?:air)?strikes?(?! (?:a |an |the )?(?:deal|agreement|out|gold))\b|\bstruck\b|\bairstrikes?\b|\b(?:attack(?:s|ed)?|bomb(?:s|ed|ing|ings)?|missiles?|drones?|invasion|invade[sd]?|troops|offensive|war|military)\b/i;
const KINDS = [
  ['labor', /\b(?:workers?|unions?|labou?r|walkout|picket\w*) .*strikes?\b|\bstrikes? .*(?:workers?|unions?)\b/i],
  ['game', /\b(?:baseball|soccer|football|basketball|world cup|playoffs?|finals?|innings?|olympics?|vs\.?)\b/i],
  ['quake', /\b(?:earthquakes?|quakes?|aftershocks?|tsunami)\b/i],
  ['storm', /\b(?:storms?|snow\w*|blizzard|hurricane|tornado(?:es)?|flood\w*|typhoon|cyclone)\b/i],
  ['shooting', /\b(?:shootings?|shooters?|gunm[ae]n|shot)\b/i],
  ['war', WAR],
  ['crash', /\b(?:crash(?:es|ed)?|derail\w*|collision|collides?)\b/i],
  ['fire', /\b(?:wildfires?|fires?|blaze|explosions?|blasts?)\b/i],
  ['outbreak', /\b(?:outbreak|measles|virus|pandemic|flu)\b/i],
  ['court', /\b(?:charge[sd]|indict\w*|arrest\w*|convict\w*|sentence[sd]?|trial|lawsuits?|sue[sd]?|guilty|verdict|fraud|probe|investigat\w*)\b/i],
  ['talks', /\b(?:talks?|negotiat\w*|summit|ceasefire|truce|treaty|nuclear)\b/i],
  ['vote', /\b(?:elections?|polls?|ballots?|candidates?|primary)\b/i],
  ['law', /\b(?:bill|law|act|legislation|tariffs?|sanctions?|ban(?:s|ned)?|rules?|export)\b/i],
  ['money', /\b(?:earnings|shares|stocks?|ipo|merger|acqui\w*|buyout|deal)\b/i],
  ['war', /\b(?:allies|u\.?n\.?|united nations|security council|escalat\w*|diplomatic|retaliat\w*|condemn\w*|(?:staff|pull\w*|withdr\w+|evacuat\w*)\b.*\bembass(?:y|ies)|embassy (?:staff|evac\w*))(?!\w)/i], // what follows a strike, when nothing else says what it is about
];
// R150: people called to testify. The same group (the heads of the AI companies) or two shared names, and a hearing: one subject.
export const HEARINGS = true;
const TESTIFY = /\btestif\w+|\btestimony\b|\bhearings?\b(?! (?:from|loss|aids?|about))|^(?=.*\b(?:senat\w+|house|congress\w*|committee|lawmakers)\b).*\bpanel\b|\bfac(?:es?|ing) (?:congress|lawmakers|senat\w+)\b/i;
const BOSS = /\b(?:Musk|Altman|Zuckerberg|Pichai|Nadella|Amodei|Huang|Hassabis)\b/g, AI = /\bA\.?I\b/, HEADS = /\b(?:CEOs|bosses|chiefs|executives|execs|leaders|heads)\b/i;
export const isHearing = memo1(t => HEARINGS && TESTIFY.test(t)), aiHeads = memo1(t => AI.test(t) && (HEADS.test(t) || new Set(t.match(BOSS)).size > 1));
const oneHearing = (a, b) => { if (!isHearing(a) || !isHearing(b)) return false; if (aiHeads(a) && aiHeads(b)) return true;
  const A = namesOf(a), B = namesOf(b); let n = 0; for (const [c, e] of A) if (B.has(c) && !PLACE(e) && (properName(e, a, b) || e.length > 3)) n++; return n > 1; };
export const kindOf = memo1(t => STORM_WORDS && (NOR.test(t) || deadlyStorm(t)) && areasIn(t).length ? 'storm' : (KINDS.find(([, re]) => re.test(t)) || [isHearing(t) ? 'hearing' : null])[0]); // R144
// Trump, the parties and "Texas" head stories that have nothing to do with each other; a country at war with several is one name, not two
const WIDE = /^(?:u\.?s\.?a?|u\.?n\.?|uk|eu|america|washington|europe|asia|africa|texas|florida|california|ohio|georgia|virginia|york|new|democrats?|republicans?|gop|congress|senate|house|president|states?|united|north|south|east|west|southern|northern|eastern|western|city|county)$/;
const MANY = /^(?:russ|ukra|isra|chin)$/;
const PLACE = e => PLACE_RE.test(e) || DEMONYM_RE.test(e), canon = e => (PLACE(e) ? e.slice(0, 4) : e);
const namesOf = memo1(t => { const m = new Map(); for (const e of linkNames(t)) if (e.length > 2 && !WIDE.test(e) && !NAME_WORDS.has(e) && !NOT_A_NAME.test(e)) m.set(canon(e), e); return m; });
const pair = memo1(key => { const i = key.indexOf('\u0000'), a = key.slice(0, i), b = key.slice(i + 1);
  const x = strikeOf(a), y = strikeOf(b), at = s => s.slice(s.indexOf('>') + 1).split(':')[0]; if (x && y) return at(x) === at(y);
  const A = namesOf(a), B = namesOf(b); let many = 0;
  for (const [c, e] of A) { if (!B.has(c) || kindOf(e)) continue;
    if ((x || y) && PLACE(e) && c !== at(x || y)) continue; // who struck is not what the story is about
    if (!PLACE(e) && !properName(e, a, b)) continue;
    if (!MANY.test(c) || ++many > 1 || c === at(x || y || '>')) return true; }
  return false;
}, 6000);
const FOR = / (?:amid|due to|because of) /i; // R183: a game put off because of a storm is about the game
// a headline, a story, a Briefing row or a Trending row
const T = r => String(typeof r === 'string' ? r : (r && (r.title || (r.item && r.item.title) || r.lead || r.matchedTitle || r.term)) || '');
export function sameSubject(a, b) { a = T(a); b = T(b); if (a === b) return true; if (lookBack(a) || lookBack(b) || stormApart(a, b)) return false; a = firstPart(a); b = firstPart(b); if (a === b || oneHearing(a, b) || tariffKey(a) && tariffKey(a) === tariffKey(b)) return true; const k = kindOf(a); return !!k && k !== 'hearing' && k === kindOf(b) && ((k === 'storm' && isStorm(a) && isStorm(b) && !FOR.test(a) && !FOR.test(b) && (overlap(areasIn(a), areasIn(b)) || (ONE_STORY && areasIn(a).some(x => areasIn(b).includes(x))))) || pair(a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`)); }

// "US strikes Cuba in a major escalation" says what happened; "Democrats prepare … over Trump's Cuba strikes" is what came after
const LATER = /\b(?:meetings?|backlash|fallout|prepares?|responds?|response|questions?|question(?:ed|ing)|weighs?|mulls?|shrugs?|vision|ploy|serves?|why|how|what|explained|analysis|eye opener|live updates?)\b|\?/i;
// R155: "may" and the like make it a maybe only when they belong to the event itself: not in quotation marks, and not after a second part
// ("US strikes Cuba and Trump …") that follows a strike already told
const PERHAPS = /\b(?:could|may|might|should|would)\b/i;
const maybe = t => { if (!PERHAPS.test(t) || !MAYBE_OWN) return PERHAPS.test(t); const s = t.replace(/["“][^"”]*["”]|(^|\W)['‘].*?['’](?!\w)/g, '$1'), i = s.search(/,? and /); return PERHAPS.test(i > 0 && struckFirst(s.slice(0, i)) && !/strikes? (?:on|in|at|against)\b/i.test(s.slice(0, i)) ? s.slice(0, i) : s); };
export const saysWhat = memo1(t => { const k = kindOf(t); if (!k || reacts(t) || background(t) || LATER.test(t) || maybe(t) || (k === 'war' && !WAR.test(t))) return false;
  return kindOf(t.split(/\s(?:over|after|amid|as|following|for)\s/i)[0]) === k && (!strikeOf(t) || struckFirst(t)); });

const outletsOf = r => (r._impParts || {}).outlets || r.outlets || r.clusterSize || r._clusterSize || 1, newest = r => Math.max(...(r._members || r._clusterMembers || [r]).map(m => +new Date(m.pubDate) || 0));
const what = r => saysWhat(T(r));
// who stays: the one that says what happened, then the most outlets
export const staysFirst = (a, b) => what(b) - what(a) || outletsOf(b) - outletsOf(a);
// A gate for a list filled from the top: may(row) says whether its subject still has a place, add(row) takes one.
export function places(max) { const got = []; return { may: r => !SUBJECT_LIMITS || got.filter(g => sameSubject(g, r)).length < max, add: r => { got.push(r); } }; }
// rows (best first) → { kept, left }: at most `max` of a subject, the ones that stay standing where its first ones stood.
// `taken`: the subject's rows higher on the page count too. With fewer than `min` rows there is nothing else worth
// showing, and the subject gets its places back.
export function limit(rows, max, { taken = [], min = 0 } = {}) {
  const p = places(max), stay = new Set(), kept = [], left = []; rows = rows || []; taken.forEach(p.add);
  for (const r of [...rows].sort(staysFirst)) if (p.may(r)) { p.add(r); stay.add(r); }
  if (stay.size === rows.length) return { kept: rows, left };
  for (const r of rows) { if (kept.includes(r)) continue; if (!stay.has(r)) left.push(r); const x = stay.has(r) ? r : rows.find(o => stay.has(o) && !kept.includes(o) && sameSubject(o, r)); if (x) kept.push(x); }
  while (kept.length < min && left.length) kept.push(left.shift());
  return { kept, left };
}

// TOP STORIES. rows: the six in order; pool: every other entry, best first; fits(row, rows): the block's own caps.
// → { rows, left }. A subject over its limit keeps its best rows; the free place goes to the next story two outlets carry,
// then to whatever today's rules allow, and back to the subject when there is nothing else.
export function limitTop(rows, pool, { fits = () => true, max = MAX.top, spare = () => [], oneHearing: one = false, wide = null } = {}) {
  let left = [], out = [...rows]; if (!SUBJECT_LIMITS) return { rows, left };
  const seen = new Set(), huge = [], tight = xs => one && xs.some(x => isHearing(T(x))) && xs.some(x => outletsOf(x) < 4), // R150: one hearing, one place, unless four outlets carry each
    room = r => { const m = tight([r, ...out.filter(o => sameSubject(o, r))]) ? 1 : huge.some(h => sameSubject(h, r)) ? MAX.topHuge : max; return out.filter(o => sameSubject(o, r)).length < m; };
  for (const r of rows) {
    const own = rows.filter(x => !seen.has(x) && sameSubject(x, r)); own.forEach(x => seen.add(x)); if (own.length < 2) continue;
    const more = pool.filter(x => !own.includes(x) && sameSubject(x, r)), all = [...own, ...more], big = familySet(all.flatMap(x => x._members || [x])).size >= HUGE; if (big) huge.push(r);
    // the headline that says what happened belongs here even when its follow-ups outscored it
    const plain = own.some(what) ? [] : more.filter(x => outletsOf(x) > 1 && what(x) && fits(x, out.filter(y => !own.includes(y)))).sort(staysFirst).slice(0, 1);
    const best = [...own, ...plain].sort(staysFirst).slice(0, big ? MAX.topHuge : max), stay = tight(best) ? best.slice(0, 1) : best, gone = own.filter(x => !stay.includes(x)); if (!gone.length && !plain.length) continue;
    left.push(...gone); out = out.flatMap(x => (x === gone[0] ? plain : gone.includes(x) ? [] : [x])); if (!gone.length) out.push(...plain.filter(() => out.length < 6));
  }
  for (const pick of [() => pool.filter(x => outletsOf(x) > 1), spare]) if (out.length < rows.length) for (const x of pick()) if (out.length < rows.length && !out.includes(x) && !left.includes(x) && room(x) && fits(x, out)) out.push(x);
  while (out.length < rows.length && left.length) out.push(left.shift());
  if (wide) for (const x of pool) { if (out.includes(x) || left.includes(x) || !wide(x)) continue; // R149, R181: nor does a row fewer outlets carry keep a place from one of these
    const n = Math.max(2, outletsOf(x) > 5 && outletsOf(x) - 1); let i = out.length - 1; while (i > 0 && outletsOf(out[i]) > n) i--; if (i < 1) break; const was = out, no = out[i]; out = out.filter(o => o !== no); if (room(x) && fits(x, out)) { out.splice(i, 0, x); left.push(no); } else out = was; }
  return left.length || out.length !== rows.length ? { rows: out, left } : { rows, left };
}
// the first shown story of a subject carries what gave up a place, for "+N more on"
export function withLeft(rows, left) { let free = left; return free.length ? rows.map(r => { const own = free.filter(l => sameSubject(l, r)); free = free.filter(l => !own.includes(l)); return own.length ? { ...r, _left: own } : r; }) : rows; }
// the plain news stands above its follow-up, which leads only when it is newer and three more outlets carry it
export function plainFirst(rows, asked = () => true) {
  if (!SUBJECT_LIMITS) return rows; const out = [...rows];
  for (let i = 0; i < out.length; i++) { const f = out[i]; if (what(f) || !asked(T(f))) continue;
    const j = out.findIndex((p, k) => k > i && what(p) && sameSubject(p, f) && (background(T(f)) || !(newest(f) > newest(p) && outletsOf(f) >= outletsOf(p) + 3))); if (j > 0) { out[i] = out[j]; out[j] = f; } }
  return out;
}
// Latest: never more than two in a row; the next other story moves up
export function noRuns(rows, max = MAX.run) {
  if (!SUBJECT_LIMITS || !rows || rows.length <= max) return rows; const rest = [...rows], out = []; let moved = false;
  while (rest.length) { const tail = out.slice(-max), full = r => tail.length === max && tail.every(o => sameSubject(o, r));
    let i = 0; if (full(rest[0])) { i = rest.findIndex(r => !full(r)); if (i < 0) i = 0; else moved = true; } out.push(rest.splice(i, 1)[0]); }
  return moved ? out : rows;
}
// what else the page holds on a shown story's subject, newest first (for "+N more on")
export function moreOn(shown, items, keyOf) {
  const out = []; if (!SUBJECT_LIMITS) return out; const done = [], placed = new Set(shown.flatMap(a => [a, ...(a._members || [])]).filter(x => x && x.title).map(keyOf));
  for (const a of shown) { if (!kindOf(a.title) || done.some(d => sameSubject(d, a))) continue; done.push(a);
    const n = shown.filter(b => sameSubject(a, b)).length, seen = new Set(), rows = [];
    for (const x of [...shown.flatMap(s => s._left || []), ...items]) { const k = x && x.title && keyOf(x); if (!k || seen.has(k) || placed.has(k) || isRoundup(x) || !sameSubject(a, x)) continue; seen.add(k); rows.push(x); }
    if (rows.length >= (n > 1 ? 1 : 2) || rows.length && shown.some(s => (s._left || []).some(x => sameSubject(x, a)))) out.push([a, rows.sort((x, y) => new Date(y.pubDate) - new Date(x.pubDate))]); }
  return out;
}
