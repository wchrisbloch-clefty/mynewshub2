// R107 — THE BRIEFING NEVER INVENTS. Every sentence is checked against its OWN story only: that headline, that feed's
// description, that outlet's name. Each meaningful word must be in there (word endings aside). One plain word outside is
// allowed, and only from NEUTRAL: a word that can change what happened never is. Pure, no imports, node-tested.
const set = s => new Set(s.split(/\s+/));
// words that carry no fact of their own: never checked
const PLAIN = set(`a an the this that these those it its he she him her his they them their theirs we our you your who whom whose which what when where how there here
 of to in on at by for from with into onto upon over under between among through during before against about around across near within toward towards off out up down per via
 and or but nor than then while if though although both either also too still again just yet so
 is are was were be been being am has have had having do does did doing will would can could may might
 says said say saying after as amid new now today following according meanwhile not no nor unless whether`);
const NEUTRAL = set(`move plan face set take make get give put come remain look call name report announce tell note include involve use work group company firm
 official government authority country city state people person team side leader agency area region part step effort news story latest late early overnight morning
 day week month year recent another other several next bring see way time place matter issue case decision hold hit vote`);
// words that say the same thing in the same direction: one of them in the story lets the others in
const ALIKE = `raise rise hike increase more|cut reduce lower slash trim|fire blaze|sue lawsuit suit|lend loan borrow|star feature|find discover unearth|buy purchase acquire acquisition|beat defeat win|die death dead|arrest detain|resign quit|hurt injure wound|begin start launch|end stop halt|supply provide come|ban bar block prohibit|vote ballot|pass approve|sign join|double twice|close closure shut|expand expansion|expect forecast predict outlook|decide decision|reach hit top|fine penalty impose|pay cost price fee|court judge ruling rule|talk negotiate negotiation discuss|children child kid|storm snowstorm blizzard|help aid|firm company|police officer`.split('|').map(g => new Set(g.split(' ')));
// causes, judgments, extremes, sizes and outcomes: reported by name in the debug report (any other outside word fails too, just not on its own)
const LOADED = set(`because due owing thanks therefore hence cause spark trigger fuel prompt lead drive force blame fear worry concern reckless controversial shocking stunning surprising
 dramatic massive huge major sweeping historic unprecedented record first last worst best most least biggest largest highest lowest only ever never always every all entire
 double triple half dozen hundred thousand million billion trillion percent must should critical crucial key deadly dangerous illegal secret sudden finally even`);
const PAST = Object.fromEntries('said:say bought:buy sold:sell won:win rose:rise risen:rise fell:fall fallen:fall struck:strike held:hold led:lead met:meet brought:bring began:begin gave:give given:give took:take taken:take went:go gone:go made:make found:find lost:lose paid:pay sent:send built:build grew:grow broke:break broken:break spoke:speak left:leave sought:seek fought:fight told:tell kept:keep became:become chose:choose chosen:choose drew:draw drove:drive flew:fly froze:freeze frozen:freeze knew:know ran:run saw:see seen:see shot:shoot stood:stand stole:steal stolen:steal thought:think threw:throw wrote:write written:write caught:catch dead:die died:die dying:die death:die spent:spend swept:sweep sank:sink sunk:sink dealt:deal felt:feel meant:mean won\'t:will came:come got:get gotten:get upheld:uphold withdrew:withdraw withdrawn:withdraw spun:spin woke:wake drank:drink'.split(' ').map(x => x.split(':')));
const SAME = { chinese: 'china', dutch: 'netherlands', british: 'uk', britain: 'uk', american: 'us', americans: 'us', french: 'france', german: 'germany', spanish: 'spain', swiss: 'switzerland', greek: 'greece', bn: 'billion', mn: 'million', tn: 'trillion', gw: 'gigawatt', mw: 'megawatt', bpd: 'barrel', pct: 'percent', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', govt: 'government', suing: 'sue', using: 'use', xmas: 'christmas' };
const flat = s => String(s || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\bU\.\s?S\.?(?:A\.?)?(?![a-z])/g, 'US').replace(/\bUnited States\b/g, 'US').replace(/\bU\.\s?K\.?(?![a-z])|\bUnited Kingdom\b/g, 'UK').replace(/\bFederal Reserve\b/g, 'Fed').replace(/\bEuropean Union\b/g, 'EU')
  .replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d)\s?(bn|mn|tn|gw|mw|b|m|k)\b/gi, (_, d, u) => `${d} ${{ b: 'billion', m: 'million', k: 'thousand' }[u.toLowerCase()] || u}`).replace(/%/g, ' percent ');
