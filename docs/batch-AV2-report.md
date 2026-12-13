# Batch AV.2 + AW — report

Status: **Phase A in progress — A1, A2, A3 merged; stopped before A4 (context safety rule: do not start a unit that cannot be finished).** Next session starts at **A4**.

## Units
| unit | PR | squash SHA | bundle gz9 (initial JS) | acceptance | prod |
|---|---|---|---|---|---|
| A1 white dominates | [#185](https://github.com/wchrisbloch-clefty/mynewshub2/pull/185) | `ff86c5b` | 151,552 → 151,556 (+4 B) | surfaces-a1 30/30; contrast 0 fails / 7,424 leaves (main 44) | deploy ✔; visual NEEDS-BOOTH |
| A2 Top Headlines | [#186](https://github.com/wchrisbloch-clefty/mynewshub2/pull/186) | `b60c03e` | 151,556 → 152,622 (+0.70%) | Dec-12 pure + DOM all PASS; 8 rail rows above y=892 @1366×892 | deploy ✔; visual NEEDS-BOOTH |
| A3 rail assembly / composer | [#188](https://github.com/wchrisbloch-clefty/mynewshub2/pull/188) | `fad68cc` | 152,622 → 153,010 (+0.25%) | compose-layout-a3 (pure) PASS; rail-assembly-a3: 0 duplicate stories across main + rail on Home/Energy/Business/AI&Tech/Sports × 1366/820/390; rail + stacked order per spec; Jaguars/Sewell once | deploy ✔; visual NEEDS-BOOTH |
| A4 space | — | | | | |
| A5 chrome | — | | | | |
| A6 sports cleanup | — | | | | |
| B1–B8 | — | | | | |
| C1–C4 | not started (gated on A+B merged, sweep green, context <60%) | | | | |

Cumulative initial JS: **153,010 B** (cap 179,617; pre-AQ 189,070). `ls api | wc -l` = 12.

## Browser-suite baseline
Clean main 12d5002: 14 pre-existing failures (alt-governance, contrast, counts-sweep-w1, empty-box, fixed-overlap, hero-ap4, images-ap3, metric-images-t5, my-teams-list-v1d, p5-sports-index, sop-up-front, top-stories-images-s1, type-scale-aq9, type). After A2: 13 (contrast fixed by A1); after A3: the same 13 (41 pass); no new failure in either.

## Claims
All acceptance numbers are PASS on MOCKED fixtures (Playwright, real render). Sandbox egress blocks ESPN, image hosts and the production domain → live look is NEEDS-DEVICE / NEEDS-BOOTH.

## Carry-overs
- Energy `.sidebar` fixed-overlap ×9 at 1194/1280/1440 — still open (in the baseline failure set).
- `SHOW_SPORTS_SOP` dead hoist — **deleted in A2**.

## What remains
- **A4** space optimization (header ≤48, Standard row ≤88/≤108, actions on the meta line, 96×64 thumbs, hero ≤300, rail rows ≤64, scores strip fill; ≥6 main + ≥6 rail rows above y=892 on Home/Energy/Sports; re-measure phone sticky chrome ≤80 at 390×844).
- **A5** chrome consistency (scores strip only Home + Sports, same position; status chips; theme toggle → Account menu; Trending ⋯ at 60%).
- **A6** Sports cleanup (shared TeamLogo + diagnose unresolved Rockets/UK/Clemson/Braves; remove middle My Teams list with the 5-point guarantee; betting demotion beats team boost; Trending stoplist; Load more past 20 rows — Load more already landed in A3).
- **B1–B8**, including the full consistency sweep and `docs/sop-dedupe-refactor-plan.md` → done. B8 should also delete `MobileHome` once CB confirms the A3 phone Home.
- **C1–C4** gated on A + B merged, sweep green, context <60%.

## Decisions taken under the defaults (flag if wrong)
- **A3: the phone Home now uses the same FeedPage structure as every other page** (Top Stories → Top Headlines → Latest → For Me → Also Moving → Trending → Connections); the sectioned `MobileHome` is behind `PHONE_SECTIONED_HOME = false` in `src/App.jsx` (one-line rollback). This removes the per-category sections from phone Home. Done for "one structure on every device"; CB to confirm on the phone.
- A3: the Source Directory box is removed on Energy **and** AI & Tech (same component); no "Sources N/M live" line was added because U2.6 retired that label as a loading artefact — the rail shows "Sources · N unavailable" only when a source is down.
- A2: `text-overlap.test` now ignores content inside an off-screen `content-visibility:auto` ancestor (unpainted placeholder layout; verified no overlap once scrolled on-screen).

## NEEDS-CB
- After each merge: hard-refresh iPad → `/?debug=1` → Run interaction test → tap Home, wait 5 s → Copy report → paste to booth. Screenshot Home, Energy, Sports on iPad and phone (light + dark).
