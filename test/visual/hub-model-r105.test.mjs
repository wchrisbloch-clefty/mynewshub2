// R102 / R105 — Edit my hub and topic sources, as plain functions. Node only.
import fs from 'node:fs';
import * as M from '../../src/modules/hub/model.js';
import * as C from '../../src/modules/hub/catalog.js';
import { selectForMe } from '../../src/modules/interests/forMe.js';
import { MAILBOX_FEEDS, withOwn, mailRows } from '../../src/modules/mailbox/feeds.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const app = fs.readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
const FEEDS = new Function('NEW_FEEDS', 'return ' + app.slice(app.indexOf('const DEFAULT_FEEDS = ') + 22).match(/^\{[\s\S]*?\n\};/)[0].slice(0, -1))(true); // R174: the list names its switch
const st = (o = {}) => ({ myTopics: [], teams: [], myTeams: [], removedTeams: [], feeds: structuredClone(FEEDS), hub: {}, ...o }), on = (s, p) => ({ ...s, ...p });
const keyOf = (n, l) => `${n.toLowerCase().replace(/ /g, '-')}|${l}`, now = Date.parse('2026-12-24T12:00:00Z'), ago = d => new Date(now - d * 864e5).toISOString();
// catalog
const known = C.known(FEEDS); ok(C.catalogNames().every(n => known.has(n)), `all ${C.catalogNames().length} catalog sources are already in the app ${C.catalogNames().filter(n => !known.has(n))}`);
ok(C.TOPICS.every(t => C.pageOf(t.label)), 'every curated topic has a page'); ok(C.TOPICS.every(t => C.suggestedSources(t.label, FEEDS).length), 'every curated topic has at least one source to suggest');
ok(!/https?:\/\//.test(fs.readFileSync(new URL('../../src/modules/hub/catalog.js', import.meta.url), 'utf8')), 'the catalog file holds no web address');
for (const g of ['Business', 'Pop Culture']) { const n = C.TOPICS.filter(t => t.group === g).length; ok(n >= 6 && n <= 8, `${g} has ${n} topics`); }
ok(C.suggestedSources('Dividends', FEEDS).some(s => s.name === 'Sure Dividend'), 'Dividends suggests Sure Dividend');
ok(C.sourcesForQuery('ercot prices', FEEDS).length > 0 && !/EnergyWire|ERCOT Insider|On3 NIL|WSJ Real Time/.test(JSON.stringify(C.sourcesForQuery('ercot gas nil economy energy recruiting', FEEDS))) && !/ERCOT Insider|EnergyWire/.test(app), 'the old fixed search suggestions are gone');
// topics
let s = on(st(), M.addTopic(st(), 'LNG')); ok(s.myTopics[0] === 'LNG' && M.addTopic(s, ' lng ') === null, 'a topic is added once');
s = on(s, M.addTopic(s, 'Permian water', 'bloom')); ok(C.pageOf('Permian water', s.hub.tc) === 'bloom' && M.topicsOn(s, 'bloom').length === 2 && !M.topicsOn(s, 'general').length, 'a topic typed on the Energy page belongs to Energy');
const before = s, rm = M.removeTopic(s, 'LNG'), undo = M.undoOf(s, rm); s = on(s, rm); ok(!s.myTopics.includes('LNG') && JSON.stringify(on(s, undo)) === JSON.stringify(before), 'Undo puts everything back');
ok(M.move(['a', 'b', 'c'], 2, -1).join('') === 'acb' && M.move(['a'], 0, -1).join('') === 'a', 'up / down');
for (const [p] of C.PAGES) { const l = M.suggestTopics(st(), p, { opened: { lng: Array(5).fill('x') } }); ok(l.length <= 4 && l.length > 0 && (p === 'general' || l.every(x => C.pageOf(x.label) === p)) && l.every(x => x.why), `${p}: suggestions are its own, each with a reason`); }
ok(M.suggestTopics(st(), 'general', { opened: { lng: Array(5).fill('x') } })[0].why === 'You opened 5 stories', 'the reason counts what CB opened'); ok(!M.suggestTopics(on(st(), M.notInterested(st(), 'LNG')), 'bloom').some(x => x.label === 'LNG'), 'Not interested is for good');
const t1 = M.tally([{ title: 'LNG exports rise', link: 'a' }, { title: 'LNG again', link: 'b' }], new Set(['a']), [], ['LNG'], {}); ok(t1.lng.length === 1 && M.tally([{ title: 'LNG exports rise', link: 'a' }], new Set(['a']), [], ['LNG'], t1).lng.length === 1, 'a story opened counts once');
// teams + leagues + bar
s = st({ teams: [{ team: 'Texans', league: 'nfl' }] }); s = on(s, M.removeTeam(s, { name: 'Texans', league: 'nfl' }, keyOf)); ok(!s.teams.length && s.removedTeams.includes('texans|nfl'), 'a removed team leaves its marker for sync'); s = on(s, M.addTeam(s, { name: 'Texans', league: 'nfl' }, keyOf)); ok(s.myTeams.length === 1 && !s.removedTeams.length, 'and can be followed again');
s = st({ teams: [{ team: 'Texans', league: 'nfl' }] }); s = on(s, M.attach(s, 'Texans', { name: 'T', url: 'https://example.com/t' }, 'sports')); s = on(s, M.removeTeam(s, { name: 'Texans', league: 'nfl' }, keyOf)); ok(!s.feeds.sports.some(f => /example/.test(f.url)) && !M.sourcesOf(s, 'Texans').length, 'removing a team takes the source CB added for it');
s = on(st(), M.setLeague(st(), 'golf', false)); ok(s.hub.hideL.join() === 'golf' && !M.setLeague(s, 'golf', true).hub.hideL.length, 'leagues hide and come back');
ok(M.setBar(st(), ['sports', 'sports', 'search']) === null && M.setBar(st(), ['sports', 'briefing', 'search']).hub.bar === null && M.setBar(st(), ['bloom', 'voices', 'refresh']).hub.bar.every(b => b.length === 3 && b[2].length > 10) && M.BAR.length === 13, 'bottom bar: 13 choices, no duplicates, default = nothing saved');
ok(new Set(M.BAR.map(b => b[0])).size === 13 && M.BAR.every(b => /^[Mm][\d\s.,a-zA-Z-]+$/.test(b[2])), 'each icon is one valid path');
for (const t of ['topics', 'teams', 'leagues', 'bar']) { const full = st({ myTopics: ['LNG'], hub: { hideL: ['golf'], leagues: ['nba'], bar: [1, 2, 3], teamOrder: ['x'], briefing: { pin: 'full' } }, removedTeams: ['texans|nfl'] }), r = on(full, M.resetTab(full, t, [{ team: 'Texans', league: 'nfl' }])); ok(r.hub.briefing.pin === 'full' && (t === 'topics' ? !r.myTopics.length : t === 'teams' ? r.teams.length === 1 && !r.removedTeams.length : t === 'leagues' ? !r.hub.hideL.length : r.hub.bar === null), `reset ${t} touches only its own tab`); }
// sources
const own = { name: 'My feed', url: 'https://example.com/f', cat: 'bloom' };
s = st({ myTopics: ['LNG', 'Oil prices'] }); s = on(s, M.attach(s, 'LNG', own, 'bloom')); s = on(s, M.attach(s, 'Oil prices', own, 'bloom')); ok(s.feeds.bloom.filter(f => f.url === own.url).length === 1, 'one feed, two topics');
s = on(s, M.detach(s, 'LNG', own.url)); ok(s.feeds.bloom.some(f => f.url === own.url) && !M.sourcesOf(s, 'LNG').length, 'removing it from one topic leaves the feed: another topic uses it'); s = on(s, M.removeTopic(s, 'Oil prices')); ok(!s.feeds.bloom.some(f => f.url === own.url), 'the last topic takes the feed with it');
const rig = known.get('Rigzone'); s = st(); s = on(s, M.attach(s, 'LNG', rig, 'bloom')); s = on(s, M.detach(s, 'LNG', rig.url)); ok(JSON.stringify(s.feeds) === JSON.stringify(FEEDS), "an app feed is never deleted, and goes back to how it was"); 
s = st(); s = on(s, M.attach(s, 'Dividends', known.get('Sure Dividend'))); ok(!Object.values(s.feeds).flat().some(f => MAILBOX_FEEDS.some(m => m.url === f.url)) && M.sourcesOf(s, 'Dividends')[0].mailbox, 'a Mailbox Money source never joins the news feeds, so none can reach Home or For Me');
s = on(s, M.attach(s, 'Dividends', { name: 'Mine', url: 'https://example.com/d' })); const ml = withOwn(s.hub.src), mr = mailRows({ 'https://example.com/d': [{ title: 'A payout story', link: 'https://example.com/1', pubDate: ago(1) }] }, 'dividends', now, ml).rows; ok(ml.length === MAILBOX_FEEDS.length + 1 && mr.length === 1 && mr[0].mailbox && !Object.values(s.feeds).flat().some(f => /example/.test(f.url)), "CB's own Mailbox source shows in Mailbox Money and nowhere else");
// feed test
ok(M.judgeFeed({ items: [{ pubDate: ago(2) }], status: 200 }, now).ok, 'working feed: yes'); ok(/no stories/.test(M.judgeFeed({ items: [], status: 200 }, now).why), 'empty feed: says so'); ok(/403/.test(M.judgeFeed({ items: [], status: 403 }, now).why), '403: says so'); ok(/60 days/.test(M.judgeFeed({ items: [{ pubDate: ago(90) }], status: 200 }, now).why), 'old feed: says when'); ok(!M.judgeFeed({ items: [{ title: 'x' }], status: 200 }, now).ok, 'undated feed: no');
ok(!(await M.testFeed('not an address')).ok && !(await M.testFeed('file:///etc/passwd')).ok, 'only web addresses');
// For Me: 23 voices + 7 topics
const voices = Array.from({ length: 23 }, (_, i) => ({ id: `entity:v${i}`, type: 'entity', label: `Person ${i}` })), topics = ['LNG', 'ERCOT', 'Nvidia', 'Houston', 'Bitcoin', 'OpenAI', 'Refining'].map(l => ({ id: `topic:${l.toLowerCase()}`, type: 'topic', label: l }));
const items = [{ title: 'LNG exports hit a record', link: '1', source: 'A', pubDate: ago(0.1) }, { title: 'Person 3 speaks', link: '2', source: 'B', pubDate: ago(0.1) }, { title: 'Nvidia ships chips', link: '3', source: 'C', pubDate: ago(0.1) }, { title: 'Quiet day', link: '4', source: 'Rigzone', pubDate: ago(0.1) }];
const rows = selectForMe(items, { interests: [...voices, ...topics], excludeKeys: new Set(), storyKey: a => a.link, now, extraMatch: a => (a.source === 'Rigzone' ? 'LNG' : null) }); ok(rows.map(r => r.item.link).sort().join() === '1,3,4', `For Me matches topics and topic sources, not voices (${rows.length} rows)`);
console.log(`\nHUB-MODEL-R105 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
