# Fresh-session plan (AU): SoP dead-code / dedupe refactor + remaining U5 + Sports follow-up

## STATUS — FULLY DONE (AV.1 X3c + AV.2 A2/A6/B8)

AV.2 closed the remaining debt: the `SHOW_SPORTS_SOP` dead hoist + `sopTopList`/`sopHasRows`/`sopRailItems` were deleted in A2, and the last silent State-of-Play claim on the Sports main view was removed in A6. Nothing below is outstanding; the `StateOfPlayPage` ("All top stories") and entity/Finance hubs remain as separate views by design.

## History — DONE in Batch AV.1 X3c (PR to main)

The main SoP dead-code / dedupe refactor (§1) is **done**, done as the X3a→X3c arc:
- **X3a** extracted the dedupe cascade into the pure `composePage()` / `composeUsedSet()` (characterization, no visual change) and surfaced the silent-claim size as `__dbg.sop.claimedCount`.
- **X3b** layered the new placement rules (Breaking wins, General sports gate, banner removed).
- **X3c** DELETED the FeedPage SoP selection — `selectStateOfPlay`/`filterSopByCategory` import, `topClaim`, `sopSourceItems`, `liveSopTop`, `sopTopItems`, `sopShownKeys`, the coverage-gap fetch (`gapItems`), `sopCollapsed`/`toggleSop`, the `SHOW_CATEGORY_SOP` flag, and the three gated render sites (`.sidebar-sop`, `.sop-hoist`, `.sop-mobile`) plus the SoP props to Sidebar/FeedPage. The ≤5 clusters SoP used to silently withhold now flow into the feed (Latest). `sop-removal-u4b` updated to assert `sopNodes===0` and that no silent claim remains (`__dbg.sop = {removed:true}`). Initial JS went **down** (151,935 → 151,231 B gzip-9).

