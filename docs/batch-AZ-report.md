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

---

# Merge point B — R48 Voices page

**Are "Voices" and "Social" one system or two? Two.** *Voices* (`voices` in localStorage) is a list of people, organizations and teams with handles CB confirmed; it drives the sidebar strip, and now this page. *Social* (`DEFAULT_SOCIAL` + Customize → Social) is a separate per-category list of follow LINKS that nothing reads posts from. The only bridge is one-way: Social links are offered as suggested voices. This batch leaves both stores as they are; the page reads Voices only.

**Where it lives:** More menu (phone and iPad/desktop) and `/voices`. The phone bottom bar has no free slot.
**Which function hosts YouTube:** `api/signals.js`, new `kind=voice-youtube` (`lib/voices/handler-youtube.js`). `ls api` stays 12.
**Switches:** NEURAL_TTS_APPROVED yes · X_API_POLLING_APPROVED **no** (no X API code exists; a test greps for it).

| Part | Label | What it does |
|---|---|---|
| Page | MOCKED · NEEDS-DEVICE | Top now (one post per voice, news-linked first, ≤48 h) / Latest (≤7 d) / Also moving (each other voice's newest). Row: name, role chip, platform, age, post text ≤3 lines, "On the news: … · N outlets", link out. Category and platform chips, New dot, Listen. No pictures. |
| YouTube | MOCKED · NEEDS-DEVICE | Official Atom feed, one request for all voices, 30-min cache. A channel ID is only read: from the handle itself, YouTube's own `forHandle` lookup (`YOUTUBE_API_KEY`, if set), or the channel page's canonical link. Never guessed. A failed voice is named; the others still load; a failed feed serves the last good copy, marked. |
| X | MOCKED · NEEDS-DEVICE | "Recent posts" loads X's official embedded timeline on tap; nothing before. If X sends nothing, it says so and links out. |
| LinkedIn / Instagram | MOCKED | Link only. |
| Not on your radar | MOCKED | Topics in posts that no loaded story mentions, with Track. Platforms not read are named, so an empty panel never looks like "all clear". |
| Voices worth following | MOCKED | From our own news titles and summaries: ≥3 stories, ≥2 outlets, 7 days, a role cue. Office-holders, outlets, organizations, followed and dismissed names are out. |
| Quiet voices | MOCKED | YouTube only, 30+ days, Keep / Drop. |
| Trending | MOCKED | 2 confirmed voices on one name within 6 h, or 1 voice + a story with ≥2 outlets. Same gates, same cap of 10. Never raises trust, leads Top now or triggers Breaking. |
| Watcher Guru | MOCKED | Under "Needs a handle", Alt view, no handle filled in. |

**Changed because of the new hard rule (no scraping of X, Instagram or LinkedIn):** the sidebar Voices strip was already fetching Instagram and LinkedIn company posts through RSSHub, a scraping proxy, and the voice finder could send one of those pages to Firecrawl. Both are removed. "Test voices" now reads "link only" for them. TikTok through RSSHub was not named in the rule and is untouched.

**Limits, plainly**
- No real channel was reached from this sandbox (youtube.com is blocked here), so no confirmed channel ID resolved and no real post has been seen. All rows above used invented voices. The Atom sample in the test is hand-written to YouTube's documented shape, not a capture.
- YouTube titles are often all Title Case. There a phrase counts as a topic only if it is an acronym or the video description also uses it as a name, so some real topics will be missed rather than junk shown.
- "Voices worth following" reads the short summaries feeds send, not full articles, so it will under-count.
- The official X timeline can contain pictures. It only appears after a tap.

**Also changed in B**
- Phone Home header: with the "N new" chip showing, "Updated just now" was cut off mid-word (from merge point A). The label now drops and the refresh icon stays.
- Consistency sweep: Voices added (410 cells). The sweep bans "N stories" text, but R56 specified exactly that for Trending topic rows, so the sweep failed now and then on main whenever such a row appeared. That one line is now allowed; the ban stands everywhere else.

## Gates (merge point B)
- Initial JS (gzip -9): **173,214 B** (A shipped at 172,967; limit 174,500). Lazy: Voices page 3,650 B js + 902 B css; Voices data and rules 7,910 B. X's widget script loads only after a tap.
- `ls api` = 12. No env, SQL, Supabase or Vercel change. No new env var is required; the existing `YOUTUBE_API_KEY` is used if set.
- Browser, full rerun after the last code change: 75 of 79 files pass; the four failures are the known ones.
- Non-browser: 155 of 156 files pass; `feeds-migrate/migrate.test.mjs` fails the same way on untouched main.
- First paint (mock): Tech first paint 202 ms, Pop Culture first paint 201 ms.
