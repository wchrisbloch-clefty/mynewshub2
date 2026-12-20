// R5 — image instrumentation + generic photo (booth live report Dec 20). The CNN URL is RECONSTRUCTED
// around the live filename shape "...fox-news-headquarters...jpg" (the report printed it truncated).
import { pickCardImage, rejectReasonOf, imageVerdict } from '../../src/modules/source-image/detect.js';
import { imagesNoteOf, imageRejectsOf } from '../../src/modules/debug/imageReport.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const CNN = 'https://cdn.cnn.com/cnnnext/dam/assets/fox-news-headquarters-file-super-tease.jpg';
ok(imageVerdict(CNN).verdict === 'generic-card', 'CNN fox-news-headquarters photo is generic-card');
ok(rejectReasonOf(CNN) === 'generic-card', 'rejectReasonOf names it');
ok(rejectReasonOf('') === null && rejectReasonOf('https://x.com/a/photo-123.jpg') === null, 'empty/usable are not rejects');
// 1) no member image → text row (img stays the rejected src, so hasUsableImage=false paints no <img>)
const p1 = pickCardImage({ img: CNN, title: 't' });
ok(p1.rejected && p1.rejected.reason === 'generic-card' && !p1.replaced, 'no member image: rejected, falls back to text row');
// 2) a cluster member carries a real photo → adopt it
const p2 = pickCardImage({ img: CNN, _clusterMembers: [{ img: CNN }, { img: 'http://insecure.example/p.jpg' }, { img: 'https://media.example.com/2026/12/senate-vote.jpg' }] });
ok(p2.replaced && p2.img === 'https://media.example.com/2026/12/senate-vote.jpg', 'member https photo adopted');
// 3) report consistency: the exact live contradiction — row6 generic-card, two empty slots, nothing logged
const slots = [
  { slot: 'lead', verdict: 'usable', src: 'https://a.example/lead.jpg' },
  { slot: 'row1', verdict: 'empty', src: '' }, { slot: 'row2', verdict: 'empty', src: '' },
  { slot: 'row3', verdict: 'usable', src: 'https://a.example/3.jpg' }, { slot: 'row4', verdict: 'tile', src: '' },
  { slot: 'row5', verdict: 'usable', src: 'https://a.example/5.jpg' }, { slot: 'row6', verdict: 'generic-card', src: CNN, pattern: 'x' },
];
const note = imagesNoteOf(slots, false);
ok(!/no rejected image|no generic-card match/.test(note) && /row6: generic-card → text row/.test(note), `note derived from verdicts: "${note.slice(0, 90)}…"`);
ok(/2 empty/.test(note) && /no image URL/.test(note), 'empty slots counted and explained (≠ emptySrcImgs)');
const rj = imageRejectsOf([], slots);
ok(rj.count === 1 && rj.byReason['generic-card'] === 1, `imageRejects counts the generic-card slot (${rj.count})`);
const rj2 = imageRejectsOf([{ src: CNN, reason: 'generic-card' }, { src: 'https://b.example/x.png', reason: 'too-small', w: 120, h: 80 }], slots);
ok(rj2.count === 2, 'logged + slot rejects deduped by src');
const rj3 = imageRejectsOf([], [{ slot: 'row2', verdict: 'usable', replaced: 'generic-card', orig: CNN, src: 'https://media.example.com/p.jpg' }]);
ok(rj3.count === 1 && rj3.samples[0].src === CNN, 'a replaced slot counts its ORIGINAL src as the reject');
ok(/row2: generic-card → member image/.test(imagesNoteOf([{ slot: 'row2', verdict: 'usable', replaced: 'generic-card' }], false)), 'note says it fell back to a member image');
ok(imagesNoteOf([{ slot: 'lead', verdict: 'usable' }], false).startsWith('no rejected image'), 'clean page says so');
console.log(fail ? `\nFAIL (${fail})` : '\nR5 IMAGES: ALL PASS'); process.exit(fail ? 1 : 0);
