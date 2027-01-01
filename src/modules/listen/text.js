// R47 — Listen text layer (pure, node-testable). One contract for every page/module:
//   toSpeech() -> { title, items: [{ id, text, kind }] }
// This file turns that into speakable text: sentence chunks (<=180 chars, abbreviations kept whole),
// numbers spoken as words with units, and page digests (top 5, <=25 words each, <=1,500 chars,
// closing line). Never spoken: images, ads, nav, controls, marquee, duplicate outlets, "Read more".

export const CHUNK_MAX = 180;
export const DIGEST_MAX_CHARS = 1500;
export const ITEM_MAX_WORDS = 25;
export const DIGEST_ITEMS = 5;

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function under1000(n) {
  const h = Math.floor(n / 100), r = n % 100; const out = [];
  if (h) out.push(ONES[h] + ' hundred');
  if (r) out.push(r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? '-' + ONES[r % 10] : ''));
  return out.join(' ') || 'zero';
}
export function intToWords(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n === 0) return 'zero';
  const scales = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
  const out = [];
  for (const [v, w] of scales) if (n >= v) { out.push(under1000(Math.floor(n / v)) + ' ' + w); n %= v; }
  if (n) out.push(under1000(n));
  return out.join(' ');
}
/** "71.4" -> "seventy-one point four"; "-2.35" -> "minus two point three five". */
export function numberToWords(str) {
  const s = String(str).replace(/,/g, '');
  const neg = s.startsWith('-') || s.startsWith('−');
  const [i, d] = s.replace(/^[-−+]/, '').split('.');
  let w = intToWords(i || 0);
  if (d) w += ' point ' + d.split('').map(c => ONES[Number(c)] || c).join(' ');
  return (neg ? 'minus ' : '') + w;
}
const SCALE = { K: 'thousand', k: 'thousand', M: 'million', B: 'billion', T: 'trillion', bn: 'billion', mn: 'million' };
// R161 — money and percentages the way a person says them. An amount is a number, then maybe its size ("B", "bn", "billion"); it never
// swallows the space before the next word, and the size is said before "dollars".
export const MONEY_WORDS = true;
const SIZE = { ...SCALE, m: 'million', b: 'billion', t: 'trillion', BN: 'billion', MN: 'million', MM: 'million' }, sizeWord = x => (x ? ' ' + (SIZE[x] || x.toLowerCase()) : '');
const AMOUNT = '(\\d(?:[\\d,]*\\d)?(?:\\.\\d+)?)', SIZES = '(?:\\s?(bn|BN|mn|MN|MM|[KkMmBbTt])|[\\s-]?([Tt]housand|[Mm]illion|[Bb]illion|[Tt]rillion))?', STOP = '(?![\\w]|[.,]\\d)';
const RANGE = new RegExp(`\\$\\s?${AMOUNT}(?:\\s?[-–—]\\s?\\$|[-–—])${AMOUNT}${SIZES}(?!%)${STOP}`, 'g'), DOLLARS = new RegExp(`(?:(?<![\\w%])([+\\-−]))?\\$\\s?${AMOUNT}${SIZES}${STOP}`, 'g');
const whole = n => n.replace(/\.0+$/, '');
function dollars(n, size) {
  const c = !size && /^([\d,]+)\.(\d\d)$/.exec(n); // two decimals are cents
  if (c && c[2] !== '00') { const cents = `${intToWords(+c[2])} cent${c[2] === '01' ? '' : 's'}`; return +c[1].replace(/,/g, '') ? `${dollars(c[1])} and ${cents}` : cents; }
  return `${numberToWords(whole(n))}${size || ''} dollar${whole(n) === '1' && !size ? '' : 's'}`;
}
function speakMoney(t) {
  t = t.replace(/\bUS\$/g, '$').replace(/(\w)\$(?=\s?\d)/g, '$1 $');
  t = t.replace(RANGE, (_, a, b, s, w) => `${numberToWords(whole(a))} to ${dollars(b, sizeWord(s || w))}`);
  t = t.replace(DOLLARS, (_, sg, n, s, w) => `${sg === '-' || sg === '−' ? 'minus ' : ''}${dollars(n, sizeWord(s || w))}`);
  t = t.replace(/(\d[\d,]*(?:\.\d+)?)%?[-–—](\d[\d,]*(?:\.\d+)?)\s?%/g, (_, a, b) => `${numberToWords(whole(a))} to ${numberToWords(whole(b))} percent`);
  t = t.replace(/([+\-−])(\d[\d,]*(?:\.\d+)?)\s?%/g, (_, sg, n) => `${sg === '+' ? 'up' : 'down'} ${numberToWords(whole(n))} percent`);
  return t.replace(/(\d[\d,]*(?:\.\d+)?)\s?%(?=(\w)?)/g, (_, n, next) => `${numberToWords(whole(n))} percent${next ? ' ' : ''}`);
}
/** Speak numbers with units, never raw symbols: "$71.4" -> "seventy-one point four dollars",
 *  "+1.2%" -> "up one point two percent", "$3.1B" -> "three point one billion dollars". */
