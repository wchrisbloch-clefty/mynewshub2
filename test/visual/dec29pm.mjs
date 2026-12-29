// R148-R150: the live page of Dec 29, 2026, 3:50 pm CT (build 81e8399), rebuilt. FIXED CLOCK: NOW, never the real time.
// Headlines, their outlets and the times marked "live" are the booth's (worked out from the ages on the page). Cuba's 16 and "The Hill
// and one more" on Iran are live counts. Everything marked "time chosen by Code" or "count chosen by Code" is made up here.
export const NOW = Date.parse('2026-12-29T15:50:00-06:00');
const CT = hm => new Date(`2026-12-29T${hm}:00-06:00`).toISOString(); let k = 0;
export const S = (title, source, hm, more = {}) => ({ cat: 'general', title, source, desc: '', link: `https://dec29pm.example/${++k}`, pubDate: CT(hm), ...more });
export const BBC = 'Three dead after storms in US northeast as West Coast braces for more severe weather', AP = 'Several dead as powerful storm hits East Coast with rain and snow', DARK = "Nor'easter Delays Flights, Plunges 700,000 US Customers Into Darkness",
  EASES = "Blizzards Hit the Pacific Northwest, Nor'easter Eases in the East", LIVE = "Nor'easter aftermath (live updates): Mass. cleans up after storm leaves widespread damage, outages", BOAT = "Houseboat breaks loose during nor'easter, drifts near runway at Boston Logan Airport";
// one outlet per headline, Bloomberg twice: five outlet families
export const storm = () => [S(BBC, 'BBC News', '12:50'), /* live */ S(AP, 'AP News', '11:30'), S(DARK, 'Bloomberg', '10:40'), S(EASES, 'Bloomberg', '13:20'), S(LIVE, 'Boston 25 News', '14:10'), S(BOAT, 'KHOU Houston', '09:45')]; // five times chosen by Code
export const STORM = [BBC, AP, DARK, EASES, LIVE, BOAT], isStormy = t => STORM.includes(t);
export const CUBA = "U.S. allies and foes unite at UN against Trump's Cuba strikes", TESTIFY = 'Musk, Altman, Zuckerberg and Others to Testify in Congress on A.I. Safety', SANDERS = 'Sanders invites AI CEOs to testify before Senate Health panel', IRAN = 'Trump blames Democratic attacks for failure to reach Iran deal';
const NEWS = ['Axios', 'AP News', 'Reuters', 'NPR', 'BBC News', 'CBS News', 'NBC News', 'ABC News', 'CNN', 'The New York Times', 'The Washington Post', 'USA Today', 'Politico', 'The Hill', 'The Guardian', 'Fox News'];
const CUBAS = ["Allies and foes unite at UN against Trump's Cuba strikes", "At the UN, U.S. allies and foes condemn Trump's Cuba strikes", "UN members unite against Trump's strikes on Cuba", "Allies join foes at UN to oppose U.S. strikes on Cuba"];
export const FOLLOWS = { general: ['Iran'] }; // a followed word, chosen by Code: it gives the two-outlet story its 13 points
export const page = ({ iran = true } = {}) => [
  ...NEWS.map((s, i) => S(i ? CUBAS[i % CUBAS.length] : CUBA, s, i ? '13:20' : '13:50')), // live: 16 outlets, Axios' headline and time; the other wordings and times chosen by Code
  ...['The New York Times', 'CNN'].map(s => S(TESTIFY, s, '15:30')), // time live, count chosen by Code
  ...['Reuters', 'CNBC', 'The Verge'].map(s => S('Google says hacker stole code of two Gemini AI models in data breach', s, '13:50')), // time live, count chosen by Code
  ...['CyberInsider', 'TechCrunch'].map(s => S("Anthropic says Claude Desktop's fingerprinting module Umber Finch ran December 15 to 27", s, '10:50', { cat: 'tech' })), // time live, count chosen by Code
  S('U.S. eases some restrictions on flights over Cuba but flight disruptions persist', 'The Washington Times', '14:50'), // live
  S(SANDERS, 'The Hill', '14:55'), // live
  ...(iran ? ['The Hill', 'Politico'] : []).map(s => S(IRAN, s, '14:40')), // two outlets live, time and the second outlet chosen by Code
  ...storm(),
];
