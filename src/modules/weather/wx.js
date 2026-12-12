// AL1 — shared weather helpers (pure, unit-tested in test/visual/weather.test.mjs).
// ONE Open-Meteo call for BOTH cities (comma-separated coordinates + per-city timezones),
// parsed into the same shape fetchWeatherCity produced, so every surface reads one dataset.

export const WX_CODES = {0:'Clear',1:'Mostly Clear',2:'Partly Cloudy',3:'Overcast',45:'Foggy',48:'Icy Fog',51:'Light Drizzle',53:'Drizzle',55:'Heavy Drizzle',61:'Light Rain',63:'Rain',65:'Heavy Rain',71:'Light Snow',73:'Snow',75:'Heavy Snow',80:'Showers',81:'Heavy Showers',95:'Thunderstorm',99:'Severe Storm'};

// City-label abbreviations for CB's home cities; others fall back to the first 3 letters.
// Louisville reads LOU (city), not SDF (the airport IATA code) — X1 (CB ask).
const ABBR = { Houston:'HOU', Louisville:'LOU' };
export function cityAbbr(name){
  const n = String(name||'').trim();
  if (ABBR[n]) return ABBR[n];
  return n.replace(/[^A-Za-z]/g,'').slice(0,3).toUpperCase() || '—';
}

// Severe when the current code is thunderstorm/severe (95/99) — the chip/sheet flags it.
export const isSevere = (wx) => !!wx && (wx.code === 95 || wx.code === 99);

// AN1: a single monochrome glyph per condition for the header band (full word stays in the
// sheet + the title). Unicode symbols only — no new font/dependency.
export function conditionGlyph(code){
  if (code == null) return '';
  if (code === 0) return '☀';                         // clear
  if (code === 1 || code === 2) return '⛅';          // mostly/partly cloudy
  if (code === 3) return '☁';                         // overcast
  if (code === 45 || code === 48) return '☁';         // fog
  if (code >= 51 && code <= 65) return '☂';           // drizzle/rain
  if (code === 80 || code === 81) return '☂';         // showers
  if (code >= 71 && code <= 75) return '❄';           // snow
  if (code === 95 || code === 99) return '⛈';         // storm
  return '☁';
}

// Local clock for a city's IANA timezone, e.g. "3:42 PM". Pure given `now`.
export function localTime(tz, now = new Date()){
  try { return now.toLocaleTimeString('en-US', { timeZone: tz, hour:'numeric', minute:'2-digit' }); }
  catch { return ''; }
}

// Build ONE request URL for N cities. Open-Meteo accepts comma-separated latitude/longitude
// (and timezone), returning an array of per-location objects.
export function buildMergedUrl(cities){
  const lat = cities.map(c => c.lat).join(',');
  const lon = cities.map(c => c.lon).join(',');
  const tz  = cities.map(c => c.tz).join(',');
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}`
    + `&current=temperature_2m,weathercode,windspeed_10m,apparent_temperature`
    + `&daily=temperature_2m_max,temperature_2m_min,weather_code&forecast_days=3`
    + `&temperature_unit=fahrenheit&windspeed_unit=mph&timezone=${encodeURIComponent(tz)}`;
}

// Parse one per-location object into the card shape. `city` supplies name/slug.
export function parseLocation(loc, city){
  if (!loc || !loc.current) return null;
  const c = loc.current;
  const daily = (loc.daily?.time || []).map((t, i) => ({
    day: new Date(`${t}T00:00`).toLocaleDateString('en-US', { weekday: 'short' }),
    hi: Math.round(loc.daily.temperature_2m_max[i]), lo: Math.round(loc.daily.temperature_2m_min[i]),
    code: loc.daily.weather_code[i], desc: WX_CODES[loc.daily.weather_code[i]] || '',
  }));
  return {
    name: city.name, slug: city.slug, abbr: cityAbbr(city.name), tz: city.tz,
    temp: Math.round(c.temperature_2m),
    feels: Math.round(c.apparent_temperature ?? c.temperature_2m),
    code: c.weathercode, wind: Math.round(c.windspeed_10m),
    desc: WX_CODES[c.weathercode] || 'Unknown', daily,
  };
}

// Merge a multi-location response (array) OR a single-location object back onto the city list,
// preserving city order. Returns [] on a shape we don't recognise.
export function parseMerged(json, cities){
  if (!json) return [];
  const arr = Array.isArray(json) ? json : [json];
  return cities.map((city, i) => parseLocation(arr[i] || arr[0], city)).filter(Boolean);
}
