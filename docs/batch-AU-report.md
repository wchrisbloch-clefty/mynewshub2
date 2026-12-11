# Batch AU — Executive polish + judgment fixes (handoff report)

**Thesis (CB):** "make those look more professional and executive looking, even using ESPN and
Yahoo as influence." Delivered as stacked squash-merged PRs, one unit per PR, each passing the
standing merge gates.

**State:** every AU unit that can be finished safely in this sandbox is **merged to `main`**
(`0e05429`). What remains is **V3.4** (needs live feed egress), three **V5 polish sub-items**
(device-aesthetic), and **V6** (SoP dead-code/dedupe refactor — explicitly deferred to a fresh
session). This doc is the resume point.

## Unit table (merge order)

| unit | PR | squash SHA | what shipped |
|---|---|---|---|
| V1a exec tab bar | #145 | `3dd0f02` | underline-tab category row, edge-fade, "Data Centers" |
| V1b My Teams strip | #146 | `8f00903` | Sports league tabs + My Teams scrolling strip |
| V1c fav badge/tile | #147 | `059f73f` | fav-team name on Sports hero; ScoreTile accent edge (no star overlap) |
| V1d My Teams list | #148 | `e90491f` | compact My Teams list under the Sports grid; LocalTeamsPanel removed |
| V2.1a image guard | #149 | `c37a026` | logo/sprite/placeholder URL reject; width/aspect guard |
| V2.1b hero importance | #150 | `e89aa04` | `pickHero` — hero by importance, image-independent (Feed + Sports) |
| V2.2 market dominance | #151 | `0bd01c1` | `marketMode`; a crash leads Home slot 1 + Breaking; recency floor |
| V4 report truth | #152 | `f31bf21` | auditable importance block (rank/title/score/components/members) + marketMode, breakingRaw/Rendered, imagesRendered, queueMsByCategory |
| V2.3 cluster audit + opinion | #153 | `df9779f` | opinion (/commentisfree/, pipe-byline) never counts as breadth; ≥2-shared-token cluster purity |
| V2.4 rails | #154 | `5c3d73c` | Developing serious-only; Trending carries its category lane; Connections invariant locked |
| V2.5 market chip | #155 | `9f270e3` | truthful inline-caps market indicator (no full band) |
| V3.1/V3.3 speed | #156 | `d34f557` | active-category-first fetch (verified); og-enrichment ≤8/category (pure module) |
| V5b carry-overs | #157 | `49115dc` | source quiet-tracking (quiet ≠ down); GDELT/trending-sources/cluster-count confirmed in report |
| V3.2 More menu | #158 | `5c1d386` | Trending/Radar skeleton shell on pick + idle-prefetch on open |
| V2.6 Energy hub | #159 | `b964ad5` | oil/gas/power/data-center earn Energy hub weight; thin foreign single-project needs ≥3 outlets |
| V5 exec polish | #160 | `0e05429` | ghost Ask/Save on every card; skeleton token-ratchet fix |

## Bundle (initial-JS gzip-9, dist/index.html `.js`)

| checkpoint | bytes | note |
|---|---|---|
| session start (after V2.1b `e89aa04`) | 147,651 | |
| after V5 (`0e05429`, current `main`) | **149,458** | +1,807 B / **+1.22%** over the session |
| cumulative cap | ≤ 179,617 | **well under** (−16.8% headroom) |

Every per-PR delta was within the +0.8% per-PR budget (largest single: V2.6 +0.18%). `ls api | wc -l`
= **12** at every merge. No env/secret/SQL/Supabase/Vercel change in any unit.

## Acceptance numbers (PASS / MOCKED / NEEDS-DEVICE)

All suites below are **PASS** on Chromium + real-shape fixtures unless marked:

- **New AU suites:** market-dominance-v2-2 7/7, report-truth-v4 14/14, breadth-guard-v2-3 9/9,
  rails-v2-4 8/8, market-chip-v2-5 8/8, og-budget-v3-3 10/10, source-health-v5b 11/11,
  energy-hub-v2-6 12/12, plus V1 suites (exec-tabs/exec-myteams/fav-teamname/my-teams-list),
  image-guard-v2a 11/11, hero-importance-v2 5/5.
