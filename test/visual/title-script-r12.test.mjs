// R12 — non-English / mixed-script titles. Live title quoted verbatim from the booth report (Yahoo Finance).
import { titleScriptReject, dropBadScript, nonLatinShare } from '../../src/modules/title-script/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const LIVE = '3 US Stocks Tied To AI Data Center Power And Permitting চাপ';
ok(nonLatinShare(LIVE) < 0.15, `live example is only ${Math.round(nonLatinShare(LIVE) * 100)}% non-Latin — the 15% rule alone would miss it`);
ok(titleScriptReject(LIVE) === 'mixed-script', 'live Yahoo Finance title dropped as mixed-script');
ok(/^non-latin/.test(titleScriptReject('中国股市大涨 科技股领涨')), 'all-CJK title from an English source dropped');
for (const t of ['Café owners in São Paulo protest new tax', 'Pokémon Legends Z-A tops holiday charts', 'Anthropic’s Claude α release — what changed', 'Fed holds rates steady; S&P 500 +0.4%'])
  ok(titleScriptReject(t) === null, `kept: "${t}"`);
ok(titleScriptReject('中国股市大涨', 'zh') === null, 'a non-English-language source is left alone');
const log = [];
const kept = dropBadScript([{ title: LIVE, source: 'Yahoo Finance' }, { title: 'Oil Surges as Iran Intensifies Attacks', source: 'Reuters' }, { title: LIVE, source: 'Yahoo Finance' }], log);
ok(kept.length === 1 && log.length === 1 && log[0].reason === 'mixed-script' && log[0].source === 'Yahoo Finance', 'titleScriptRejects[] logs once per title with source + reason');
console.log(fail ? `\nFAIL (${fail})` : '\nR12 TITLE SCRIPT: ALL PASS'); process.exit(fail ? 1 : 0);
