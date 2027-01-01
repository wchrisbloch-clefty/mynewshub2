// R47 — Listen coverage contract (pure). Every page/module in the Round 5 COVERAGE list is either
// wired (it registers a toSpeech provider under `key`) or listed in NOT_APPLICABLE with a reason.
export const PAGE_COVERAGE = [
  { what: 'Home / News', key: 'page:general' }, { what: 'Business', key: 'page:business' },
  { what: 'Markets', key: 'page:finance' }, { what: 'Sports', key: 'page:sports' },
  { what: 'Energy', key: 'page:bloom' }, { what: 'AI & Tech', key: 'page:tech' },
  { what: 'Pop Culture', key: 'page:popculture' }, { what: 'Comedy', key: 'page:comedy' },
  { what: 'Health', key: 'page:health' }, { what: 'Briefing', key: 'page:briefing' },
  { what: 'Saved', key: 'page:saved' }, { what: 'Today (full picture)', key: 'page:stateofplay' }, // R167
];
export const MODULE_COVERAGE = [
  { what: 'Today (Home)', key: 'module:today' }, // R165
  { what: 'Story row / cluster', key: 'item:story' }, { what: 'ArticleReader', key: 'item:article' },
  { what: 'Briefing five things', key: 'page:briefing' }, 
  { what: 'Trending list', key: 'module:trending' },
  { what: 'Voices page', key: 'module:voices' }, // R48
  { what: 'Energy price tiles', key: 'module:energy-prices' }, 
  { what: 'Markets read-out', key: 'page:finance' },
  { what: 'Saved ("Play saved")', key: 'page:saved' },
  { what: 'Houston Local', key: 'module:houston' }, // R65
  // R62: Breaking and Developing are rows of Top Headlines (A2 retired the separate strip and rail)
  { what: 'Breaking', key: 'module:top-headlines' }, { what: 'Developing', key: 'module:top-headlines' },
  { what: 'Since you last looked', key: 'module:since' },
  { what: 'Weather (Houston / Louisville)', key: 'module:weather' },
  { what: 'Live scores strip', key: 'module:scores' },
  { what: 'Rival Delta "Not on your radar"', key: 'module:rival' }, // Radar → Rival check, after a run
];
export const NOT_APPLICABLE = [
  { what: 'Houston / Local page', why: 'There is no separate Houston page — the Houston Local module (Home) has its own Listen (R65).' },
  { what: 'Podcasts', why: 'Already audio; playing the episode list in order is not trivial with the existing per-episode player.' },
];
export function coverageGaps(registeredKeys) {
  const have = new Set(registeredKeys);
  const na = new Set(NOT_APPLICABLE.map(x => x.what));
  return [...PAGE_COVERAGE, ...MODULE_COVERAGE].filter(c => !c.key.startsWith('item:') && !have.has(c.key) && !na.has(c.what));
}
