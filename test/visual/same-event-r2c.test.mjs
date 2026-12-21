// R2c — same-event merge (booth live report Dec 20): three Top Stories were angles of ONE event, the
// Lutnick Senate Banking hearing. Titles verbatim from the report; the negative set must stay apart.
import { mergeSameEvent } from '../../src/modules/top-stories/event.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.parse('2026-12-20T19:27:00Z'); const iso = m => new Date(now - m * 60000).toISOString();
// (c) same-event merge: the Lutnick Senate Banking hearing angles become ONE story with combined breadth
const ev = [
  { key: 'chip', title: 'Senate unanimously passes chip bills amid Nvidia fallout', source: 'Techmeme', pubDate: iso(40), members: [{ source: 'Techmeme' }, { source: 'Axios' }] },
  { key: 'ken', title: 'Sen. Kennedy says Lutnick is good at dodging on Nvidia', source: 'Fox News', pubDate: iso(45), members: [{ source: 'Fox News' }, { source: 'Washington Examiner' }] },
  { key: 'scott', title: "Scott says he's unsure Lutnick gave the whole truth in Senate Banking testimony", source: 'Politico', pubDate: iso(50), members: [{ source: 'Politico' }, { source: 'The Hill' }] },
  { key: 'def', title: 'Senate approves spy authority while defense bill falls short', source: 'CBS News', pubDate: iso(30), members: [{ source: 'CBS News' }] },
  { key: 'cs', title: 'Senate passes college sports bill', source: 'The Hill', pubDate: iso(60), members: [{ source: 'The Hill' }] },
  { key: 'sand', title: 'Sanders forces Senate vote on drug-price caps', source: 'NBC News', pubDate: iso(70), members: [{ source: 'NBC News' }] },
];
const merged = mergeSameEvent(ev);
// R14 superseded part of this: the chip-bills story shares only "Nvidia" with the Kennedy angle (one
// name, no event in common) — R14 forbids that link. The Lutnick HEARING stays one row (Kennedy +
// Scott via lutnick + the hearing event class); chip bills is its own story.
const lut = merged.find(g => g.keys.includes('ken'));
ok(lut && lut.keys.includes('scott') && !lut.keys.includes('chip'), `(c) Kennedy + Scott → one Lutnick-hearing event; chip bills apart (got ${lut && lut.keys.join(',')})`);
ok(lut && lut.members.length === 4, '(c) combined breadth = all members of the merged angles');
ok(lut && lut.links.every(l => l.via === 'entity:lutnick+event:hearing'), `(c) via is a pair (${lut && lut.links.map(l => l.via)})`);
ok(merged.length === 5, `(c) negative: chip bills, defense bill, college sports bill and Sanders stay separate (groups ${merged.length})`);
// over-merge guard: one shared common name (Trump) is not one event
const tr = mergeSameEvent([{ key: 'a', title: 'Trump signs hiring freeze order', pubDate: iso(10) }, { key: 'b', title: 'Trump pardons former aide', pubDate: iso(20) }]);
ok(tr.length === 2, '(c) negative: two Trump stories stay separate');
console.log(fail ? `\nFAIL (${fail})` : '\nR2C SAME EVENT: ALL PASS'); process.exit(fail ? 1 : 0);
