// Round 27 (R174-R180): what stood on the app at 8:57-9:10 am CT on Jan 1, 2027, and what the nine new feeds answered (read by the booth).
// FIXED CLOCK: 9:10 am CT, never the real time. A row that begins with 1 has a REAL headline, outlet and age. Where the booth wrote no age ("Further
// down", "Sport and junk") or no outlet, or only how many outlets, that part is INVENTED. Every description is INVENTED. A row that begins with 0 is INVENTED.
import { open as openAt, engine, texts, wideOk, SIZES5, QUOTES, tonight } from './dec31.mjs';
import { NEW } from './livepool.mjs';
export { engine, texts, wideOk, SIZES5, QUOTES };
export const MORNING = Date.parse('2027-01-01T09:10:00-06:00');
const h = 60, TM = 'Techmeme', utc = s => Math.round((MORNING - Date.parse(s)) / 6e4);
export const ORGANS = 'N.Y. Hospital Made Lucrative Deals to Give U.S. Organs to Overseas Patients', SMOKING = 'Lifelong smoking ban for under-18s starts in UK', ZIKA = 'South Africa confirms Zika virus in traveler from Vietnam';
export const NYLAW = 'OpenAI, Anthropic, and SpaceX face 72-hour AI safety reporting deadline under New York law', RAISE = "OpenAI, Anthropic, Google, Meta and other AI companies will be regulated under New York's RAISE Act, which goes into effect Jan. 1";
export const CHINA = 'China proposes law to curb runaway AI models, raising hope of US safety pact', SCANDAL = "Anthropic's data scandal grows as more tracking tools surface", GROK = 'SpaceXSI launches Grok 5 in beta narrowing the gap with OpenAI and Anthropic';
export const KEYS = 'Alicia Keys to Return as Host of the 2027 Grammys', KIEFER = 'Kiefer Sutherland Charged With Battery and Assault by L.A. City Attorney', LOUIE = 'Louie Pérez, Los Lobos Co-Founder & Lyricist, Dies at 73';
export const LANA = "Lana Del Rey Announces New Albums Stove and You've Got a Friend", LAINEY = "Lainey Wilson Announces New Album 'Golden West' & Single 'Ride All Night' Ahead of New Year's Eve Performance";
export const RAYE = "Raye Closes Out the Year With Plenty of 'Joy' on 'Dick Clark's New Year's Rockin' Eve'", TAYLOR = "Taylor Swift Surprises New Year's Rockin' Eve Audience With Special Message";
export const ANDY = "Andy Cohen Details Proposal During New Year's Eve Coverage With Anderson Cooper", COOPER = 'Anderson Cooper Loses It When Andy Cohen Suggests Sparring With AI on NYE: "Not Our Friend"';
export const RUSSIA = 'Russia violated new year ceasefire killing six people, says Ukraine', KYIV = 'Russian attacks kill six in Ukraine during new year ceasefire, Kyiv says';
export const DIGEST = 'Grok 5 🤖, ChatGPT uploads code 🧑‍💻, Neon 2 spotted 🕵️';
export const SQUID = ["Disney rings in the new year with full trailer for Ahsoka S2", "Bela Lugosi's Dracula and Boris Karloff's Frankenstein are now in the public domain", 'Strange prehistoric squid was the chunkiest of its kind'];
export const COUPONS = ['Google Workspace Promo Codes: 14% Off for January 2027', 'Disney Plus Discount Codes: 52% Off January 2027', 'TurboTax Full Service Coupons This January 2027', 'Paramount+ Coupon Codes and Deals for January 2027', 'Best Humidifier for Home, Travel & More (2026)'];
// the page's own feeds. [real?, page, headline, [feed or [feed, outlet]], minutes, INVENTED description]
const OWN = [
  [1, 'health', ORGANS, ['NYT Health'], utc('2027-01-01T01:05Z'), 'Records show that 41 foreign patients paid far more than insurers do and moved up the list for livers and kidneys.'],
  [1, 'health', SMOKING, ['BBC Health'], utc('2027-01-01T00:03Z'), 'Shops face fines of £200 for selling tobacco to anyone born after 2008.'],
  [1, 'health', 'New year flu surge possible after Christmas meet-ups, despite fall in cases', ['BBC Health'], utc('2026-12-31T10:50Z'), 'Hospitals in England had 2,900 patients with flu on an average day last week.'],
  [1, 'health', "STAT+: Inside one doctor's efforts to preserve the lost art of breech births", ['STAT'], utc('2026-12-31T09:30Z'), 'She has trained 300 colleagues in a skill that most hospitals dropped two decades ago.'],
  [1, 'health', 'With few federal or state rules on kratom, counties make their own', ['NPR Health'], utc('2026-12-30T17:16-05:00'), 'Two counties in Florida now ban sales to anyone under 21.'],
  [1, 'health', ZIKA, ['Medical Xpress'], utc('2026-12-31T12:20-05:00'), 'The patient is recovering at home in Durban, and no local mosquito has tested positive.'],
  [1, 'health', 'Study links overlooked RNA sequences to ALS onset and progression', ['Medical Xpress'], utc('2026-12-31T07:40-05:00'), 'The team in Milan compared tissue from 148 patients with that of healthy donors.'],
  [1, 'tech', 'Meta A.I. Chief Apologizes to Colleagues for Comments About A.I. and Human Workers', ['NYT Technology'], utc('2027-01-01T01:39Z'), 'He told staff in a memo that his remarks on a podcast were careless.'],
  [1, 'tech', RAISE, ['CNBC Tech'], utc('2027-01-01T11:00Z'), 'Companies must publish a safety plan and report serious incidents to the state within three days.'],
  [1, 'tech', 'Trump signs legislation to ban Chinese cars from US market', ['BBC Technology'], utc('2026-12-31T07:20Z'), 'The ban covers any vehicle with software written in China and begins with the 2028 model year.'],
  [1, 'tech', 'Meet the new tech laws of 2027', ['The Verge'], 1 * h, 'Eleven states have rules that begin today.'],
  [1, 'tech', SQUID[0], ['Ars Technica'], 46, 'The second season begins in March.'],
  [1, 'tech', SQUID[1], ['The Verge'], 57, 'Anyone may now copy, show or remake the two films from 1931.'],
  [1, 'tech', SQUID[2], ['Ars Technica'], 1 * h, 'The fossil was found in a quarry in southern Germany.'],
  [0, 'tech', 'What to expect at CES 2027', ['Wired'], 2 * h, 'The show in Las Vegas opens on January 5.'], // real headline, its outlet and age were not written down
  [1, 'tech', COUPONS[4], ['Wired'], 3 * h, 'Our favorites for every room.'],
  ...COUPONS.slice(0, 4).map(t => [1, 'tech', t, ['Wired'], 8 * h, 'Save with these offers.']),
  [1, 'tech', "Physical AI's big year came with warning signs of a possible slowdown", ['Ars Technica'], 2 * h, 'Investors put $31 billion into robot makers.'],
  [1, 'tech', DIGEST, ['TLDR AI'], 14 * h, ''],
  [1, 'tech', CHINA, [[TM, 'The Guardian'], 'TechCrunch', 'Wired'], 45, 'The draft would let Beijing order a model to be switched off and asks other countries to do the same.'], // The Guardian is real, the names of the other two outlets are invented
  [1, 'tech', SCANDAL, [[TM, 'Axios']], 2 * h, 'Two more vendors said they had received usage logs that customers never agreed to share.'],
  [1, 'tech', GROK, [[TM, 'The Decoder'], 'TechCrunch', 'VentureBeat', 'Ars Technica'], 1 * h, 'The model scored 60 on a common index, two points behind the leaders.'], // The Decoder is real, the names of the other three outlets are invented
  [1, 'popculture', RAYE, ['Rolling Stone'], 43, 'The singer performed three songs in Times Square shortly before midnight.'],
  [1, 'popculture', KEYS, ['Hollywood Reporter', 'Variety', 'Billboard', 'Deadline', 'Rolling Stone'], 9 * h, 'It will be the third time that the singer has hosted the show, on January 31 in Los Angeles.'], // Hollywood Reporter is real, the names of the other four are invented
  [1, 'popculture', "Netflix's Most-Watched Fantasy Show Of All Time Beats Even One Piece & Avatar", ['Screen Rant'], 9, 'The numbers are in.'],
  [1, 'popculture', "Prime Video's 8-Part Sci-Fi Masterpiece Is Like If Denis Villeneuve & Ridley Scott Made A TV Show", ['Screen Rant'], 39, 'It is streaming now.'],
  [1, 'popculture', 'Chappell Roan says she\'s beaten writers block, has "80 percent" of a new album written', ['The AV Club'], 13 * h, 'She spoke about the record on a radio show in Missouri.'],
  [1, 'popculture', KIEFER, ['Variety'], 13 * h, 'The charges follow a dispute with a driver in Hollywood, and a hearing is set for January 20.'],
  [1, 'popculture', 'People Are Losing It After Kourtney Kardashian Seemingly Edited Herself So Much That She Accidentally Distorted Travis Barker In An Awkward Photoshop Fail', ['BuzzFeed Celebrity'], 4 * h, 'Fans noticed the door frame first.'], // age invented
  [1, 'popculture', LOUIE, ['Billboard', 'Rolling Stone'], 10 * h, 'The drummer and songwriter helped found the band at a high school in East Los Angeles in 1973.'], // the second outlet's name is invented
  [1, 'popculture', LANA, ['Pitchfork'], 1 * h, 'One arrives in May and the other in the autumn.'], // outlet invented
  [1, 'popculture', "Netflix Officially Confirms 'The Witcher' Season 5 Release Window", ['Collider'], 18, 'The last eight episodes arrive this autumn.'],
  [1, 'popculture', LAINEY, ['Billboard'], 15 * h, 'The record arrives on March 12.'], // outlet and age of these four are invented
  [1, 'popculture', TAYLOR, ['Variety'], 8 * h, 'A short film played on the screens before the ball fell.'],
  [1, 'popculture', ANDY, ['Deadline'], 9 * h, 'The host told the story on air shortly after eleven.'],
  [1, 'popculture', COOPER, ['Hollywood Reporter'], 9 * h + 20, 'The two hosts laughed for most of a minute.'],
  [1, 'general', RUSSIA, ['The Guardian US'], 1 * h, 'Drones hit an apartment block in Kharkiv.'],
  [1, 'general', KYIV, ['BBC News'], 35, 'Rescue workers searched the ruins until dawn.'],
];
// what else these pages had: all invented, so that no page is thin
const MADE = {
  health: [['FDA approves first vaccine against Lyme disease', 'STAT', 30 * h, 'Two doses cut infections by 78 percent in a trial of 9,400 people.'], ['Measles cases in Ohio rise to 86', 'NPR Health', 33 * h, 'Most of the patients are children under ten.'],
    ['New compound slows bone loss in mice', 'ScienceDaily Health', 29 * h, 'The molecule blocks one enzyme in marrow cells.'], ['Opinion: Hospital mergers hurt rural patients', 'STAT', 26 * h, 'A doctor in Nebraska makes the case.'], ['How to build strength after 50', 'Huberman Lab', 20 * h, 'In this episode I explain my weekly routine.'],
    ['Journal Club: new data on statins', 'Peter Attia — The Drive', 11 * h, 'Two studies under the microscope.'], ['Aliquot: creatine and the brain', 'FoundMyFitness', 15 * h, 'A short episode.'], ['Brain cells that control thirst mapped for first time', 'ScienceDaily Health', 35 * h, 'The map covers 12 regions.'],
    ['Nurses strike at four Minnesota hospitals', 'NPR Health', 38 * h, 'The union wants more staff at night.'], ['Medicaid cuts close 12 rural clinics', 'KFF Health News', 190 * h, 'The nearest doctor is now 60 miles away.'], ['Scientists find gene behind rare heart defect', 'Medical Xpress', 31 * h, 'It was found in four families.']],
  tech: [['Microsoft patches Windows flaw used in hospital attacks', 'Ars Technica', 6 * h, 'The hole let attackers in through a printer service.'], ['Waymo opens robotaxi service in Denver', 'TechCrunch', 7 * h, 'The first 200 cars run without a driver.'], ['Nvidia supplier halts chip line after fire', 'CNBC Tech', 9 * h, 'The plant in Hsinchu will be closed for two weeks.'],
    ['Apple loses appeal over App Store fees', 'The Verge', 11 * h, 'The court in San Francisco ruled three to nil.'], ['Rocket carrying 24 satellites fails after launch', 'Ars Technica', 12 * h, 'The second stage shut down nine minutes into the flight.'], ['Simon reads the new model card', 'Simon Willison', 5 * h, ''],
    ['Quantum computer corrects its own errors for an hour', 'MIT Tech Review', 15 * h, 'The machine in Delft has 400 qubits.'], ['Engineers print a working battery on paper', 'IEEE Spectrum', 17 * h, 'The sheet powers a small sensor for a week.'], ['Hackers breach payroll provider used by 900 schools', 'NYT Technology', 18 * h, 'The company took its site offline on Thursday.'], ['Intel sells its network chip unit for $4 billion', 'VentureBeat', 19 * h, 'The buyer is a fund in Singapore.']],
  popculture: [["'Avatar' sequel passes $1 billion", 'Deadline', 6 * h, 'Three quarters of the total came from outside the United States.'], ['Pitchfork Festival moves to Detroit', 'Pitchfork', 7 * h, 'The three-day event returns in July.'], ['Warner Bros. delays superhero film to 2028', 'Variety', 11 * h, 'The studio wants more time for effects.'],
    ['HBO renews hospital drama for third season', 'Hollywood Reporter', 12 * h, 'Filming begins in April.'], ['Novelist wins Booker for debut about a lighthouse', 'Vanity Fair', 14 * h, 'The jury of five was unanimous.'], ['Sundance names jury for January festival', 'IndieWire', 16 * h, 'The festival opens on January 21.']],
};
// what the wide scan brought. The outlets are real where the booth wrote them
export const WIDE = {
  health: [['Nutrition coach says one cheap breakfast staple is worth eating every single day', 'Fox News', 3 * h], ["[Video] Inside Look at Mosaic's Advanced Crop Nutrition Portfolio - No-Till Farmer", 'No-Till Farmer', 27], ['Cancer nutrition deserves the rigor we demand of drugs', 'KevinMD.com', 52],
    ['INNOCOS Announces the 2026 Longevity100 in Beauty & Wellness and Opens Global Nominations for 2027', 'IndyStar', 59], ['Half Sleep Coffee is inside Divine Hair Lounge', 'The Missoulian', 1 * h], ['New Year 2027: 10 nutrition habits to adopt for a healthier year, according to experts', 'Firstpost', 1 * h],
    ['Swine survey shows shifts in soybean meal usage', 'Feedstuffs', 2 * h], ['Rethinking calcium in poultry diets', 'Feedstuffs', 2 * h], ["From Face Yoga To Beauty Sleep: Ananya Panday's Mother Bhavana Pandey Shares Her Skincare Secrets At 52", 'NDTV', 5 * h]],
  tech: [[NYLAW, 'Cryptonews.net', 38], ['Bill Ackman Says Dario Amodei "Needs to Come Clean." Banks Could Think Twice About Anthropic\'s Tracking Tool', 'Yahoo Finance', 47], ['Another US State Has Declared an AI-Powered Cyberattack Emergency', 'Business Insider', 1 * h]],
  popculture: [['How to Watch UNC vs. Boston College: TV, Tip-Off Time, Radio', 'Sports Illustrated', 50], ['Full Guide to USC vs. Indiana: Where, When, TV, Streaming, Starting Lineups', 'Busting Brackets', 70], ['Charlotte Hornets Local TV Schedule Announced for 2026-27 Season', 'NBA.com', 90],
    ['2026-27 college football bowl game schedule, scores, TV channels, times', 'NCAA.com', 100], ['ABC7 New York 24/7 Eyewitness News Stream', 'ABC7 New York', 30], ['2027 Barrett-Jackson Scottsdale Sale (Celebrity Cars on Offer)', 'duPont Registry', 120], // ages and the outlets of the last three: invented
    ["Ken Jeong Partners With Mochi Health as Celebrity Ambassador: Don't Ask Ken. Ask Mochi.", 'PR Newswire', 80]],
};
export const JUNK = { health: WIDE.health.map(r => r[0]), tech: [...SQUID, ...COUPONS, DIGEST], popculture: WIDE.popculture.map(r => r[0]) };
// general fillers with no names of anybody: what must wait on each page
export const WAITING = { health: [WIDE.health[0][0], WIDE.health[2][0], WIDE.health[5][0]], tech: ['Meet the new tech laws of 2027', 'What to expect at CES 2027', "Physical AI's big year came with warning signs of a possible slowdown"],
  popculture: ["Netflix's Most-Watched Fantasy Show Of All Time Beats Even One Piece & Avatar", "Prime Video's 8-Part Sci-Fi Masterpiece Is Like If Denis Villeneuve & Ridley Scott Made A TV Show", OWN.find(r => /^People Are/.test(r[2]))[2]] };
