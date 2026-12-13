// AV.2 shared Dec-12 fixtures (General per-feed carriage → real outlet counts; Sports carried by several
// real sports feeds). Used by the A2 Top Headlines and A3 rail-assembly DOM tests.
const iso = m => new Date(Date.now() - m * 60000).toISOString();
let n = 0;
const g = (title, feeds, minAgo) => ({ title, feeds, link: `https://ex.com/dec12/${++n}`, pubDate: iso(minAgo), img: '', desc: 'Dec 12 fixture' });
const CORE5 = [0, 1, 2, 6, 7];
export const GENERAL = [
  g('Blasts at Serbian arms plant kill 11, injure more than 1,600', CORE5, 12),
  g('Israeli strikes kill dozens across Gaza as ceasefire talks stall', [0, 1, 6, 7], 40),
  g('Trump urges Zelenskiy to go to Moscow for peace talks', [0, 6, 3], 50),
  g('Senate passes stopgap bill as Schumer and Thune strike deal', [1, 2, 7], 35),
  g('Federal Reserve signals pause as inflation cools in November', [0, 2, 6], 55),
  g('Wildfire forces evacuation of thousands near Los Angeles foothills', [1, 6, 7], 25),
  g('Supreme Court agrees to hear challenge to birthright citizenship order', [0, 2, 7], 70),
  g('Earthquake of magnitude 6.8 strikes off northern Japan coast', [1, 2, 6], 45),
  g('NATO ministers meet in Brussels on Ukraine air defence package', [0, 7, 4], 80),
  g('Trump cheered at Army-Navy game ahead of coin toss', [2], 37),
  g('Lacey Turner forced to withdraw from Strictly after injury', [3, 4], 30),
  g('Fort Bend Elkins vs Houston Math Science & Tech Boys Soccer - Dec 12, 2026', [4, 5], 20),
];
const sp = (title, minAgo) => ({ title, link: `https://ex.com/dec12s/${++n}`, pubDate: iso(minAgo), img: '', desc: 'Dec 12 sports fixture', perFeedLink: true });
export const SPORTS = [
  sp('LSU fires coach Brian Kelly after blowout loss to Texas A&M', 30),
  sp('Texans star Nico Collins ruled out with torn ACL', 25),
  sp('Jaguars rule out Parker Washington; J.K. Dobbins to play', 40),
  sp('Lions place Penei Sewell on injured reserve with knee sprain', 50),
  sp('Yankees agree to six-year deal with ace free agent pitcher', 60),
  sp('NBA suspends Knicks forward two games for altercation', 70),
  sp('Chiefs sign veteran kicker after injury to starter', 35),
  sp('Bruins trade captain to Oilers in blockbuster deal', 45),
  sp('Kentucky vs. Louisville prediction, pick, odds, spread', 20),
];
export const EXTRA = { general: GENERAL, sports: SPORTS };
