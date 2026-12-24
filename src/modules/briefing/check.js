// R107 — THE BRIEFING NEVER INVENTS. Every sentence is checked against its OWN story only: that headline, that feed's
// description, that outlet's name. Each meaningful word must be in there (word endings aside). One plain word outside is
// allowed, and only from NEUTRAL: a word that can change what happened never is. Pure, no imports, node-tested.
const set = s => new Set(s.split(/\s+/));
// words that carry no fact of their own: never checked
const PLAIN = set(`a an the this that these those it its he she him her his they them their theirs we our you your who whom whose which what when where how there here
 of to in on at by for from with into onto upon over under between among through during before against about around across near within toward towards off out up down per via
 and or but nor than then while if though although both either also too still again just yet so
 is are was were be been being am has have had having do does did doing will would can could may might
 says said say saying after as amid new now today following according meanwhile`);
const NEUTRAL = set(`move plan face set take make get give put come go remain look call name report announce tell note include involve use work group company firm
 official government authority country city state people person team side leader agency area region part step effort news story latest late early overnight morning
 day week month year recent another other several next bring see begin start way time place matter issue case decision`);
// causes, judgments, extremes, sizes and outcomes: reported by name in the debug report (any other outside word fails too, just not on its own)
const LOADED = set(`because due owing thanks therefore hence cause spark trigger fuel prompt lead drive force blame fear worry concern reckless controversial shocking stunning surprising
 dramatic massive huge major sweeping historic unprecedented record first last worst best most least biggest largest highest lowest only ever never always every all entire
 double triple half dozen hundred thousand million billion trillion percent must should critical crucial key deadly dangerous illegal secret sudden finally even`);
const PAST = Object.fromEntries('said:say bought:buy sold:sell won:win rose:rise risen:rise fell:fall fallen:fall struck:strike held:hold led:lead met:meet brought:bring began:begin gave:give given:give took:take taken:take went:go gone:go made:make found:find lost:lose paid:pay sent:send built:build grew:grow broke:break broken:break spoke:speak left:leave sought:seek fought:fight told:tell kept:keep became:become chose:choose chosen:choose drew:draw drove:drive flew:fly froze:freeze frozen:freeze knew:know ran:run saw:see seen:see shot:shoot stood:stand stole:steal stolen:steal thought:think threw:throw wrote:write written:write caught:catch dead:die died:die dying:die death:die spent:spend swept:sweep sank:sink sunk:sink dealt:deal felt:feel meant:mean won\'t:will'.split(' ').map(x => x.split(':')));
const SAME = { chinese: 'china', dutch: 'netherlands', british: 'uk', britain: 'uk', american: 'us', americans: 'us', french: 'france', german: 'germany', spanish: 'spain', swiss: 'switzerland', greek: 'greece', bn: 'billion', mn: 'million', tn: 'trillion', gw: 'gigawatt', mw: 'megawatt', bpd: 'barrel', pct: 'percent', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', govt: 'government', xmas: 'christmas' };
const flat = s => String(s || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\bU\.\s?S\.?(?:A\.?)?(?![a-z])/g, 'US').replace(/\bUnited States\b/g, 'US').replace(/\bU\.\s?K\.?(?![a-z])|\bUnited Kingdom\b/g, 'UK').replace(/\bFederal Reserve\b/g, 'Fed').replace(/\bEuropean Union\b/g, 'EU')
  .replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d)\s?(bn|mn|tn|gw|mw|b|m|k)\b/gi, (_, d, u) => `${d} ${{ b: 'billion', m: 'million', k: 'thousand' }[u.toLowerCase()] || u}`).replace(/%/g, ' percent ');
