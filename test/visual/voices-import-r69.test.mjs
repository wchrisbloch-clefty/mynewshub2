// R69 — Voices: import parsing, whole-word role cues, honest blind list, auto-wire, empty states. Voices and
// people are invented, except the names CB's own config ships. MOCKED; live YouTube is NEEDS-DEVICE.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { parseVoices, cleanHandle } from '../../src/modules/voices-page/import.js';
import { suggestVoices, blindPlatforms } from '../../src/modules/voices-page/radar.js';
import { AETHER_PEOPLE } from '../../src/modules/voices/aether-import.js';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const ago = h => new Date(Date.now() - h * 3600e3).toISOString();
// ── parser
const r = parseVoices('Name, platform, handle\nAda Example, YouTube, @ada-test\nAda Example, X, https://x.com/ada_test?s=20\nBen Sample\tlinkedin\thttps://www.linkedin.com/in/ben-sample/\nCy Mock; IG; cy.mock; sports\n\nNo Handle, X\nBad Platform, Mastodon, @x\nBad Handle, X, not a handle!!\nBad Cat, X, @okname, gardening');
ok(r.voices.length === 3 && r.voices[0].handles.youtube === '@ada-test' && r.voices[0].handles.x === '@ada_test', 'two lines for one person → one voice, two handles');
ok(r.voices[1].handles.linkedin === 'in/ben-sample' && r.voices[2].handles.instagram === 'cy.mock' && r.voices[2].category === 'sports', 'tabs, semicolons, links and a category are read');
ok(r.errors.length === 4 && r.errors.every(e => e.why && e.line), `unclear lines are refused with a reason: ${r.errors.map(e => `${e.line} ${e.why}`).join(' | ')}`);
ok(cleanHandle('x', '') === null && cleanHandle('x', '@waytoolonghandle1234') === null, 'nothing is guessed or trimmed into a handle');
// ── role cue: whole words
const quote = (who, i) => ({ title: `${['Chips', 'Exports', 'Profits', 'Factories'][i]} will double, says Quill CEO ${who}`, desc: `Quill CEO ${who} told reporters demand is strong.`, source: ['Reuters', 'CNBC', 'BBC News', 'NPR News'][i], link: `https://ex.com/${i}`, pubDate: ago(i + 1), cat: 'tech' });
const sug = suggestVoices([0, 1, 2, 3].map(i => quote('Tova Placeholder', i)), {});
const tv = (sug.suggested || sug).find(x => x.name === 'Tova Placeholder');
ok(tv && tv.roleCue === 'Quill CEO', `roleCue "${tv && tv.roleCue}" (whole words)`);
const s2 = suggestVoices([0, 1, 2, 3].map(i => ({ ...quote('x', i), title: `Demand strong, warned veteran analyst Rex Sample ${i}`, desc: `"It is strong," said veteran analyst Rex Sample.` })), {}); const rx = (s2.suggested || s2).find(x => x.name === 'Rex Sample');
ok(!rx || /^veteran analyst$/.test(rx.roleCue), `a verb is not part of a role: "${rx && rx.roleCue}"`);
ok(blindPlatforms([], {}).join() === 'youtube,x,linkedin,instagram', 'no voices → every platform is blind');

