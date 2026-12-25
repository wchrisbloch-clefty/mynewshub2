// R41 — evergreen lead + one lane verdict per subject. Live: "From the archives: Frankie Valli and "Jersey
// Boys"" was Breaking + Home rank 6 while "Frankie Valli’s Cause of Death Revealed" was dropped
// (lane:soft-cat) and "Watch: A look back at Frankie Valli's life and biggest hits" was dropped too. MOCKED.
import { isEvergreen, subjectName } from '../../src/modules/evergreen/index.js';
import { mergeSameEvent } from '../../src/modules/top-stories/event.js';
import { clusterStories } from '../../src/modules/clustering/index.js';
import { qualifyBreaking } from '../../src/modules/breaking/index.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); const ago = m => new Date(now - m * 60e3).toISOString();
const ARCH = 'From the archives: Frankie Valli and "Jersey Boys"', NEWS = 'Frankie Valli’s Cause of Death Revealed', WATCH = "Watch: A look back at Frankie Valli's life and biggest hits";
ok(isEvergreen(ARCH) && isEvergreen(WATCH) && !isEvergreen(NEWS), 'archive + look-back are evergreen; the cause-of-death story is news');
ok(!isEvergreen('Watch: Live coverage as storm hits Houston'), 'a live "Watch:" video of a breaking event is NOT evergreen');
ok(subjectName(ARCH) === 'frankie valli' && subjectName(NEWS) === 'frankie valli' && subjectName(WATCH) === 'frankie valli', 'one subject across the three');
let k = 0; const row = (t, m) => ({ key: 'v' + (++k), title: t, cat: 'general', source: 'S' + k, pubDate: ago(m), members: [{ source: 'S' + k, title: t, link: 'v/' + k }] });
// archive ranked FIRST (as live) — the group's lead must still be the news row
const g = mergeSameEvent([row(ARCH, 93), row(WATCH, 60), row(NEWS, 40)]);
const vg = g.find(x => x.rows.some(r => r.title === NEWS));
ok(g.length === 1 && vg.rows.length === 3, `the three Valli titles → ONE story (${g.length} groups; via ${vg.links.map(l => l.via).join(', ')})`);
ok(vg.rows[0].title === NEWS, `lead = the news-pattern title ("${vg.rows[0].title.slice(0, 40)}")`);
// cluster representative never evergreen when a news member exists
const cl = clusterStories([{ title: ARCH, source: 'CBS News', cat: 'general', link: 'a', pubDate: ago(93) }, { title: 'Frankie Valli dies at 92; Four Seasons and Jersey Boys legacy', source: 'AP News', cat: 'general', link: 'b', pubDate: ago(40) }]);
ok(cl.every(c => !isEvergreen(c.title) || !(c._clusterMembers || []).some(m => !isEvergreen(m.title))), 'cluster rep is the news member, not the archive piece');
// Breaking: archive-only never qualifies; a live Watch video still can
const arch = (title) => ['AP News', 'CBS News', 'NBC News', 'ABC News', 'CNN'].map((s, i) => ({ title, source: s, cat: 'general', link: `${title.length}/${i}`, pubDate: ago(20 + i), isAlert: true }));
const rej = []; const q1 = qualifyBreaking([{ ...arch(ARCH)[0], _clusterMembers: arch(ARCH), _clusterSources: arch(ARCH).map(m => m.source) }], { now, rejected: rej });
ok(q1.length === 0 && rej.some(r => r.reason === 'retrospective-only'), 'archive-only cluster is not Breaking (retrospective-only)');
const LIVE = 'Watch: Live coverage as storm hits Houston';
const rej2 = []; qualifyBreaking([{ ...arch(LIVE)[0], _clusterMembers: arch(LIVE), _clusterSources: arch(LIVE).map(m => m.source) }], { now, rejected: rej2 });
ok(!rej2.some(r => r.reason === 'retrospective-only'), 'the live storm "Watch:" stays eligible for Breaking');
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8') + readFileSync(new URL('../../src/modules/top-stories/home.js', import.meta.url), 'utf8'); // R116: Home's ranking moved there
ok(/subjVerdict\.set\(sn, leadVerdict\(news, cs\.flatMap/.test(app), 'Home: one lane verdict per subject (news cluster, all members) — the archive piece cannot pass alone');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