export function stem(w) {
  w = w.toLowerCase().replace(/'s$|s'$/, ''); w = PAST[w] || SAME[w] || w; if (/\d/.test(w)) return w; if (w.length < 4) return w.replace(/e$/, '');
  w = w.replace(/ies$|ied$/, 'y').replace(/(ss|sh|ch|x|z)es$/, '$1').replace(/([^s])s$/, '$1').replace(/ly$/, ''); if (w.length > 5) w = w.replace(/(ing|ed|er)$/, ''); else w = w.replace(/([^e])ed$/, '$1');
  return w.replace(/([bdgklmnprt])\1$/, '$1').replace(/e+$/, '');
}
const tokens = s => flat(s).match(/\d+(?:\.\d+)?|[\p{L}][\p{L}']*/gu) || [];
const near = (a, b) => a === b || (Math.min(a.length, b.length) > 4 && Math.abs(a.length - b.length) < 4 && (a.startsWith(b) || b.startsWith(a)));
const NO = /\b(not|no|never|none|without|den(?:y|ies|ied)|cannot)\b|n't\b/i;
const MAYBE = /\b(may|might|could|alleg\w+|reportedly|consider\w*|weigh\w*|plans?|planning|propos\w+|seeks?|seeking|accus\w+|suspect\w*|threat\w*|expect\w*|likely|if|would|will|set to|aims?|wants?|possible|possibly|eyes)\b/i;
const NAME = /^\p{Lu}/u;
// tags, entities, "The post … appeared first on …" and a description that only repeats the headline all go
export function cleanDesc(desc, title = '', max = 240) {
  let d = String(desc || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]*(?:>|$)/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;|&#34;|&ldquo;|&rdquo;/g, '"').replace(/&#0?39;|&apos;|&rsquo;|&lsquo;|&#821[67];/g, "'").replace(/&#?\w+;/g, ' ')
    .replace(/\bThe post .{0,200}appeared first on.*$/i, ' ').replace(/\b(?:continue reading|read more|read the full (?:story|article)|click here)\b.*$/i, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
  const T = new Set(tokens(title).map(stem)), extra = tokens(d).filter(w => !PLAIN.has(w.toLowerCase()) && !T.has(stem(w))); if (extra.length < 3) return '';
  if (d.length > max) { d = d.slice(0, max); const dot = d.lastIndexOf('. '); d = dot > max / 2 ? d.slice(0, dot + 1) : d.replace(/\s+\S*$/, ''); }
  return d;
}
// Does this headline say that something happened? "US natural gas storage" does not.
const VERBS = set([...set('say add adopt agree aim allow announce appeal approve argue arrest ask attack avoid back ban beat become begin block blast boost break bring build buy call cancel charge clash claim clear climb close collapse confirm consider continue convict cost cover crash create cut damage deal decide declare defeat delay demand deny deploy destroy die disrupt double draw drive drop ease eliminate emerge end enter evacuate expand expect expel explode extend face fail fall fear fight file find fine fire fix flee flood force free freeze gain get give go grant grow halt have head hear help hire hit hold host impose improve increase indict injure invest investigate issue join jump keep kill know land launch lay leave lift lose lower make meet merge miss move name near need offer open oppose order oust overtake pass pay plan pledge plunge post prepare press probe propose prove pull push put raise rally reach rebound recall receive recover reject release remain remove replace require rescue resign return reveal rise rule run sack sanction save see seek seize sell send sentence set settle shift shut sign sink slam slash slide slip slow soar spark spend split stall stand start stay steal stop strike sue suffer suspend swap sweep take target tell test threaten top trade transfer triple trim try tumble turn unveil urge veto visit vote vow walk want warn weigh win withdraw yield accuse agree bring secure tap tighten withhold welcome acquire accept admit'.replace(/\s+/g, ' '))].map(stem).join(' '));
const NOUNISH = /^(storage|charges|orders|votes|deals|plans|claims|costs|issues|names|needs|offers|calls|fears|fires|floods|tests|trades|gains|losses|moves|posts|reports|rules|sales|stands|stops|strikes|wins|heads|hits|hires|backs|covers|lands|leaves|lifts|tops|turns|visits|results|shares|celebrities|series|news)$/i;
export function hasVerb(title) {
  const w = tokens(title); if (/\b(is|are|was|were|will|has|have|had|can|could|may|might|would|isn't|aren't|won't|didn't|doesn't)\b/i.test(title) || /\S to [a-z]{2,}\b/.test(title)) return true;
  return w.some((x, i) => i > 0 && VERBS.has(stem(x)) && !(NOUNISH.test(x) && i === w.length - 1) && !(x.toLowerCase() === 'trade' && /^(talks?|deals?|war|truce|pact|policy|gap|deficit)$/i.test(w[i + 1] || '')));
}
export const sendable = a => !!(a && a.title) && !!(a.about || (hasVerb(a.title) && !/\?\s*$/.test(a.title)));

// → null when the sentence says nothing its story does not, else the reason
export function whyNot(sentence, item, { extra = [] } = {}) {
  const src = `${item.title} . ${item.about || ''}`, S = tokens(sentence), T = tokens(`${src} . ${item.source || ''}`), have = [...new Set([...T, ...extra.flatMap(tokens)].map(stem))], nums = new Set(have.filter(x => /^\d/.test(x))), has = x => have.some(h => near(h, x));
  if (!S.length) return 'empty';
  const f = flat(sentence), starts = new Set([...f.matchAll(/(?:^|[.!?:]\s+["'(]*|^["'(]+)([\p{L}][\p{L}']*)/gu)].map(m => m[1])), out = [];
  for (const w of S) {
    const s = stem(w), l = w.toLowerCase(); if (/^\d/.test(s)) { if (!nums.has(s)) return `number not in the story: ${w}`; continue; }
    if (PLAIN.has(l) || l.length < 2 || has(s)) continue;
    if (NAME.test(w) && !starts.has(w)) return `name not in the story: ${w}`;
    if (LOADED.has(l) || [...LOADED].some(x => stem(x) === s)) return `cause, judgment or extreme: ${w}`;
    if (!out.includes(w)) out.push(w);
  }
  if (out.length > 1) return `words not in the story: ${out.slice(0, 5).join(', ')}`;
  if (out.length && ![...NEUTRAL].some(x => stem(x) === stem(out[0]))) return `word not in the story: ${out[0]}`;
  if (NO.test(sentence) && !NO.test(src)) return 'says "not", the story does not';
  if (NO.test(item.title) && !NO.test(sentence)) return 'the story says "not", the sentence does not';
  if (/\b(may|might|could|alleg\w+|reportedly|consider\w*|weighs?|threaten\w*|propos\w+|accus\w+|suspected|likely)\b/i.test(item.title) && !MAYBE.test(sentence)) return 'drops the "may" or "alleged"';
  const low = tokens(src).map(x => x.toLowerCase()), sl = S.map(x => x.toLowerCase()); // "to bring charges" is not "brought charges"
  for (let i = 1; i < low.length; i++) if (low[i - 1] === 'to' && low[i].length > 2) { const v = stem(low[i]), t = sl.find((x, k) => x !== low[i] && (PAST[x] || /ed$/.test(x)) && stem(x) === v && !low.includes(x) && !/^(is|are|be|been|was|were)$/.test(sl[k - 1] || '')); if (t && !sl.some((x, k) => x === low[i] && sl[k - 1] === 'to')) return `not done yet: ${t}`; }
  const h = tokens(item.title), v = h.findIndex((x, i) => i > 0 && !NAME.test(x) && VERBS.has(stem(x))), one = h.slice(0, Math.max(0, v)).find(x => NAME.test(x) && !PLAIN.has(x.toLowerCase())), two = v > 0 ? h.slice(v + 1).find(x => NAME.test(x)) : null; // who did it to whom
  if (one && two && stem(one) !== stem(two)) { const at = x => S.findIndex(y => stem(y) === stem(x)), a = at(one), b = at(two), k = at(h[v]); if (b >= 0 && k > b && a > k && !S.slice(b, a).some(x => /^(by|from|after|as|in|with|over|when|while|and|at|to|for|against|of|on)$/i.test(x))) return `who did what is turned around: ${two}, ${one}`; }
  return null;
}
const tidy = s => String(s || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim(), dot = s => (/[.!?]["”')]?$/.test(s) ? s : `${s}.`);
// "[1] … [2] …" → checked. Failed sentence → that story's own headline. More than half failed → no paragraph at all.
// → { body, headlinesOnly, sentences: [{ n, item, sentence, replaced, why }] }
export function checkLines(text, items) {
  const parts = String(text || '').split(/\[(\d{1,2})\]\s*[:.)-]?\s*/), by = new Map();
  for (let i = 1; i < parts.length; i += 2) { const n = +parts[i], s = tidy(parts[i + 1]); if (items[n - 1] && s) by.set(n, by.has(n) ? `${by.get(n)} ${s}` : s); }
  if (!by.size) for (const s of tidy(text).split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/)) { const w = new Set(tokens(s).map(stem)); let best = 0, n = 0; items.forEach((a, i) => { const c = tokens(a.title).filter(x => !PLAIN.has(x.toLowerCase()) && w.has(stem(x))).length; if (c > best && !by.has(i + 1)) { best = c; n = i + 1; } }); if (best > 1) by.set(n, s); }
  const sentences = [...by].sort((a, b) => a[0] - b[0]).map(([n, s]) => { const why = whyNot(s, items[n - 1]); return { n, item: items[n - 1].title, sentence: s, replaced: !!why, why }; });
  const bad = sentences.filter(x => x.replaced).length, headlinesOnly = !sentences.length || bad > sentences.length / 2;
  return { body: headlinesOnly ? '' : sentences.map(x => dot(x.replaced ? x.item : x.sentence)).join(' '), headlinesOnly, sentences };
}
// Answers written from a pile of headlines (the assistant): each sentence must hold up against ONE of them. One that does
// not becomes the headline it is closest to, or goes when it is close to none.
const ASKING = ['biggest top main lead story stories headline headlines page feed cover covers covered coverage mention mentions listed list here related several item items']; 
export function checkAnswer(text, items, question = '') {
  const extra = [question, ...ASKING], out = [], log = [];
  for (const line of String(text || '').split('\n')) {
    const mark = (/^\s*(?:[-•*]|\d+[.)])\s+/.exec(line) || [''])[0], kept = [];
    for (const s of tidy(line.slice(mark.length)).split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/).filter(Boolean)) {
      const S = new Set(tokens(s).map(stem)); let why = 'no story matches', near1 = null, top = 1; if (/\b(not covered|isn't in|aren't in|don't (?:mention|cover|include)|no (?:headline|story|stories|mention))\b/i.test(flat(s))) { kept.push(s); continue; }
      for (const a of items) { const y = whyNot(s, a, { extra }); if (!y) { why = null; break; } const c = tokens(a.title).filter(x => !PLAIN.has(x.toLowerCase()) && S.has(stem(x))).length; if (c > top) { top = c; near1 = a; why = y; } }
      const t = why ? near1 && dot(near1.title) : s; if (t && !kept.includes(t) && !out.join(' ').includes(t)) kept.push(t); if (why) log.push({ sentence: s, item: near1 && near1.title, why });
    }
    if (kept.length) out.push(mark + kept.join(' '));
  }
  return { text: out.join('\n'), log };
}
// "Sources disagree": the shared line and each side's claim must hold up against one of the stories; a side that does not is
// left out, and a disagreement with fewer than two sides left is no disagreement.
export function checkConflicts(r, items) {
  const pool = (items || []).map(a => ({ title: a.title, about: cleanDesc(a.summary, a.title), source: a.source })), ok = s => pool.some(a => !whyNot(s, a, { extra: ['sources outlets agree report'] }));
  return { consensus: r && r.consensus && ok(r.consensus) ? r.consensus : '', conflicts: ((r && r.conflicts) || []).map(c => ({ ...c, positions: (c.positions || []).filter(p => p && p.claim && ok(p.claim)) })).filter(c => c.positions.length > 1) };
}
