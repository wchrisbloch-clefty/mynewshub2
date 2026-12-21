// R33 — false 'commerce' penalty: live Home Breaking #2 "SCOOP: OpenAI, Anthropic float multi-million
// dollar deals for unreleased frontier AI" (5 outlets, 24 min) scored 8 in Top Stories (−50 commerce on
// the word "deals") and ranked last. Title VERBATIM; member outlets RECONSTRUCTED. MOCKED.
import { importanceScore } from '../../src/modules/importance/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); const ago = m => new Date(now - m * 60e3).toISOString();
const T = 'SCOOP: OpenAI, Anthropic float multi-million dollar deals for unreleased frontier AI';
const mem = (s, m = 24) => ({ source: s, title: T, pubDate: ago(m), cat: 'general' });
const scoop = importanceScore({ title: T, cat: 'general', pubDate: ago(24), _clusterMembers: ['Axios', 'Reuters', 'CNBC Top News', 'The Verge', 'Bloomberg'].map(s => mem(s)) }, { now });
console.log('  scoop:', scoop.score, JSON.stringify(scoop.parts.pen));
ok(scoop.score >= 40 && !scoop.parts.pen.includes('commerce'), `SCOOP scores ≥40 with no commerce penalty (${scoop.score})`);
// rank among a typical Top Stories pool
const other = (title, n, m) => importanceScore({ title, cat: 'general', pubDate: ago(m), _clusterMembers: ['AP News', 'CNN', 'NBC News', 'CBS News', 'ABC News'].slice(0, n).map(s => ({ source: s, title, pubDate: ago(m), cat: 'general' })) }, { now }).score;
const pool = [scoop.score, other('Senate passes defense bill after spy authority fight', 5, 60), other('Winter storm snarls Christmas travel across the Northeast', 4, 40), other('Frankie Valli, Four Seasons frontman, dies at 92', 5, 90), other('Houston council approves flood bond', 2, 120)];
const rank = [...pool].sort((a, b) => b - a).indexOf(scoop.score) + 1;
ok(rank <= 3, `SCOOP ranks inside the top 3 (rank ${rank} of ${pool.length})`);
const single = (title, extra = {}) => importanceScore({ title, cat: 'general', pubDate: ago(30), _clusterMembers: [{ source: 'Deal Site', title, pubDate: ago(30), cat: 'general' }], ...extra }, { now });
for (const t of ['Best Black Friday deals on TVs and laptops', 'Amazon coupon codes for December', 'Early holiday deals you can shop today']) ok(single(t).parts.pen.includes('commerce'), `deal roundup still penalised: "${t}"`);
ok(!single('Best Black Friday deals on TVs', { _breaking: true }).parts.pen.includes('commerce'), 'a Breaking item never takes the commerce penalty');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