- **Standing gates, every PR:** conformance 804 elems / **0 violations**; empty-box ALL PASS;
  text-overlap **0 overlaps**; importance-order ALL PASS; img-src/home-order PASS; check:tokens PASS.
- **MOCKED/NEEDS-DEVICE:** market quotes and feed egress are unavailable in the sandbox
  (`img.example.com` 403, firebase/espn/wikipedia 403), so the market-day and feed paths are proven
  by **pure** tests over `marketMode`/`marketMove` + fixtures, not live data. Real-device Safari
  timings (V3.2 skeleton fill) are NEEDS-DEVICE.
- **Pre-existing env failures (NOT regressions):** 11 browser suites (alt-governance, contrast,
  enrich-caps-s2, fixed-overlap, images-ap3, my-teams-list-v1d, p5-sports-index, sop-up-front,
  top-stories-images-s1, type-scale-aq9, type) fail **identically on `main`** because the sandbox
  proxy blocks images and web fonts — verified by baselining each on `main` before V4. They assert on
  rendered images/contrast/logos/fonts and cannot pass without egress.

## Units that remain

| unit | status | why / what's needed |
|---|---|---|
| **V3.4 Feeds** | NEEDS-CB | Try `https://news.ycombinator.com/rss` for Hacker News through the batch endpoint; keep it ONLY if it returns 200 with items <3s, else leave `hnrss`. The sandbox has no feed egress, so this cannot be verified here — left `hnrss` unchanged (no blind swap). Yahoo Finance, Axios, SI, Golf Monthly, Data Center Frontier replacement URLs also remain NEEDS-CB (do not guess). |
| **V5 — Right-now label** | NEEDS-CB | ambiguous label/position intent on the RIGHT-NOW strip; wants CB's design intent + device eye. |
| **V5 — hero dots** | NEEDS-CB | there is no hero carousel today; "hero dots" needs CB's design intent before adding DOM. |
| **V5 — ≤110px rows** | NEEDS-CB | a feed-row max-height clamp risks text overlap; needs a device check to confirm it reads right. |
| **V6 — SoP dead-code/dedupe refactor** | DEFERRED | per CB, do NOT start in this session. Plan: `docs/sop-dedupe-refactor-plan.md`. Known dead code found: `diverseTrending()` in `src/App.jsx` is defined but never called (only referenced in a comment) — a clean removal candidate. |

## NEEDS-CB device checks (do NOT block merges on these — "code just lists")

1. **Report audit:** hard-refresh iPad → `/?debug=1` → Run interaction test → Copy report. The report
   now carries, for the booth: `importance[]` (rank/title/score/components/members with per-member
   `opinion` flag), `marketMode`, `breakingRaw` vs `breakingRendered`, `imagesRendered`
   (heroKind/thumbs), `queueMsByCategory`, `ogBudget` (perCatMax + byCat ledger), and `quietSources`.
2. **Screenshots** (light + dark, device matrix 390·820·1194·1366·1440): Home, Energy, Sports —
   confirm the ghost Ask/Save foot reads as calm meta, the inline market caps chip (not a band), the
   Energy hero leads on oil/gas/power on a market-moving day, and the Trending rows show their
   category lane prefix ("Energy · 3 outlets · …").
3. **Phone Home order** — confirm Top Stories / Breaking order on a real phone.
4. **V3.2** — on a real iPad, confirm the More-menu pick paints the Trending/Radar skeleton quickly
   (CB's pre-change numbers: Trending 575 ms, Radar 594 ms).

## Resume instructions for a fresh session

Start from `main` (`0e05429`). The full Batch AU spec (CB's prompt) has the exact wording for the
remaining units. Do V3.4 (with live egress), the three V5 polish sub-items (with CB's design intent),
then V6 last (its own plan doc). Same merge gates; one PR at a time.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_016uhsBww19JX5ijzySeBbjh
