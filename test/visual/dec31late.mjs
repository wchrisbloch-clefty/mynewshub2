// R169-R173: what stood on the app at 11:10 pm CT on Dec 31, 2026 (read by the booth from the live pages). FIXED CLOCK, never the real time.
// `real` rows: headline, outlet and age as printed on the live page. Their descriptions were NOT recorded: every description is INVENTED by Code, except
// LIBYA, read live. `made` rows are invented: headline, outlet, age and description.
import { open as openAt, tonight, TARIFF, engine, texts, wideOk, SIZES5, QUOTES } from './dec31.mjs';
export { engine, texts, wideOk, SIZES5, QUOTES };
export const LATE = Date.parse('2026-12-31T23:10:00-06:00');
export const STORM = 'California storm floods highways and cuts power to 300,000 homes'; // the live headline was not written down: this one is invented
export const COPPER = 'Trump hits refined copper imports with 15% tariff', OIL = 'Oil prices post biggest annual gain in 5 years as Trump weighs renewed Iran strikes', MINES = 'Houthis deploy mines at oil chokepoint in southern Red Sea, Saudi military says', GAS = 'Texas Natural Gas Cash Prices Sink Below $1 as Holiday Surplus Looms';
export const LIBYA = "With Africa's largest proven crude reserves and vast areas still unexplored, Libya remains one of the continent's most promising frontiers for oil companies.";
// what stood in Today, page by page, and must not; what the page had instead
export const STOOD = { bloom: 'Energy investing outlook for 2027: Four themes to watch', tech: 'Mercedes-AMG GT 55 sounds like a V8, shifts like a supercar, and burns zero gas', health: 'Essentials: Fitness Toolkit for Improved Physical Health', popculture: `Andy Cohen Slams AI During CNN's ‘New Year's Eve Live’: “That B*tch Is Not Our Friend”` };
export const GOOD = { business: [COPPER], sports: ['Matt Zollers throws 3 TD passes as Missouri beats Baylor 31-28 in fight-filled Texas Bowl'],
  bloom: [OIL, MINES, GAS, 'Trump Weighs Fresh Round of Iran Strikes, Report Says'],
  tech: ['OpenAI Acknowledges Codex Uploaded Local Code Despite Analytics Being Disabled', 'Grok 5 hits 60 on AA Intelligence Index, behind OpenAI, Anthropic', 'Anthropic to audit data practices, vendor ties after privacy incidents', 'Meta A.I. Chief Apologizes to Colleagues for Comments About A.I. and Human Workers', 'The FCC authorizes Nvidia-backed Starcloud to deploy up to 88K satellites for orbital data centers, after approving up to 1M satellites for SpaceX in November'],
  health: ['A tiny chip reveals a hidden weakness in a rare kidney cancer', "Scientists unlock nature's secret recipe for a rare cancer-fighting compound"],
  popculture: ['Kiefer Sutherland charged with three misdemeanors after alleged assault of Uber driver'] };
