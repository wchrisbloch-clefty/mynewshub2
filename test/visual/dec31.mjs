// R163-R168: the evening of Dec 31, 2026. FIXED CLOCK: 8:24 pm CT, never the real time. REAL (printed in the booth's report): the six tariff headlines,
// the WSJ list of the year, the Motley Fool lesson, the bowl question, "See the photos". Every other headline, every age, every outlet count but the
// named ones and every description is chosen by Code.
import { FEEDS } from './livepool.mjs';
import { installEvening } from './evening-r83.mjs';
import { engine, texts, wideOk } from './dec30.mjs';
export { engine, texts, wideOk };
export const TONIGHT = Date.parse('2026-12-31T20:24:00-06:00'), SIZES5 = [[393, 852], [430, 932], [820, 1180], [1106, 829], [1440, 900]];
export const TARIFF = [
  ['business', 'CNBC Top News', 'Trump hikes Canada auto tariffs to 35%', 'The White House said the new rate takes effect on January 15 and covers finished vehicles and most engines.'],
  ['business', 'The Guardian Business', 'Trump raises tariffs on Canadian cars and auto parts to 35%, reigniting trade war', 'Ottawa called the move unjustified and said it would answer within days.'],
  ['general', 'Washington Times', 'Trump boosts tariff on autos from Canada to 35% from 25% in latest protectionist move', 'Carmakers with plants in Ontario warned of layoffs.'],
  ['general', 'The New York Times', 'Trump to Raise Tariffs on Canadian Cars, Reigniting Trade War', 'The order came hours after talks in Washington broke down over dairy and steel.'],
  ['business', 'WSJ Business', 'Trump Raises Tariffs on Canadian Autos to 35%', 'Shares of the three Detroit carmakers fell in late trading.'],
  ['general', 'The Hill', 'Trump to raise tariffs on Canadian cars and auto parts to 35 percent', 'Two Republican senators from Michigan said they had asked for a delay.'],
];
export const NOT_IT = ['Trump hits refined copper imports with 15% tariff', 'Trump raises tariffs on Mexican cars to 35%', 'Canada raises tariffs on American cars to 35% in answer to Trump', 'Canada hits back with 35% tariff on U.S. cars', 'Trump raises tariffs on Canadian steel to 35%'];
export const YEAR_LIST = "This Year's Biggest News Stories, From Artificial Intelligence to the Iran War", LESSON = 'This Is the Biggest Lesson for Investors After a Month of Stock Market Volatility';
export const STORM = 'California storm kills four as floods close Interstate 5', OIL = 'Oil falls 3% as OPEC+ agrees to raise output in February', BOWL = 'Who are the top players from every bowl game?', PHOTOS = "See the photos: New Year's celebrations around the world";
const E = [ // [section, title, [outlets], age in minutes, what the feed says]
  ['general', STORM, ['AP (Google News)', 'Reuters (Google News)', 'CNN', 'NBC News', 'ABC News', 'CBS News'], 25, 'Rescue crews in Kern County pulled eleven people from cars overnight, and a second front is due on Saturday.'],
  ['general', 'Supreme Court rejects challenge to Texas voting map', ['NPR News', 'Politico', 'Axios', 'The Hill'], 70, 'The unsigned order leaves the map in place for the March primary, with three justices in dissent.'],
  ['general', 'Ukraine and Russia trade prisoners in New Year exchange', ['BBC News', 'The Guardian US', 'NPR News', 'CNN'], 95, 'Each side released 190 soldiers at a border crossing in Belarus, the largest swap since August.'],
  ['general', 'Crowds fill Times Square under heavy security', ['NY Post', 'ABC News', 'Fox News'], 35, 'Police closed 30 blocks and deployed drones after a threat assessment on Tuesday.'],
  ['general', PHOTOS, ['CNN', 'AP (Google News)', 'NBC News'], 20, 'Fireworks from Sydney to Dubai.'],
  ['general', YEAR_LIST, ['Wall Street Journal'], 60, 'A look back at the year.'],
  ['business', OIL, ['CNBC Business', 'Reuters Business (Google News)', 'The Guardian Business'], 80, 'Brent settled at $61.20 a barrel after the group said it would add 200,000 barrels a day.'],
  ['bloom', OIL, ['Oilprice.com', 'CNBC Energy', 'Rigzone', 'World Oil'], 75, 'Brent settled at $61.20 a barrel after the group said it would add 200,000 barrels a day.'],
  ['business', 'Boeing wins $9 billion order from Korean Air', ['CNBC Business', 'WSJ Business', 'NPR Business'], 120, 'The airline will take 40 widebody jets between 2029 and 2033, its largest purchase on record.'],
  ['business', 'Jobless claims fall to lowest level since October', ['CNBC Top News', 'Reuters Business (Google News)'], 200, 'New applications dropped by 14,000 to 207,000 in the week to December 26, the Labor Department said.'],
  ['business', 'Starbucks closes 60 more stores in cost cut', ['NPR Business', 'CNBC Business'], 260, 'About 900 workers will be offered transfers, and the company expects a $75 million charge.'],
  ['finance', LESSON, ['Motley Fool'], 50, 'Patience pays.'],
  ['bloom', 'Freeport LNG shuts one train after power failure', ['Natural Gas Intelligence', 'Rigzone', 'CNBC Energy'], 110, 'The Texas plant told regulators the unit would be down for at least five days.'],
  ['bloom', 'ERCOT approves $3 billion transmission line to West Texas', ['Utility Dive', 'Power Magazine'], 230, 'The 765-kilovolt line would carry power to oil fields and data centers in the Permian Basin by 2030.'],
  ['bloom', 'Natural gas jumps 6% on colder January forecast', ['Natural Gas Intelligence', 'EIA Today in Energy'], 300, 'Henry Hub futures closed at $4.38, and storage is now 3% below the five-year average.'],
  ['tech', 'OpenAI buys robotics startup for $2.1 billion', ['TechCrunch', 'The Verge', 'Techmeme'], 90, 'The 140-person team builds hands for warehouse machines and will report to the hardware group.'],
  ['tech', 'Nvidia delays its next data center chip to late 2027', ['Ars Technica', 'Techmeme', 'Wired'], 150, 'Suppliers were told that a packaging fault cut yields below half in the first test runs.'],
  ['tech', 'EU fines Meta $840 million over ad tracking', ['The Verge', 'TechCrunch'], 280, 'Regulators in Brussels said users were not given a real choice, and the company plans to appeal.'],
  ['tech', 'The 10 biggest tech flops of 2026', ['Wired'], 30, 'We rank them.'],
  ['sports', BOWL, ['ESPN CFB', 'CBS Sports CFB', 'Yahoo Sports', 'Fox Sports'], 15, 'We picked one from each team.'],
  ['sports', 'Ohio State beats Oregon 31-24 to reach the semifinal', ['ESPN', 'Yahoo Sports', 'The Athletic'], 45, 'A fourth-quarter interception at the 9-yard line ended the last Oregon drive.'],
  ['sports', 'Texans quarterback C.J. Stroud out for Sunday with ankle sprain', ['ESPN NFL', 'Pro Football Talk'], 130, 'Davis Mills will start against Indianapolis with the division title at stake.'],
  ['sports', 'Yankees sign pitcher Tarik Skubal to record deal', ['ESPN MLB', 'CBS Sports MLB', 'Bleacher Report'], 210, 'The contract is worth $400 million over ten years, the most ever for a pitcher.'],
  ['health', 'FDA approves first pill for sleep apnea', ['ScienceDaily Health'], 180, 'In trials of 1,094 adults the drug cut breathing stops by more than half over a year.'],
  ['health', 'Flu hospitalizations climb to highest level since 2018', ['ScienceDaily Health'], 320, 'Nearly 33,000 patients were admitted last week, and children under five were hit hardest.'],
  ['health', 'Study links two cups of coffee a day to lower stroke risk', ['ScienceDaily Health'], 400, 'Researchers followed 412,000 people in Britain for eleven years.'],
  ['health', 'How to sleep better in the new year', ['Huberman Lab'], 60, 'Tips for the season.'],
  ['popculture', "'Avatar' sequel passes $1 billion in its second weekend", ['Variety', 'Deadline', 'Hollywood Reporter'], 140, 'Three quarters of the total came from outside the United States, led by China and France.'],
  ['popculture', 'Warner Bros. names new studio chief', ['Variety', 'Deadline'], 220, 'She spent nine years at Universal and starts on February 1.'],
  ['popculture', 'Beyoncé cancels two Houston shows after stage accident', ['Billboard', 'Rolling Stone'], 190, 'No one was hurt when a lighting rig fell during a rehearsal on Wednesday.'],
  ['popculture', 'The 25 best albums of 2026', ['Pitchfork'], 40, 'Our critics choose.'],
];
// every recorded description shares no more than it must with the headline; a second day for the second block
const D2 = [
  ['general', 'Senate passes spending bill, averting a government shutdown', ['AP (Google News)', 'CNN', 'Politico', 'The Hill', 'NPR News'], 60, 'The measure funds federal agencies through September and now goes to the president.'],
  ['general', 'Two Arizona National Guard jets collide near Tucson', ['Reuters (Google News)', 'ABC News', 'NBC News', 'Fox News'], 120, 'Both pilots ejected and were taken to a hospital in stable condition.'],
  ['general', 'Taiwan pushes back against Trump claim that island is part of China', ['BBC News', 'The Guardian US', 'CNN', 'Axios'], 150, 'The foreign ministry in Taipei summoned the top American envoy on Tuesday.'],
  ['general', 'Supreme Court rules states may tax digital ads', ['NPR News', 'CBS News', 'Wall Street Journal'], 200, 'The justices sided with Maryland in a dispute that dates from 2021.'],
  ['general', 'Boeing machinists vote to end their strike', ['CBS News', 'Washington Times', 'The New York Times'], 210, 'Workers return on Monday under a contract that raises wages by a quarter over four years.'],
  ['business', 'Target cuts 1,800 corporate jobs before the new year', ['CNBC Business', 'NPR Business', 'WSJ Business'], 90, 'It is the first large round of layoffs at the retailer in a decade.'],
  ['business', 'Home sales rise 4% in November', ['CNBC Top News', 'Reuters Business (Google News)'], 180, 'The median price was $412,000, and the supply of homes grew for a ninth month.'],
  ['bloom', 'Diablo Canyon reactor wins 20-year extension', ['Utility Dive', 'Power Magazine', 'Canary Media'], 100, 'The plant supplies about 8% of the power used in California.'],
  ['bloom', 'Exxon starts fourth platform off Guyana', ['Rigzone', 'World Oil'], 220, 'The vessel can pump 250,000 barrels a day, and two more are under construction.'],
  ['tech', 'Google opens its video model to all developers', ['The Verge', 'TechCrunch', 'Techmeme'], 110, 'Clips can run to a minute, at a price of 15 cents a second.'],
  ['tech', 'Apple warns iPhone users of spyware attack in 90 countries', ['Ars Technica', 'Wired'], 240, 'The company asked the people affected to turn on Lockdown Mode.'],
  ['sports', 'Rockets beat Lakers 118-109 for ninth straight win', ['ESPN NBA', 'CBS Sports NBA'], 75, 'Amen Thompson had 31 points, 12 rebounds and 9 assists.'],
  ['sports', 'Kentucky fires offensive coordinator after bowl loss', ['ESPN CFB', 'On3 Recruiting'], 160, 'The Wildcats finished 104th in scoring this season.'],
  ['health', 'Measles outbreak in Utah passes 300 cases', ['ScienceDaily Health'], 300, 'Nine in ten patients had not been vaccinated, the state health department said.'],
  ['popculture', 'Clint Eastwood honored at the Kennedy Center', ['Variety', 'Deadline'], 130, 'Actors and directors from six decades of film gathered for a two-hour program.'],
  ['popculture', 'Netflix cancels three series in one day', ['Hollywood Reporter', 'Deadline'], 260, 'None of the three had entered the weekly top ten since November.'],
];
const build = (rows, now, tag) => { let k = 0; const at = (cat, source, title, min, desc) => ({ cat, source, title, desc, img: '', link: `https://${tag}.example/${cat}/${++k}`, pubDate: new Date(now - min * 6e4).toISOString() });
  const out = []; for (const [c, t, names, age, d] of rows) names.forEach((n, i) => out.push(at(c, n, t, age + i * 7, d))); return [out, at]; };
