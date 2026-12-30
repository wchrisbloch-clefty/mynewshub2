// R103 — three briefings: windows, default type, contents, honest notes, saved copies. Node only, Houston time.
process.env.TZ = 'America/Chicago';
import { readFileSync } from 'node:fs';
import { windowStart, defaultType, industries, buildBrief, changedSince, cacheOk, anchorsFor, aiItems, promptFor } from '../../src/modules/briefing/types.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const T = (d, h, m) => new Date(2026, 8, d, h, m).getTime(), show = t => new Date(t).toString().slice(4, 21);
for (const [h, m, def] of [[6, 0, 'morning'], [11, 59, 'morning'], [12, 0, 'LAST'], [15, 59, 'LAST'], [16, 1, 'full'], [23, 59, 'full']]) {
  const now = T(10, h, m), at = `${h}:${String(m).padStart(2, '0')}`;
  ok(windowStart('morning', now) === T(9, 18, 0), `${at}: Morning starts 6 pm yesterday (${show(windowStart('morning', now))})`);
  ok(windowStart('full', now) === T(10, 0, 0), `${at}: Full day starts at midnight`);
  ok(def === 'LAST' ? defaultType(now, { last: 'full' }) === 'full' && defaultType(now, { last: 'industry' }) === 'industry' && defaultType(now, {}) === 'morning' : defaultType(now, { last: 'industry' }) === def, `${at}: opens ${def === 'LAST' ? 'the last one used' : def}`);
  ok(defaultType(now, { pin: 'industry' }) === 'industry', `${at}: a pinned type wins`);
}
ok(windowStart('full', T(10, 23, 59)) === T(10, 0, 0) && windowStart('full', T(11, 0, 1)) === T(11, 0, 0) && windowStart('morning', T(11, 0, 1)) === T(10, 18, 0) && defaultType(T(11, 0, 1)) === 'morning', 'across midnight both windows move on one day, and Morning opens');
ok(show(windowStart('morning', new Date(2026, 10, 1, 9, 0).getTime())).includes('18:00') && show(windowStart('full', new Date(2026, 10, 1, 9, 0).getTime())).includes('00:00'), 'the night the clocks change still starts at 6 pm and midnight');

