// R101 — node rules: the lead is the highest shown score; Breaking needs one news headline; one story, one outlet number.
import { readFileSync } from 'node:fs';
import { leadFirst, registerCount, __resetCounts } from '../../src/modules/importance/index.js';
import { qualifyBreaking } from '../../src/modules/breaking/index.js';
import { topicRows } from '../../src/modules/threads/topics.js';
globalThis.window = { __dbg: {} }; const { heroReport } = await import('../../src/modules/debug/app-log.js');
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const now = Date.now(), ago = h => new Date(now - h * 3600e3).toISOString();
const CORE = ['CNN', 'NPR', 'CBS News', 'NBC News', 'BBC News', 'ABC News'];
const S = (title, importance, outlets = 3, { h = 1, core = false } = {}) => ({ title, importance, pubDate: ago(h), _impParts: { outlets }, _members: (core ? CORE : ['A', 'B', 'C'].slice(0, outlets)).map(source => ({ source, title, pubDate: ago(h) })) });
{ const a = S('Senate passes the budget', 75), d = S('Clint Marlowe, screen legend, dies at 96', 80, 9), c = S('Storm hits the coast', 60);
  let r = leadFirst([a, d, c]); ok(r.map(x => x.title[0]).join('') === 'CSS' && r.length === 3 && r[1] === a, `80 under a 75 lead moves to slot 1 (${r.map(x => x.importance)})`);
  let h = heroReport(r); ok(h.why === 'top importance, score 80' && !h.skipped.length, `why: ${h.why}`);
  r = leadFirst([d, a, c]); ok(r[0] === d && r[1] === a, 'already highest: nothing moves');
  r = leadFirst([a, S('Clint Marlowe through the years', 88, 9), c]); h = heroReport(r); ok(r[0].title === a.title && h.skipped.length === 1 && /score 88, format:/.test(h.skipped[0].reason) && !/top importance/.test(h.why), `a soft form is passed over and named: ${JSON.stringify(h)}`);
  r = leadFirst([S('Court blocks the order', 70, 6, { core: true }), S('One outlet says so', 78, 1)]); h = heroReport(r); ok(/Court/.test(r[0].title) && /one outlet/.test(h.skipped[0].reason), 'a single outlet does not pass a story five core outlets have');
  r = leadFirst([S('Court blocks the order', 70, 6), S('An old wide story', 78, 7, { h: 14 })]); ok(/Court/.test(r[0].title), 'a story over 12 h old does not pass a fresh, wide lead');
  h = heroReport([a, d, c]); ok(/rose after the page was shown/.test(h.skipped[0].reason) && !/top importance/.test(h.why), `an order held since the page was shown never says "top importance": ${h.why}`);
}
{ const B = (titles, h = 0.4) => titles.map((t, i) => ({ title: t, source: CORE[i % CORE.length], cat: 'general', pubDate: ago(h), link: 'https://x.test/' + t.length + i })); const rej = [];
  const soft = "Clint Marlowe's daughter remembers the actor killed in a plane crash", news = 'Clint Marlowe killed in a plane crash';
  let q = qualifyBreaking(B([soft, soft, soft, soft]), { now, rejected: rej }); ok(!q.length && rej.some(r => r.reason === 'soft-only'), `only reactions: not Breaking, logged ${JSON.stringify(rej[0])}`);
  q = qualifyBreaking(B([soft, news, news, news]), { now }); ok(q.length === 1 && q[0].title === news, `one news headline: Breaking, and it leads (${q[0] && q[0].title})`);
}
{ __resetCounts(); const T = ['House passes chip export bill', 'Chip export bill passes House', 'House approves chip export bill in late vote', 'Senate next for chip export bill']; const it = T.map((title, i) => ({ title, source: CORE[i], cat: 'general', pubDate: ago(1 + i), link: 'https://x.test/c' + i }));
  const a = topicRows(it, { now })[0]; registerCount(it.slice(0, 3), 3); const c = topicRows(it, { now })[0]; ok(a.outlets === 4 && c.outlets === 3 && /^3 outlets/.test(c.why), `a topic that is one page story shows that story's number (${a.outlets} → ${c.outlets})`);
  __resetCounts(); registerCount(it.slice(0, 1), 9); ok(topicRows(it, { now })[0].outlets === 4, 'a topic that only touches a page story keeps its own count'); __resetCounts(); }
{ const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8') + readFileSync(new URL('../../src/modules/top-stories/home.js', import.meta.url), 'utf8'); ok((app.match(/(return|const led =) (?:two\(withLeft\()?leadFirst\(/g) || []).length === 2 /* R142: the subject limit wraps both */, 'Home and the category pages use the one rule'); ok(/outlets: countOutlets\(a\) \}/.test(app), 'the chip and the ladder read the same count'); }
console.log(fail ? `\nFAIL (${fail})` : '\nLEAD R101: ALL PASS'); process.exit(fail ? 1 : 0);
