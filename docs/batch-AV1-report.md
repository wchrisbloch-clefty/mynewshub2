# Batch AV.1 — Flow, consistency & trust close-out (report)

All units merged to `main` as squash PRs, one at a time, under the standing gates (non-browser
suites pass · initial-JS gzip-9 within +0.8% of main per PR and cumulative ≤179,617 B · `api/` = 12 ·
acceptance numbers hit · no env/secret/SQL/Supabase/Vercel changes). Base: `main` @ `3d94ff3`.

## Unit table

| Unit | PR / squash SHA | What shipped | Acceptance | Initial JS (gz9) |
|---|---|---|---|---|
| **X1** | #172 `d23d3df` | Sports rail reorder (Moves → Trending → Connections → **My Teams last**); **Scores & Schedule removed**; league-scoped `teamInGame` (Rockets≠NFL HOU, Braves≠NFL ATL); real logos via ESPN teams endpoint cached 24h (diagnosed: logos only came from today's game); **no nested rail scrollbar**; weather **SDF→LOU** | `sports-rail-x1` + `weather` + `sports-rail-dom-w3` PASS; logos/order live = **NEEDS-DEVICE** (ESPN 403 in sandbox) | 150,517 (+22) |
| **X2** | #173 `296e44c` | Ticker `fit()` reserves the **+N** chip (no half-clip; fixed a latent `.ss-tk-clipped` specificity bug); ticker ≥13px; two weather chips HOU/LOU + divider; scores ≤8 / ±24h / 56px cards / 20px crests / "All →"; nav tagline hidden ≤1400; phone sticky ≤80 | `chrome-density-x2` 5 widths ALL PASS (non-nav chrome 92–93 ≤96; phone sticky 79) | 150,609 (+92) |
| **X5** | #174 `27425dc` (+#175 `4c66686` trim) | Judgment & trust 5a–5i: market **session/recap** (+5 cap, floor ≤6h, no weekend dominance); hard-news **event clustering** (4 Serbia blasts → one ≥3-outlet cluster); **Breaking guard** (hard-news cats only; feature/wagering/podcast + case follow-ups need ≥5 core); **Developing** serious-only (sports needs ≥6 core); **Moves** declarative-only; **Trending** cat-less externals Home-only + SEC/filing excluded; **legacy cloud retired**; **Connections** stoplist | `judgment-x5` all PASS; `breaking-s4`/`developing-rail` updated; `trend-hygiene`/`energy-hub`/`trending-v2` green | 151,809 (+1,197; X5 landed 11 B over, the #175 trim restored it) |
| **X3a** | #176 `84dfc95` | Characterize the dedupe cascade into pure `composePage()`/`composeUsedSet()`/`sopClaimedCount()` — no visual change; `__dbg.sop.claimedCount` added | `compose-x3a` golden; `home-dedupe`/`home-order`/`page-dedup`/`rails-truth` unchanged | 152,003 (+194) |
| **X3b** | #177 `4ba9c35` | **Breaking wins** over Top Stories (reworded sibling dropped); General **sports gate** (≥6 core for Top Stories); in-column **Markets-moving banner removed**; Latest time buckets kept | `compose-rules-x3b` PASS (banner gone; sports gate; Latest dividers) | 151,935 (−68) |
| **X3c (V6)** | #178 `a95a093` | **Remove the silent State-of-Play claims** — `selectStateOfPlay`/`liveSopTop`/`sopTopItems`/`sopShownKeys`/`topClaim`/coverage-gap fetch/`SHOW_CATEGORY_SOP` + 3 dead render sites deleted; the ≤5 silently-withheld clusters now flow to Latest | `sop-removal-u4b` rewritten (sopNodes=0, `__dbg.sop={removed:true}`); **bundle DOWN** | **151,231 (−704)** |
| **X3d** | #179 `712adc4` | Stable flow: held lists → no reorder after first paint; late items behind the **↑ N new** pill; phone/narrow order (Top now before For You, Trending after); rail order per spec | `stable-flow-x3d` PASS (no reorder across settle; Home 7 / Sports 5 / Energy 8 rows above fold) | 151,227 (−4) |
| **X4** | #180 `f6b399f` | **One card system**: every family declares `data-card-tier` ∈ {lead,row,compact,brief}; conformance asserts tier presence + ≤4 tiers; **serif Sports rail headlines**; pips "N sources" aria; **Top Stories blank-line fix** (rejected compact thumb collapses to text) | conformance 636/0 **with the tier assertion** | 151,291 (+64) |
| **X6** | #181 `7f70065` | Report truth 3: report `page` (+ imagesRendered stamped; interaction test returns home); `trendingRendered` (report==DOM); `queueMsByCategory` every cat; more-menu `shellMs` vs content; enrich `attemptedNonCached`/`cachedFree` + **24h barren-host negative cache** | `report-truth-x6` PASS; `report-images-w7`/`report-truth-v4` green | 151,545 (+254) |
| **X8** | #182 `4498b68` | `consistency-sweep.test.mjs` — 40-cell crawl (Home/Energy/Sports/Podcasts/Saved × 390/820/1366/1440 × light+dark); fixed 3 it caught (Podcasts tier, Sports 7–9px monograms → 11px floor, debug false-positive) | **consistency-sweep ALL PASS (40 cells)** | 151,553 (+8) |