export function speakNumbers(text) {
  let t = String(text || '');
  t = t.replace(/\$\s?(\d+(?:\.\d+)?)\s?\/\s?MMBtu\b/gi, (_, n) => `${numberToWords(n)} dollars per million B T U`);
  if (MONEY_WORDS) t = speakMoney(t); else {
    t = t.replace(/([+\-−])?\$\s?(\d[\d,]*(?:\.\d+)?)\s?(bn|mn|[KkMBT])?\b/g, (_, sg, n, sc) => `${sg === '-' || sg === '−' ? 'minus ' : ''}${numberToWords(n)}${sc ? ' ' + SCALE[sc] : ''} dollars`);
    t = t.replace(/([+\-−])(\d[\d,]*(?:\.\d+)?)\s?%/g, (_, sg, n) => `${sg === '+' ? 'up' : 'down'} ${numberToWords(n)} percent`);
    t = t.replace(/(\d[\d,]*(?:\.\d+)?)\s?%/g, (_, n) => `${numberToWords(n)} percent`);
  }
  t = t.replace(/(\d[\d,]*(?:\.\d+)?)\s?°\s?F\b/g, (_, n) => `${numberToWords(n)} degrees`);
  t = t.replace(/(\d+(?:\.\d+)?)\s?\/\s?MMBtu\b/gi, (_, n) => `${numberToWords(n)} per million B T U`);
  t = t.replace(/(^|[^\w.])(\d{1,3}(?:,\d{3})+|\d+\.\d+|\d+)(?!\w|\.\d)/g, (m, pre, n) => /^(19|20)\d\d$/.test(n) ? m : pre + numberToWords(n));
  return t.replace(/&/g, ' and ').replace(/\s{2,}/g, ' ').trim();
}