export function stem(w) {
  w = w.toLowerCase().replace(/'s$|s'$/, ''); w = PAST[w] || SAME[w] || w; if (/\d/.test(w)) return w; if (w.length < 4) return w.replace(/e$|(?<=d)d$/, '');
  w = w.replace(/ies$|ied$/, 'y').replace(/(ss|sh|ch|x|z)es$/, '$1').replace(/([^s])s$/, '$1').replace(/ly$/, ''); if (w.length > 5) w = w.replace(/(ing|ed|er)$/, ''); else w = w.replace(/([^e])ed$/, '$1');
  return w.replace(/([bdgklmnprt])\1$/, '$1').replace(/e+$/, '');
}
// a word never keeps the quote mark beside it: 'Likely' is likely, adversaries' is adversaries
const tokens = s => flat(s).match(/\d+(?:\.\d+)?|[\p{L}]+(?:'[\p{L}]+)*/gu) || [];
const near = (a, b) => a === b || (Math.min(a.length, b.length) > 4 && Math.abs(a.length - b.length) < 5 && (a.startsWith(b) || b.startsWith(a)));
const NO = /\b(not|no|neither|never|none|den(?:y|ies|ied)|cannot)\b|n't\b/i;
const MAYBE = /\b(may|might|could|alleg\w+|reportedly|consider\w*|weigh\w*|plans?|planning|propos\w+|seeks?|seeking|accus\w+|suspect\w*|threat\w*|expect\w*|likely|if|would|will|set to|aims?|wants?|possible|possibly|eyes)\b/i;
const SPEAK = /^(says?|said|warns?|warned|tells?|told|reports?|reported|expect\w*)$/i;
const NAME = /^\p{Lu}/u;
// tags, entities, "The post … appeared first on …" and a description that only repeats the headline all go
const SHORT = /(?:^|[^A-Za-z])(?:[A-Z]|Mrs?|Ms|Dr|St|Sen|Rep|Gov|Gen|Lt|Col|Sgt|Rev|Prof|Jr|Sr|No|vs|Inc|Corp|Co|Ltd)$/; // R119: "… after reports that U.S." is not where a sentence ends
export function cleanDesc(desc, title = '', max = 240) {
  let d = String(desc || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]*(?:>|$)/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;|&#34;|&ldquo;|&rdquo;/g, '"').replace(/&#0?39;|&apos;|&rsquo;|&lsquo;|&#821[67];/g, "'").replace(/&#?\w+;/g, ' ')
    .replace(/\bThe post .{0,200}appeared first on.*$/i, ' ').replace(/\b(?:continue reading|read more|read the full (?:story|article)|click here)\b.*$/i, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
  const T = new Set(tokens(title).map(stem)), extra = tokens(d).filter(w => !PLAIN.has(w.toLowerCase()) && !T.has(stem(w))); if (extra.length < 3) return '';
  if (d.length > max) { d = d.slice(0, max); const dot = [...d.matchAll(/(\S+)\. /g)].filter(m => !SHORT.test(m[1])).map(m => m.index + m[1].length).pop() ?? -1; d = dot > max / 2 ? d.slice(0, dot + 1) : d.replace(/\s+\S*$/, ''); }
  return d;
}
// Does this headline say that something happened? "US natural gas storage" does not.
const VERBS = set([...set('say add adopt agree aim allow announce appeal approve argue arrest ask attack avoid back ban beat become begin block blast boost break bring build buy call cancel charge clash claim clear climb close collapse confirm consider continue convict cost cover crash create cut damage deal decide declare defeat delay demand deny deploy destroy die disrupt double draw drive drop ease eliminate emerge end enter evacuate expand expect expel explode extend face fail fall fear fight file find fine fire fix flee flood force free freeze gain get give go grant grow halt have head hear help hire hit hold host impose improve increase indict injure invest investigate issue join jump keep kill know land launch lay leave lift lose lower make meet merge miss move name near need offer open oppose order oust overtake pass pay plan pledge plunge post prepare press probe propose prove pull push put raise rally reach rebound recall receive recover reject release remain remove replace require rescue resign return reveal rise rule run sack sanction save see seek seize sell send sentence set settle shift shut sign sink slam slash slide slip slow soar spark spend split stall stand start stay steal stop strike sue suffer suspend swap sweep take target tell test threaten top trade transfer triple trim try tumble turn unveil urge veto visit vote vow walk want warn weigh win withdraw yield accuse agree bring secure tap tighten supply lend loan borrow hike beat scrap ditch hand hurt injure escape cancel charter rename reopen restart resume deliver partner back build recruit appoint elect nominate award stun edge rout upset outlast crush hammer dump rescue fund sponsor poach grant shelve revive withhold welcome acquire accept admit'.replace(/\s+/g, ' '))].map(stem).join(' '));
const NOUNISH = /^(storage|charges|orders|votes|deals|plans|claims|costs|issues|names|needs|offers|calls|fears|fires|floods|tests|trades|gains|losses|moves|posts|reports|rules|sales|stands|stops|strikes|wins|heads|hits|hires|backs|covers|lands|leaves|lifts|tops|turns|visits|results|shares|celebrities|series|news)$/i;
export function hasVerb(title) {
  const w = tokens(title); if (/\b(is|are|was|were|will|has|have|had|can|could|may|might|would|isn't|aren't|won't|didn't|doesn't)\b/i.test(title) || /\S to [a-z]{2,}\b/.test(title)) return true;
  return w.some((x, i) => i > 0 && VERBS.has(stem(x)) && !(NOUNISH.test(x) && i === w.length - 1) && !(x.toLowerCase() === 'trade' && /^(talks?|deals?|war|truce|pact|policy|gap|deficit)$/i.test(w[i + 1] || '')));
}
export const sendable = a => !!(a && a.title) && !!(a.about || (hasVerb(a.title) && !/\?\s*$/.test(a.title)));

// → null when the sentence says nothing its story does not, else the reason
export function whyNot(sentence, item, { extra = [] } = {}) {
  const src = `${item.title} . ${item.about || ''}`, S = tokens(sentence), T = tokens(`${src} . ${item.source || ''}`), have = [...new Set([...T, ...extra.flatMap(tokens)].map(stem))], nums = new Set(have.filter(x => /^\d/.test(x))), base = x => have.some(h => near(h, x)), has = x => base(x) || ALIKE.some(g => [...g].some(y => stem(y) === x) && [...g].some(y => have.includes(stem(y))));
  if (!S.length) return 'empty';
  const f = flat(sentence), starts = new Set([...f.matchAll(/(?:^|[.!?:]\s+["'(]*|^["'(]+)([\p{L}]+(?:'[\p{L}]+)*)/gu)].map(m => m[1])), out = [];
  for (const w of S) {
    const s = stem(w), l = w.toLowerCase(); if (/^\d/.test(s)) { if (!nums.has(s)) return `number not in the story: ${w}`; continue; }
    if (PLAIN.has(l) || l.length < 2 || has(s)) continue;
    if (NAME.test(w) && !starts.has(w)) return `name not in the story: ${w}`;
    if (LOADED.has(l) || [...LOADED].some(x => stem(x) === s)) return `cause, judgment or extreme: ${w}`;
    if (!out.includes(w)) out.push(w);
  }
  if (out.length > 1) return `words not in the story: ${out.slice(0, 5).join(', ')}`;
  if (out.length && ![...NEUTRAL].some(x => stem(x) === stem(out[0]))) return `word not in the story: ${out[0]}`;
  const sl0 = S.map(x => x.toLowerCase());
  if (NO.test(sentence) && !NO.test(src)) return 'says "not", the story does not';
  const all = tokens(src).map(x => x.toLowerCase()); // "did not admit" is not "admitted", in the description too
  if (!NO.test(sentence)) for (let i = 1; i < all.length; i++) if (/^(not|cannot|never)$|n't$/.test(all[i - 1]) || (i > 1 && /^(not|cannot|never)$|n't$/.test(all[i - 2]) && /^(be|been|yet|to|also)$/.test(all[i - 1]))) { const v = stem(all[i]); if (!PLAIN.has(all[i]) && sl0.some(x => stem(x) === v) && !all.some((x, j) => j !== i && stem(x) === v)) return `the story says "not ${all[i]}"`; }
  const own = item.about ? new Set(tokens(item.about).map(stem)) : null; // a sentence that comes from the description alone does not carry the headline's "may"
  if (!(own && S.every(w => PLAIN.has(w.toLowerCase()) || own.has(stem(w))))) {
    if (NO.test(item.title) && !NO.test(sentence) && !/\b(against|reject\w*|refus\w+|neither|without)\b/i.test(sentence)) return 'the story says "not", the sentence does not';
    if (/\b(may|might|could|alleg\w+|reportedly|accus\w+|suspected|likely)\b/i.test(item.title) && !/\b(may|might|could|can|alleg\w+|reportedly|accus\w+|claim\w*|suspect\w*|likely|possible|possibly|consider\w*|idea|debate|if)\b/i.test(sentence)) return 'drops the "may" or "alleged"';
    if (/\b(consider\w*|weighs?|threaten\w*|propos\w+)\b/i.test(item.title) && !MAYBE.test(sentence)) return 'drops the "considers" or "proposes"';
  }
  const low = tokens(src).map(x => x.toLowerCase()), sl = sl0; // "to bring charges" is not "brought charges"
  for (let i = 1; i < low.length; i++) if (low[i - 1] === 'to' && low[i].length > 2) { const v = stem(low[i]), t = sl.find((x, k) => x !== low[i] && (PAST[x] || /ed$/.test(x)) && stem(x) === v && !low.includes(x) && !/^(is|are|be|been|was|were)$/.test(sl[k - 1] || '')); if (t && !sl.some((x, k) => x === low[i] && sl[k - 1] === 'to')) return `not done yet: ${t}`; }
  for (let i = 1; i < sl.length; i++) if (/^(has|have|had|already)$/.test(sl[i - 1]) && low.some((x, j) => x === sl[i] && low[j - 1] === 'to') && !low.some((x, j) => x === sl[i] && low[j - 1] !== 'to')) return `not done yet: ${sl[i]}`; // "to cut" is not "has cut"
  for (let i = 1; i < low.length; i++) if (/ing$/.test(low[i]) && /^(faces?|facing|awaits?|awaiting|before|pending)$/.test(low[i - 1])) { const t = sl.find(x => /ed$/.test(x) && stem(x) === stem(low[i]) && !low.includes(x)); if (t) return `not done yet: ${t}`; }
  const to = /\b(?:to|will) ([a-z]{3,})\b/.exec(item.title); // "aims to run trains" is not "is running trains"
  if (to && !/\b(to|will|would|plan\w*|aim\w*|due|set|expect\w*|propos\w+|schedul\w+)\b/i.test(sentence) && S.some((x, i) => /ing$/i.test(x) && stem(x) === stem(to[1]) && /^(is|are|was|were|now|been)$/i.test(S[i - 1] || ''))) return `not done yet: ${to[1]}`;
  const plan = low.find((x, i) => low[i - 1] === 'to' && x.length > 2 && sl.includes(x + 's') && !low.includes(x + 's')); // "plans to offer" is not "offers"
  if (plan && !(sl.some((x, i) => x === plan && sl[i - 1] === 'to')) && !/\b(will|would|plan\w*|aim\w*|due|expect\w*|propos\w+|schedul\w+)\b/i.test(sentence)) return `not done yet: ${plan}s`;
  const says = i => /^(says?|said)$/.test(i), at = sl.findIndex(says), first = low.findIndex(says); // who said it: the name before "says" has to stand before a "says" in the story too
  if (at > 0 && first > 0 && S.slice(0, at).every(x => NAME.test(x)) && !low.some((x, i) => says(x) && S.slice(0, at).some(n => low.slice(Math.max(0, i - 12), i).includes(n.toLowerCase()) || low[i + 1] === n.toLowerCase()))) return 'somebody else said it';
  const h = tokens(item.title), caps = h.filter(x => NAME.test(x)).length > h.length * 0.6, v = h.findIndex((x, i) => i > 0 && (caps || !NAME.test(x)) && VERBS.has(stem(x)) && !SPEAK.test(x)), k = v < 0 ? -1 : S.findIndex(x => stem(x) === stem(h[v])); // who did it to whom
  if (k > 0 && !/^(sign|merg|agr|join|meet|fac|play|talk|clash)$/.test(stem(h[v]))) {
    const sig = xs => new Set(xs.filter(x => !PLAIN.has(x.toLowerCase())).map(stem)), L = sig(h.slice(0, v)), R = sig(h.slice(v + 1)), pre = sig(S.slice(0, k)), post = S.slice(k + 1);
    const passive = /^(is|are|was|were|be|been|being|gets?|got)$/i.test(S[k - 1]) && !/ing$/i.test(S[k]);
    if (pre.size && !passive && [...pre].every(x => R.has(x) && !L.has(x)) && (i => i >= 0 && !post.slice(0, i).some(x => /^(by|from|after|as|when|while)$/i.test(x) && !(/^from$/i.test(x) && h.some((y, j) => j > v && /^from$/i.test(y) && pre.has(stem(h[j + 1] || ''))))))(post.findIndex(x => L.has(stem(x))))) return 'who did what is turned around';
  }
  return null;
}
// R119 — ITS OWN WORDS. The longest run of words a sentence shares with the feed's description, names, job titles, numbers
// and quoted words not counted (they have to be said as they are). More than eight is the outlet's sentence, not ours.
export const COPY_MAX = 8;
const ROLE = set('president vice prime minister secretary senator governor mayor king queen prince princess pope judge justice coach general chief executive ceo chairman chairwoman chair director attorney representative rep sen gov dr mr mrs ms sir officer admiral captain ambassador commissioner spokesman spokeswoman spokesperson');
const marks = s => { const f = flat(s), out = []; let q = false; for (const m of f.matchAll(/"|\d+(?:\.\d+)?|[\p{L}]+(?:'[\p{L}]+)*/gu)) { const w = m[0]; if (w === '"') { q = !q; continue; } out.push({ w: w.toLowerCase(), free: q || /^\d/.test(w) || ROLE.has(w.toLowerCase()) || (NAME.test(w) && !/(^|[.!?]["')]?\s+)["'(]*$/.test(f.slice(0, m.index))) }); } return out; };
export function copyRun(sentence, about) {
  const S = marks(sentence), A = marks(about); let best = 0;
  for (let i = 0; i < S.length; i++) for (let j = 0; j < A.length; j++) { if (S[i].w !== A[j].w || (i && j && S[i - 1].w === A[j - 1].w)) continue; let n = 0; for (let k = 0; S[i + k] && A[j + k] && S[i + k].w === A[j + k].w; k++) if (!S[i + k].free && !A[j + k].free) n++; best = Math.max(best, n); }
  return best;
}
// R140 — THE MAIN POINT. A sentence can be true to its story and still tell the least of it ("A fan says … are excellent
// models" under a headline about a serious fault). It has to carry this share of the headline's own main words: names,
// numbers, verbs and nouns, matched the way whyNot matches them, each counted once. Else the headline itself is printed.
export const MAIN_SHARE = 0.5;
export function mainShare(sentence, item) {
  const main = s => [...new Set(tokens(s).filter(w => !PLAIN.has(w.toLowerCase()) && w.length > 1 || /\d/.test(w)).map(stem))], H = main(noOutlet(item.title, item.source)), S = main(sentence); if (!H.length) return 1;
  const kin = (h, s) => near(h, s) || ALIKE.some(g => { const G = [...g].map(stem); return G.includes(h) && G.includes(s); });
  return H.filter(h => S.some(s => kin(h, s))).length / H.length;
}
// a sentence we do not print becomes the headline, with the outlet named
export const headlineLine = a => `${String(a.title || '').replace(/\s+/g, ' ').trim().replace(/[.\s]+$/, '')}${a.source ? ` (${a.source})` : ''}.`;
// R134: in the Briefing the outlet stands beside each story in the list, never in brackets inside a sentence
export const plainLine = a => headlineLine({ title: noOutlet(a.title, a.source) });
const letters = s => String(s || '').toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, '');
const noOutlet = (s, source) => String(s || '').replace(/\s*\(([^()]{2,60})\)/g, (m, x) => { const a = letters(x.split('/').pop()), b = letters(source); return b && (a === b || (a.length > 2 && b.startsWith(a)) || (b.length > 2 && a.startsWith(b))) ? '' : m; });
// R134: does this line say anything its headline does not? Built from the headline, with fewer than two words of its own.
export const REPEATS_MAX = 3;
export function saysNoMore(line, a) {
  const T = [...new Set(tokens(`${a.title} . ${a.source || ''}`).map(stem))], own = new Set(tokens(line).filter(w => !PLAIN.has(w.toLowerCase())).map(stem).filter(x => !T.some(h => near(h, x)) && ![...NEUTRAL].some(n => stem(n) === x)));
  const from = new Set(tokens(line).filter(w => !PLAIN.has(w.toLowerCase())).map(stem).filter(x => T.some(h => near(h, x)))); return own.size < 2 && from.size > 1;
}
export const allHeadlines = pairs => pairs.filter(([line, a]) => a && saysNoMore(line, a)).length >= REPEATS_MAX;
const tidy = s => String(s || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim(), dot = s => (/[.!?]["”')]?$/.test(s) ? s : `${s}.`);
// "[1] … [2] …" → checked. Failed, copied or beside-the-point sentence → that story's own headline. More than half invented → no paragraph at all.
// R153: the paragraph is written from the sentences that passed every check AND say something their headline does not; the other stories
// are in the list below it. Two are enough; with fewer there is no paragraph. A sentence that failed is never shown, nor a headline in its place.
export const OWN_ONLY = true, PARA_MIN = 2;
// → { body, headlinesOnly, sentences: [{ n, item, sentence, replaced, used, why }] }
export function checkLines(text, items) {
  const parts = String(text || '').split(/\[(\d{1,2})\]\s*[:.)-]?\s*/), by = new Map();
  for (let i = 1; i < parts.length; i += 2) { const n = +parts[i], s = tidy(parts[i + 1]); if (items[n - 1] && s) by.set(n, by.has(n) ? `${by.get(n)} ${s}` : s); }
  if (!by.size) for (const s of tidy(text).split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/)) { const w = new Set(tokens(s).map(stem)); let best = 0, n = 0; items.forEach((a, i) => { const c = tokens(a.title).filter(x => !PLAIN.has(x.toLowerCase()) && w.has(stem(x))).length; if (c > best && !by.has(i + 1)) { best = c; n = i + 1; } }); if (best > 1) by.set(n, s); }
  const sentences = [...by].sort((a, b) => a[0] - b[0]).map(([n, s]) => { const a = items[n - 1]; s = noOutlet(s, a.source); const no = whyNot(s, a), run = no ? 0 : copyRun(s, a.about), share = no || run > COPY_MAX ? 1 : mainShare(s, a), why = no || (run > COPY_MAX ? `copied: ${run} of the outlet's words in a row` : share < MAIN_SHARE ? `misses the main point: ${Math.round(share * 100)}% of the headline's main words` : null); return { n, item: a.title, link: a.link, sentence: s, text: why ? plainLine(a) : dot(s), replaced: !!why, copied: !no && run > COPY_MAX, missed: share < MAIN_SHARE, why }; });
  const bad = sentences.filter(x => x.replaced && !x.copied && !x.missed).length, repeats = allHeadlines(sentences.map(x => [x.text, items[x.n - 1]]));
  for (const x of sentences) x.used = !OWN_ONLY || (!x.replaced && !saysNoMore(x.text, items[x.n - 1]));
  const used = sentences.filter(x => x.used), headlinesOnly = !sentences.length || bad > sentences.length / 2 || sentences.every(x => x.replaced) || (OWN_ONLY ? used.length < PARA_MIN : repeats);
  return { body: headlinesOnly ? '' : used.map(x => x.text).join(' '), headlinesOnly, repeats, sentences };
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
      const t = why ? near1 && headlineLine(near1) : s; if (t && !kept.includes(t) && !out.join(' ').includes(t)) kept.push(t); if (why) log.push({ sentence: s, item: near1 && near1.title, why });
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
