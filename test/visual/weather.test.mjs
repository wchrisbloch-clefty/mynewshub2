// AL1 — weather helpers: one merged fetch URL, multi-location parse, abbreviation, severe.
import { buildMergedUrl, parseMerged, parseLocation, cityAbbr, isSevere, localTime, WX_CODES } from '../../src/modules/weather/wx.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

const CITIES = [
  { name:'Houston',    lat:29.76, lon:-95.37, tz:'America/Chicago',  slug:'Houston+TX' },
  { name:'Louisville', lat:38.25, lon:-85.76, tz:'America/New_York', slug:'Louisville+KY' },
];

// buildMergedUrl: ONE call, comma-separated coords + timezones.
const url = buildMergedUrl(CITIES);
ok(url.includes('latitude=29.76,38.25'), 'merged url has both latitudes comma-separated');
ok(url.includes('longitude=-95.37,-85.76'), 'merged url has both longitudes');
ok((url.match(/https:\/\//g) || []).length === 1, 'exactly one request URL');
ok(url.includes('forecast_days=3') && url.includes('fahrenheit'), '3-day + fahrenheit preserved');

// abbreviation: CB's home cities + generic fallback.
ok(cityAbbr('Houston') === 'HOU', 'Houston → HOU');
ok(cityAbbr('Louisville') === 'LOU', 'Louisville → LOU (city label, not the SDF airport code)');
ok(cityAbbr('San Diego') === 'SAN', 'generic → first 3 letters upper');
ok(cityAbbr('') === '—', 'empty name → em-dash, never blank');

// parse a multi-location Open-Meteo response (ARRAY), preserving city order.
const loc = (temp, code) => ({
  current: { temperature_2m: temp, weathercode: code, windspeed_10m: 8, apparent_temperature: temp - 2 },
  daily: { time: ['2026-01-01','2026-01-02','2026-01-03'],
    temperature_2m_max:[temp+4,temp+3,temp+2], temperature_2m_min:[temp-6,temp-5,temp-4],
    weather_code:[code,1,2] },
});
const resp = [ loc(71, 0), loc(48, 3) ];
const parsed = parseMerged(resp, CITIES);
ok(parsed.length === 2, 'both cities parsed from one response');
ok(parsed[0].name === 'Houston' && parsed[0].temp === 71 && parsed[0].desc === 'Clear', 'Houston parsed in order');
ok(parsed[1].name === 'Louisville' && parsed[1].temp === 48 && parsed[1].abbr === 'LOU', 'Louisville parsed, abbr attached');
ok(parsed[0].daily.length === 3 && parsed[0].daily[0].hi === 75, '3-day outlook parsed');
ok(parsed[0].tz === 'America/Chicago' && parsed[1].tz === 'America/New_York', 'per-city timezone carried for local clock');

// single-object response still works (one city / fallback shape).
const one = parseMerged(loc(55, 61), [CITIES[0]]);
ok(one.length === 1 && one[0].temp === 55 && one[0].desc === 'Light Rain', 'single-location response parses');

// bad shapes degrade to [] (honest empty state upstream).
ok(parseMerged(null, CITIES).length === 0, 'null response → []');
ok(parseMerged({}, CITIES).length === 0, 'empty object → [] (no current)');
ok(parseLocation(null, CITIES[0]) === null, 'parseLocation(null) → null');

// severe: 95/99 flag, others don't.
ok(isSevere({ code: 95 }) === true, 'thunderstorm (95) is severe');
ok(isSevere({ code: 99 }) === true, 'severe storm (99) is severe');
ok(isSevere({ code: 0 }) === false, 'clear is not severe');
ok(isSevere(null) === false, 'null is not severe');

// localTime: returns a clock string for a valid tz, '' for garbage.
ok(/\d/.test(localTime('America/Chicago', new Date('2026-01-01T18:00:00Z'))), 'localTime returns a clock string');
ok(localTime('Not/AZone', new Date()) === '' || typeof localTime('Not/AZone') === 'string', 'bad tz degrades to a string');

// WX_CODES map sanity (shared with the server-side set).
ok(WX_CODES[95] === 'Thunderstorm' && WX_CODES[0] === 'Clear', 'WX_CODES map intact');

console.log(`\nWEATHER — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