const ABBR = /\b(?:U\.S|U\.K|U\.N|E\.U|D\.C|Mr|Mrs|Ms|Dr|St|Jr|Sr|Gov|Sen|Rep|Gen|Lt|Col|Inc|Co|Corp|Ltd|vs|No|Mt|Ft|a\.m|p\.m|e\.g|i\.e|etc|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.$/i;
// R172: a sentence also ends at a full stop inside its closing quote mark ("misbehaving." "They're …"), straight or curly. After "!" or "?" only when
// a new quote opens, because "Are we done?" Smith asked is one sentence.
export const QUOTE_END = true;
const ENDS = QUOTE_END ? /(?<=[.!?])\s+|(?<=\.["'”’]{1,2})\s+(?=["'“‘]?[A-Z0-9])|(?<=[!?]["'”’]{1,2})\s+(?=["'“‘][A-Z0-9])/ : /(?<=[.!?])\s+/;
/** Sentence split that keeps "U.S." / "Mr." / "a.m." whole. */
export function splitSentences(text) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (!s) return [];
  const out = []; let cur = '';
  const parts = s.split(ENDS);
  for (const p of parts) {
    cur = cur ? cur + ' ' + p : p;
    const lastWord = cur.split(' ').pop();
    if (ABBR.test(lastWord) || /\b[A-Z]\.$/.test(lastWord)) continue; // abbreviation / initial: keep going
    out.push(cur); cur = '';
  }
  if (cur) out.push(cur);
  return out;
}
/** Chunks of <= max chars on sentence boundaries; an over-long sentence splits at , ; : then spaces. */
export function chunkText(text, max = CHUNK_MAX) {
  const out = [];
  for (const sent of splitSentences(text)) {
    if (sent.length <= max) { out.push(sent); continue; }
    let rest = sent;
    while (rest.length > max) {
      const win = rest.slice(0, max);
      let cut = Math.max(win.lastIndexOf(', '), win.lastIndexOf('; '), win.lastIndexOf(': '));
      if (cut < max * 0.4) cut = win.lastIndexOf(' ');
      if (cut <= 0) cut = max - 1;
      out.push(rest.slice(0, cut + 1).trim()); rest = rest.slice(cut + 1).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

const NEVER = /\b(read more|continue reading|click here|subscribe|advertisement|sponsored)\b.*$/i;
export function cleanForSpeech(text) {
  return String(text || '').replace(/<[^>]+>/g, ' ').replace(/https?:\/\/\S+/g, '').replace(NEVER, '')
    .replace(/[…]+$/, '').replace(/[•·|]+/g, ', ').replace(/\s{2,}/g, ' ').trim();
}
export function clampWords(text, n = ITEM_MAX_WORDS) {
  const w = String(text || '').split(/\s+/).filter(Boolean);
  if (w.length <= n) return w.join(' ');
  return w.slice(0, n).join(' ').replace(/[,;:]$/, '') + '.';
}
/** One spoken line for a story row: headline + "N outlets" + ladder label + one-line why (<=25 words). */
export function storyLine({ title, outlets, ladder, why } = {}) {
  const bits = [cleanForSpeech(title).replace(/[.!?]?$/, '.')];
  if (outlets && outlets > 1) bits.push(`${outlets} outlets.`);
  if (ladder) bits.push(`${cleanForSpeech(ladder)}.`);
  if (why) bits.push(cleanForSpeech(why).replace(/[.!?]?$/, '.'));
  return clampWords(bits.join(' '));
}

/** Page digest from a toSpeech() payload. Briefing: all 5; Markets: indexes + 3 movers (caller picks);
 *  every other page: top 5. Ends "That's the top five on <Page>." (+ "Not financial advice." for Markets). */
export function buildDigest(payload, { page, label, max = DIGEST_ITEMS, nfa = false } = {}) {
  const name = label || (payload && payload.title) || page || 'this page';
  const whole = !!(payload && payload.whole); // R167: read all of it, nothing left out for length
  const items = ((payload && payload.items) || []).filter(x => x && x.text).slice(0, whole ? 99 : max);
  const seen = new Set(); const lines = [];
  for (const it of items) {
    const line = speakNumbers(whole ? cleanForSpeech(it.text) : clampWords(cleanForSpeech(it.text)));
    const k = line.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!k || seen.has(k)) continue; seen.add(k); lines.push({ id: it.id, kind: it.kind, text: line });
  }
  const n = lines.length;
  const own = payload && payload.closing;
  const closing = n && own ? own : n ? `That's the top ${n === 5 ? 'five' : intToWords(n)} on ${name}.` : `Nothing to read on ${name} right now.`;
  const tail = nfa ? ' Not financial advice.' : '';
  let budget = (whole ? 2e4 : DIGEST_MAX_CHARS) - closing.length - tail.length - 2;
  const kept = [];
  for (const l of lines) { if (l.text.length + 1 > budget) break; kept.push(l); budget -= l.text.length + 1; }
  const closingK = kept.length === n || own ? closing : `That's the top ${intToWords(kept.length)} on ${name}.`;
  const text = [...kept.map(l => l.text), closingK + tail].join(' ');
  return { title: name, items: kept, closing: closingK + tail, text };
}
