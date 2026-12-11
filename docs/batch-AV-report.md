# Batch AV — close-out: counts, Trending, Sports rail, freshness truth, consistency

**Thesis:** AU delivered the executive look and fixed the hero-by-image bug; CB's Dec-11 iPad report
(build 16:14Z = main `46e8aac`) showed the judgment layer still wrong in measurable ways (a 26-hour
hero), several AU fixes landed on one surface only, and Sports had no useful rail. AV closes that out.

**State:** every AV work-unit W1–W8 is **merged to `main`** (`376cd14`). W9 is this report; the V6
SoP dead-code refactor is addressed at the end.

## Unit table (merge order: W1 → W4 → W2 → W3 → W5 → W6 → W7 → W8)

| unit | PR | squash SHA | what shipped |
|---|---|---|---|
| W1 counts sweep | #162 | `ba0a9b5` | removed article/story counts from page titles, league tabs, Trending labels, More button (kept outlets/sources + notification badges) |
| W4 freshness & truth | #163 | `896f94c` | 4a floor-expiry (≤18h, clears at next open) · 4b market precision (allowlist + idiom guard) · 4c inline hero chip · 4d breaking guard (podcast/pipe block, ≥2-core strong-term, outlets-desc) · 4e slot-1 freshness · 4f sports ≤24h/importance/≤2-per-source + betting −40 · 4g ambiguous-place team match · 4h FOR-YOU local disambiguation |
| W2 Trending executive | #164 | `e936f21` | one sleek tv2 (⋯ overflow, no ☆/×, underline US/World tabs, rank+title+meta); Sports Trending = ranked entity list (stoplist, proportional bar) |
| W3 Sports rail | #165 | `c95d3c5` | SportsRail: My Teams snapshot · Scores & schedule · Moves & injuries · Trending — from the existing scoreboard store + feed, lazy, sticky, ≥44px rows, modules ≤280px |
| W5 rails truth 2 | #166 | `fcfbe4c` | retired AcrossOutlets everywhere; Connections is the single cross-category surface + one-bridge-per-entity; category-Trending lane filter |
| W6 cards & consistency | #167 | `7bdea8b` | image-guard `/fallbacks/` token (Axios chart); ticker shows real symbol **BE** + full-name title; photo-less-hero headline clamp (3 lines, ≤32px ≥1100) |
| W7 report + enrichment | #168 | `d821189` | DOM-true `imagesRendered` (heroKind photo/generic/none, thumbs, brokenImgs) + `imageRejects`; cached og results don't count against the enrichment cap |
| W8 perspective labels | #169 | `376cd14` | `perspective` module + "Alt view" / "Satire" chip on cards (Breitbart/Daily Wire/ZeroHedge · Babylon Bee/Onion) |

## Bundle (initial-JS gzip-9)

| checkpoint | bytes | note |
|---|---|---|
| AV start (main `46e8aac`) | 149,458 | |
| after W8 (`376cd14`, current `main`) | **150,498** | +1,040 B / **+0.70%** across the whole batch |
| cumulative cap | ≤ 179,617 | **well under** (−16.2% headroom) |

Every per-PR delta was within the +0.8% budget (largest W4 +0.54%). `ls api | wc -l` = **12** at every
merge. No env/secret/SQL/Supabase/Vercel change in any unit.

## Acceptance numbers (PASS / MOCKED / NEEDS-DEVICE)

New AV suites, all **PASS**: counts-sweep-w1, freshness-truth-w4 (23/23), trending-entities-w2 (8/8),
trending-sleek-w2, sports-rail-w3 (13/13), sports-rail-dom-w3, rails-truth-w5, rails-truth-dom-w5,
cards-visual-w6, report-images-w7 (report == DOM), perspective-w8. Standing gates every PR: conformance
**804 elems / 0 violations**, text-overlap **0 overlaps**, empty-box PASS, importance-order PASS,
check:tokens PASS.

**MOCKED / NEEDS-DEVICE:** ESPN scoreboards and feed egress are unavailable in-sandbox
(`img.example.com`, `site.api.espn.com` 403), so the Sports rail's **My Teams records / Scores /
Standings** populate only on device; the rail is proven to mount, be sticky, keep rows ≥44px and
modules ≤280px, with the module LOGIC unit-tested. Market-day paths are proven by pure tests, not live
quotes.

**Pre-existing env failures (fail identically on `main`, NOT AV regressions):** the image/font/ESPN
browser suites — alt-governance (needs an alt-source feed item), contrast, images-ap3,
top-stories-images-s1, type/type-scale, p5-sports-index (legacy `.sport-index` selector, gone since
AU), enrich-caps-s2, fixed-overlap, my-teams-list-v1d. They assert on rendered images / fonts / logos
the sandbox proxy blocks.

## Deferred within AV (NEEDS-CB / NEEDS-DEVICE — device-visual, left rather than guessed)

| area | item |
|---|---|
| W3 | **Standings** module (ESPN standings shape unverifiable without egress); the scores-strip **dead band** (device-specific) |
| W6 | photo-less-hero **watermark/meta overlap**, one-container **rail-module unification**, **≤110px/≤120px** row-height targets, list thumbnails **≤120×80**, **Sports-list-row ghost card-actions** |
| W7 | More-menu **shellMs/contentMs** split + ~1s content profile (real iPad; sandbox MOCKED), `queueMsByCategory` **min/max/avg for all categories**, `trendingRendered` |

## CLOSED / not redone (per the AV prompt)
V3.4 Hacker-News feed (hnrss ok at 87ms — no swap); Watcher Guru quiet-tracking works; replacement
URLs for Yahoo Finance / Axios / SI / Golf Monthly / Data Center Frontier stay NEEDS-CB.

## W9b — V6 (SoP dead-code refactor) — DEFERRED to a fresh session
V6 removes `selectStateOfPlay`, `sopTopItems`, `sopShownKeys`, `liveSopTop` and rewires
`houstonItems`/`dedupedFeed`/Connections' used-set (plan: `docs/sop-dedupe-refactor-plan.md` §1).
**Not done in AV, by design.** The plan itself says to "do this alone, with care" — it is a delicate
dedupe rewrite whose only payoff is bundle reclamation, and `main` is already **16% under the cap**
(150,498 B vs 179,617 B), so the bytes are not needed. Attempting it at the tail of an 8-unit batch
risks a user-facing feed-dup regression for no required gain, so it is left for a dedicated fresh
session (its sole task), where the before/after deduped-feed-set assertion can be run carefully and
`sop-removal-u4b` updated. Nothing in AV depends on it.

## NEEDS-CB after merge
Hard-refresh iPad → `/?debug=1` → Run interaction test → Copy report → paste to booth; screenshot
Home, Energy, Sports (light + dark); check Home order and the Sports rail on phone. Do not paste any
secret in chat.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_016uhsBww19JX5ijzySeBbjh