**Still remaining (debt, NOT in X3c):**
- `src/modules/sports/SportsPage.jsx`: the `SHOW_SPORTS_SOP`-gated `.sports-sop-hoist` dead block + its `sopTopList`/`sopHasRows`/`sopRailItems`. (The Sports rail is X1's Moves→Trending→Connections→My Teams; this hoist is already gated off.)
- The full "All top stories" page (`StateOfPlayPage`, the `stateofplay` tab) and the entity/team + Finance StateOfPlay hubs are **kept** as separate views (unaffected, per the batch note).

---


Context: Batch AT shipped U1–U4 + U5.4. Rendering of State of Play is gated OFF everywhere
(`SHOW_CATEGORY_SOP` in `src/App.jsx`, `SHOW_SPORTS_SOP` in `src/modules/sports/SportsPage.jsx`),
but the SoP **selection** still runs and still feeds the dedupe machinery — intentionally, to keep the
dedupe output unchanged this session. This document is the plan to finish the job.

---

## 1. SoP dead-code / dedupe refactor (the main PR — do this alone, with care)

**Goal:** delete the now-dead SoP selection from the initial chunk and rewire dedupe off it, reclaiming
the ~1.7% the U-series added, WITHOUT changing the deduped feed/Houston/Connections output.

**What is dead now (rendering gated off):**
- `src/App.jsx`: `sopTopItems`, `sopShownKeys` (`const sopShownKeys = useMemo(... sopTopItems.map(storyKey))`),
  `gapItems`, the `SHOW_CATEGORY_SOP`-gated blocks (sidebar `.sidebar-sop`, `.sop-hoist`, `.sop-mobile`).
- `src/modules/sports/SportsPage.jsx`: `selectStateOfPlay` import + `sopTopList`/`sopHasRows`/`sopRailItems`,
  the `SHOW_SPORTS_SOP`-gated `.sports-sop-hoist`.
- `src/modules/state-of-play`: `selectStateOfPlay` (pure) — eager-imported today; the `StateOfPlay`
  component is already `lazy()` so it's not in the initial chunk.

**The risky coupling (why this is isolated):** `sopShownKeys` is consumed by THREE dedupe sites in
`src/App.jsx` — `houstonItems`, `dedupedFeed`, and the Connections rail used-set (`claimConnections`).
Removing the SoP selection means those must stop excluding `sopShownKeys`. Since SoP no longer renders,
its keys were never actually placed on the page, so excluding them was a no-op — BUT confirm that per
fixture before/after.

**Procedure:**
1. Before: capture `window.__dbg.sop` (`{selected, shownKeys, leakedIntoFeed}`) and the deduped-feed
   keys on the Energy/Business/Home fixtures (`test/visual/sop-removal-u4b.test.mjs` already exposes these).
2. Remove `sopShownKeys` from the three dedupe dependency lists + filter predicates. Delete
   `sopTopItems`/`sopShownKeys`/`gapItems`/`selectStateOfPlay` import and the gated render blocks.
   In SportsPage delete `selectStateOfPlay`/`sopTopList`/`sopHasRows`/`sopRailItems` + the gated hoist.
   Keep the `stateofplay` full-page tab (`handleTabChange('stateofplay')`) working — decide whether it
   stays (it's a separate view) or is also retired; if retired, remove its nav entry too.
3. After: re-run the before/after capture. **Assert the deduped-feed key SET is identical** (and Houston
   + Connections). Keep `sop-removal-u4b.test.mjs` green by updating it to assert the feed set is
   unchanged rather than reading `__dbg.sop` (which will be gone).
4. Also retire the old chip implementations the U6 note mentions, if any remain dead after T2's
   shared `ChipRow` (grep for `.pc-subtab`, `sport-index` grid remnants, legacy chip CSS).
5. Report the bytes reclaimed (measure before/after with the scratchpad `measure.mjs`) — target: bring
   the U-series delta back under +1%.

**Gate:** same as AT — pure suites 0 failures, `empty-box`/`conformance`/`text-overlap` pass,
bundle within budget (this PR should be strongly negative), `check:tokens` green, `api`=12, no
env/secret changes. After merge: deploy READY + no new runtime error group.

---

## 2. Remaining U5 report fixes

- **U5.1 imagesRendered** — the metric is correct on production (images load). The sandbox has no
  loadable hero image: `test/visual/realfix.mjs` does NOT actually route `img.example.com` (the
  comment is stale), and default mode shares one `IMG` so `repeatedImageUrls` stock-strips it; distinct
  mode makes the hero image-less by design. Fix: add a real `page.route('**img.example.com**' → SVG)`
  and a fixture option that gives the general hero + 3 thumbnails UNIQUE loadable images, then a test
  asserting `imagesRendered` equals the `document.querySelectorAll` count (`leadHasImg:true`,
  `compactRendered>0`). Show it failing on current main first.
- **U5.2 enrichment priority** — the 24-attempt og:image budget must go Home Top Stories + Breaking →
  active category's Top Stories → rest, never >8 to one category (Finance was taking the whole budget).
  Server-side (the enrichment order in the feed/enrich path). Report `_total` + per-category attempts.
- **U5.3 more-menu latency** — Trending/Radar picks were ~1,170 ms. Profile (Playwright trace, 4× CPU
  throttle), report cause (file+line — likely lazy-chunk mount + signal fetches). Fix: render the shell
  + skeletons ≤150 ms, data fills after. Interaction test measures "shell visible" vs "first content"
  separately. **Real iPad number is NEEDS-DEVICE**; the 4× sandbox shell≤150ms is provable.
- **U5.5 Watcher Guru** — it's a `news.google.com/rss/search?q=watcherguru` feed that returns empty.
  A static host-retire would kill ALL Google-News searches, so this needs a *dynamic* rule: retire a
  SOURCE (not host) after 3 empty results in a session, like the 429 backoff. Needs session-level
  empty-tracking (client feed-health state). Or replace Watcher Guru with a real parsing feed if one exists.
- **U5.6 cluster-count verify** — confirm the `candidates.clusters` 1,905→412 drop (T1 dedupe + cluster
  windows) drops no REAL stories: a fixture test asserting every input story is represented by some
  cluster after dedupe. Show before/after counts.

## 3. Sports follow-up (U4d deferred — needs real data)

- The 270px "Local Teams" box (`LocalTeamsPanel`, `src/modules/local-teams`) renders BEFORE the hero
  today and is `null` without followed teams. Move it to AFTER Top Stories (between the Top Stories
  block ~`SportsPage.jsx:546` and the feed list ~`:548`) and give it a compact ≤3-row "My teams" mode.
  Order target: header → scores → league → Following → Top Stories → My teams → list. Verify with a
  fixture that HAS followed teams (fixtures currently set none).
- Hero stock-image ≥400×225 guard — needs the image's natural dimensions at runtime (SourceImage
  currently guards only unusable/generic-card URLs, not small dimensions).

## Flags to flip / files to touch

- `src/App.jsx`: `const SHOW_CATEGORY_SOP = false;` (gate → delete the gated code + the selection).
- `src/modules/sports/SportsPage.jsx`: `const SHOW_SPORTS_SOP = false;` (same).
- `test/visual/sop-removal-u4b.test.mjs`: update once the selection is deleted (assert feed-set unchanged).
- `test/visual/realfix.mjs`: add the `img.example.com` route + a loadable-hero option (for U5.1).
