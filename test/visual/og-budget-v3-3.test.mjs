// V3.3 (AU): og-enrichment budget is fair — ≤24 /api/extract calls per 60s page-load window GLOBALLY,
// AND ≤8 per category, so one category can't drain the whole budget and leave the others imageless.
import { ogBudgetTake, ogBudgetState, OG_BUDGET_MAX, OG_PER_CAT_MAX, __resetOgBudget } from '../../src/modules/og-budget/index.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const T0 = 1_000_000; // fixed clock so the rolling window is deterministic

__resetOgBudget();
// (1) a single category is capped at 8 even when it asks for more
ok(ogBudgetTake(50, 'general', T0) === OG_PER_CAT_MAX, `one category is capped at ${OG_PER_CAT_MAX} (asked 50)`);
ok(ogBudgetTake(50, 'general', T0) === 0, 'the same category gets 0 more in the window (ceiling reached)');

// (2) other categories still get their own 8 up to the global 24
ok(ogBudgetTake(50, 'sports', T0) === OG_PER_CAT_MAX, 'a second category gets its own 8');
ok(ogBudgetTake(50, 'bloom', T0) === OG_PER_CAT_MAX, 'a third category gets its own 8 (now 24 total)');
ok(ogBudgetTake(50, 'tech', T0) === 0, 'a fourth category gets 0 — the GLOBAL 24 cap binds');
const st = ogBudgetState();
ok(st.attempted === OG_BUDGET_MAX, `global attempted equals the ${OG_BUDGET_MAX} cap (got ${st.attempted})`);
ok(st.byCat.general === 8 && st.byCat.sports === 8 && st.byCat.bloom === 8, 'per-category ledger records 8/8/8');

// (3) a fresh 60s window resets both ceilings
__resetOgBudget();
ok(ogBudgetTake(5, 'general', T0) === 5, 'a smaller ask (5) is granted in full under both caps');
ok(ogBudgetTake(5, 'general', T0 + 61_000) === 5, 'after the 60s window rolls over, the category can take again');

// (4) partial fill: asking 8 when 5 already used in-cat yields only the remaining 3
__resetOgBudget();
ogBudgetTake(5, 'finance', T0);
ok(ogBudgetTake(8, 'finance', T0) === 3, 'the per-category remainder is respected (5 used → only 3 more)');

console.log(`\nOG-BUDGET-V3-3 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
