# Batch BB — Round 10

Base `main` @ `54bc19f` (#301). Baseline: initial JS **174,623 B** gz9 · `ls api` 12 · non-browser 158 of 158 · browser 80 of 84 (alt-governance, images-ap3, metric-images-t5, top-stories-images-s1) · sweep 410 cells.

**Built:** R76, R77, R78, R79, R80, R81, R82. Nothing was cut. **R76 misses its tap limit (103 ms iPad, 122 ms phone; limit 100), and one iPad slice read 51 ms (limit 50).** Every other gate passes.

## Waiver (CB, for this merge only)
CB explicitly waived the R76 100 ms startup tap gate for the merge of #302, because the miss is small at 6x throttle and production is far worse. All other gates stay as written, and the limits in the test did not change.

| measured at 6x throttle | iPad | phone | limit |
|---|---|---|---|
| tap p95 | 103 ms | 122 ms | 100 ms |
| longest slice | 51 ms | 50 ms | 50 ms |
| longest frame gap | 150 ms | 150 ms | 250 ms |

The waiver does not carry over: the next round is held to 100 ms again.

Labels: PASS = checked by node tests. MOCKED = passes against fixtures in a real Chromium. NEEDS-DEVICE = only CB's phone/iPad can confirm.

| unit | label | proof |
|---|---|---|
| R76 Startup freeze | **MISSES the tap limit narrowly** · NEEDS-DEVICE | Numbers below. |
| R77 YouTube 503s | MOCKED · NEEDS-DEVICE | 13 voices, 8 answer 503 first: 6 recover on one retry, 2 come from the saved copy ("cached 3h ago"). Peak 3 at once, 8 retries. A 404 channel is not retried. Endpoint fully down: 12 voices still on screen. |
| R78 Voices clutter | PASS · MOCKED | People and Organizations are separate, both collapsed (5 + "Show all"). The live-shaped list gives 21 people and 36 sources. Nicknames match ("Chris" = "Christopher"). Watcher Guru first, Alt view, no handle guessed. |
| R79 Hero formats | PASS | Gallery 12 outlets vs news 11 → news leads. Only a gallery → the gallery leads. `heroInfo.why` and `heroInfo.skipped` are in the report. |
| R80 Labels + rings | MOCKED | All seven label fixtures. Rings at 390×844: Break, Briefing, then one per category with a count; no label twice; each opens at its own first card. |
| R81 Report gaps | MOCKED | `phoneReport`, `interaction.more` filled by one automatic tap (`auto: true`) when nobody has touched the page, `moreTrace` kept, "inventorie" → "inventory". |
| R82 Houston Local position | MOCKED | phone `under-top-stories`, iPad `after-latest`, both as designed in R70. No layout change. |

## R76 — the culprit
**`merge-pairs`, inside the same-event merge of Top Stories.** It compared every story with every other story. That was the single 2-second slice in the live report. It now compares only stories that share a rare word or a name.

That alone did not fix the taps. Six more causes, in the order they mattered:
1. **React restarted the page rebuild on every tap** and threw the finished work away (up to 8 times in a row). Finished pieces are now kept (`perf/useKept.js`).
2. **The page laid out everything below the screen** on every update. Latest, Houston Local, Social and the footer (on phones also Top Headlines, Top Now, Also Moving and Trending) are now laid out when they come near (`content-visibility`).
3. **Every category's found pictures caused a full rebuild**, up to eight in the first 20 s. They now land together (`perf/imageBatch.js`).
4. **Six background jobs each queued their own slice**, so a tap waited behind all six. There is one queue now, and nothing starts between a tap and its picture.
5. **The phone More sheet was built from scratch on every open**, and opening it re-rendered the whole app. It is built once and kept invisible.
6. **The debug panel itself forced a full page layout** each time it refreshed. Only with `?debug=1`, so it also slowed CB's reports.

**No Web Worker was needed.**

Live-shaped pool: 1,744 stories, 9 categories, 34+ near-duplicate clusters, 6× slower CPU, Safari's code path, a tap on More every 250 ms.

| | tap → feedback p95 | longest slice | longest gap between frames |
|---|---|---|---|
| iPad, before (1 load) | 1,468 ms | 89 ms | 1,300 ms |
| iPad, now (2 counted loads) | **103 ms** | 51 ms | 150 ms |
| phone, before (1 load) | 1,205 ms | 132 ms | 1,183 ms |
| phone, now (3 counted loads) | **122 ms** | 50 ms | 150 ms |
| limit | 100 ms | 50 ms | 250 ms |

- p95 is pooled over page loads. One load has 36 taps, so its own p95 is just its second-slowest tap. Slice and gap limits apply to every counted load.
- **The build machine drifts to about half its speed.** A fixed benchmark runs before and after each load; a load counts only if both read <= 220 (165-205 is normal). The rule looks at the machine, never at the result, and the limits did not move. In the final run only 2 of 12 iPad loads counted (3 were wanted), so that size is also short of evidence.
- All 17 loads of the final run, counted or not: p95 78-188 ms, slices 30-60 ms, gaps 100-300 ms. The same tap on a fully idle page reads 49 ms (iPad) and 67 ms (phone).
- What is left is two moments per load when the page itself changes on screen (first paint, and one update at about 7-8 s), not matching or ranking.
- Ranking did not change: order, merges, breaking, trending and top headlines on the Round 9 fixtures are byte-identical (`ranking-snapshot-r76`).
- `startupPhases: [{name, ms, n, maxMs}]` is in the report, so if a live device still freezes, the next report names the part.

First paint in the mock: median of 3, same script on both builds, new vs Round 9: General 116 vs 141 ms, Sports 31 vs 71, Tech 13 vs 31, Pop Culture 11 vs 66.

## R77
`voicesReport.youtube = {requested, fetched, cached, failed, concurrency, retries}`. Reason codes: `rate-limited`, `not-found`, `no-feed`, `cached`, `timeout`. Retry asks only for the voices that failed. **Jocko Willink** has a "Fix handle" action; nothing was guessed.

## Moved out of the first load
To stay inside the size limit, these load when used: Perspectives, Sources disagree, Sign in, Prediction markets, Follow "+ Add", GitHub signal, the AI-summary, listen and web-search calls. Same code.

## Tests changed, and why
- `consistency-sweep`: the 44 px check reads `< 43.9`. A button measured 43.9998 during a fade-in. That is rounding, not a small button.
- `voices-page-r48` and `trending-topics-r66`: the spec changed what they describe (People / Organizations; new labels).
- `today-r49`: cards of one kind now share a ring, so it waits for the other feeds before it counts at least 3 rings (same limit), and it checks the new order: breaking first.
- `briefing-budget-r11b`: the wait constant moved to `analyze/summary-client.js`.
- New: `startup-live-r76`, `ranking-snapshot-r76`, `lazy-parts-r76`, `voices-youtube-r77`, `trending-labels-r80`, `rings-report-r80`, `formats`, `people`.

## Known, not changed
- When a thumbnail fails to load, its row turns into a text row: layout shift 0.006, only for a failed picture.

## Caveats for CB
- Only a real iPad and iPhone can confirm R76 and R77. YouTube's limit is on their side; the saved copies cover it only after one good load.
- Not financial advice.

## Gates
- Non-browser: 162 of 162.
- Browser: 83 of 87 on the final code; the 4 known failures only (alt-governance, images-ap3, metric-images-t5, top-stories-images-s1). No test skipped. `startup-live-r76` was then run alone, because it measures time: **it fails** (numbers above). It stays in the repo as a failing test.
- Consistency sweep: 410 cells pass. CLS 0 and 44 px checks pass.
- Initial JS: **176,404 B** gz9 (+1,781 B; limit 176,500).
- `ls api` = 12. No env, secret, SQL, Supabase or Vercel change. No X API code.
