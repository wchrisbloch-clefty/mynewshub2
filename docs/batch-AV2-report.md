# Batch AV.2 + AW — report

Status: **Phase A in progress** (checkpoint after A2). Updated at every phase end and before any context stop.

## Units
| unit | PR | squash SHA | bundle gz9 (initial JS) | acceptance | prod |
|---|---|---|---|---|---|
| A1 white dominates | [#185](https://github.com/wchrisbloch-clefty/mynewshub2/pull/185) | `ff86c5b` | 151,552 → 151,556 (+4 B) | surfaces-a1 30/30; contrast 0 fails / 7,424 leaves (main 44) | deploy ✔; visual NEEDS-BOOTH |
| A2 Top Headlines | [#186](https://github.com/wchrisbloch-clefty/mynewshub2/pull/186) | `b60c03e` | 151,556 → 152,622 (+0.70%) | Dec-12 pure + DOM all PASS; 8 rail rows above y=892 @1366×892 | deploy ✔; visual NEEDS-BOOTH |
| A3 rail assembly / composer | — | — | — | — | — |
| A4 space | — | | | | |
| A5 chrome | — | | | | |
| A6 sports cleanup | — | | | | |
| B1–B8 | — | | | | |
| C1–C4 | not started (gated on A+B merged, sweep green, context <60%) | | | | |

Cumulative initial JS: **152,622 B** (cap 179,617; pre-AQ 189,070). `ls api | wc -l` = 12.

## Browser-suite baseline
Clean main 12d5002: 14 pre-existing failures (alt-governance, contrast, counts-sweep-w1, empty-box, fixed-overlap, hero-ap4, images-ap3, metric-images-t5, my-teams-list-v1d, p5-sports-index, sop-up-front, top-stories-images-s1, type-scale-aq9, type). After A2: 13 (contrast fixed by A1); no new failure.

## Claims
All acceptance numbers are PASS on MOCKED fixtures (Playwright, real render). Sandbox egress blocks ESPN, image hosts and the production domain → live look is NEEDS-DEVICE / NEEDS-BOOTH.

## Carry-overs
- Energy `.sidebar` fixed-overlap ×9 at 1194/1280/1440 — still open (in the baseline failure set).
- `SHOW_SPORTS_SOP` dead hoist — **deleted in A2**.

## NEEDS-CB
- After each merge: hard-refresh iPad → `/?debug=1` → Run interaction test → tap Home, wait 5 s → Copy report → paste to booth. Screenshot Home, Energy, Sports on iPad and phone (light + dark).