export function tonight() { const [out, at] = build(E, TONIGHT, 'dec31'); TARIFF.forEach(([c, n, t, d], i) => out.push(at(c, n, t, 30 + i * 12, d)));
  // the rest of a normal evening: small single stories, so that no page is thin
  const more = { general: ['Ferry service resumes in Seattle', 'Judge orders a recount in Fresno', 'Chicago teachers approve a contract', 'Nuclear talks resume in Vienna', 'Museum buys a lost Vermeer sketch', 'Houston opens three warming centers', 'Denver airport restores flights after an outage'], business: ['Regional bank merger wins approval', 'Toy maker files for bankruptcy', 'Mortgage rates slip for a third week', 'Grocery chain closes nine stores', 'Airline orders sixty narrow-body jets'], bloom: ['Nuclear plant in Michigan restarts', 'Wind farm clears its last hurdle', 'Refinery in Ohio returns to service', 'Diesel stocks fall to a two-year low', 'Pipeline to Louisiana gets a permit'], tech: ['Cloud outage hits two airlines', 'Robot maker lands a factory deal', 'Browser maker adds local translation', 'Open model beats a closed one at coding', 'Startup builds a battery for drones'], health: ['Vaccine uptake rises among adults', 'Blood bank asks for winter donors', 'Hospital in Dallas opens a burn unit', 'Gene therapy restores hearing in six children'], popculture: ['Singer cancels a Boston show', 'Comic returns to late night', 'Studio delays its space epic', 'Actor joins a period drama'], sports: ['Rockets trade for a center', 'Kentucky wins at the buzzer', 'Astros hire a pitching coach', 'Storm moves a bowl game kickoff'] };
  for (const [c, hs] of Object.entries(more)) { const S = FEEDS[c].map(f => f.name).filter(n => !/zerohedge|breitbart|daily wire|google news|watcher/i.test(n)); hs.forEach((t, i) => out.push(at(c, S[(i * 3 + 1) % S.length], t, 340 + i * 31, ''))); }
  return out; }
