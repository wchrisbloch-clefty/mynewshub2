// R14 — same-event duplicates + over-merge (CB's iPad report, build 7d3a26e, Dec 20 17:26 CT).
// Titles in LIVE are verbatim from the report; member lists/URLs and the Epstein lead + Dunesday
// headlines are RECONSTRUCTED (the report gives only those quoted titles). MOCKED.
import { mergeSameEvent, collapseRendered } from '../../src/modules/top-stories/event.js';
import { clusterStories } from '../../src/modules/clustering/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.parse('2026-12-20T23:00:00Z'); const iso = m => new Date(now - m * 60000).toISOString();
let k = 0; const mem = (source, title) => ({ source, title, link: `https://x/${++k}` });
const LIVE = {
  nv1: 'US Senate passes export-control legislation amid Nvidia concerns',
  nv2: 'Congress rushes to tighten AI export controls in aftermath of Nvidia investigations',
  tr: 'Transcript: Sen. John Kennedy on Face the Nation',
  ken: 'Sen. Kennedy says Lutnick is good at dodging',
  oped: 'Treasury Needs Better Leadership, Lutnick Needs to Go',
  scott: 'Tim Scott says I can only speculate...',
};
const rows = [
  { key: 'nv1', title: LIVE.nv1, pubDate: iso(30), members: [mem('Reuters', LIVE.nv1), mem('NY Post', LIVE.nv1)] },
  { key: 'nv2', title: LIVE.nv2, pubDate: iso(40), members: [mem('Axios', LIVE.nv2), mem('The Hill', LIVE.nv2)] },
  { key: 'tr', title: LIVE.tr, pubDate: iso(50), members: [mem('CBS News', LIVE.tr)] },
  { key: 'ken', title: LIVE.ken, pubDate: iso(55), members: [mem('Fox News', LIVE.ken)] },
  { key: 'oped', title: LIVE.oped, pubDate: iso(60), members: [mem('Wall Street Journal', LIVE.oped)] },
  { key: 'ep', title: 'Trump administration releases new Epstein files', pubDate: iso(35), members: [mem('AP News', 'x')] }, // reconstructed lead
  { key: 'scott', title: LIVE.scott, pubDate: iso(45), members: [mem('NBC News', LIVE.scott)] },
];
const g = mergeSameEvent(rows);
const grp = key => g.find(x => x.keys.includes(key));
ok(grp('nv1').keys.includes('nv2'), `the two Nvidia titles → ONE story (via ${grp('nv1').links.map(l => l.via)})`);
ok(!['tr', 'ken', 'oped'].some(x => grp('nv1').keys.includes(x)), 'Kennedy transcript / Kennedy quote / Lutnick op-ed are NOT in the Senate-vote cluster');
ok(grp('tr').keys.length === 1, 'the transcript joins nothing');
ok(!grp('ep').keys.includes('scott'), 'Tim Scott "I can only speculate..." not merged into the Epstein story (no lone name word)');
const allVia = g.flatMap(x => x.links.map(l => l.via));
// R67: entity+one word is no longer a merge; a canonical event key and an identical quote are.
ok(allVia.length > 0 && allVia.every(v => /^(words:[a-z-]+(\+[a-z]+){1,2}(\+entity:[a-z]+)?|entity:[a-z]+\+event:[a-z-]+|key:event\+[a-z-]+|quote:[a-z0-9*-]+|url:same\+member)$/.test(v)), `every via is a pair, never a lone topic:/name word (${allVia.join(' | ')})`);
// identical member URL links even with different titles
const u = mergeSameEvent([{ key: 'a', title: 'Alpha headline one', pubDate: iso(1), members: [{ link: 'https://same' }] }, { key: 'b', title: 'Different words entirely here', pubDate: iso(2), members: [{ link: 'https://same' }] }]);
ok(u.length === 1 && u[0].links[0].via === 'url:same+member', 'identical member URL → one story');
// (b) in clusterStories: a transcript never joins the news cluster
const cs = clusterStories([{ title: LIVE.tr, source: 'CBS News', cat: 'general', pubDate: iso(50), link: 'c1' }, { title: 'Sen. John Kennedy says Lutnick is good at dodging', source: 'Fox News', cat: 'general', pubDate: iso(55), link: 'f1' }]);
ok(cs.length === 2, 'clusterStories: transcript and news stay apart');
// (c) rendered rows: ≥3 shared content words OR a shared member URL collapse
const c1 = collapseRendered([{ title: LIVE.nv1, _members: rows[0].members }, { title: 'Senate export-control legislation passes over Nvidia concerns', _members: [mem('CNN', 'x')] }, { title: 'Winter storm grounds flights', _members: [mem('ABC News', 'y')] }]);
ok(c1.kept.length === 2 && c1.collapsed.length === 1, `rendered rows sharing ≥3 content words collapse (${JSON.stringify(c1.collapsed)})`);
const c2 = collapseRendered([{ title: 'One', _members: [{ link: 'https://dup' }] }, { title: 'Two', _members: [{ link: 'https://dup' }] }]);
ok(c2.kept.length === 1, 'rendered rows sharing a member URL collapse');
// keep: Lutnick hearing as one row (R2c fixture covers it) — and Dunesday (5 headlines, reconstructed) as one story
const D = ['Dune: Part Three wins Dunesday weekend with $210 million box office opening', "Dunesday: Dune Part Three box office opening tops $210 million", "'Dune: Part Three' box office opening hits $210 million on Dunesday weekend", 'Dune Part Three Dunesday box office opening crosses $210 million', 'Dunesday box office: Dune Part Three opens to $210 million'];
const dc = clusterStories(D.map((t, i) => ({ title: t, source: ['Variety', 'Deadline', 'The Hollywood Reporter', 'IndieWire', 'Box Office Mojo'][i], cat: 'popculture', pubDate: iso(20 + i), link: `d${i}` })));
const dm = mergeSameEvent(dc.map((c, i) => ({ key: 'd' + i, title: c.title, pubDate: c.pubDate, members: c._clusterMembers })));
ok(dm.length === 1, `Dunesday: 5 headlines → one story (clusters ${dc.length}, events ${dm.length})`);
console.log(fail ? `\nFAIL (${fail})` : '\nR14 SAME EVENT: ALL PASS'); process.exit(fail ? 1 : 0);
