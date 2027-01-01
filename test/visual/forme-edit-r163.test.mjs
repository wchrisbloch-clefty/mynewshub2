// R163 — For Me can be edited where it stands. CB, Dec 31, 8:20 pm, iPad: he tapped Add on LNG and the other two topics were gone.
// Nothing followed: Add on all three without leaving Home, by touch, at five sizes. Undo, Done, Edit. BASE = the build to test. Invented stories.
import { engine, open, tonight, TONIGHT, SIZES5, wideOk } from './dec31.mjs';
const BASE = process.env.BASE || 'http://localhost:8137'; let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const at = (title, source, min) => ({ cat: 'bloom', title, source, desc: '', img: '', link: 'https://fm.example/' + min, pubDate: new Date(TONIGHT - min * 6e4).toISOString() });
const list = [...tonight(), at('LNG tanker rates fall in Singapore', 'Rigzone', 400), at('Mexico LNG plant loads its first cargo', 'World Oil', 420), at('Germany charters a third LNG terminal', 'CNBC Energy', 440),
  at('Natural gas storage drops in Louisiana', 'Utility Dive', 405), at('Natural gas pipeline wins a permit in Ohio', 'Power Magazine', 425), at('Oil prices squeeze drillers in Oklahoma', 'Oilprice.com', 410), at('Oil prices weigh on Norway budget', 'Rigzone', 430)];
const TOPICS = ['LNG', 'Natural gas', 'Oil prices'], b = await engine();

const view = p => p.evaluate(() => { const m = document.querySelector('[data-rail-mod="forMe"]'), q = s => [...m.querySelectorAll(s)]; return { why: q('.foryou-because').map(x => x.textContent.replace(/.*because you follow /, '')), adds: q('.hb-row').map(x => x.querySelector('.hb-b').getAttribute('aria-label')), done: q('.fm-done').length, small: q('button').filter(x => x.getBoundingClientRect().height < 43.5).map(x => x.className + x.getBoundingClientRect().height) }; });
await Promise.all(SIZES5.map(async (sz, n) => { const tag = sz.join('x'), dark = n % 2 === 1, { ctx, p, errs, press } = await open(b, BASE, sz, { list, dark }), mod = p.locator('[data-rail-mod="forMe"]');
  try {
    await mod.locator('.hb-row').nth(2).waitFor({ timeout: 15e3 }); await p.waitForTimeout(2500); await mod.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
    const first = await view(p); ok(first.adds.length === 3 && TOPICS.every(t => first.adds.includes('Add ' + t)), `${tag}: nothing followed, three topics to add (${first.adds.join(', ')})`);
    const moved = [];
    for (const t of TOPICS) { const row = mod.locator('.hb-row', { hasText: t }).first(), add = mod.locator(`[aria-label="Add ${t}"]`); if (!await add.count()) { ok(false, `${tag}: "${t}" is still there to add`); continue; }
      await add.scrollIntoViewIfNeeded(); const y = (await row.boundingBox()).y; await press(add); await p.waitForTimeout(1900); const now = await row.boundingBox(); moved.push(now ? Math.round(Math.abs(now.y - y)) : -1); }
    const v = await view(p), count = w => v.why.filter(x => x === w).length;
    ok(JSON.stringify(v.adds) === JSON.stringify(TOPICS.map(t => `${t} added`)) || TOPICS.every(t => v.adds.includes(`${t} added`)), `${tag}: all three read Added, none has gone`);
    ok(TOPICS.every(t => count(t) >= 1 && count(t) <= 2) && v.why.length === 5, `${tag}: For Me shows all three, two at most for each (${v.why.join(', ')})`);
    ok(moved.length === 3 && moved.every(d => d >= 0 && d <= 1), `${tag}: the row he taps stays where it is (moved ${moved.join(', ')} px)`);
    ok(!v.small.length || sz[0] >= 1180, `${tag}: everything to tap is 44 px high ${v.small.join(' ')}`); ok(await wideOk(p), `${tag}: nothing scrolls sideways`);
    const undo = p.locator('.hb-undo button'); if (await undo.count()) { await press(p.getByRole('button', { name: /^undo/i }).first()); await p.waitForTimeout(1200); }
    const u = await view(p); ok(u.adds.includes('Add Oil prices') && !u.why.includes('Oil prices') && u.why.includes('LNG'), `${tag}: Undo takes back the last one only`);
    const d = mod.locator('.fm-done'); ok(await d.count() === 1, `${tag}: Done is there`); if (await d.count()) { await press(d); await p.waitForTimeout(400); } const z = await view(p);
    ok(!z.adds.length && z.why.length > 0, `${tag}: after Done only the stories stand`);
    const edit = mod.locator('.foryou-edit'), box = await edit.boundingBox().catch(() => null); ok(!!box && box.width >= 44 && box.height >= 44, `${tag}: Edit in the heading, 44 by 44`);
    if (box) { await press(edit); await p.waitForTimeout(1200); ok(await p.evaluate(() => /topic/i.test((document.querySelector('.hb-tabs [aria-selected="true"]') || {}).textContent || '')), `${tag}: Edit opens Edit my hub on Topics`); }
  } catch (e) { ok(false, `${tag}: ${String(e).slice(0, 300)}`); }
  ok(!errs.length, `${tag}: no error ${errs.join(' ')}`); await ctx.close();
}));
// Sports: the same link, on Teams
await Promise.all([[393, 852], [1106, 829]].map(async sz => { const { ctx, p, press } = await open(b, BASE, sz, { path: '/sports', list }); const e = p.locator('[data-rail-mod="forMe"] .foryou-edit'); await e.waitFor({ timeout: 12e3 }).catch(() => {});
  ok(await e.count() === 1, `${sz[0]}: Sports has the Edit link`); if (await e.count()) { await p.waitForTimeout(1500); await press(e); await p.waitForTimeout(1200); ok(await p.evaluate(() => /team/i.test((document.querySelector('.hb-tabs [aria-selected="true"]') || {}).textContent || '')), `${sz[0]}: it opens Teams`); } await ctx.close(); }));
await b.close(); console.log(`\nFORME-EDIT-R163 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
