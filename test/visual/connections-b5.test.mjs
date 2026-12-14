// AV.2 B5 — Connections: Business ↔ Markets is ONE lane (never a bridge); plurals stem before the
// stoplist ("cups" = "cup"); a celebrity obituary / entertainment item never bridges; ≥1 shared entity
// must be a proper noun. A real cross-lane bridge still forms. Pure.
import { findConnections, canonEntity } from '../../src/modules/connections/connections.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(); const iso = m => new Date(now - m * 60000).toISOString(); let n = 0;
const a = (title, cat, source, m = 30) => ({ title, cat, source, link: `https://ex.com/b5/${++n}`, pubDate: iso(m), desc: '' });
const label = c => ({ general: 'News', business: 'Business', finance: 'Markets', sports: 'Sports', popculture: 'Pop Culture', bloom: 'Energy' }[c] || c);

ok(canonEntity('cups') === 'cup' && canonEntity('markets') === 'market' && canonEntity('business') === 'business', 'plurals stem before the stoplist (cups → cup, business unchanged)');
// Business ↔ Markets: same nav tab → no bridge.
const bm = findConnections([
  a('Federal Reserve Holds Rates As Jerome Powell Signals Patience', 'business', 'CNBC Top News'),
  a('Jerome Powell Says Federal Reserve In No Hurry To Cut', 'finance', 'MarketWatch'),
], { catLabel: label });
ok(!bm.some(c => /Business ↔ Markets|Markets ↔ Business/.test(c.bridge)), `"Business ↔ Markets" never shown (${bm.map(c => c.bridge).join(', ') || 'none'})`);
// "cups, streaming": generic plural + common word never bridges.
const cs = findConnections([
  a('Netflix streaming deal includes Men\'s World Cups coverage', 'finance', 'Bloomberg'),
  a('Streaming rights for the cups draw bidders', 'popculture', 'Variety'),
], { catLabel: label });
ok(!cs.some(c => c.shared.includes('cup') || c.shared.includes('cups') || c.shared.includes('streaming')), `"cups, streaming" pair rejected (${cs.map(c => c.shared.join(', ')).join(' | ') || 'none'})`);
// Celebrity obit: Al Leong dies — Pop Culture ↔ Sports.
const ob = findConnections([
  a('Al Leong, Die Hard and Lethal Weapon actor, dies at 72', 'popculture', 'Variety'),
  a('Al Leong remembered by Die Hard fans at Lakers game', 'sports', 'ESPN'),
], { catLabel: label });
ok(ob.length === 0, `"Al Leong" celebrity-obit pair rejected (${ob.map(c => c.bridge).join(', ') || 'none'})`);
// A real bridge still forms (proper nouns, different lanes, ≥2 outlets).
const real = findConnections([
  a('Texas Grid Operator ERCOT Warns Of Winter Shortfall', 'bloom', 'Utility Dive'),
  a('ERCOT Shortfall Warning Sends Texas Grid Power Prices Higher', 'finance', 'Bloomberg'),
], { kw: { bloom: ['ercot', 'texas grid'] }, catLabel: label });
ok(real.length >= 1, `a real Energy ↔ Markets bridge still forms (${real.map(c => c.bridge + ': ' + c.shared.join(', ')).join(' | ') || 'none'})`);
console.log(fail ? `\nCONNECTIONS-B5: ${fail} FAIL` : '\nCONNECTIONS-B5: ALL PASS');
process.exit(fail ? 1 : 0);
