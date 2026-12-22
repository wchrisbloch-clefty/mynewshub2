// R47 — Listen coverage contract (pure). Every page/module in the Round 5 COVERAGE list is either
// wired (it registers a toSpeech provider under `key`) or listed in NOT_APPLICABLE with a reason.
export const PAGE_COVERAGE = [
  { what: 'Home / News', key: 'page:general' }, { what: 'Business', key: 'page:business' },
  { what: 'Markets', key: 'page:finance' }, { what: 'Sports', key: 'page:sports' },
  { what: 'Energy', key: 'page:bloom' }, { what: 'AI & Tech', key: 'page:tech' },
  { what: 'Pop Culture', key: 'page:popculture' }, { what: 'Comedy', key: 'page:comedy' },
  { what: 'Health', key: 'page:health' }, { what: 'Briefing', key: 'page:briefing' },
  { what: 'Saved', key: 'page:saved' },
];
export const MODULE_COVERAGE = [
  { what: 'Story row / cluster', key: 'item:story' }, { what: 'ArticleReader', key: 'item:article' },
  { what: 'Briefing five things', key: 'page:briefing' }, 
  { what: 'Trending list', key: 'module:trending' }, 
  { what: 'Energy price tiles', key: 'module:energy-prices' }, 
  { what: 'Markets read-out', key: 'page:finance' },
  { what: 'Saved ("Play saved")', key: 'page:saved' },
  { what: 'Houston Local', key: 'module:houston' }, // R65
];
export const NOT_APPLICABLE = [
  { what: 'Houston / Local page', why: 'There is no separate Houston page — the Houston Local module (Home) has its own Listen (R65).' },
  { what: 'Voices page', why: 'R48 (Voices page) was not built in this batch; no Voices posts are fetched, so there is nothing true to read.' },
  { what: 'Voices posts', why: 'Same as above — only text that was actually fetched may be spoken, and none is.' },
  { what: 'Podcasts', why: 'Already audio; playing the episode list in order is not trivial with the existing per-episode player.' },
  { what: 'Breaking strip', why: 'Not wired this batch (time) — Breaking stories lead the page digest when they rank, and each row has Listen next.' },
  { what: 'Since you last looked', why: 'Not wired this batch (time) — queued with the R49 phone hook, which owns that surface.' },
  { what: 'Weather', why: 'Not wired this batch (time) — the weather card has no data provider in the speakable registry yet.' },
  { what: 'Live scores', why: 'Not wired this batch (time) — the scores strip loads its own ESPN data; Sports digest reads the top stories instead.' },
  { what: 'Developing rail', why: 'Not wired this batch (time) — its rows are story rows, each with item-level Listen next / Add to queue.' },
  { what: 'Rival Delta "Not on your radar"', why: 'Not wired this batch (time) — a list of outlets you are missing, not stories; queued for the next batch.' },
];
export function coverageGaps(registeredKeys) {
  const have = new Set(registeredKeys);
  const na = new Set(NOT_APPLICABLE.map(x => x.what));
  return [...PAGE_COVERAGE, ...MODULE_COVERAGE].filter(c => !c.key.startsWith('item:') && !have.has(c.key) && !na.has(c.what));
}
