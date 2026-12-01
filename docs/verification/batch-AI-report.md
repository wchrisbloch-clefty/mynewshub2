# Batch AI — AI actions that work, screenshot quality bugs, Radar (report, in progress)

**CASE:** `git fetch --all` + REST PR list — **PR #93 is MERGED**, so Batch AI branches fresh from
`main` (`926b5ab`) as `claude/vigilant-gates-D9cTB-AI`, commits added one per item. **DO NOT MERGE.**
`social-command-center` read-only. **No new `api/` file** (12-function cap full; new server code lives
in `lib/` and is dispatched from the existing handlers). No secret printed/logged/committed.

**Sandbox:** no live feed / X / provider egress — fixtures + mocks throughout. Live feeds, the real
"Test article text" run, and real X posts = **NEEDS-DEVICE**.

**Bundle baseline:** current `main` initial JS gzip = **181,516 B**; the +1.1% cap for this batch is
**183,512 B**. (Earlier batches measured against the pre-AE main, 179,817 B; `main` has since moved.)

## Item status
| item | what | result |
|---|---|---|
| **AI2** | Article-text resolver chain + extraction telemetry (DONE FIRST) | ✅ **PASS** (article-text 27/27); live run = NEEDS-DEVICE |
| **AI1.1** | Sports: fan hot-takes can't lead SoP/Top now | ✅ **PASS** (fixture) |
| **AI1.2** | Freshness window per qualifier (6-day never outranks 3-hour) | ✅ **PASS** (fixture) |
| **AI1.3** | Per-publisher interleave in Latest (max 3 consecutive) | ✅ **PASS** (fixture) |
| **AI1.9** | Breaking cluster dedupe (Caine → 1 row) + ≥2-outlets/core gate | ✅ **PASS** (fixture) |
| **AI1.10** | Houston severe-weather major-event gate | ✅ **PASS** (fixture) |
| **AI1.4** | Off-category State of Play gate | ⏳ sequenced |
| **AI1.5** | News opinion/lifestyle downrank + geo mix | ⏳ sequenced |
| **AI1.6** | Home 200px gap + trade-supplement exclusion + label correctness | ⏳ sequenced |
| **AI1.7** | Briefing auto-generate + Morning Wire thumbnails | ⏳ sequenced |
| **AI1.8** | Hero rule (core+fresh, no headline clip) | ⏳ sequenced |
| **AI3** | Radar tab phase 1 | ⏳ sequenced |
| **AI4** | Rival-inspired upgrades (coverage stack, developing rail, …) | ⏳ sequenced |
| **AI5** | Visual identity + tokens + card anatomy | ⏳ sequenced |

> This is an **interim** report: Batch AI is large. AI2 (the user-visible failure — all five AI actions
> dead-ending on "full text unavailable") and the ranking-layer screenshot bugs that drove the wrong
> importance (AI1.1/1.2/1.3/1.9/1.10) are landed, tested and on the preview. The remaining items are
> sequenced in the priority order the spec set and will land as further commits.

## AI2 — the article-text resolver + telemetry
One failure mode (no full text) broke all five actions because they shared one pipeline. Now:

**Resolver chain** (`lib/article-text.js`, pure + injectable fetchers), stops at the first source
yielding ≥ 600 clean chars:

```
getArticleText(url, {rssText})                         (client, ONE entry for all 5 actions)
        │  session cache → Summary/Key points/Ask = 1 fetch
        ▼
/api/extract  →  lib/article-text.resolveArticleText():
  (a) RSS content:encoded, if ≥600 and not truncated      → via "rss"
  (b) direct extract (real UA, 8s, 1 retry on 5xx/timeout) → via "direct"
  (c) Google-News redirect: recover publisher URL, extract → via "gnews-redirect"
  (d) AMP / print variants on js-only / too-short          → via "amp"
  (e) Firecrawl (FIRECRAWL_API_KEY), budget ≤40/day & ≤1/url/day, only after a–d → via "firecrawl"
  (f) EXCERPT MODE — title + whatever text exists, LABELLED → via "excerpt" (never a dead end)
```

**Reason codes (closed list):** `ok · paywall · bot-blocked · js-only · timeout · not-html ·
redirect-loop · too-short · upstream-error · budget-exhausted`.

| reason | user-facing copy |
|---|---|
| paywall | "Paywalled by `<domain>`" (detected, **never bypassed**) |
| bot-blocked | "Site blocked automated reading" |
| js-only | "Page needs a browser to load" |
| timeout | "Timed out — tap to retry" (+ Retry) |
| not-html | "This link isn't a readable article" |
| budget-exhausted | "Full-text reader is busy — showing the excerpt" |
| upstream-error | "Couldn't reach the source" (+ Retry) |
| too-short | "Full text unavailable" |

