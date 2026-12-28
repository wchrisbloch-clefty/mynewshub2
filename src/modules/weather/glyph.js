// R139: what the header's weather chip needs at the first paint. The request itself (wx.js) loads right after it.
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
