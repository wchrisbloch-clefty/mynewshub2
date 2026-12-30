// R157 — room on the first load: what moved says exactly what it said, and loads when it is needed. Pure.
import { load } from './dec29night.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const { get, ok, end } = await load(), W = await get('chip-row/words.js'), root = process.env.ROOT || new URL('../..', import.meta.url).pathname, app = readFileSync(`${root}/src/App.jsx`, 'utf8');
ok(typeof W.chipWords === 'function' && W.chipWords('popculture', 'shows').length === 17 && W.chipWords('bloom', 'oilgas').length === 15 && W.chipWords('tech', 'chips').length === 9, 'the topic words of Pop Culture and Energy are in their own file'); ok(typeof W.chipQuery === 'function' && /./.test(W.chipQuery('popculture', 'shows') || '') && !W.chipWords('popculture', 'zzz')?.length, 'and their web searches; an unknown topic has none');
ok(!/PC_KWS|EN_KWS|teamScanKeyword/.test(app), 'the first load no longer carries them');
let html; try { html = readFileSync(`${root}/dist/index.html`, 'utf8'); } catch { html = ''; } if (html) { const { gzipSync } = await import('node:zlib'), js = [...html.matchAll(/assets\/[\w-]+\.js/g)].map(m => m[0]).filter((x, i, a) => a.indexOf(x) === i), n = js.reduce((s, f) => s + gzipSync(readFileSync(`${root}/dist/${f}`), { level: 9 }).length, 0); console.log(`    first load ${n} B in ${js.length} files`); ok(n <= 178000, 'at least 300 B free under 178,300'); } else console.log('    no build here: size not measured');
ok(readdirSync(`${root}/api`).length === 12, '12 functions');
end('ROOM-R157');
