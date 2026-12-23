// R79 — photo galleries, quizzes, listicles and "Watch:" pages are FORMATS, not news. They may sit in a list;
// they do not lead a page while a real news story is nearly as widely covered. Pure, node-tested.
import { memo1 } from '../clustering/memo.js';
export const GALLERY_RATIO = 0.7;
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
// one full name in both titles ("Clint Eastwood") — the gallery belongs to that news story
const namesOf = memo1(t => new Set((String(t || '').replace(/^[^:]{3,16}:\s*/, '').replace(/[’']s\b/g, '').match(/\b[A-Z][\p{L}'’-]+(?= [A-Z])/gu) || []).map(w => { const m = new RegExp(`\\b${w} ([A-Z][\\p{L}'’-]+)`, 'u').exec(String(t).replace(/[’']s\b/g, '')); return m ? `${w} ${m[1]}`.toLowerCase() : ''; }).filter(Boolean)));
export const sharesName = (a, b) => { const x = namesOf(a), y = namesOf(b); for (const n of x) if (y.has(n)) return true; return false; };
