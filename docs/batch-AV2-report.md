# Batch AV.2 + AW — report

Status: **Phase A + Phase B COMPLETE (B8 final gate green).** D1–D13 all FIXED (MOCKED). **Next: Phase C** (C1 Rival Delta → C2 confirmation ladder → C3 since-last-looked → C4 Energy price tiles), one PR each, only while context allows.

## Units
| unit | PR | squash SHA | bundle gz9 (initial JS) | acceptance | prod |
|---|---|---|---|---|---|
| A1 white dominates | [#185](https://github.com/wchrisbloch-clefty/mynewshub2/pull/185) | `ff86c5b` | 151,552 → 151,556 (+4 B) | surfaces-a1 30/30; contrast 0 fails / 7,424 leaves (main 44) | deploy ✔; visual NEEDS-BOOTH |
| A2 Top Headlines | [#186](https://github.com/wchrisbloch-clefty/mynewshub2/pull/186) | `b60c03e` | 151,556 → 152,622 (+0.70%) | Dec-12 pure + DOM all PASS; 8 rail rows above y=892 @1366×892 | deploy ✔; visual NEEDS-BOOTH |
| A3 rail assembly / composer | [#188](https://github.com/wchrisbloch-clefty/mynewshub2/pull/188) | `fad68cc` | 152,622 → 153,010 (+0.25%) | compose-layout-a3 (pure) PASS; rail-assembly-a3: 0 duplicate stories across main + rail on Home/Energy/Business/AI&Tech/Sports × 1366/820/390; rail + stacked order per spec; Jaguars/Sewell once | deploy ✔; visual NEEDS-BOOTH |
| J1a outlet families (D1) | [#190](https://github.com/wchrisbloch-clefty/mynewshub2/pull/190) | `f0ca503` | 153,010 → 153,602 (+0.39%) | outlet-family-j1a: family map PASS; Man United 7 feeds → 2 families (≤3) in N sources/core/importance/TH; Lee Majors 15 feeds → 13 families (≥8) | deploy ✔; visual NEEDS-BOOTH |
| J1b breadth / hero / spread (D2, D4, B2) | [#192](https://github.com/wchrisbloch-clefty/mynewshub2/pull/192) | `d7f1c3e` | 153,602 → 154,558 (+0.62%) | hero-breadth-j1b: hero = Serbia (7 fam), breadth scales with families, floor PASS, 5/6 rows ≥3 fam, transcript out, ≤2 Trump, score order; D4 same hero at 1366/820/390; clustering 5.4 s → 73 ms worst case (equivalent output) | deploy ✔; visual NEEDS-BOOTH |
| J1c lanes + event clustering (D3, B1, B3) | [#194](https://github.com/wchrisbloch-clefty/mynewshub2/pull/194) | `76deca1` | 154,558 → 155,775 (+0.79%) | judgement-j1c: Zelenskyy ×3 → 1, Jaguars ×2 → 1, Sewell → 1, Kashkari → 1; Trump hiring-freeze ≠ pardon; two Lions players apart; Serbia merges; Home hero/TS/TH free of soccer, fake punt, game thread, auto page, listings, meme, Strictly; ★ My Team breaking present | deploy ✔; visual NEEDS-BOOTH |
| J2 Energy TH + Trending (D5, D6, B4) | [#196](https://github.com/wchrisbloch-clefty/mynewshub2/pull/196) | `bf77545` | 155,775 → 155,871 (+0.06%) | energy-j2: Energy All + 9 sub-tabs TH ≥3 rows, 0 dupes incl. Trending (1366/390); rail-assembly-a3 counts Trending; trending-j2: American Pie → Pop Culture, suffix stripped, Game Awards ×2 → 1, HN gated; text hero line-clamp 3 | deploy ✔; visual NEEDS-BOOTH |
| A4a Standard row (D7 rows/actions) | [#198](https://github.com/wchrisbloch-clefty/mynewshub2/pull/198) | `840661f` | 155,871 → 152,131 (−2.4%) | rows-a4a: Home/Energy/Sports × 1366/820/390 rows 66 px (1-line) / 85 px (2-line) ≤88 (was 143/196), no gap, actions on the meta line, ≥44 effective; FeedCard deleted (Sports + Saved use the shared row) | deploy ✔; visual NEEDS-BOOTH |
| A4b rail density / header / strip (D7) | [#200](https://github.com/wchrisbloch-clefty/mynewshub2/pull/200) | `94793a1` | 152,131 → 152,137 (+6 B) | density-a4b: 1366 main rows above fold 9/8/6, rail rows 8/6/6 (Home/Energy/Sports), rail rows ≤61 px, modules ≤5 rows, gaps ≤32, page header 44, ghost Customize; headerHeight 140/194/155 (Home) → A5 | deploy ✔; visual NEEDS-BOOTH |
| A5 chrome consistency (D8) | [#202](https://github.com/wchrisbloch-clefty/mynewshub2/pull/202) | `e4ed1f0` | 152,137 → 152,290 (+0.10%) | chrome-a5: one order ticker → nav → strip (Home = Sports offset 74/140/91); headerHeight 74/120/79 (was Home 140/194/155) ≤124; status chips, cards 176 px, edge ≥11 px; theme toggle in Account; phone header fits 390/375; ticker gap closed; phone sticky 79 | deploy ✔; visual NEEDS-BOOTH |
| A6 Sports cleanup (D9, D10) | [#204](https://github.com/wchrisbloch-clefty/mynewshub2/pull/204) | `011ba91` | 152,290 → 152,403 (+0.07%) | sports-a6: middle My Teams list gone + every followed-team story still on page; rail My Teams headlines; betting out of hero/grid/TH but in Latest; text hero on image failure; no grey grid slots; phone score logos 12/12 = iPad; Latest >20; entity stoplist; ONE Energy header on phone; silent Sports SoP claim removed | deploy ✔; visual NEEDS-BOOTH |
| B3 lane rules remainder | [#206](https://github.com/wchrisbloch-clefty/mynewshub2/pull/206) | `3a62136` | 152,403 → 152,830 (+0.28%) | lanes-b3: celebrity names learned from Pop Culture titles rejected on 5 hard-news lanes (≥5 families still leads); recall framing; Pop Culture allows; J1c covers Boys Soccer / Strictly / Charlie Sheen | deploy ✔; visual NEEDS-BOOTH |
| B5 Connections | [#208](https://github.com/wchrisbloch-clefty/mynewshub2/pull/208) | `4cdc39e` | 152,830 → 153,147 (+0.21%) | connections-b5: no Business↔Markets, cups/streaming rejected, Al Leong obit rejected, real bridge forms; module fixture 3/3 bridges 0 traps | deploy ✔; visual NEEDS-BOOTH |
| B6 card grammar (D11) | [#210](https://github.com/wchrisbloch-clefty/mynewshub2/pull/210) | `3bf2871` | 153,147 → 153,173 (+26 B) | cards-b6: no inline Follow/topic/non-opinion byline, ⋯ on every row, ≤2 chip styles (none dashed/filled), 0 Full Story ↗, meta ≥12 px, boxless text hero (Home/Energy/Sports × 1366/390) | deploy ✔; visual NEEDS-BOOTH |
| B7 speed + report truth (D12) | [#212](https://github.com/wchrisbloch-clefty/mynewshub2/pull/212) | `51cd2e2` | 153,173 → 153,544 (+0.24%) | feed-queue-b7: fast Tech sources 205 ms (were ~3.1 s held), category ≈1.6 s, HN via Firebase on cap; report-b7: idle prefetch, contentMs per pick, rails ordered + drops, thumbs expected/rendered/rejected/textByDesign | deploy ✔; device timings NEEDS-DEVICE |
| B8 full sweep + D13 tests | [#214](https://github.com/wchrisbloch-clefty/mynewshub2/pull/214) | `e91ac6a` | 153,544 → 153,627 (+0.05%) | consistency-sweep FULL MATRIX: 40 page states × 390/820/1194/1366/1440 × light+dark = **400/400 cells PASS** (sweep runs 391 → 116 → 9 → 6 → 2 → 0 violations); text-overlap re-tightened to the painted viewport (scrolls 3 screens, `content-visibility` exemption removed) → 0 overlaps; lanes-b3 Title-Case guard | deploy ✔; visual NEEDS-BOOTH |
| C1–C4 | not started (gated on A+B merged, sweep green, context <60%) | | | | |

Cumulative initial JS: **153,627 B** (after B8) (cap 179,617; pre-AQ 189,070). `ls api | wc -l` = 12.

## Browser-suite baseline
Clean main 12d5002: 14 pre-existing failures (alt-governance, contrast, counts-sweep-w1, empty-box, fixed-overlap, hero-ap4, images-ap3, metric-images-t5, my-teams-list-v1d, p5-sports-index, sop-up-front, top-stories-images-s1, type-scale-aq9, type). After A2: 13 (contrast fixed by A1); after every Round-2 unit through B8: the same 13 (A4b's 2 spec-encoding tests updated and re-run individually → PASS); no new failure (J1b fixed a real text-hero contrast bug and a report null it exposed).

## Claims
All acceptance numbers are PASS on MOCKED fixtures (Playwright, real render). Sandbox egress blocks ESPN, image hosts and the production domain → live look is NEEDS-DEVICE / NEEDS-BOOTH.

## Carry-overs
- Energy `.sidebar` fixed-overlap ×9 at 1194/1280/1440 — still open (in the baseline failure set).
- `SHOW_SPORTS_SOP` dead hoist — **deleted in A2**.

## What remains
- **Phase C (C1 Rival Delta, C2 confirmation ladder, C3 since-last-looked, C4 Energy price tiles): NOT STARTED.** B8 is green, but this session already went through one context compaction and the C specs are no longer in working context; under "do not start a unit you cannot finish" the run stops at the Phase B boundary. Start C1 in a fresh session from `main` @ this checkpoint.
- `MobileHome` (behind `PHONE_SECTIONED_HOME = false`) is still in the tree: delete it once CB confirms the unified phone Home on device.
- Energy `.sidebar` fixed-overlap ×9 at 1194/1280/1440 is still in the 13-test pre-existing baseline.

## FINAL CLOSE-OUT (Round 2)
**Merged (one PR each):** J1a #190 · J1b #192 · J1c #194 · J2 #196 · A4a #198 · A4b #200 · A5 #202 · A6 #204 · B3 #206 · B5 #208 · B6 #210 · B7 #212 · B8 #214 (+ a report checkpoint after each).
**Not started:** C1, C2, C3, C4.
**Defects:** D1–D13 all **FIXED** (see the table below). Every acceptance number is PASS on MOCKED fixtures in real Chromium; nothing was verified against live feeds or on a device from here.
**Gates at close:** initial JS 153,627 B gzip-9 (cap 179,617; −18.7% vs pre-AQ 189,070) · `ls api` = 12 · non-browser 85/0 · browser: the same 13 pre-existing failures, none new · check-tokens PASS · no env/secret/SQL/Supabase/Vercel changes.

**NEEDS-CB / NEEDS-DEVICE:**
1. NEEDS-CB: hard-refresh the iPad → `/?debug=1` → Run interaction test → tap Home, wait 5 s → Copy report → paste to the booth (check `importance[].members` = families, `contentMs`, `rails`, thumbs fields).
2. NEEDS-DEVICE: screenshot Home, Energy and Sports on phone + iPad, light + dark (the 400-cell sweep is mocked).
3. NEEDS-DEVICE: real ESPN logos/status for Rockets, UK, Clemson, Braves (ESPN egress-blocked here).
4. NEEDS-DEVICE: live queueMs/contentMs for the HN slow batch + Firebase fallback.
5. NEEDS-CB: confirm the unified phone Home → then delete `MobileHome` + the `PHONE_SECTIONED_HOME` flag.

## Decisions taken under the defaults (flag if wrong)
- **A3: the phone Home now uses the same FeedPage structure as every other page** (Top Stories → Top Headlines → Latest → For Me → Also Moving → Trending → Connections); the sectioned `MobileHome` is behind `PHONE_SECTIONED_HOME = false` in `src/App.jsx` (one-line rollback). This removes the per-category sections from phone Home. Done for "one structure on every device"; CB to confirm on the phone.
- A3: the Source Directory box is removed on Energy **and** AI & Tech (same component); no "Sources N/M live" line was added because U2.6 retired that label as a loading artefact — the rail shows "Sources · N unavailable" only when a source is down.
- A2: `text-overlap.test` now ignores content inside an off-screen `content-visibility:auto` ancestor (unpainted placeholder layout; verified no overlap once scrolled on-screen).

## NEEDS-CB
- After each merge: hard-refresh iPad → `/?debug=1` → Run interaction test → tap Home, wait 5 s → Copy report → paste to booth. Screenshot Home, Energy, Sports on iPad and phone (light + dark).

## Round 2 close-out list (Dec 13 defects)
| defect | status | evidence |
|---|---|---|
| D1 outlet families | **FIXED** (J1a #190) | `outlet-family-j1a` PASS (MOCKED); live counts NEEDS-BOOTH. Trending's use of families lands with J2. League tag from the item (vs the outlet name) is B6. |
| D2 importance breadth / hero | **FIXED** (J1b #192) | root cause: members grouped by exact title, not cluster → every row `outlets:1, breadth:11`. `hero-breadth-j1b` PASS (MOCKED); live NEEDS-BOOTH. Kashkari merge done in J1c. |
| D3 sports on General | **FIXED** (J1c #194) | content-based `laneVerdict` (lanes/index.js) on hero + Top Stories + Top Headlines; exceptions ★ My Team breaking or ≥8 families ≤2 h. `judgement-j1c` PASS (MOCKED); live NEEDS-BOOTH. Known limit: all-Title-Case two-player headlines may still merge (B8 fixture). |
| D4 phone vs iPad hero | **FIXED / diagnosed** (J1b #192) | one composer since A3; same data → same hero at 1366/820/390 (Playwright). Booth split = two loads 6 min apart + D1 inflation (soccer league feeds as 6 outlets). |
| D5 Energy Top Headlines / Trending used-set | **FIXED** (J2 #196) | root causes: TH needed ≥2 outlets (Energy is single-outlet trade press) → `fillTo:3` on category lanes; Trending exclusion keyed `storyKey(string)` = '' → never fired; now `layout.used`. `energy-j2` 20/20 PASS (MOCKED) |
| D6 Trending junk | **FIXED** (J2 #196) | `trending-j2` PASS (MOCKED); live signals NEEDS-DEVICE (egress-blocked) |
| D7 space | **FIXED** (A4a #198, A4b #200, A5 #202) | rows 66/85 px ≤88; rail rows ≤61; ≥6 main + ≥6 rail rows above y=892 (Home/Energy/Sports); page header 44; hero ≤261; headerHeight 74/120/79 ≤124 (MOCKED) |
| D8 chrome order, phone header clipping, th-pill 44 | **FIXED** (A5 #202) | `chrome-a5` PASS (MOCKED): one order, same strip offset Home/Sports, status chips, theme in Account, phone 390/375 no clipping, th-pill + ⋯ ≥44; live ESPN status fields NEEDS-DEVICE |
| D9 Sports cleanup | **FIXED** (J1c #194 + A6 #204) | `sports-a6` PASS (MOCKED); real ESPN logos for Rockets/UK/Clemson/Braves NEEDS-DEVICE |
| D10 phone logos, Energy double structure, hero clamp | **FIXED** (J2 #196 + A6 #204) | PHONE_NO_LOGO gate removed (phone 12/12 = iPad, injected logos); Energy: ONE header at the top on phone (the in-feed copy read as a second page — code-level cause, screenshot not reproducible here); hero clamp ellipsis |
| D11 card grammar | **FIXED** (A4a #198 + B6 #210) | `cards-b6` PASS (MOCKED): ⋯ overflow, byline only on opinion, ≤2 chip styles, plain X Pulse, no clipped why-chip, 12 px meta, boxless text hero; CNN dateless rows show no dangling separator (date can't be invented — NEEDS-DEVICE) |
| D12 queue speed | **FIXED** (B7 #212) | root cause: one batch waits for its slowest URL (hnrss 3.1 s held all Tech); slow host now in its own 1.5 s-capped parallel batch + Firebase fallback; More content = lazy chunk on tap → idle prefetch + contentMs; thumbs 7 vs 6 = text-by-design rows counted. MOCKED PASS; device queueMs/contentMs NEEDS-DEVICE |
| D13 tests (re-tighten text-overlap, new assertions) | **FIXED** (B8 #214) | text-overlap: `content-visibility` exemption replaced by in-viewport filtering over the first 3 scrolled screens; 80 hits found, all `.cat-chip-label` × cards passing UNDER the sticky opaque `.cat-chip-row` (occlusion by design) → added to ALLOW with the reason; 0 real collisions. consistency-sweep: 400 cells (surfaces, no rail modules in main, TH present, no duplicate stories, density, strip placement, card grammar, ≤2 chip styles, ≥12 px text, meta contrast, section names never as sources, Home junk/sports) — fixes it forced: `--fs-label` 12 px, Trending count removed, outlet family on Sports hero/grid source, Sports lead not repeated in the feed, Briefing "From …" (no article count), skeleton rows tagged, coarse-pointer 44 px hit areas on 16 small controls, Title-Case celeb-name guard. MOCKED PASS |

Units not started: C1–C4.

NEEDS-CB / NEEDS-DEVICE: after the J1a deploy, the booth report's `importance[].members` and Top Headlines "N sources" should show families (no "ESPN NFL · 7 sources", no Reuters twice). Keep the unified phone Home (CB decision Dec 13).

## SoP refactor
The last silent State-of-Play claim (Sports main view) was removed in A6 (#204); `docs/sop-dedupe-refactor-plan.md` is marked fully DONE in B8 (the Sports hoist debt was deleted in A2, the silent claim in A6).

## Round 3 — live-data fixes (R1–R6), Phase C, clean-up (K1–K3)
Base `main` @ `00f2b93` (booth: B8 live, 0 runtime errors / 6 h). Booth live report Dec 20 19:27Z showed six places where mocks passed and live data did not; each is reproduced as a failing fixture first, then fixed. The report checkpoint now rides inside each unit's PR; the squash SHA is filled in by the next unit.

| unit | PR | squash SHA | bundle gz9 | acceptance |
|---|---|---|---|---|
| R1 cross-lane false merge | [#217](https://github.com/wchrisbloch-clefty/mynewshub2/pull/217) | `9a587c3` | 153,627 → 154,102 (+0.31%) | cluster-lanes-r1: Senate spy/defense cluster = CBS News + Breitbart only (was 7 sources incl. The Athletic, On3, 247Sports, ESPN CFB/CBB, Techmeme); `clusterLaneMix` 0 (was 1); college-sports-bill cluster still forms (4 families); importance outlets 2 (was 6); identical cross-lane headline still merges |
| R2a+b agreement + topic spread | [#218](https://github.com/wchrisbloch-clefty/mynewshub2/pull/218) | `01830be` | 154,102 → 154,689 (+0.38%) | top-stories-r2: on the live-ranked pool (six Capitol Hill rows above the 5-family Hezbollah story) Hezbollah is now in Top Stories; ≤2 of 6 from `us-congress`; an agreement story that still cannot fit is listed in `importanceOmitted[]` with its reason |
| R2c same-event merge | [#219](https://github.com/wchrisbloch-clefty/mynewshub2/pull/219) | (next unit) | 154,689 → 155,425 (+0.48%) | same-event-r2c: chip bills + Kennedy-Lutnick + Scott-Lutnick → ONE story, combined breadth (6 members); defense bill, college sports bill, Sanders stay separate; two Trump stories stay separate |

**R1 root cause.** Clustering rule 2+3 merges two titles with the same event verb (`pass`) and ≥2 shared content tokens. "Senate" + "bill" satisfied it for every Senate bill story that day, and there was no lane guard: the college-sports-bill cluster from sports outlets fused with CBS's defense-bill story. Importance's purity check treats `general` as a wildcard, so all of them counted as breadth. Fix: (1) institutional words (Senate, House, bill, vote, committee, …) don't count as distinctive; a shared "bill"/"act" counts only beside a distinctive shared token ("energy … bill"); (2) across lane groups (sports / culture / hard news) only a strong title match (bigram ≥0.28) merges; (3) importance breadth skips other-lane members without a strong title match. New report field `clusterLaneMix`. Member titles in the fixture are reconstructed (the report carries only the rep title + sources). MOCKED PASS; live NEEDS-BOOTH.

**R2a+b.** Not reproducible from titles alone: with identical member titles the Hezbollah cluster scores 55 and passes the lane rule, so the live omission was RANKING — six Capitol Hill rows (likely lifted by hub/market points on the Nvidia angle) filled every slot, and nothing protected a story that ≥4 outlet families agree on or capped one beat. The fixture therefore pins the live ranking order and tests the rules. Fix in `rankHomeTop`: (b) a topic key (`us-congress` for Senate/House/"Sen."/lawmakers headlines; others null) capped at 2 per Top Stories, seeded with the hero; (a) a story with ≥4 families ≤2 h displaces the weakest non-agreement row (bypassing the publisher/entity caps) unless the topic cap is held by other agreement stories — then it goes to `importanceOmitted[]` with a reason; lane-rule rejections of agreement stories are reported there too (`lane:<reason>`). With the cap honoured in the overflow fill, Top Stories can run short rather than wrong. Lake Ontario + Sanders titles are reconstructed. R2c (same-event merge) is its own PR — split along the a/b/c convention because all three parts together were +0.86% (over the +0.8% gate). MOCKED PASS; live NEEDS-BOOTH.

**R2c.** `mergeSameEvent` (Top Stories pool, ≤6 h): two candidates are one event when they share a specific named entity (≥5 letters, not a name that heads many unrelated stories — Trump, Biden, …) AND share the topic key or another distinctive title word; union-find chains Nvidia ↔ Lutnick. The highest-importance angle leads, re-scored with the combined members; the other angles leave Top Stories (they stay in Latest). Deviation from the spec wording: a shared topic key stands in for the second distinctive token — the three live titles share only one name pairwise. Negative tests: three unrelated Senate stories, two Trump stories. MOCKED PASS; live NEEDS-BOOTH.

**Booth add-on (Dec 20 ~13:40 CT).** R7–R13 inserted after R6, before C1. F1–F4 queued until CB says "go". R2(a) correction: Hezbollah WAS on Home (Top Headlines rail) — the defect is Top Stories / Top Headlines disagreeing. R2a+b's agreement rule covers ≥4 families inside 2 h; the stricter "in Top Headlines with ≥4 families ⇒ eligible for Top Stories" (no age window) lands in R9 with the freshness floor.