const real = new Set([...OWN.filter(r => r[0] || /^What to expect/.test(r[2])).map(r => r[2]), ...Object.values(WIDE).flat().map(r => r[0])]);
export const kindOf = t => (real.has(t) || [...real].some(x => t && x.startsWith(t.replace(/ …$/, '')) && t.length > 20) ? 'real' : 'invented');
export const shift = (rows, ms) => rows.map(a => ({ ...a, pubDate: new Date(Date.parse(a.pubDate) + ms).toISOString() }));
const rest = () => shift(tonight().filter(a => a.cat === 'general' || a.cat === 'sports' || a.cat === 'business' || a.cat === 'bloom'), MORNING - Date.parse('2026-12-31T20:24:00-06:00'));
const at = (cat, source, title, min, desc, k) => ({ cat, source, title, desc, img: '', link: `https://jan1.example/${cat}/${k}`, pubDate: new Date(MORNING - min * 6e4).toISOString() });
const rowsOf = named => { let k = 0; return [...OWN.flatMap(([, c, t, outs, age, d]) => outs.map((o, i) => { const [feed, outlet] = Array.isArray(o) ? o : [o]; return { ...at(c, named ? outlet || feed : feed, t, age + i * 7, d, ++k), _feedName: feed, ...(outlet && !named ? { outlet } : {}) }; })),
  ...Object.entries(MADE).flatMap(([c, l]) => l.map(([t, f, age, d]) => ({ ...at(c, f, t, age, d, ++k), _feedName: f })))]; };
