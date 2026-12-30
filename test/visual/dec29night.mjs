// R151-R156: the page of Dec 29, 2026, 10:02 pm CT, rebuilt from the booth's report. FIXED CLOCK: NIGHT, never the real time.
// Live: the headlines of CUBA, JETS, WACKY, NOREASTER and COURT's three outlets, Cuba's six, the jets' 5 h and 4 outlets, the bowl list's 17 min.
// Chosen by Code: every other headline, time and outlet count, the result headlines and all descriptions.
export const NIGHT = Date.parse('2026-12-29T22:02:00-06:00');
let k = 0; export const N = (title, source, min, more = {}) => ({ cat: 'general', title, source, desc: '', img: '', link: `https://night.example/${++k}`, pubDate: new Date(NIGHT - min * 6e4).toISOString(), ...more });
export const CUBA = 'US strikes Cuba in a major escalation leading to a diplomatic rupture', COURT = 'Supreme Court rules states may tax digital ads', JETS = 'Two Arizona Air National Guard fighter jets collide on Tucson tarmac', WACKY = '5 wacky Pop-Tarts Bowl highlights as Oklahoma State thumps Clemson', RESULT = 'Oklahoma State beats Clemson 44-21 in Pop-Tarts Bowl', NOREASTER = "Nor'easter leaves several dead, while West braces for a cascade of storms";
export const TAIWAN = 'Taiwan pushes back against Trump claim that island is part of China', SENATE = 'Senate passes spending bill, averting a government shutdown';
const OUT = ['CNN', 'NBC News', 'CBS News', 'ABC News', 'Politico', 'The Hill', 'Axios', 'Fox News', 'NPR News', 'BBC News'];
const wide = (title, n, min, more = {}, from = 0) => Array.from({ length: n }, (_, i) => N(title, OUT[(from + i) % OUT.length], min + i * 7, more));
export const cuba = (n = 6, more = {}) => wide(CUBA, n, 40, { desc: 'Pentagon officials said the operation hit two air bases near Havana before dawn.', ...more });
export const court = () => wide(COURT, 3, 95, {}, 2);
export const jets = (n = 4) => [N(JETS, 'Reuters (Google News)', 300), ...wide(JETS, n - 1, 310, {}, 4)];
export const bowl = (n = 4, plain = true) => [N(WACKY, 'Yahoo Sports', 17, { cat: 'sports' }), ...['ESPN', 'CBS Sports', 'NBC Sports', 'Fox Sports', 'The Athletic'].slice(0, n - 1).map((s, i) => N(plain && i === 0 ? RESULT : 'Pop-Tarts Bowl: best moments as Oklahoma State thumps Clemson', s, 24 + i * 5, { cat: 'sports' }))];
export const rest = () => [...wide(SENATE, 5, 120, { desc: 'The measure funds federal agencies through September and now goes to the president.' }, 1), ...wide(TAIWAN, 5, 200, {}, 3), ...wide(NOREASTER, 5, 150, { desc: 'Forecasters expect another system to reach California by Friday.' }, 2)];
export const night = ({ pic = '', games = 4, jet = 4, plain = true } = {}) => [...cuba(6, { img: pic }), ...court(), ...rest(), ...(jet ? jets(jet) : []), ...(games ? bowl(games, plain) : [])];
// tonight's five as the briefing had them: two with a description, three (Reuters, AP, Yahoo Sports) without. The honest sentences are Code's.
export const FIVE = [
  { title: CUBA, source: 'CNN', cat: 'general', link: 'n1', desc: 'Pentagon officials said the operation hit two air bases near Havana before dawn.', say: 'US strikes on Cuba hit two air bases near Havana before dawn, a major escalation and a diplomatic rupture.' },
  { title: SENATE, source: 'NBC News', cat: 'general', link: 'n2', desc: 'The measure funds federal agencies through September and now goes to the president.', say: 'The Senate passed a spending bill that funds federal agencies through September, averting a government shutdown.' },
  { title: TAIWAN, source: 'AP News', cat: 'general', link: 'n3', desc: '', say: 'Trump claimed the island is part of China, and Taiwan pushes back.' },
  { title: JETS, source: 'Reuters', cat: 'general', link: 'n4', desc: '', say: 'On a Tucson tarmac, two fighter jets of the Arizona Air National Guard collided.' },
  { title: WACKY, source: 'Yahoo Sports', cat: 'sports', link: 'n5', desc: '', say: 'Oklahoma State crushed its record in a historic rout.' },
];
export const paste = xs => xs.map((a, i) => `[${i + 1}] ${a.say}`).join('\n');
export const load = async () => { const root = process.env.ROOT ? `file://${process.env.ROOT}/src/modules/` : new URL('../../src/modules/', import.meta.url).href; let fail = 0; Date.now = () => NIGHT;
  return { get: p => import(root + p).catch(() => ({})), ok: (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); }, end: n => { console.log(`\n${n} — ${fail} failure(s)`); process.exit(fail ? 1 : 0); } }; };
