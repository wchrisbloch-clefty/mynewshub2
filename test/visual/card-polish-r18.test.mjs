// R18 — card polish (non-browser half; the clipped-count / 400-cell half is in consistency-sweep).
// (c) a person photo (author/columnist headshot, byline, avatar, staff page) is never a story image.
import { hasUsableImage, rejectReasonOf, isPersonPhotoUrl } from '../../src/modules/source-image/detect.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const person = [
  'https://www.datacenterdynamics.com/media/images/author/jane-doe.2e16d0ba.fill-400x400.jpg',
  'https://cdn.example.com/wp-content/uploads/headshots/columnist-2024.jpg',
  'https://img.example.com/byline/john-smith.png?w=600',
  'https://news.example.com/avatar/123/large.jpg',
  'https://www.example.org/staff/maria-lopez-1200x800.jpg',
];
for (const u of person) ok(!hasUsableImage(u) && rejectReasonOf(u) === 'person-photo', `person photo rejected: ${u.slice(8, 60)}`);
const story = ['https://cdn.example.com/2026/12/20/pipeline-construction-1600x900.jpg', 'https://img.example.com/news/authority-grid-outage.jpg', 'https://example.com/staffing-shortage-hospital.jpg'];
for (const u of story) ok(hasUsableImage(u), `story photo kept: ${u.slice(8, 60)}`);
ok(!isPersonPhotoUrl('https://example.com/img.jpg?ref=/author/x/'), 'query string is not a path');
// (a) one meta line on the hero; (b) counts in their own unclipped span; (c) rebalance — source checks
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
const strip = app.slice(app.indexOf('function TopOfHourStrip'), app.indexOf('// ─── PASTE & BRIEF PANEL'));
ok(!/<CoverageStack\b/.test(strip), 'hero carries no coverage stack (no 2nd/3rd meta line)');
ok((strip.match(/className="toh-meta"/g) || []).length === 1, 'exactly one hero meta line');
ok(/meta-count/.test(strip) && !/\$\{srcN\(a\)\} sources/.test(strip), 'row counts render in .meta-count (never inside the ellipsis span)');
ok(/thinSide/.test(strip) && /toh-grid--full/.test(strip), 'a right column with <2 cards rebalances to full width');
const img = readFileSync(new URL('../../src/modules/source-image/index.jsx', import.meta.url), 'utf8');
ok(/square-small/.test(img) && /w < 800/.test(img), 'square (0.9–1.1) lead images under 800px are rejected');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
