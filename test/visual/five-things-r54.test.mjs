// R54 (6) — Briefing "5 things" quality (live five, build 2026-12-21T22:18Z). MOCKED.
import { pickFive, fiveViolations } from '../../src/modules/briefing/fiveThings.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); let k = 0;
const row = (title, cat, source, outlets) => ({ item: { title, source, link: `https://x/${++k}`, pubDate: new Date(now - k * 6e5).toISOString() }, cat, outlets, members: [{ title, source, link: `https://x/${k}` }] });
// live ranked order (importance) — the old rule took the first five
const ranked = [
  row('Trump Accounts reach $13B in deposits', 'business', 'CNBC', 8),
  row('Nike ends lifetime deal with Kevin Durant', 'sports', 'ESPN NBA', 1),
  row('House unanimously passes chip export control package after Senate does the same', 'general', 'BBC', 1),
  row('Lambda picks Alabama for new AI data center', 'tech', 'Data Center Frontier', 1),
  row("Michael Irvin 'way more confident' in Miami after CFP win over Texas Tech", 'sports', 'On3 Recruiting', 1),
  row('Netanyahu warns Iran as tankers divert from Hormuz', 'general', 'Reuters', 3),
  row('SpaceX catches Starship booster on second try', 'tech', 'AP', 3),
  row('US Congress passes AI chip export restrictions in wake of Nvidia scandal', 'general', 'Reuters', 8),
  row('Fed holds rates, signals two cuts next year', 'business', 'WSJ', 2),
  row('Chiefs clinch AFC West with late field goal', 'sports', 'ESPN', 4),
  row('Steelers top Ravens in Baltimore', 'sports', 'CBS Sports', 3),
];
const old = ranked.slice(0, 5);
const ov = fiveViolations(old);
ok(ov.length >= 4, `the live five FAIL the rule (${ov.length} violations: ${ov.join('; ')})`);
const now5 = pickFive(ranked);
console.log('  new five:', now5.map(r => `${r.item.title.slice(0, 34)} (${r.outlets})`).join(' | '));
ok(fiveViolations(now5).length === 0, `new five pass (${fiveViolations(now5).join('; ') || 'no violations'})`);
ok(now5.slice(0, 3).every(r => r.outlets >= 3) && now5.slice(3).every(r => r.outlets >= 2), 'items 1–3 ≥3 outlets, 4–5 ≥2');
ok(now5.filter(r => r.cat === 'sports').length <= 1, 'at most ONE sports item');
ok(!now5.some(r => r.outlets < 2), 'no single-outlet (niche) item');
ok(now5.some(r => /Netanyahu/.test(r.item.title)) && now5.some(r => /Starship/.test(r.item.title)), 'Netanyahu/Hormuz and Starship make the five');
ok(now5.filter(r => /chip export/i.test(r.item.title)).length === 1, 'the chip-export event appears once (distinct events)');
console.log(`\nFIVE-THINGS-R54 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