const src = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8'), block = src.slice(src.indexOf('const CATS = {'), src.indexOf('};', src.indexOf('const CATS = {')));
const CATS = Object.fromEntries([...block.matchAll(/^ {2}(\w+):\s+\{ label:'([^']+)'/gm)].map(m => [m[1], { label: m[2] }]));
const opts = industries(CATS, true).map(x => x[0]);
ok(Object.keys(CATS).length >= 9 && Object.keys(CATS).every(c => (c === 'general') !== opts.includes(c)) && opts.includes('mailbox'), `every category but News can be picked, plus Mailbox Money (${opts.join(', ')})`);
ok(industries({ ...CATS, space: { label: 'Space' } }, true).some(x => x[0] === 'space'), 'a category added later shows up by itself');

const now = T(10, 14, 0), W = ['Orion pipeline ruptures near Midland', 'Senate passes border funding package', 'Chevron raises Permian output target', 'Nvidia unveils Rubin server platform', 'Astros clinch division over Mariners', 'Pfizer halts obesity pill trial', 'Walmart cuts holiday hiring plan', 'Treasury yields climb after auction', 'Boeing resumes Starliner flights', 'Ford recalls Bronco over brakes', 'Netflix buys Paramount studio lot', 'Houston approves flood tunnel plan', 'Exxon to report earnings next week', 'Grid operator warns of winter shortfall', 'Tesla opens Austin lithium refinery'];
const S = ['Reuters', 'AP News', 'BBC'];
const story = (i, cat, h, n = 3) => S.slice(0, n).map((source, k) => ({ title: W[i] + (k ? `, ${source} says` : ''), link: `https://${k}.example.com/${cat}/${i}`, source, cat, pubDate: new Date(now - h * 36e5 - k * 6e4).toISOString(), desc: 'd' }));
const arts = { general: [...story(1, 'general', 2), ...story(11, 'general', 15)], bloom: [...story(0, 'bloom', 1), ...story(2, 'bloom', 3), ...story(12, 'bloom', 4), ...story(13, 'bloom', 30)], tech: [...story(3, 'tech', 5), ...story(8, 'tech', 6)], business: [...story(6, 'business', 7), ...story(9, 'business', 8)], sports: story(4, 'sports', 9), health: story(5, 'health', 2), finance: story(7, 'finance', 3), popculture: story(10, 'popculture', 5), comedy: [] };
const titles = b => b.items.map(a => a.title), labels = Object.fromEntries(Object.entries(CATS).map(([k, c]) => [k, c.label]));
const am = buildBrief('morning', arts, { now, exclude: ['comedy'] }); ok(am.items.length === 5 && am.items.every(a => +new Date(a.pubDate) >= windowStart('morning', now)), `Morning: five items, all since 6 pm (${am.items.length})`);
const full = buildBrief('full', arts, { now }); ok(full.items.length > 5 && full.items.length <= 12 && full.groups.every(g => g.items.every(a => a.cat === g.cat)) && full.items.every(a => +new Date(a.pubDate) >= T(10, 0, 0)), `Full day: ${full.items.length} items in ${full.groups.length} sections, all since midnight`);
ok(!titles(full).some(t => /flood tunnel/.test(t)), 'a story from 11 pm yesterday is in no Full day briefing');
const ch = changedSince(full.items, { items: am.items }); ok(ch.length > 0 && ch.every(a => !am.items.some(m => m.title === a.title)) && changedSince(full.items, null) === null, `"What changed": ${ch.length} stories the morning did not have; no morning briefing, no block`);
const en = buildBrief('industry', arts, { now, picks: ['bloom'], exclude: ['bloom'], labels }); ok(en.items.length === 3 && en.items.every(a => a.cat === 'bloom') && !titles(en).some(t => /Grid/.test(t)), 'Energy briefing: only Energy stories of the last 24 hours, even when Energy is excluded elsewhere');
const mixed = buildBrief('industry', { bloom: [...arts.bloom.slice(0, 3), { ...arts.tech[0] }] }, { now, picks: ['bloom'], labels }); ok(mixed.items.every(a => a.cat === 'bloom'), 'a tech story sitting in the Energy list does not get in');
ok(en.watch.some(a => /next week/.test(a.title)) && en.watch.every(a => a.cat === 'bloom'), 'What to watch: the Energy story about next week');
for (const c of opts.filter(x => x !== 'mailbox')) { const b = buildBrief('industry', arts, { now, picks: [c], labels }); ok((b.items.length || b.notes.length) && b.items.every(a => a.cat === c), `${labels[c]}: ${b.items.length} item(s)${b.notes.length ? `, "${b.notes[0]}"` : ''}`); }
const three = buildBrief('industry', arts, { now, picks: ['bloom', 'tech', 'business'], labels }); ok(three.items.length === 7 && three.groups.length === 3, 'three picks: three sections, at most 8 items');
const mb = Array.from({ length: 12 }, (_, i) => ({ title: `Dividend lesson ${i}`, link: `https://m.example.com/${i}`, source: 'Net Lease Observer', label: 'Newsletter', cat: 'mailbox', claim: i === 0, pubDate: new Date(now - i * 36e5).toISOString() }));
const m = buildBrief('industry', arts, { now, picks: ['mailbox'], mailbox: mb, labels }); ok(m.items.length === 8 && m.items.every(a => a.label === 'Newsletter' && a.cat === 'mailbox') && m.items[0].claim && !m.watch.length, 'Mailbox Money keeps its labels and claim chip, at most 8');
ok(/never present a claim as fact/.test(promptFor('industry', aiItems('industry', { items: m.items.map(a => ({ ...a, title: `Host says ${a.title} works`, desc: 'He walks through a rental he bought in Tolland and what the lease paid.' /* R153 */ })) }))) && !/never present/.test(promptFor('industry', aiItems('industry', en))), 'the AI is told Mailbox Money is opinion');
ok(buildBrief('industry', {}, { now, picks: ['comedy'], labels }).notes[0] === 'Not enough new stories in Comedy.', 'nothing new → it says so');
ok(![...titles(am), ...titles(full)].some(t => /Dividend lesson/.test(t)), 'Mailbox Money is in no other briefing');
const an = anchorsFor('industry', arts, ['Reuters'], { now, picks: ['bloom'] }); ok(an.length === 2 && an.every(a => a.cat === 'bloom'), 'anchor sources stay inside the picks');
const day = 'Thu Sep 10 2026', c = { date: day, checked: true, body: 'x', items: [], picks: ['bloom'] }; ok(!cacheOk({ ...c, checked: undefined }, 'industry', day, ['bloom']), 'a copy saved before its sentences were checked is not shown');
ok(cacheOk(c, 'industry', day, ['bloom']) && !cacheOk(c, 'industry', day, ['tech']) && !cacheOk(c, 'full', 'Fri Sep 11 2026') && !cacheOk(null, 'full', day), 'a saved copy is for its own day and its own picks');
console.log(`\nBRIEFING-TYPES-R103 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
