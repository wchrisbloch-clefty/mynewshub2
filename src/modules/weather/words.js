// R98 — the ONE weather word list, shared by Trending (lazy) and the entry join (first load). Pure.
import { memo1 } from '../clustering/memo.js';
export const JOINED_COUNT = true; // R148, off = an outlet in a joined storm counts only when its words match
export const STORM_WORDS = true; // R144, off = the list as it was before the Dec 29 nor'easter
export const WEATHER = /\b(storms?|snow\w*|blizzard|winds?|cold(?:er)?|temperatures?|freez\w+|ic[ey]|tornado(?:es)?|wintry)\b/i;
const AREA = /\b(midwest|northeast|new england|plains|gulf coast|great lakes|rockies|travel\w*|texas|oklahoma|kansas|missouri|iowa|illinois|indiana|ohio|michigan|wisconsin|minnesota|nebraska|dakota|colorado|louisiana|arkansas|tennessee|kentucky|georgia|florida|carolina|virginia|pennsylvania|new york|california|oregon|washington|montana|wyoming)\b/g;
export const CITIES = /^(Boston|Denver|Seattle|Atlanta|Miami|Phoenix|Philadelphia|Detroit|Nashville|Louisville|Lexington|Memphis|Cleveland|Pittsburgh|Buffalo|Minneapolis|Milwaukee|Omaha|Tulsa|Galveston|Charlotte|Orlando|Tampa|Portland|Baltimore|Cincinnati|San Antonio|San Diego|San Francisco|Los Angeles|Las Vegas|New Orleans|New Mexico|New Jersey|St\. Louis|Fort Worth)$/;
// weather words that are not weather: an ICE agent, a political storm, a storm over the budget, a hiring freeze, a cold case
const FIGURE = /\b(?:politic\w+|media|perfect|legal|diplomatic|partisan|seattle) storms?\b|\bstorms? (?:over|around|about) (?!the (?:midwest|north|south|east|west|plains|rockies|gulf|great|u\.?s|country|nation|region|coast))|\bstorms? (?:the|off|out|into|clouds?)\b|\bcold (?:war|case|shoulder|feet|call|brew|plunge)s?\b|\b\w+ing freeze\b|\bfreez\w+ (?:funds?|hiring|assets|aid|spending|rents?|prices?|pay)\b|\bwinds? (?:down|up|farms?|power|energy|turbines?)\b|\b(?:off|on)shore winds?\b|\bice (?:cream|hockey|skat\w+)\b|\bsnow(?:den|board\w*|flake)\b/gi;
// "East Coast", "the Northeast", New England and the states in them are one place to a storm. Florida and Georgia are left out:
// their storms are their own more often than not.
const ENGLAND = ['massachusetts', 'connecticut', 'rhode island', 'new hampshire', 'vermont', 'maine'], NORTH = ['northeast', 'new england', ...ENGLAND, 'new york', 'new jersey', 'pennsylvania'], EAST = ['east coast', 'mid-atlantic', ...NORTH, 'delaware', 'maryland', 'virginia', 'carolina'];
const INSIDE = { 'east coast': EAST, northeast: NORTH, 'new england': ['new england', ...ENGLAND] };
const COAST = new RegExp(`\\b(?:${EAST.join('|')})\\b`, 'g');
// R144. "Nor'easter", with any apostrophe or none, is a storm and says where it is. Flooding and lost power are weather beside
// a storm word (the list above finds that one), or on their own when a big toll is named with a region, and nothing else did it.
export const NOR = /\bnor\W?\s?easters?\b/i;
const LOST = /\b(?:without (?:power|electricity)|los(?:e|es|t|ing) (?:power|electricity)|outages?|in the dark|(?:knock\w* out|cuts?) power)\b/i, FLOOD = /\bflood(?:s|ing|ed|waters?)?\b/i;
const OTHER = /\b(?:substation|fire|blaze|wildfires?|explosion|cyber\w*|hack\w*|grid|ercot|equipment|transformer|squirrel|crash\w*|quake|earthquake|heat ?wave|blackouts?|dam|rates?|prices?|bills?|cloud|internet|website)\b/i;
const died = memo1(t => /\b(?:dead|deadly|deaths?|died|dies|kill(?:s|ed|ing)?|fatal\w*)\b/i.test(t));
// how many a headline says are without power
const dark = memo1(t => { if (!LOST.test(t)) return 0; let n = /\bmillions\b|\bhundreds of thousands\b/i.test(t) ? 1e5 : 0;
  for (const m of t.matchAll(/(\d[\d,.]*)\s?(k\b|m)?/gi)) n = Math.max(n, parseFloat(m[1].replace(/,/g, '')) * (!m[2] ? 1 : /k/i.test(m[2]) ? 1e3 : 1e6)); return n; });
// the regions a headline names; a nor'easter names its own
export const areasIn = t => { t = t.toLowerCase(); const a = (t.match(AREA) || []).filter(x => !/^travel/.test(x)); return STORM_WORDS ? [...a, ...(t.match(COAST) || []), ...(NOR.test(t) ? ['northeast'] : [])] : a; };
const toll = t => STORM_WORDS && !OTHER.test(t) && (dark(t) >= 1e4 || (died(t) && (LOST.test(t) || FLOOD.test(t)))) && !!areasIn(t).length;
export const isWeather = memo1(t => WEATHER.test(t.replace(/\bICE\b/g, '').replace(FIGURE, ' ')) || (STORM_WORDS && (NOR.test(t) || toll(t))));
// a weather SYSTEM, not only a temperature: "cold snap lifts power demand" is a grid story
const SYSTEM = /\b(storms?|snow\w*|blizzard|tornado(?:es)?|wintry|ice|winds)\b/i;
export const saysStorm = t => isWeather(t) && (SYSTEM.test(t) || (STORM_WORDS && NOR.test(t)));
export const isStorm = t => saysStorm(t) || (STORM_WORDS && toll(t));
// a storm that killed people or put 100,000 in the dark is hard news; a forecast is not
const AHEAD = /\b(?:could|may|might|forecast\w*|expected|warn\w*|threat\w*|risk)\b/i;
export const deadlyStorm = memo1(t => STORM_WORDS && isStorm(t) && (/\b(?:dead|deaths?|died|dies|kill(?:s|ed)|fatal\w*)\b/i.test(t) || (!AHEAD.test(t) && (died(t) || dark(t) >= 1e5))));
export const overlap = (a, b) => STORM_WORDS && [...a].some(x => [...b].some(y => (INSIDE[x] || []).includes(y) || (INSIDE[y] || []).includes(x)));