Excerpt mode labels the result "**… — based on the headline and excerpt**". Paywalls: labelled,
never bypassed, no archive/cache mirrors (hard rule). Telemetry: a ring buffer (last 200) server-side
+ a per-session ring client-side; neither logs article text or any key. `?debug=1` Copy report gains
an **"Article text"** section (per-domain success rate this session, top-5 failing domains, 10 recent
failures) and a **"Test article text"** button over 8 sample URLs (PASS/FAIL + reason). 0 new `api/`
files. Firecrawl budget guard unit-tested. **article-text 27/27.**

## AI1 (landed) — ranking-layer screenshot bugs
- **AI1.2 freshness** — `ranking/freshness.js`: one editable constant per category (Top now 48h,
  strips 72h), baked into `scoreStory` as a stale sink larger than any achievable fresh score, so a
  6-day item never outranks a 3-hour item in any importance-scored band.
- **AI1.3 interleave** — `interleaveByPublisher`: no publisher runs > 3 in a row in Latest (Motley
  Fool ×4 broken up, nothing dropped). Wired into the News/category feed.
- **AI1.1 sports** — `strictEligible`: a fan hot-take can't lead Sports SoP; ≥1 core + ≥2 outlets
  (followed teams exempt). Wired into the Sports SoP input, guarded so SoP never blanks.
- **AI1.9 Breaking dedupe** — entity+verb-class key merges differently-worded same-event headlines
  into ONE row with an outlet count; Breaking now needs ≥2 outlets OR a core outlet (lone non-core
  "Dispatch audio…" no longer Breaking).
- **AI1.10 Houston weather** — severe-weather terms (hail, damaging winds, flash flood, severe
  storm…) added to the major-event list; a qualifying local/core item gets a surfacing boost so the
  Houston weather alert outranks the routine deputy-crash item.

**Fixtures:** `test/visual/ai1-ranking.test.mjs` 13/13 (each reproduces a Dec-1 screenshot case).

## Gates (AI1 + AI2 build)
Unit (node): article-text 27/27 · ai1-ranking 13/13 · ranking · satire · sports-breaking · promo ·
select · (full suite) — **PASS**. check:tokens **PASS**. Visual (Playwright, 390/820/1194/1440,
light+dark): _results appended once the clean pass completes_.

**Bundle:** initial JS gzip **182,761 B** = **+1,245 B (+0.69%)** vs main 181,516 — under the +1.1%
cap (183,512). New server logic (resolver) is in `lib/`; client extractor + debug overlay are lazy.

## ADD-2 — summary / key-points depth (the "not thorough" complaint)
- **Summary** is now a structured brief (server prompt): *In short* · *What happened* (4–7 bullets, 6–8
  for long articles, each a concrete fact) · *Why it matters* · *What's next* · *Who said what*. A
  **Short | Detailed** toggle (default Detailed; Short = In short + 3 bullets) re-fetches only the
  summary. **Key Points** → 5–8 atomic bullets + a **"Key facts"** line (people/orgs/figures/dates/
  places). Token budgets raised (summary 320→600, key points 700→850); `PROMPT_VERSION` bumped so the
  old shallow cached summaries retire.
- **Grounding:** a basis chip states "Based on the full article" or "Based on the headline and excerpt".
- **Thin-text honesty:** when the only text is the title (<300 chars or == title), it shows *"Not enough
  text for a real summary"* + **other outlets' headlines** from the cluster (no synthesis), never a
  restated headline. `cleanTitle` strips " - Publisher" so a Google-News title stops becoming the dek.
- **One fetch:** all five actions still read through the one `getArticleText` (session-cached).

**Bundle (ADD-2):** per CB's directive the NEW client pieces (toggle, basis chip, thin-text block,
related-headlines compute, and ALL their CSS) were moved into a **lazy chunk** (`src/modules/analyze/
AiExtras.jsx`) — 0 initial bytes. Reclaimed from initial: the entire dead AF3 `?debug` feed-rank
telemetry (`feedMultiOutlet`/`feedTotal`/`feedRankSpread`, read by no gate or report). After the
reclaim the irreducible reader glue (detail/thinText state, Suspense wrappers, toggle re-run, thin-text
guard, cache-key) leaves initial at **183,540 B = +1.12%** vs main 181,516 — **28 B over the +1.1% cap
(183,512), 335 B under the +1.3% cap (183,875)**. Using the +1.3% allowance CB authorized for this item
only. Tests: article-text 36/36 (adds cleanTitle/dekIsRedundant, steps, firecrawl status, deadline, cap
16000). Depth acceptance on live model output (CNBC ≥5 bullets w/ numbers, etc.) = NEEDS-DEVICE.

## What CB does (so far)
1. Open the preview on your phone with `?debug=1`. Tap the bug button → **"Test article text"** →
   wait → **"Copy report"** → paste to Booth. (This tells us which sites fail and why.)
2. Open a story → **Summary → Key points → Ask**: answers once, fast; a blocked site shows the reason
   + an answer labelled "based on the headline and excerpt" instead of a dead end.
3. Sports / Energy / Business / News: no fan-blog leads, nothing older than ~2 days on top, no
   4-in-a-row from one publisher; Michael-Caine-type breaking is ONE row with an outlet count.
