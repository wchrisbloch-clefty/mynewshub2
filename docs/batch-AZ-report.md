# Batch AZ — Round 8, merge point A

Base `main` @ `7b3e9cc` (#298). Baseline measured in this session: initial JS **170,717 B** gz9 (spec records 170,726) · `ls api` 12 · first paint (mock) Tech 203 / Pop Culture 200 ms.

**Shipped in A:** R49, R62, R63, R64. Nothing was cut. R48 (Voices page) is merge point B.

| unit | label | proof |
|---|---|---|
| R49 H1 Today strip + viewer | MOCKED · NEEDS-DEVICE | Phone Home only. Rings are category letters, no pictures. Tap opens a full-screen viewer in its own chunk (viewer + cards + css; bytes under Gates), requested only on the first tap. Order: briefing five → Breaking (only if it is not already one of the five; otherwise that card is labelled "Breaking · …") → Since you last looked → Voices (≤2, none in A) → END, always last, max 9. Tap right/left, hold = pause, swipe down = close, Esc/arrows. Auto-advance 8 s, OFF under reduced motion. `today-r49.test.mjs` |
| R49 H2 "You're caught up" | MOCKED · NEEDS-DEVICE | Phone category pages and Sports: a divider at the last visit; older rows sit under one "Earlier" row. No stored last visit, or nothing older → no divider. Markets keeps its own layout and has no divider. |
| R49 H3 "N new" pill | MOCKED · NEEDS-DEVICE | One pill (C3 / staged) — tapping lands on the first new row. Pull-to-refresh now stages on every phone feed page, not only Home. Reopening the app after 15 min re-checks the open page — that is what makes the END card's "Next refresh ~HH:MM" true (the app has no background timer). |
| R49 H4 long-press | MOCKED · NEEDS-DEVICE | Save · Listen next · Add to queue · Mute "topic" (uses the existing mute; shown only when the row matched a keyword). |
| R62 Listen coverage | MOCKED · NEEDS-DEVICE | See list below. |
| R63-1 pill over scores | MOCKED | The pill hangs from a zero-height anchor below the scoreboard (Home: below the header row; Sports: below the score strip). Geometry checked at 390/820/1280/1440, at the top and scrolled. |
| R63-2 one label rule | MOCKED | 1 outlet → "Single source"; ≥2 outlets and growing (≥2 of them new in 30 min) → "Developing"; Confirmed unchanged. **Decision:** ≥2 outlets but not growing shows "N outlets" — neither "Developing" nor "Single source" would be true. |
| R63-3 Sports hero | MOCKED | Hero needs ≥2 outlets or a verified My Teams match; else the best multi-outlet story. `heroInfo.why` says which rule won. |
| R63-4 image-less rows | MOCKED | Row height = text height (was a fixed 120 px slot); still ≥44 px. |
| R64 first paint | MOCKED · NEEDS-DEVICE (live numbers) | Breakdown + cause below. |

## Bugs found on the way (fixed here because the units depend on them)
- **Last-visit clock restarted on every tab change.** The page remounts per tab and re-stamped the clock, so only the first page opened could show a true "new since". Now captured once per app open.
- **Mute did nothing for a topic you were not following** (saved, never read). Fixed.
- **Long-press menu was cut off by its own row** (shipped in Round 5): on a phone only the first action or two were reachable. Fixed; the test now checks every action is actually tappable.
- **Listen read raw digits before a full stop** ("24 to 20."). Fixed for every digest.

## Listen coverage
Covered: all 11 pages; story rows, article reader, five things, Trending, Energy prices, Markets read-out, Saved, Houston Local (R65, confirmed) and now Breaking, Developing (both are rows of Top Headlines — one button), Since you last looked, Weather (HOU/LOU, in the weather sheet), Live scores, Rival Delta (Radar → Rival check, after a run).
Not applicable: separate Houston page (does not exist; the module is covered) · Voices page and posts (merge point B) · Podcasts (already audio).

## R64 — where the time goes
`categoryTiming[cat]` in the debug report: startMs, queueMs, fetchMs, batchMs, parseMs, renderMs, totalMs, sources.

Mock, one load with feeds answering in 0–600 ms (the other loads look the same):

| | starts at | feed batch | parse | render | total |
|---|---|---|---|---|---|
| tech (17 sources) | 313 | 1100 | 3 | 47 | 1103 |
| sports (30) | 247 | 1106 | 4 | 42 | 1110 |
| energy (15) | 299 | 958 | 2 | 54 | 960 |
| general (25) | 167 | 757 | 4 | 66 | 761 |

- **Queue order is not the cause.** Every category starts within ~0.4 s of page load, and `categoryFirstPaintMs` is measured from the category's own start, so waiting behind General is not even inside the live number. No category was reordered.
- **Background fetches are not the cause in the mock:** 36–38 feed requests per load on both builds.
- **One real cause found and fixed:** a source in cooldown (403/429/503) had its fallback fetched BEFORE the category's healthy sources started, so each new cooldown added a full fetch to that page. That fits numbers that climb from load to load. Now in parallel: with 3 of 8 sources cooled, 502 → 300 ms (`first-paint-r64.test.mjs`). Whether this explains all of the live climb is NOT proven.
- **Recommendation:** keep the order. Send one live report; if `batchMs` is still ~2,000 for Tech/Sports, split their first batch so the page paints from the first answers instead of the slowest one.

## Gates (merge point A)
- Initial JS (gzip -9, the two scripts in index.html): 170,717 → **172,966 B** (limit 174,500). The Today strip stub is **773 B** of that (built with and without it; limit 2,000). Lazy: Today viewer 1,810 B js + 884 B css, card builder 1,307 B.
- `ls api` = 12. No env, SQL, Supabase or Vercel change.
- First paint (mock): Tech 203 → **202 ms**, Pop Culture 200 → **202 ms**.
- 400-cell consistency sweep: all pass.
- Non-browser: 154 of 155 files pass. The one failure, `src/modules/feeds-migrate/migrate.test.mjs` (Axios Markets fallback), fails the same way on untouched main 7b3e9cc.
- Browser, full rerun after the last code change: 73 of 78 files pass. Four are the known failures (alt-governance, images-ap3, metric-images-t5, top-stories-images-s1). The fifth, `trending-sleek-w2`, sampled the Trending strip before its rows had loaded while four browser tests ran at once; it passed in the previous full run and 3 of 3 times alone, on this build and on main.
- `type-scale-aq9` failed on untouched main too (60 px gap on desktop Energy when Latest is empty and no topics have loaded; 4–5 cells on either build). It is not on the known-failure list, so it is fixed here with one CSS selector.
