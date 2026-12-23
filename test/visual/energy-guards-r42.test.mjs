// R42 — Energy lane guards + honest rejects. Live Energy headlineRejects had "Google To Launch Gemini
// Helium, Replacing Gemini 4 Hydrogen" competing as an energy story (saved only by obscure-outlet), and
// obscure-outlet rejects with no outlet shown. MOCKED.
import { isAiModelTitle } from '../../src/modules/lanes/ai-model.js';
import { selectTopHeadlines } from '../../src/modules/top-headlines/select.js';
import { selectAlsoMoving } from '../../src/modules/also-moving/select.js';
import { laneContent } from '../../src/modules/trending-v2/index.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const AI = ['Introducing Gemini 4 Hydrogen', 'Gemini 4 Carbon is now available', 'Introducing Gemini 4 Neon', 'Google To Launch Gemini Helium, Replacing Gemini 4 Hydrogen'];
const ENERGY = ['Hyundai Motor, Kia shares rally on hydrogen bus launch', 'Equinix exploring ammonia-to-power', 'Evonik Secures Green Hydrogen Supply for Rheinfelden Plant', 'Hong Kong Backs 43 Hydrogen Trials, Targets Fuel Rules'];
for (const t of AI) ok(isAiModelTitle(t) && !laneContent('bloom', t), `NOT energy: "${t}"`);
for (const t of ENERGY) ok(!isAiModelTitle(t), `still energy-eligible: "${t}"`);
const now = Date.now(); const ago = m => new Date(now - m * 60e3).toISOString();
const it = (title, source, i) => ({ title, source, cat: 'bloom', pubDate: ago(20 + i), link: 'e' + i });
const rej = [];
const rows = selectTopHeadlines([it(AI[3], 'Reuters', 1), it(AI[3], 'CNBC Energy', 2), it('Hyundai Motor, Kia shares rally on hydrogen bus launch', 'Reuters', 3), it('Hyundai Motor, Kia shares rally on hydrogen bus launch', 'CNBC Energy', 4)], { now, lane: 'bloom', keyOf: a => a.title.toLowerCase().slice(0, 60), isCore: () => true, rejected: rej, fillTo: 3 });
ok(!rows.some(r => /Gemini/.test(r.title)) && rej.some(r => r.rule === 'ai-model-not-energy'), 'Energy Top Headlines rejects the Gemini model (rule ai-model-not-energy)');
ok(rows.some(r => /Hyundai/.test(r.title)), 'the hydrogen-bus trade story stays in');
ok(rej.every(r => 'outlet' in r && 'rule' in r && r.rule), `every reject entry carries outlet + rule (${JSON.stringify(rej[0])})`);
const am = selectAlsoMoving([{ title: AI[0], source: 'The Verge', link: 'x', cat: 'bloom', _wide: true }], { kwMatch: a => /hydrogen/i.test(a.title) ? ['hydrogen'] : [], cat: 'bloom', rejected: [] });
ok(am.length === 0, 'Also Moving: "Introducing Gemini 4 Hydrogen" is not an energy keyword hit');
const app = ['App.jsx', 'modules/debug/app-log.js'].map(f => readFileSync(new URL('../../src/' + f, import.meta.url), 'utf8')).join('\n'); // R101: the report's writers moved to app-log.js
ok(/rule: x\.rule \|\| x\.reason, outlet: x\.outlet \|\| null/.test(app), 'report: headlineRejects[] entries carry outlet + rule');
ok(/_knownOutlets\.add\(String\(sourceLabel\(f\.name\)\)\.toLowerCase\(\)\)/.test(app), 'an outlet in our configured source list (name or display label) is never obscure-outlet');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