**Bundle:** main `3d94ff3` = 150,495 B gz9 → **final `4498b68` = 151,553 B** (+1,058 B / **+0.70%** overall; cumulative cap 179,617 B — **28 KB of headroom**). `api/` = 12 throughout. `check:tokens` green every PR.

## CB's six literal asks — status
1. My Teams to the bottom of the rail — **done** (X1).
2. Remove the schedule — **done** (X1; top scores strip is the only schedule surface).
3. Top-of-page scores/markets/weather/categories cramped — **done** (X2: bigger ticker/scores/weather, tagline hidden, phone sticky ≤80).
4. Organize content flow on every page — **done** (X3a–d: one composer, Breaking wins, stable order, rail order per spec).
5. Fix what's still off visually / consistency — **partly done** (X4 tier system + serif rail + blank-line; the meta-grammar / chip-consolidation / ghost-action visual polish is **NEEDS-BOOTH**).
6. SDF → LOU — **done** (X1).

## Device matrix
Every unit was verified on the Playwright crawls at phone 390 / iPad 820 / iPad 1366 / desktop 1440 (and 1194 where a suite covers it), light + dark, against the shared fixtures. The sandbox has **no ESPN / feed / og egress** (img.example.com, site.api.espn.com → 403), so anything that needs live data is **NEEDS-DEVICE**.

## NEEDS-DEVICE (verify on CB's iPad / real feeds)
- Sports **My Teams logos** + the rail's top→bottom order with real games (ESPN 403 in sandbox).
- **Market session**: that a live weekday session shows dominance and a weekend/overnight reads recap.
- **Event clustering / Breaking / Developing / Trending** composition on a live Dec-12-style feed (0 duplicate cluster across slots; Serbia leads; Mestemaker once).
- **More-menu content time** (~370 ms target; `shellMs` ≤150 ms) and the **24h barren-host** enrichment savings.
- Home rows not jumping after load under real streaming batches.

## NEEDS-BOOTH (decisions / visual sign-off)
- X2: folding the **Theme toggle into the Account menu** (left as a standalone icon; reversible).
- X4: the **meta-line grammar** rewrite (FollowSourceChip → ⋯ overflow, byline-only-on-opinion, conditional category tag, time blue <15 m), **chip consolidation to ≤2 styles** / dashed-box removal, and the **single ghost Save/⋯** on Sports+Energy rows.
- X6: allocating the 24 og-enrichment slots **by visible-imageless need** (currently global + per-cat caps only).

## NEEDS-CB (global decisions)
- **12px text floor vs the 11px meta token.** The device-matrix spec says "min text 12 px", but the app's `--fs-meta`/`--fs-label` are **11px by design** across every meta line. `check:tokens` bans sub-11px literals and `consistency-sweep` enforces the real <11px floor; raising the whole app's meta token to 12px is a global type decision for CB, not a silent change.
- **Pre-existing phone-light contrast + type-scale failures** (`contrast`, `type.test`, `type-scale-aq9`) reproduce on clean `main` `712adc4` (verified in a worktree) — a dedicated colour/type pass.

## NEEDS-NEXT-SESSION
- The consistency sweep covered the **reduced** page set. Not yet swept: News sub-tabs, Business & Markets, AI & Tech, Health, Pop Culture, the Trending/Radar/Sources/Briefing pages, and iPad **1194**.
- Debt noted in `docs/sop-dedupe-refactor-plan.md`: the SportsPage `SHOW_SPORTS_SOP` dead hoist (gated off; not rendered).

## NEEDS-CB AFTER MERGE (the standing checklist)
Hard-refresh iPad → `/?debug=1` → **Run interaction test** → tap Home, wait 5 s → **Copy report** → paste to booth. Screenshot Home, Energy, Sports (light + dark) and Home on the phone. Check Rockets/Astros/UK logos, **"LOU"** in the weather, the Sports rail ending with **My Teams**, and that Home rows don't jump after load. Do not paste any secret.