const b = await chromium.launch();
async function open({ voices = null, tomb = null, w = 390, h = 844, noPeople = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: true }); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e)));
  await installRealFixtures(p, { distinctImages: true, extraItems: { general: [0, 1, 2, 3].map(i => ({ ...quote('Tova Placeholder', i), feeds: [i] })) } });
  await p.route(/kind=voice-youtube/, x => x.fulfill({ json: { voices: {} } }));
  await p.addInitScript(([v, t]) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1'); if (v) localStorage.setItem('v26_voices', JSON.stringify(v)); if (t) localStorage.setItem('v26_voiceTombstones', JSON.stringify(t)); }, [voices, tomb]);
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof window.__nav === 'function', null, { timeout: 20000 }); return p;
}
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('v26_voices') || '[]'));
{ // a new device: the shipped people are wired in as confirmed
  const p = await open(); await p.waitForFunction(() => JSON.parse(localStorage.getItem('v26_voices') || '[]').length > 5, null, { timeout: 15000 }).catch(() => {});
  const v = await stored(p); ok(v.length === AETHER_PEOPLE.length && v.every(x => x.status === 'confirmed' && Object.keys(x.handles).length), `new device: ${v.length} confirmed voices wired from the AetherHub list in the repo`);
  ok(!v.some(x => /Watcher Guru|ZeroHedge|Hormuz/.test(x.name)), 'Watcher Guru, ZeroHedge and The Hormuz Letter are NOT wired');
  await p.evaluate(() => window.__nav('voices')); await p.waitForSelector('.voices-page [data-vp="needs"]', { timeout: 20000 });
  await p.waitForFunction(n => (window.__dbg.voicesReport || {}).confirmed === n && (window.__dbg.voicesReport.needsHandle || []).length > 0, AETHER_PEOPLE.length, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(500);
  const q = await p.evaluate(() => { const R = window.__dbg.voicesReport; const need = document.querySelector('[data-vp="needs"]'); const row = [...need.querySelectorAll('.vp-voice')].find(e => /Watcher Guru/.test(e.textContent));
    const chips = [...document.querySelectorAll('.vp-chips')].map(c => { const box = c.getBoundingClientRect(); return [...c.querySelectorAll('.vp-filter')].map(e => { const x = e.getBoundingClientRect(); return { cut: x.left < box.right - 1 && x.right > box.right + 1, text: e.textContent, over: e.scrollWidth > e.clientWidth + 1, h: x.height }; }); });
    const card = [...document.querySelectorAll('[data-vp="suggest"] .vp-sug')].map(e => e.innerText.replace(/\s+/g, ' ')); return { total: R.voicesTotal, conf: R.confirmed, needs: R.needsHandle, blind: R.radar.blind, sug: R.radar.suggested, row: row && row.innerText.replace(/\s+/g, ' '), chips, card, iw: innerWidth, txt: document.querySelector('.voices-page').innerText }; });
  console.log('    needs', q.needs.slice(0, 4), q.needs.length, '| blind', q.blind.join(), '|', q.card.slice(0, 2));
  ok(q.conf === AETHER_PEOPLE.length && q.needs[0] === 'Watcher Guru', `voicesReport: ${q.conf} confirmed, needsHandle starts with Watcher Guru (${q.needs.length})`);
  ok(q.row && /Crypto\/markets news account/.test(q.row) && /Alt view/.test(q.row) && !/@/.test(q.row), `visible without "Show all": "${q.row}"`);
  ok(q.sug.length > 0 && q.sug.every(s => q.card.some(c => c.includes(s.name) && c.includes(`${s.stories} stor`) && c.includes(`by ${s.outlets} outlet`))), 'suggestion card and report: same story and outlet counts');
  ok(q.chips.length > 0 && q.chips.flat().every(c => !c.cut && !c.over && c.h >= 44), `no half-cut chip, no clipped chip text ${JSON.stringify(q.chips.flat().filter(c => c.cut || c.over || c.h < 44))}`);
  ok(q.iw === 390 && !p.errs.length, `page width ${q.iw}, no errors ${p.errs[0] || ''}`); await p.context().close();
}
{ // everyone removed → stays removed, and the page says so honestly
  const p = await open({ tomb: AETHER_PEOPLE.map(x => `${x.type || 'person'}:${x.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`) });
  await p.evaluate(() => window.__nav('voices')); await p.waitForSelector('.voices-page', { timeout: 20000 }); await p.waitForTimeout(4000);
  const q = await p.evaluate(() => ({ n: JSON.parse(localStorage.getItem('v26_voices') || '[]').length, t: document.querySelector('.voices-page').innerText, blind: window.__dbg.voicesReport.radar.blind }));
  ok(q.n === 0, 'removed voices are not brought back'); ok(/No voices yet\. Import or add one\./.test(q.t) && /nothing can be checked/.test(q.t) && !/is covered/.test(q.t), 'empty page: "No voices yet. Import or add one.", and "Not on your radar" does not read as all-clear');
  ok(q.blind.length === 4, `blind: ${q.blind.join(', ')}`);
  // import: preview first, then save
  await p.evaluate(() => [...document.querySelectorAll('.vp-import button')].find(x => /Import voices/.test(x.textContent)).click()); await p.fill('#vp-import-text', 'Ada Example, YouTube, @ada-test\nBroken line');
  const pre = await p.evaluate(() => ({ t: document.querySelector('.vp-import').innerText, n: JSON.parse(localStorage.getItem('v26_voices') || '[]').length })); ok(/Ada Example/.test(pre.t) && /Line 2/.test(pre.t) && pre.n === 0, 'preview shows what will be saved, nothing saved yet');
  await p.evaluate(() => [...document.querySelectorAll('.vp-import button')].find(x => /^Save 1 voice$/.test(x.textContent)).click()); await p.waitForTimeout(400); const v = await stored(p);
  ok(v.length === 1 && v[0].status === 'confirmed' && v[0].handles.youtube === '@ada-test', 'saved as confirmed with exactly the typed handle'); ok(!p.errs.length, `no errors ${p.errs[0] || ''}`); await p.context().close();
}
{ // CB's own list is never touched
  const mine = [{ id: 'person:ada-example', type: 'person', name: 'Ada Example', category: 'tech', handles: { x: '@ada_test' }, status: 'confirmed' }]; const p = await open({ voices: mine }); await p.waitForTimeout(5000); ok((await stored(p)).length === 1, 'a device that already has confirmed voices is left alone'); await p.context().close();
}
await b.close(); console.log(`\nVOICES-IMPORT-R69 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`); process.exit(fail ? 1 : 0);