/** For the browser: `source` is the feed. */
export const jan1 = () => [...rowsOf(false).map(({ _feedName, ...a }) => a), ...rest()]; // eslint-disable-line no-unused-vars
/** For Node: `source` is the outlet, sorted into pages. */
export const jan1Arts = () => { const o = {}; for (const a of [...rowsOf(true), ...rest()]) (o[a.cat] = o[a.cat] || []).push(a); return o; };
export const wideRows = (cat, ms = 0) => (WIDE[cat] || []).map(([title, source, min], k) => ({ title, source, link: `https://wide.example/${cat}/${k}`, pubDate: new Date(MORNING + ms - min * 6e4).toISOString(), outlets: [source], outletCount: 1, tier: 'reported' }));
/** One page at 9:10 am CT. `wide` false: the wide scan answers with nothing. `dead`: feeds that answer with nothing. `asked` holds the search words. */
export async function open(b, base, size, { wide = true, dead = null, list = jan1(), at: now = MORNING, hang = null, gate = null, path = '/', ...o } = {}) {
  const rows = dead ? list.filter(a => !dead(a)) : list, x = await openAt(b, base, size, { list: rows, at: now, path: '/__blank', ...o }), asked = []; x.asked = asked;
  await x.ctx.route('**/api/discover**', r => { const q = r.request().postDataJSON() || {}; asked.push(q); return r.fulfill({ json: { items: wide && q.mode === 'feed' ? wideRows(q.category, now - MORNING) : [], results: [] } }); });
  if (hang) await x.ctx.route('**/api/feed**', async r => { const u = (r.request().postDataJSON() || {}).urls || []; if (u.some(hang)) return new Promise(() => {}); return r.fallback(); });
  if (gate) await x.ctx.route('**/api/feed**', async r => { await gate; return r.fallback(); }); // no story arrives before the test says so
  await x.p.goto(base + path, { waitUntil: 'domcontentloaded' }); return x;
}
export { NEW };
/** For the pure tests: the modules under ROOT (this build, or the one before), on the fixed clock. */
export const load = async () => { const root = process.env.ROOT ? `file://${process.env.ROOT}/` : new URL('../../', import.meta.url).href; let fail = 0; Date.now = () => MORNING;
  return { root, get: p => import(root + p).catch(() => ({})), ok: (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); }, end: n => { console.log(`\n${n} — ${fail} failure(s)`); process.exit(fail ? 1 : 0); } }; };