export const secondDay = () => build(D2, TONIGHT, 'day2')[0];
export const QUOTES = [['^GSPC', 'S&P 500', 6912.4, 0.42], ['^DJI', 'Dow', 48211.3, -0.18], ['^IXIC', 'Nasdaq', 23904.8, 0.71], ['CL=F', 'Crude Oil', 57.31, -3.04], ['NG=F', 'Natural Gas', 4.38, 6.05]].map(([symbol, name, price, pct]) => ({ symbol, name, price, pct, change: +(price * pct / 100).toFixed(2) }));
/** One page at 8:24 pm CT. `store` = localStorage, `quotes` false = no prices. */
export async function open(b, base, [w, h], { path = '/', list = tonight(), dark = false, store = {}, quotes = true, slow = 0 } = {}) {
  const touch = w < 1180, ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: w < 520, colorScheme: dark ? 'dark' : 'light', timezoneId: 'America/Chicago', reducedMotion: 'reduce' }), errs = [], calls = [];
  await ctx.clock.install({ time: TONIGHT }); await installEvening(ctx, { now: TONIGHT, base: list });
  if (slow) await ctx.route('**/api/feed**', async r => { await new Promise(z => setTimeout(z, slow)); return r.fallback(); });
  await ctx.route('**/api/discover**', r => r.fulfill({ json: { items: [], results: [] } }));
  await ctx.route('**/api/markets**', r => { calls.push(r.request().url()); return r.fulfill({ json: quotes ? { asOf: new Date(TONIGHT).toISOString(), indices: QUOTES, quotes: QUOTES, gainers: [], losers: [], actives: [], news: [] } : { indices: [], gainers: [], losers: [], actives: [], news: [] } }); });
  await ctx.route('**/api/quote**', r => { const u = new URL(r.request().url()).searchParams, many = u.get('syms'), of = y => { const q = quotes && QUOTES.find(z => z.symbol === y); return q ? { price: q.price, chg: q.change, pct: q.pct } : null; };
    return r.fulfill({ json: many ? { quotes: Object.fromEntries(many.split(',').map(y => [y, of(y)]).filter(z => z[1])) } : of(u.get('sym')) || {} }); });
  await ctx.route('**/api/listen**', r => r.fulfill({ json: { ok: false, fallback: 'device', why: 'needs-key' } }));
  await ctx.route('**/api/summarize**', r => { calls.push('AI ' + String((r.request().postDataJSON() || {}).mode)); return r.fulfill({ json: {} }); });
  await ctx.addInitScript(([d, s]) => { try { localStorage.setItem('v26_theme', JSON.stringify(d ? 'dark' : 'light')); localStorage.setItem('v26_darkMode', JSON.stringify(d)); if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', 1); for (const [a, v] of Object.entries(s)) localStorage.setItem(a, JSON.stringify(v)); } } catch { /* */ }
    window.__cls = 0; window.__moved = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__moved.push([Math.round(e.startTime), +e.value.toFixed(4), e.sources.map(x => x.node && x.node.nodeType === 1 ? x.node.className : '?').slice(0, 3).join(' / ')]); } }).observe({ type: 'layout-shift', buffered: true }); } catch { /* not in this engine */ } }, [dark, store]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error' && /key/.test(m.text())) errs.push(m.text().slice(0, 300)); }); await p.goto(base + path, { waitUntil: 'domcontentloaded' });
  return { ctx, p, errs, calls, press: l => (touch ? l.tap() : l.click()) };
}
