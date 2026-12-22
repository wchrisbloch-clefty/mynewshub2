// R11 — Briefing: dedupe across categories, importance-ranked, deterministic "5 things" (no AI).
// Titles quoted from the booth report where given; the rest of each cluster RECONSTRUCTED.
import { fiveViolations, fiveThings, briefingSections, rankBriefing } from '../../src/modules/briefing/fiveThings.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); const ago = (m) => new Date(now - m * 60e3).toISOString();
let n = 0; const A = (title, source, min, cat) => ({ title, source, pubDate: ago(min), cat, link: `https://ex.com/${++n}`, desc: '' });
const arts = {
  general: [
    A("Madison Avenue is Manhattan's most supercharged development corridor", 'Curbed', 10, 'general'),
    A('Tens of thousands of Hezbollah supporters stage mass protest in central Beirut', 'Reuters', 60, 'general'),
    A('Hezbollah supporters rally in Beirut in show of strength', 'AP News', 70, 'general'),
    A('Hezbollah supporters stage mass protest in Beirut', 'CNN', 80, 'general'),
    A('Hezbollah backers fill central Beirut in mass protest', 'BBC News', 75, 'general'),
    A('Senate passes defense bill 77-20, sending it to the president', 'CBS News', 90, 'general'),
    A('Senate passes defense bill, sending measure to Trump', 'NBC News', 95, 'general'),
    A('Prince William and Kate share new family Christmas card', 'People', 40, 'general'),
  ],
  popculture: [A('Prince William and Kate share new family Christmas card', 'E! News', 45, 'popculture')],
  business: [A('Anthropic to block Claude access for Chinese-owned firms', 'CNBC Top News', 30, 'business'), A('Fed holds rates steady, signals two cuts in 2027', 'Bloomberg', 50, 'business'), A('Fed holds rates steady, sees two cuts in 2027', 'Reuters', 55, 'business')],
  tech: [A('Anthropic to block Claude access for Chinese-owned firms', 'CNBC Tech', 32, 'tech')],
  comedy: [A('SNL cold open mocks the week', 'Vulture', 5, 'comedy')],
};
const five = fiveThings(arts, { exclude: ['comedy'], now });
const titles = five.map(r => r.item.title);
console.log('  5 things:', titles.map(t => t.slice(0, 40)).join(' | '));
// R54 (6): the five need corroboration (slots 1–3 ≥3 outlets, 4–5 ≥2) — this fixture day has 3 such stories,
// so 3 render (never padded with single-outlet items).
ok(five.length >= 1 && five.length <= 5 && fiveViolations(five).length === 0, `deterministic "5 things" renders ${five.length} corroborated items with no AI (${fiveViolations(five).join('; ') || 'no violations'})`);
ok(new Set(titles.map(t => t.toLowerCase())).size === titles.length, 'no duplicate story in the 5 things');
ok(/Hezbollah/.test(titles[0]), `importance leads (Hezbollah, 4 outlets) — not recency (${titles[0].slice(0, 40)})`);
ok(titles.indexOf("Madison Avenue is Manhattan's most supercharged development corridor") !== 0, 'Madison Avenue does not lead');
ok(!titles.some(t => /SNL/.test(t)), 'excluded category (comedy) stays out');
const all = rankBriefing(arts, { exclude: ['comedy'], now });
ok(all.filter(r => /Prince William/.test(r.item.title)).length === 1, 'Prince William/Kate card once across General + Pop Culture');
ok(all.filter(r => /Anthropic to block/.test(r.item.title)).length === 1, 'Anthropic story once across CNBC Top News + CNBC Tech');
const secs = briefingSections(arts, { exclude: ['comedy'], now });
const secTitles = Object.values(secs).flat().map(a => a.title);
ok(secTitles.filter(t => /Anthropic to block/.test(t)).length === 1 && secTitles.filter(t => /Prince William/.test(t)).length === 1, 'sections: each story in exactly one section');
ok(/Hezbollah/.test(secs.general[0].title), `News section leads with the most important story (${secs.general[0].title.slice(0, 40)})`);
const taken = new Set([arts.business[0].link]);
ok(!Object.values(briefingSections(arts, { exclude: ['comedy'], now, taken })).flat().some(a => /Anthropic to block/.test(a.title)), 'a Tier-1 story never repeats in the sections');
console.log(fail ? `\nFAIL (${fail})` : '\nR11 BRIEFING: ALL PASS'); process.exit(fail ? 1 : 0);
