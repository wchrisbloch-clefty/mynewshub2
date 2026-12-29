// R144-R146: the live page of Dec 29, 12:35 CT, rebuilt. Titles and lead outlets are the ones on the page; every outlet COUNT
// except Cuba's 13, and every time, is made up here (the storm: 5 outlets over three headlines).
const NEWS = ['AP News', 'Reuters', 'NPR', 'BBC News', 'CBS News', 'NBC News', 'ABC News', 'CNN', 'The New York Times', 'The Washington Post', 'USA Today', 'Politico', 'The Hill', 'Axios', 'The Guardian', 'Fox News', 'New York Post'];
export const US = 'US strikes Cuba in a major escalation leading to a diplomatic rupture', YEAR = 'U.S. Attack on Cuba Comes After Year of Economic Crisis and Blackouts';
export const NOREASTER = "Nor'easter causes flooding, power outages and major damage", FIVE = '5 dead, more than 570,000 without power in Northeast', SEVERAL = 'Several dead as powerful storm hits East Coast with rain and snow';
export const CLEMSON = "Clemson Tigers favored in Pop-Tarts Bowl as Drew Mestemaker's absence reshapes the matchup", WATCH = 'Where to watch Clemson- Oklahoma State Pop-Tarts Bowl: TV channel, start time, streaming', ALAMO = 'Valero Alamo Bowl preview shows Houston vs. Oregon in a clash of styles';
export const STORM = [NOREASTER, FIVE, SEVERAL], isStormy = t => /nor'easter|without power|powerful storm/i.test(t);
export function dec29(now) {
  let k = 0; const at = m => new Date(now - m * 6e4).toISOString();
  const S = (title, outlets, min, more = {}) => outlets.map((source, i) => ({ cat: 'general', source, title, desc: '', link: `https://dec29.example/${++k}`, pubDate: at(min + i * 3), ...more }));
  const from = (a, n) => [a, ...NEWS.filter(x => x !== a)].slice(0, n);
  return [
    ...S(US, from('AP News', 13), 60),
    ...S('Musk, Altman among AI bosses to face Congress under heightened Democratic scrutiny', from('Reuters', 4), 70),
    ...S(CLEMSON, ['Fox News'], 25, { link: 'https://www.foxnews.com/outkick-betting/clemson-pop-tarts-bowl', desc: 'A betting preview of the Pop-Tarts Bowl between Clemson and Oklahoma State.' }),
    ...S(WATCH, ['USA Today'], 35), ...S(ALAMO, ['Houston Chronicle'], 45),
    ...S("US 'can't rule out' Iran using Cuba as 'another launchpad' for terror plots after Maduro ouster, expert warns", ['Fox News'], 40),
    ...S('Google says hacker stole code of two widely available Gemini AI models in data breach', from('New York Post', 4), 80),
    ...S(YEAR, ['The New York Times'], 20),
    ...S('Americans split on Cuba strikes, new poll finds', ['The Hill', 'Politico'], 50),
    ...S('Trump says Iran talks will go on', ['Axios', 'CNN'], 90),
    ...S(NOREASTER, ['CBS News', 'USA Today'], 100), ...S(FIVE, ['ABC News', 'NBC News'], 30), ...S(SEVERAL, ['The Guardian'], 65),
    ...S('Supreme Court to hear challenge to tariff refunds', ['NPR', 'The Washington Post'], 130),
    ...S('Fed official signals patience on rate cuts', ['Reuters', 'Axios'], 150),
    ...S('Nursing strike ends in Minnesota after nine days', ['AP News'], 170),
  ];
}
