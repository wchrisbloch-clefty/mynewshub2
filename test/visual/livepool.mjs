// R76 — a pool shaped like CB's LIVE one (Dec 22 report): ~1,750 stories in 9 categories carried by the app's
// real feed list, 40 near-duplicate clusters of 6–22 headlines that share the same few names (Trump, Iran, chip,
// export, Red Cross, Eastwood…), 500+ single stories about the same people, and stories repeated across
// categories. Deterministic. (bigpool.mjs is mostly DISTINCT titles — it hid the 2-second block.)
import { readFileSync } from 'fs';
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
export const FEEDS = (() => { const s = app.slice(app.indexOf('const DEFAULT_FEEDS = {')); const body = s.slice(0, s.indexOf('\n};')); const out = {}; let cat = null;
  for (const l of body.split('\n')) { const c = /^ {2}(\w+)\s*:\s*\[/.exec(l); if (c) out[cat = c[1]] = []; const m = /name:\s*'((?:[^'\\]|\\.)*)'.*?url:\s*'([^']+)'/.exec(l); if (m && cat && /on:\s*true/.test(l) && !/^\s*\/\//.test(l)) out[cat].push({ name: m[1], url: m[2] }); } return out; })();
// Round 27's nine feeds (`on:NEW_FEEDS`) stand apart, so every recorded pool stays what it was
export const NEW = [...app.matchAll(/name:\s*'([^']+)',\s*url:\s*'([^']+)',\s*on:NEW_FEEDS/g)].map(m => ({ name: m[1], url: m[2] }));
// [category, also-in category | null, headlines n, subject, verbs, object]
const EVENTS = [
  ['general', 'finance', 22, 'Trump', ['threatens new tariffs on', 'vows higher tariffs against', 'weighs fresh tariffs for', 'warns of steep tariffs on'], ['European carmakers', 'EU car exports', 'Europe auto industry', 'German car exports']],
  ['general', 'bloom', 20, 'Iran', ['fires missiles near', 'launches missiles toward', 'tests missiles close to', 'seizes tanker in'], ['the Strait of Hormuz', 'Hormuz shipping lane', 'Gulf shipping route', 'Strait of Hormuz tankers']],
  ['general', 'tech', 18, 'House', ['passes chip export bill targeting', 'approves chip export controls against', 'votes to tighten chip exports to', 'backs chip export crackdown on'], ['China', 'Chinese AI firms', 'Beijing', 'China AI labs']],
  ['general', 'business', 16, 'Red Cross', ['approves sale of historic', 'to sell its landmark', 'board backs sale of', 'agrees to sell'], ['Washington headquarters', 'HQ building', 'national headquarters', 'headquarters near White House']],
  ['popculture', 'general', 22, 'Clint Eastwood', ['dies at 96,', 'dead at 96:', 'dies aged 96 after', 'remembered as'], ['Hollywood legend', 'Oscar-winning director', 'Unforgiven star', 'screen icon and director']],
  ['general', null, 14, 'Hegseth', ['to testify in January on', 'agrees to testify about', 'faces Senate hearing over', 'set for testimony on'], ['boat strikes', 'Caribbean boat strikes', 'Venezuela boat strikes', 'strikes on drug boats']],
  ['general', null, 12, 'Trump', ['meets Eisenkot at', 'hosts Eisenkot for talks at', 'and Eisenkot hold talks at', 'welcomes Eisenkot to'], ['Mar-a-Lago', 'the White House', 'Mar-a-Lago resort', 'Florida club']],
  ['health', 'general', 12, 'CDC', ['unveils measles elimination plan for', 'measles plan draws criticism from', 'releases measles strategy for', 'defends measles plan to'], ['states', 'doctors', 'state health officials', 'pediatricians']],
  ['tech', 'finance', 16, 'Nvidia', ['shares slide after', 'stock drops on', 'falls as investors react to', 'tumbles following'], ['chip export vote', 'chip export bill', 'China export curbs', 'House chip vote']],
  ['tech', 'business', 14, 'OpenAI', ['launches new model for', 'unveils new model aimed at', 'rolls out model for', 'releases model built for'], ['coding agents', 'software developers', 'enterprise coding', 'developers and agents']],
  ['bloom', 'business', 14, 'ERCOT', ['issues winter alert as', 'warns of tight grid as', 'calls for conservation as', 'says grid ready as'], ['demand hits record', 'power demand surges', 'cold snap lifts demand', 'record demand looms']],
  ['bloom', 'finance', 12, 'Brent crude', ['jumps above $90 on', 'climbs past $90 after', 'spikes on', 'rallies on'], ['Hormuz tanker seizure', 'Iran missile launch', 'Iran tensions', 'Strait of Hormuz fears']],
  ['finance', 'business', 14, 'Fed', ['holds rates steady as', 'leaves rates unchanged while', 'signals no cut as', 'pauses rate cuts as'], ['inflation cools', 'tariffs cloud outlook', 'tariff risk grows', 'inflation stays sticky']],
  ['sports', null, 18, 'Patrick Mahomes', ['leaves game with', 'exits with', 'ruled out with', 'suffers'], ['ankle sprain', 'high ankle sprain', 'ankle injury against Texans', 'ankle injury in loss to Texans']],
  ['sports', null, 16, 'Lakers', ['trade for Durant as', 'land Kevin Durant in', 'acquire Durant from', 'agree to Durant trade with'], ['LeBron returns', 'blockbuster deal', 'Rockets', 'Houston Rockets']],
  ['sports', null, 12, 'Texans', ['clinch playoff spot with win over', 'beat', 'top', 'secure playoff berth against'], ['Chiefs', 'Kansas City', 'the Chiefs', 'Chiefs in overtime']],
  ['general', null, 12, 'Supreme Court', ['agrees to hear challenge to', 'will hear case on', 'takes up fight over', 'to weigh'], ['birthright citizenship order', 'Trump birthright order', 'birthright citizenship', 'Trump citizenship order']],
  ['general', 'business', 12, 'Boeing', ['strike ends as workers approve', 'workers vote for', 'machinists accept', 'union ratifies'], ['new contract', '38% pay raise', 'contract deal', 'new pay deal']],
  ['business', 'finance', 12, 'Tesla', ['recalls 2 million cars over', 'to recall vehicles for', 'recall widens over', 'hit by recall over'], ['Autopilot flaw', 'Autopilot safety', 'Autopilot software defect', 'driver monitoring flaw']],
  ['popculture', null, 12, 'Taylor Swift', ['announces world tour dates for', 'adds tour stops in', 'extends tour to', 'unveils tour leg in'], ['Europe', 'London and Paris', 'summer', 'stadium cities']],
];
const PEOPLE = ['Trump', 'Trump', 'Trump', 'Vance', 'Iran', 'Iran', 'Hegseth', 'Nvidia', 'OpenAI', 'Fed', 'Texas', 'Houston', 'Senate', 'House', 'China', 'Israel', 'Ukraine', 'Red Cross', 'Eastwood', 'Tesla'];
const V = ['says', 'pushes back on', 'defends', 'faces questions over', 'draws fire for', 'pauses', 'reviews', 'expands', 'cuts', 'doubles down on', 'reverses', 'orders', 'blocks', 'approves', 'delays', 'rejects', 'backs', 'questions', 'opens', 'closes'];
const O = ['chip export rules', 'Gaza ceasefire talks', 'missile sales to Taiwan', 'drug price deal', 'border wall contract', 'visa fee increase', 'AI safety order', 'federal hiring freeze', 'school lunch funding', 'tanker escort mission', 'steel tariff relief', 'pipeline permit', 'vaccine advisory panel', 'data center power plan', 'student loan rule', 'offshore wind lease', 'disaster aid request', 'crypto reserve plan', 'ballroom construction', 'National Guard deployment', 'housing tax credit', 'airport security overhaul', 'grain export deal', 'nuclear plant restart', 'hospital merger'];
// a second name + a place + a detail keep single stories DISTINCT, as live (1,708 stories → ~1,300 clusters) while
// they still share Trump / Iran / chip… with hundreds of others
const WHO2 = ['Senator Marlowe', 'Judge Pellham', 'CEO Dana Voss', 'Gov. Renwick', 'Mayor Tolliver', 'analyst Priya Nand', 'Admiral Osei', 'Rep. Calloway', 'economist Lund', 'Pastor Whitlock', 'coach Barrientos', 'Dr. Imani Roe', 'Ambassador Falk', 'union chief Garrity', 'author Selma Quist', 'pilot Joan Trask', 'founder Eli Marsh', 'Chief Okonkwo', 'Prof. Haddix', 'activist Remy Solberg', 'Secretary Vandermeer', 'actor Theo Lark', 'investor Carol Brandt', 'Sheriff Dunleavy', 'engineer Miko Tan'];
const THING = ['audit', 'lawsuit', 'hearing', 'refund', 'merger', 'permit', 'boycott', 'probe', 'pension', 'budget', 'curfew', 'ferry', 'stadium', 'tunnel', 'museum', 'orchard', 'warehouse', 'reservoir', 'runway', 'library', 'cannery', 'brewery', 'glacier', 'quarry', 'vineyard', 'shipyard', 'clinic', 'archive', 'casino', 'greenhouse', 'landfill', 'monastery', 'observatory', 'planetarium', 'sawmill', 'subway', 'telescope', 'turbine', 'viaduct', 'zoo'];
const WHERE = ['Tulsa', 'Boise', 'Tampa', 'Omaha', 'Fresno', 'Raleigh', 'Spokane', 'Akron', 'El Paso', 'Mobile', 'Duluth', 'Reno', 'Macon', 'Lubbock', 'Provo', 'Toledo', 'Savannah', 'Wichita', 'Bangor', 'Laredo'];
const TAIL = ['in Ohio', 'after court ruling', 'amid shutdown fears', 'before holiday recess', 'as deadline nears', 'in surprise move', 'at year-end briefing', 'after late-night vote', 'despite GOP pushback', 'in letter to Congress', 'as allies object', 'on eve of summit', 'in first interview since', 'following internal review'];
const pick = (a, h, n) => a[(h >>> n) % a.length];
// two of three name a person, a place and a thing (a story of its own); one of three is a plain Trump / Iran / chip… line
const JOB = ['ferry captain', 'night nurse', 'beekeeper', 'crossing guard', 'violin maker', 'retired welder', 'tugboat crew', 'choir teacher', 'park ranger', 'bakery owner', 'crane operator', 'chess coach', 'locksmith', 'grain farmer', 'postal clerk', 'glass artist', 'trail guide', 'tax preparer', 'dairy worker', 'stage hand'];
const single = (i, h) => i % 6 > 1 ? `${pick(PEOPLE, h, 0)} ${pick(V, h, 6)} ${pick(THING, h, 9)} ${pick(THING, h, 14)} ${['as', 'after', 'while', 'before'][i % 4]} ${pick(JOB, h, 17)} ${pick(V, h, 4)} ${pick(THING, h, 21)} ${pick(['fee', 'ban', 'plan', 'delay', 'closure', 'upgrade', 'strike', 'rescue', 'auction'], h, 12)}` : i % 3 ? `${pick(PEOPLE, h, 0)} ${pick(V, h, 6)} ${pick(WHERE, h, 9)} ${pick(THING, h, 13)} ${pick(THING, h, 19)} ${i % 2 ? 'after' : 'as'} ${pick(WHO2, h, 16)} ${pick(V, h, 21)} ${pick(O, h, 3).split(' ').slice(0, 2).join(' ')}` : `${pick(PEOPLE, h, 0)} ${pick(V, h, 6)} ${pick(O, h, 11)} ${pick(TAIL, h, 17)}`;
export function livePool({ now = Date.now(), singles = 1250 } = {}) {
  const items = []; let n = 0; const add = (cat, title, ageMin) => items.push({ cat, title, link: `https://live.example/${++n}`, pubDate: new Date(now - ageMin * 60000).toISOString(), desc: `${title}. A standfirst sentence for this story.`, img: '' });
  EVENTS.forEach(([cat, also, k, who, vs, os], e) => { for (let half = 0; half < 2; half++) for (let i = 0; i < Math.max(6, half ? k >> 1 : k); i++) { // two rounds of each event: the news, then the follow-ups
    const t = `${who} ${vs[(i + half) % 4]} ${os[(i * 3 + (i >> 2) + half) % 4]}${half ? ['', ', officials say', ': what to know', ' as reaction grows', ', report says', ' — live updates'][i % 6] : ['', ', sources say', ' on Tuesday', ', AP reports', ' in latest move', ' ahead of vote'][i % 6]}`;
    add(also && i % 3 === 2 ? also : cat, t, 12 + e * 7 + half * 130 + i * 6); } });
  const cats = ['general', 'general', 'general', 'business', 'finance', 'bloom', 'tech', 'popculture', 'health', 'sports', 'comedy', 'general'];
  for (let i = 0; i < singles; i++) { const h = Math.imul(i + 7, 2654435761) >>> 0; add(cats[i % cats.length], single(i, h), 20 + (i * 1.7) % 2600); }
  for (let i = 0; i < 60; i++) { const s = items[(i * 23) % items.length]; add(cats[(i * 5) % cats.length], s.title, 40 + i * 3); } // the same story in another category
  return items;
}
// each story goes to one real feed of its category, so outlet names are the live ones
export function byFeed(items) { const m = new Map(), k = {}; for (const it of items) { const fs = FEEDS[it.cat] && FEEDS[it.cat].length ? FEEDS[it.cat] : FEEDS.general; const f = fs[(k[it.cat] = (k[it.cat] || 0) + 1) % fs.length]; if (!m.has(f.url)) m.set(f.url, []); m.get(f.url).push(it); it.source = f.name; } return m; }
export async function installLivePool(ctx, { delay = [60, 900], now = Date.now() } = {}) {
  const m = byFeed(livePool({ now })); let q = 0;
  await ctx.route('**/api/feed**', async r => {
    const one = u => ({ url: u, items: (m.get(u) || []).map(({ cat, source, ...x }) => x), status: 200 }); // eslint-disable-line no-unused-vars
    await new Promise(z => setTimeout(z, delay[0] + ((q++ * 137) % (delay[1] - delay[0]))));
    if (r.request().method() === 'POST') { let urls = []; try { urls = JSON.parse(r.request().postData() || '{}').urls || []; } catch {} return r.fulfill({ json: { results: urls.map(one) } }); }
    return r.fulfill({ json: one(new URL(r.request().url()).searchParams.get('url') || '') });
  });
}
