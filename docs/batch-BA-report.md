# Batch BA — Round 9 (one merge)

Base `main` @ `e610779` (#300). Baseline: initial JS **173,214 B** gz9 · `ls api` 12 · non-browser 155 of 156 · browser 75 of 79 (alt-governance, images-ap3, metric-images-t5, top-stories-images-s1) · sweep 410 cells.

**Shipped:** R66, R67, R68, R69, R70, R71, R72, R73, R74, R75. Nothing was cut.

Labels: MOCKED = passes against fixtures in a real Chromium. NEEDS-DEVICE = only CB's phone/iPad can confirm.

| unit | label | proof |
|---|---|---|
| R66 Trending from topics | MOCKED | Rows are thread/cluster topics: ≥3 stories, ≥2 outlets, newest ≤36 h. All six wanted topics render from the live report's titles; none of Congress, Texas, Christmas, China, America, Americans, American, Democrats does. Rejections say `generic` / `stale` / `incoherent` / `collapsed-into:<term>`. |
| R67 False merges + `threads` | PASS | The false pairs are apart; OpenAI and Roblox pairs show as related angles. Kept: Reed/Hegseth, CDC measles, Maradona, chip export, S&P/Nvidia, Georgia judge, Vance (by the quoted phrase), Andrew convicted (still merged: "convicted" + "misconduct" + the name). `threads` is `[]` with `threadsReason`, never null. |
| R68 Startup | MOCKED · NEEDS-DEVICE | Numbers below. |
| R69 Voices | MOCKED · NEEDS-DEVICE | Root cause below. 23 confirmed voices are wired in; Import box added. |
| R70 Phone Home top | MOCKED · NEEDS-DEVICE | Checked at 390×844 and 430×932, including a per-frame check that no unlabelled ring is ever drawn. |
| R71 Freshness gate | MOCKED | Older than 7 days never enters a pool. `ancientItems` names the feeds. |
| R72 Small fixes | MOCKED | Sidebar action 61×44 (was 61×16). `breakingRendered.hiddenReason`. migrate test fixed. trending-sleek-w2 waits on a condition. |
| R73 Viewer | MOCKED · NEEDS-DEVICE | 7 cards from the report's headlines, ≤3 headline lines, END last, closes by swipe and button, no auto-advance with reduced motion. |
| R74 Briefing prep | MOCKED | `briefingAi.lastRun.timing.prep = {chunkMs, sortMs, promptMs, stories}`. |
| R75 Listen report | MOCKED · NEEDS-DEVICE | engine / voice / neuralCharsToday fill in after a play on Energy, device and neural. |

## R68 — what blocked the first tap
Each category's stories were clustered, ranked and rendered in one uninterrupted piece, one category after another. Now the page on screen goes first; the other categories wait, land together as low-priority updates, and all heavy matching runs in ~10 ms slices that stop for a tap. Images are fetched only after the page has painted (other pages: after every category is in).

Mock, 2,348 stories, a tap on More every 250 ms through startup:

| | p95 tap → feedback | slowest event | longest slice |
|---|---|---|---|
| desktop, before | 763 ms | not logged (slowest tap 783 ms) | — |
| desktop, now | **45 ms** | 48 ms | 34 ms |
| phone, now | **44 ms** | 64 ms | 32 ms |
| desktop, 4× slower CPU, before | 1,383 ms | — | — |
| desktop, 4× slower CPU, now | 310 ms | 272 ms | 111 ms |
| phone, 4× slower CPU, before | 1,531 ms | — | — |
| phone, 4× slower CPU, now | 92 ms | 128 ms | 85 ms |

**The acceptance limits (slice ≤50, p95 ≤100, event ≤150) hold at normal speed. With a 4× slower CPU desktop misses all three and phone misses the slice limit.** Largest frame gap: 67 ms desktop, 83 ms phone (367 / 283 ms at 4×).

First paint in the mock (3 runs each, same script on both builds, median): General 173 → 121 ms, Sports 66 → 42, Tech 79 → 26, Pop Culture 76 → 23.

- Opening and closing More causes 0 FeedPage renders.
- On phones one more block (~350 ms) came from the Today strip building its "five things" in one piece. Sliced too.
- `longTasks` is Chromium only; `maxFrameGapMs` (first 8 s) is the substitute that works in Safari.
- **queueMs before/after: not measurable here.** The mock answers feeds without a queue (0 in both builds). Active-category-first is in; the live report has to confirm the drop.
- The full Briefing generator moved out of the first load into the Briefing page's own chunk (same code, same prompts, same provider order).

## R69 — why `voicesTotal` was 0
The 23 people with confirmed handles are in the repo (`src/modules/voices/aether-import.js`), but they only became voices after a tap on "Import from AetherHub" in Customize → Voices. What the app reads is browser storage on each device (`v26_voices`, plus the cloud profile when signed in), and on this device it was empty. The name-only suggestions are a repo list too (`voices/seeds.js`); they have no handles by design. `DEFAULT_SOCIAL` is a separate, older repo list of accounts to follow; CB never confirmed those, so they were not wired. Supabase was not touched.

Fix: with no confirmed voice on the device, the 23 are added as confirmed. Anyone removed stays removed. Watcher Guru, ZeroHedge and The Hormuz Letter are **not** wired. Watcher Guru is first under "Needs a handle", labelled "Crypto/markets news account" and "Alt view", with no handle.

`voicesReport.needsHandle` counts every name-only suggestion, so expect about 108.

## R70 — causes
- **Five empty circles:** placeholders drawn whenever no card existed. The first build restarted each time a feed arrived, and if it built nothing the circles stayed. Now: space held empty until the first build, then real rings only, or nothing at 0 px.
- **6 vs 11 outlets:** Top Stories freeze their order when the page first fills, and the outlet count froze with it. The order still holds; the count now keeps growing. Phone and iPad use the same sources (`hero.outletCountSource`).
- **Houston Local:** it was below Top Headlines on phone, not under Top Stories. Moved.
- **Page wider than the phone (found by the new test, live before this round):** at 360–375 and 402–440 px the header was up to 23 px too wide, and Trending's ⋯ tap area stuck out 6 px. Both fixed. On phones up to 440 px, Refresh is now in More → "Refresh all feeds"; the round refresh button beside the page title stays.

## R72 — migrate test
Round 4 (R26) removed the Axios Markets feed on purpose. The test still expected its fallback patch. It now checks a feed that is still patched, and that Axios Markets is not. Fixed, not quarantined.

Test expectations changed because the spec changed: `voices-rules-r48` (blind lists every silent platform), `breaking-pages-r58` and the two briefing source checks (code moved or sliced), `today-r49` (strip ≤80 px instead of exactly 80), and the consistency sweep's "N stories" exception was removed because no row prints it any more.

`density-a4b` measured the whole Sports Trending module as if it were one row; it now measures the row, and Trending is held to its own cap of 10. `houston-local-phone-r65` used an unreadable 1×1 picture, which sometimes set off the shift described next; it now uses a readable one.

## Found by the full run and fixed before shipping
- The Sports Trending line cut off the outlet count. Now the headline is what gets cut.
- Trending showed grey bars for as long as Google Trends / Wikipedia / Hacker News took, and again after each feed. News topics no longer wait for them.
- Labels that ended in a verb ("Serbian injure") or mangled a name ("J.K Dobbins parker").

## Known, not changed
- When a thumbnail fails to load, its row turns into a text row and the text slides left: layout shift 0.006, on Home, only for a failed picture. Round 8 does the same (0.007–0.018).
- Trending labels are built from headline words, so a few will still read stiffly ("Knicks altercation").

## Caveats for CB
- **iOS lock screen:** one MP3 per digest is what lets audio continue with the screen locked. The device voice (no key, or the daily cap) stops when iOS suspends the page. Only a phone can confirm either.
- Trending fills after the first stories land; for a moment it is hidden, not wrong.
- Not financial advice.

## Gates
- Non-browser: 158 of 158. Browser: 80 of 84; the 4 known failures only (alt-governance, images-ap3, metric-images-t5, top-stories-images-s1). No test skipped. The full browser run came after the last code change.
- Consistency sweep: 410 cells pass.
- Initial JS: 129,495 + 45,128 = **174,623 B** gz9 (+1,409 B; limit 175,500).
- `ls api` = 12. No env, secret, SQL, Supabase or Vercel change. No X API code.