export const AROUND = 'Around The Web: Stories You Will Want To Read - Billboard', PICK = "Prediction: The 1 Energy Stock That SpaceX's AI Spending Will Make a Winner By 2030.", BOARD = 'Engineer Turns Basic Computer Science Into a Family Board Game', GRAVE = "The AI graveyard: a running list of projects and startups that didn't make it", BURROW = 'Joe Burrow: “Getting the ball to Ja’Marr Chase is generally a pretty good strategy.”';
export const FILLERS = [...Object.values(STOOD), AROUND, PICK, BOARD, GRAVE, BURROW];
const g = GOOD, h = 60, TM = 'Techmeme'; // a Techmeme entry names the outlet it is about
// [real?, page, headline, [feed or [feed, outlet]], minutes old, INVENTED description]
const ROWS = [
  [1, 'bloom', STOOD.bloom, ['CNBC Energy'], 12 * h, 'Strategists see power demand, gas exports, copper and nuclear as the places to put money next year.'],
  [1, 'bloom', OIL, ['CNBC Energy'], 9 * h, ''],
  [1, 'bloom', MINES, ['CNBC Energy'], 11 * h, 'The coalition said it had cleared two of the devices near the Bab el-Mandeb strait.'],
  [1, 'bloom', GAS, ['Natural Gas Intelligence'], 6 * h, 'Waha hub traded at 84 cents on Thursday, its lowest in six weeks.'],
  [1, 'bloom', g.bloom[3], ['Rigzone'], 16 * h, 'The president was briefed on targets on Wednesday, two people told the paper.'],
  [1, 'bloom', PICK, ['CNBC Energy'], 2 * h, 'The company sells turbines to data centers.'],
  [0, 'bloom', 'Libya, the Next Oil Frontier', ['Oilprice.com'], 3 * h, LIBYA],
  [1, 'bloom', TARIFF[0][2], ['CNBC Energy'], 4 * h, TARIFF[0][3]],
  [1, 'tech', STOOD.tech, ['The Verge'], 17 * h, 'The electric coupe uses a synthetic soundtrack and simulated gears to fool its driver.'],
  [1, 'tech', g.tech[0], [[TM, 'TradingView']], 4 * h, 'The company said a fix went out on Thursday and that the files were deleted.'],
  [1, 'tech', g.tech[1], [[TM, 'AI Weekly']], 6 * h, 'The model gained nine points on the version released in the summer.'],
  [1, 'tech', g.tech[2], [[TM, 'Reuters']], 1 * h, 'Two outside firms will report to the board by the end of March.'],
  [1, 'tech', g.tech[3], [[TM, 'New York Times'], 'TechCrunch', 'Wired'], 3 * h, 'He told staff in a memo that his remarks on a podcast were careless.'],
  [1, 'tech', g.tech[4], [[TM, 'Bloomberg']], 9 * h, ''],
  [1, 'tech', BOARD, ['IEEE Spectrum'], 8 * h, 'Players route packets across a cardboard network, and the youngest tester was six.'],
  [1, 'tech', GRAVE, ['TechCrunch'], 5 * h, 'We will keep adding to it through the year.'],
  [1, 'tech', AROUND, [[TM, 'Billboard']], 2 * h, ''],
  [1, 'health', STOOD.health, ['Huberman Lab'], 20 * h, 'In this episode I explain the weekly routine that I follow for strength and endurance.'],
  [1, 'health', g.health[0], ['ScienceDaily Health'], 14 * h, 'Cells from 40 patients stopped growing when one enzyme was blocked.'],
  [1, 'health', g.health[1], ['ScienceDaily Health'], 18 * h, 'Two enzymes in a tropical plant fold the molecule in a single step.'],
  [1, 'popculture', STOOD.popculture, ['Deadline'], 7, 'The host was speaking from Times Square with his friend beside him.'], // outlet not given by the booth: invented
  [1, 'popculture', g.popculture[0], [['The Guardian US', '', 'general'], 'Variety'], 1 * h, 'Police in Los Angeles said the driver was not badly hurt, and a hearing is set for January 20.'], // The Guardian is real, the second outlet's name is invented
  [1, 'business', COPPER, ['CNBC Business'], 10 * h, 'The duty starts on February 1 and spares ore and scrap.'], // outlet not given: invented
  [1, 'sports', g.sports[0], ['ESPN CFB'], 23, 'Two players from each side were sent off after a scuffle in the third quarter.'], // outlet not given: invented
  [1, 'sports', BURROW, ['Pro Football Talk'], 40, 'The quarterback was asked about his receiver after practice.'],
  [0, 'general', STORM, ['AP (Google News)', 'Reuters (Google News)', 'CNN', 'NBC News', 'ABC News', 'CBS News'], 3 * h, ''], // AP, 3 h and 6 outlets are real
  ...TARIFF.map(([c, n, t, d], i) => [1, c, t, [n], 190 + i * 12, d]), // real headlines, invented descriptions
];
const mark = new Map(ROWS.map(r => [r[2], r[0] ? 'real' : 'invented']));
export const kindOf = t => mark.get(t) || [...mark].find(([k]) => t && k.startsWith(t.replace(/ …$/, '')))?.[1] || 'invented';
const rowsOf = named => { let k = 0; return ROWS.flatMap(([, cat, title, outs, age, desc]) => outs.map((o, i) => { const [feed, outlet, c] = Array.isArray(o) ? o : [o]; return { cat: c || cat, source: named ? outlet || feed : feed, ...(outlet && !named ? { outlet } : {}), title, desc, img: '', link: `https://late.example/${cat}/${++k}`, pubDate: new Date(LATE - (age + i * 7) * 6e4).toISOString() }; })); };
// the rest of an evening, all invented (Round 25's small single stories and its News rows), so that no page is thin
const rest = () => tonight().filter(a => !TARIFF.some(t => t[2] === a.title) && !/California storm/.test(a.title) && (a.cat === 'general' || !a.desc) && ['general', 'sports', 'popculture'].includes(a.cat)).map(a => ({ ...a, pubDate: new Date(new Date(a.pubDate).getTime() + 166 * 6e4 - 2 * 36e5).toISOString() }));
/** For the browser: `source` is the feed. */
export const late = ({ bare = false } = {}) => [...rowsOf(false), ...(bare ? [] : rest())];
/** For Node: `source` is the outlet, sorted into pages. */
export const lateArts = ({ bare = false } = {}) => { const o = {}; for (const a of [...rowsOf(true), ...(bare ? [] : rest())]) (o[a.cat] = o[a.cat] || []).push(a); return o; };
export const open = (b, base, size, o = {}) => openAt(b, base, size, { list: late(), at: LATE, ...o });
