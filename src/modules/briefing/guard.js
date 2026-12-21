// R17 (c)+(d): the Briefing's AI input passes the same quality filter as everything else, and the AI's
// output is checked against that input — every number and proper noun in a sentence must appear in an
// input title, else the sentence is dropped and logged. Live: one Motley Fool headline came back as
// "McDonald's is set to pay its first dividend as a Dividend King ahead of 2027" (it has paid for
// decades). Pure, node-tested.
import { headlineQuality } from '../top-headlines/select.js';

export const briefingInputOk = a => !!(a && a.title) && !headlineQuality(a.title);

// words that start sentences / are generic caps — never treated as a claim to verify
const COMMON = new Set('the a an and but or so in on at as by for of to from with this that these those it its their there here meanwhile also today tonight yesterday tomorrow now after before while when where why how what who which investors markets market stocks shares analysts officials experts lawmakers residents traders elsewhere separately plus overall still yet expect watch ceo cfo us u.s uk eu ai gdp ipo etf ev'.split(' '));
const norm = s => String(s || '').toLowerCase().replace(/[’']s\b/g, '').replace(/[’']/g, '');
const numsOf = s => (String(s || '').replace(/(\d),(\d{3})/g, '$1$2').match(/\d+(?:\.\d+)?/g) || []);

export function sentencesOf(text) {
  return String(text || '').split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/).map(x => x.trim()).filter(Boolean);
}

// → { kept: [sentence], dropped: [{ sentence, missing: [token] }] }
export function guardSentences(sentences, inputTitles) {
  const hay = norm((inputTitles || []).join('  |  '));
  const hayNums = new Set(numsOf((inputTitles || []).join(' ')));
  const kept = []; const dropped = [];
  for (const s of sentences || []) {
    const missing = [];
    for (const n of numsOf(s)) if (!hayNums.has(n)) missing.push(n);
    for (const w of String(s).match(/\b[A-Z][\w’'.&-]*(?:\s+[A-Z][\w’'.&-]*)*/g) || []) {
      // a run of capitalised words ("Dividend King", "Eli Lilly") — check each word that carries meaning
      for (const part of w.split(/\s+/)) {
        const p = norm(part).replace(/[.]+$/, '');
        if (!p || p.length < 2 || COMMON.has(p)) continue;
        if (!new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(hay)) missing.push(part.replace(/[’']s$/, ''));
      }
    }
    if (missing.length) dropped.push({ sentence: s.slice(0, 160), missing: [...new Set(missing)].slice(0, 6) }); else kept.push(s);
  }
  return { kept, dropped };
}
