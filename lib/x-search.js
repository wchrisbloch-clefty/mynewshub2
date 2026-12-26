// lib/x-search.js — R106: the one place that asks xAI to read X (Responses API + the x_search tool). Only ever called after
// a tap. Docs read 2026-12-24: docs.grok.com/developers/tools/x-search and /citations. The old way, chat completions with
// `search_parameters`, answers HTTP 410.
import { MODELS } from './ai-models.js';
export const X_ENDPOINT = 'https://api.x.ai/v1/responses';
export const statusId = u => (String(u || '').match(/^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^/]+\/(?:web\/)?status(?:es)?\/(\d+)/i) || [])[1] || '';
export function xBody({ prompt, handles, from, to, media, maxTurns = 2 }) {
  return { model: MODELS.grok.id, input: [{ role: 'user', content: prompt }], max_turns: maxTurns,
    tools: [{ type: 'x_search', ...(handles && handles.length ? { allowed_x_handles: handles } : {}), ...(from ? { from_date: from } : {}), ...(to ? { to_date: to } : {}), ...(media ? { enable_image_understanding: true, enable_video_understanding: true } : {}) }] };
}
// → { ok, text, cites[] } or { ok:false, reason, status, unsupported }. `unsupported` = this model cannot use the tool.
export async function xSearch(opts, { fetchImpl = fetch, key = process.env[MODELS.grok.env], timeoutMs = 60000 } = {}) {
  if (!key) return { ok: false, reason: 'no-key' };
  let r; try { r = await fetchImpl(X_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(xBody(opts)), signal: AbortSignal.timeout(timeoutMs) }); } catch (e) { return { ok: false, reason: /Timeout|Abort/.test(e && e.name) ? 'timeout' : 'network' }; }
  if (!r.ok) {
    const t = String(await r.text().catch(() => '')).split(key).join('[key]').slice(0, 300);
    const unsupported = (r.status === 400 || r.status === 404 || r.status === 422) && /not support|unsupported|does not (?:have|allow)|not available|only (?:the )?grok/i.test(t) && /tool|x_search|search|model/i.test(t);
    return { ok: false, reason: unsupported ? 'unsupported' : r.status === 401 || r.status === 403 ? 'auth' : r.status === 429 ? 'busy' : 'http', status: r.status, unsupported, detail: t.slice(0, 160) };
  }
  const d = await r.json().catch(() => null), out = ((d && d.output) || []).filter(o => o.type === 'message').flatMap(o => o.content || []).filter(c => c.type === 'output_text');
  const text = out.map(c => c.text || '').join('\n').trim(), cites = [...new Set([...out.flatMap(c => (c.annotations || []).map(a => a.url)), ...((d && d.citations) || []).map(c => (typeof c === 'string' ? c : c && c.url))].filter(Boolean))];
  return text ? { ok: true, text, cites } : { ok: false, reason: 'empty' };
}
// R112: X Pulse is about ONE story. Its main names and words: what the posts must talk about.
const PLAIN = new Set('about after again against amid among another around because been before being below between both could does down during each every first from have having into just last less like make makes making more most much must near need needs next only other over says said should since some still such than that their them then there these they this those through today under until very want wants warns week what when where which while will with within without would year years your news live update updates report reports'.split(' '));
export function mainWords(headline, max = 7) {
  const ws = String(headline || '').replace(/[’']s\b/g, '').split(/[^\p{L}\p{N}.&-]+/u).map(w => w.replace(/^[.&-]+|[.&-]+$/g, '')).filter(w => w.length > 3 && !PLAIN.has(w.toLowerCase()) || /^[A-Z]{2,4}$/.test(w));
  const name = w => /^[A-Z]/.test(w); return [...new Set([...ws.filter(name), ...ws.filter(w => !name(w))])].slice(0, max);
}
// What a person would type into X: who, the thing, and what happened ("Trump chip bill", "Meta glasses ban"), never the
// headline. The word that says what happened is always one of the three. A holiday is used only when the headline names
// nobody ("Christmas storm power"); "US", "Day" and a verb never while a better word exists.
const words = s => new Set(s.split(/\s+/));
const LAST = words('ban bill law act deal pact treaty merger takeover ipo lawsuit trial verdict ruling appeal charges indictment pardon speech address sermon visit talks summit truce ceasefire peace tariff tariffs sanctions strike strikes attack attacks blast blasts explosion shooting killing murder arrest crash fire recall outage hack breach layoffs strike probe investigation vote election record contract trade injury return tour album rate rates cut shutdown rescue evacuation protest protests resignation funeral death launch setback fine settlement');
const FIRST = words('storm storms blizzard hurricane tornado flood floods flooding earthquake quake wildfire wildfires heatwave missile missiles drone drones stampede');
const THING = words('snow chip chips glasses power oil gas nuclear reactor robot robots phone phones tanker jet plane train ship ferry bridge pipeline grid housing mortgage inflation jobs vaccine drug drugs medicaid medicare budget border hostages troops satellite rocket tech data immigration crypto bitcoin travel wastewater');
const AS_NOUN = { bans: 'ban', banned: 'ban', bills: 'bill', deals: 'deal', storms: 'storm', chips: 'chip', missiles: 'missile', drones: 'drone', sues: 'lawsuit', sued: 'lawsuit', suing: 'lawsuit', dies: 'death', died: 'death', dead: 'death', killed: 'killing', arrested: 'arrest', resigns: 'resignation', resigned: 'resignation', indicted: 'indictment', crashes: 'crash', crashed: 'crash', explodes: 'explosion', collapses: 'collapse', recalls: 'recall', acquires: 'takeover', merges: 'merger', tornadoes: 'tornado' };
const HOLIDAY = /^(?:christmas|thanksgiving|easter|hanukkah|ramadan|halloween|holidays?|eve|boxing)$/i, TITLE = /^(?:king|queen|pope|prince|princess|saint|san|los|new|north|south|supreme|white|wall|fort|el|la)$/i;
const EMPTY = /^(?:vs?|\w|here|did|times?|months?|years?|weeks?|us|usa|uk|u\.s|u\.k|day|the|and|for|his|her|its|who|why|how|off|out|are|was|has|had|have|not|but|in|on|to|of|at|as|is|by|an?|up|it|he|she|we|be|or|no|if|so|hell|ll|re|ve|nearly|almost|least|president|minister|senator|governor|ceo|potent|powerful|magnitude|four|five|six|seven|eight|nine|ten|eleven|twelve|heavy|major|deadly|massive|winter|two|three|dozens|hundreds|thousands|breaking|exclusive|former|inside|bipartisan|best|biggest|latest|smart|big|company|officials?|police|judge|man|woman|people|says|likely|probably|dutch|french|german|british|american|russian|chinese|spanish|italian|japanese|korean|indian|israeli|iranian|ukrainian|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december)$/i;
const VERB = /^(?:provides?|provided|continues?|continued|interrupts?|interrupted|sign|signs|signed|calls?|called|urges?|warns?|wins?|won|gets?|give|gives|gave|takes?|took|holds?|held|agrees?|agree|agreed|plans?|faces?|faced|opens?|opened|cuts|rises?|rose|falls?|fell|jumps?|slams?|hits?|leads?|led|seeks?|backs?|backed|blocks?|vows?|unveils?|knocks?|leaves?|left|curbs?|bars?|orders?|ordered|stops?|sells?|sold|buys?|bought|passes|passed|breaks?|broke|sets?|names?|named|adds?|ends?|begins?|starts?|keeps?|loses?|lost|raises?|moves?|shows?|finds?|found|told|tells?|asks?|asked|says?|said|sees?|threatens?|rejects?|approves?|announces?|launches|strikes down|expects?|eclipse|hails?|marks?|honou?rs?|disrupts?|disrupted|seizes?|seized|delays?|delayed|downed|sends?|sent|joins?|spends?|makes?|made|pulls?|puts?|pushes|reaches|returns|turns?|visits|votes|weighs?|\w{3,}(?:ing|ly|ized))$/i;
// R125: words that name nothing a person would search for
const VAGUE = /^(?:events?|rows?|grasp|capital|break|object|airspace|territory|amid|kills?)$/i;
const NATION = /^(?:russian|chinese|iranian|ukrainian|israeli|american|british|french|german|indian|korean|japanese)$/i;
// the editor's search words, when it gave some: used only if every one of them stands in the headline
export function checkedWords(words, headline) {
  const have = new Set(String(headline || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []), ws = String(words || '').split(/\s+/).filter(Boolean).slice(0, 3);
  return ws.length > 1 && ws.join(' ').length < 60 && ws.every(w => { const p = w.toLowerCase().match(/[\p{L}\p{N}]+/gu); return p && p.every(k => have.has(k)); }) ? ws : [];
}
export function searchWords(headline) {
  const raw = String(headline || '').replace(/[‘’]/g, "'").replace(/\bcrowd crush(?:es)?\b/i, 'stampede').replace(/'(?:s|ll|re|ve|d)\b/gi, '').split(/[^\p{L}\p{N}.&-]+/u).map(w => w.replace(/^[.&-]+|[.&-]+$/g, '')).filter((w, i, all) => /\p{L}/u.test(w) && !/^\d+(?:bn|mn|mm|m|k|b|tn|kg|km|mw|gw|bps|pct)?$/i.test(w) && !(/^court$/i.test(w) && /^(?:order|fight|battle|case)$/i.test(all[i + 1] || '')) && !(/^strikes?$/i.test(w) && /^down$/i.test(all[i + 1] || ''))), cap = w => /^\p{Lu}/u.test(w), noun = w => AS_NOUN[w.toLowerCase()] || w;
  const long = raw.filter(w => w.length > 3), titled = long.length > 3 && long.filter(cap).length > long.length * 0.75, is = (set, w) => set.has(w.toLowerCase()) || set.has(noun(w).toLowerCase());
  const known = w => is(LAST, w) || is(FIRST, w) || is(THING, w), dull = w => EMPTY.test(w) || PLAIN.has(w.toLowerCase()) || HOLIDAY.test(w) || VERB.test(w) || VAGUE.test(w);
  const rest = raw.filter(w => known(w) || !dull(w)), at = l => l.find(Boolean), out = [];
  // who: the first name, both words of it when they stand together. In Title Case only the first word that is no known noun or verb.
  let who = []; const n = raw.findIndex((w, i) => cap(w) && !dull(w) && !(known(w) && !/^[A-Z]{3,}$/.test(w)) && (titled || i > 0 || cap(raw[1] || '') || !/s$|^(?:storm|heavy)/i.test(w) || VERB.test(raw[1] || ''))); if (n >= 0) { who = [raw[n]]; const m = raw[n + 1]; if (m && cap(m) && !known(m) && !dull(m) && (!titled || TITLE.test(raw[n]))) who.push(m); }
  const did = at([rest.find(w => is(FIRST, w)), ...rest.filter(w => is(LAST, w)).slice(-1)]), things = rest.filter(w => is(THING, w) && w !== did && !who.includes(w)), thing = things.find(w => !/^(?:oil|data|tech)$/i.test(w)) || things[0];
  const holiday = !who.length && raw.find(w => HOLIDAY.test(w) && !/^(?:eve|holidays?)$/i.test(w));
  const add = w => { const x = w && (known(w) && !/^[A-Z]{2,}$/.test(w) ? noun(w).toLowerCase() : noun(w)); if (x && out.length < 3 && !out.some(y => y.toLowerCase() === x.toLowerCase())) out.push(x); };
  const spare = 3 - (did ? 1 : 0) - (thing ? 1 : 0), front = who.length ? (who.length > spare ? who.slice(TITLE.test(who[0]) ? 0 : -1).slice(0, 2) : who) : [holiday];
  const at0 = did && is(FIRST, did) ? raw.indexOf(did) : -1, by = at0 > 0 && raw.slice(Math.max(0, at0 - 2), at0).find(w => NATION.test(w));
  if (at0 >= 0 && !who.length && /^storms?$/i.test(did) && raw.some(w => /^winter$/i.test(w))) out.push('winter');
  front.forEach(add); if (by && who.length < 2 && !who.includes(by)) out.push(by); if (did && is(FIRST, did)) add(did); if (!(front.length > 1 && did && !is(FIRST, did))) add(thing);
  const free = rest.filter(w => !known(w) && !who.includes(w)), more = [...free.filter(w => !cap(w)).reverse(), ...free.filter(cap).reverse()];
  if (did && !is(FIRST, did)) { while (out.length < 2 && more.length) add(more.shift()); if (out.length > 2) out.length = 2; add(did); }
  if (who.length && at0 >= 0 && out.length > 1) return out; // who and what is enough
  while (out.length < 3 && (more.length || rest.length)) add(more.length ? more.shift() : rest.shift());
  return out.length ? out : raw.slice(0, 3);
}
// R120: why a post is not shown, or '' when it is good. About the story, says something, and either from somebody known or
// verified, or people really reacted to it.
const ENOUGH = { likes: 10, reposts: 3, replies: 5 };
export function takeProblem(t, words) {
  const raw = String((t && t.text) || ''), said = raw.replace(/https?:\/\/\S+|[#@]\w+/g, ' ').replace(/[^\p{L}\p{N}'’ ]/gu, ' ').trim().split(/\s+/).filter(Boolean), low = raw.toLowerCase();
  if ((raw.match(/#\w+/g) || []).length > said.length / 3) return 'only hashtags'; if (said.length < 6) return 'too short to say anything';
  const letters = raw.replace(/[^A-Za-z]/g, ''); if (letters.length > 20 && letters.replace(/[^A-Z]/g, '').length > letters.length * 0.6) return 'a slogan in capitals';
  if (words.length && !words.some(w => ` ${low.replace(/[^\p{L}\p{N}]+/gu, ' ')}${w.length < 4 ? ' ' : ''}`.includes(` ${w.toLowerCase().slice(0, 6)}${w.length < 4 ? ' ' : ''}`))) return 'not about this story';
  if (t.known === true || t.verified === true) return '';
  const nums = Object.keys(ENOUGH).filter(k => Number.isFinite(t[k])); if (!nums.length) return 'nobody known, and no likes, reposts or replies given';
  return nums.some(k => t[k] >= ENOUGH[k]) ? '' : `nobody known, and few reactions (${nums.map(k => `${t[k]} ${k}`).join(', ')})`;
}
export const usefulTake = (t, words) => !takeProblem(t, words);
export const X_WHY = { thin: 'Nothing useful on X about this yet', blank: 'X search came back empty', 'no-key': 'X reading is not set up on the server', timeout: 'X took too long to answer', network: 'X could not be reached', unsupported: 'The AI model in use cannot read X', auth: 'The X reader refused our key', busy: 'The X reader is busy. Try again in a minute', http: 'The X reader answered with an error', empty: 'The X reader sent back nothing', cap: 'Today’s limit for reading X is used up. It resets tomorrow', 'not-found': 'No matching posts were found' };
