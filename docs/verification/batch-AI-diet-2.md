# batch-AI-diet-2 — dead-CSS removal (bundle reclaim for ADD-7/ADD-8)

**Goal.** Free initial-chunk headroom for the remaining ADD-7/ADD-8 feature work. Before this diet
the initial JS gzip sat at **182,959 B = +0.795 % vs main** — 9 B under the +0.8 % cap, with no room
for ADD-7.4/7.9/7.10 or ADD-8's Houston lists.

**What was removed.** 247 CSS classes defined in `App.jsx` `GLOBAL_CSS` that are *applied to no
element anywhere* — leftovers of removed/refactored features (the old `hero-*` carousel from Z0, the
pre-consolidation `today-*`/`trending-*` top-stories widgets, `onboarding-*`, `bloom-strip-*`,
`weather-city-*`, `rn-*` right-now rail, `breaking-ticker/bar`, `follow-*`, etc.). Their style rules
can never match, so removing them cannot change any rendered pixel.

## Safety method (per the agreed rules)

1. **Detector** (`exact-token scan over the whole corpus`): a class is "dead" only if its exact token
   appears in NONE of the 128 source files (`src/**` jsx/js/mjs/css), `index.html`, or `public/` — and
   does NOT start with any dynamically-built class prefix.
2. **Dynamic-prefix protection.** 46 prefixes that are built at runtime (template strings /
   concatenation / `classList`) were detected and any class starting with one is treated as LIVE.
   Prefixes found:
   analyze-mode-btn analyze-type-tab ba-btn brk- cat- chat-prov- chat-tier- cp-briefing-src cp-chev cp-vs-
   fin-period-btn fin-period-pill fin-wl-row gap- mh-breaking-n mh-lead mh-topstories mobile-ticker-toggle
   sb-across sd-toggle sect-skel-row snap-feed sop-list sop-strip src-pill ss-tk- t- t1- team-card
   toh-card-lead tp- ttp-chip ttp-chip-star voices-strip vr-conf- (+ generic interpolation fragments)

   25 classes were protected this way (e.g. `tier-verified`, `tier-reported`, `cat-trending-*`,
   `team-pill-*`, `sources-cat-emoji`) and NOT removed, even though some may also be unused.
3. **Comment hardening.** The remover blanks `/* … */` for analysis (index-aligned) so a comment's
   brace or a class name mentioned in a comment can never break the parser or trigger a false removal.
   Rules are dropped only per comma-separated selector-part; a part with no dead class is always kept.
4. **Runtime classList audit** (content-invariant proof). Loaded all 10 pages × 4 widths (390/820/
   1194/1440) × 2 themes = 80 visits, opening Customize and the article sheet and scrolling to force
   lazy mounts, collecting every class on every rendered element: **0 of the 247 dead classes appear
   on any element.** A class on no element cannot be styled, so removal is provably inert.
5. **Pixel gate** (ImageMagick AE, deterministic harness: frozen Date/Math.random, stubbed images,
   hidden ?debug overlay, animations off). Static-chrome cells: **0 pixel differences** before↔after.
   The only cells that ever flagged were the content-churning feed pages (Home/Customize/article),
   which are self-unstable on an unchanged build (proven) — their diffs sit entirely in the
   feed-list region (e.g. Home phone diff confined to y≥549), never the chrome.

## Gates (final build, batches 1–3 applied)

- `check:tokens` — PASS
- conformance — 1156 chip/tile/button elems, **0 violations**
- contrast — 7250 text leaves, **0 failures**
- JS units — article-text 45, fc-budget 15, cluster-v2, titles, ai1-ranking, wholeword — all PASS
- classList audit — **0/247** dead classes rendered

## Bundle

| state | initial JS gzip | vs main |
|---|---|---|
| before diet (post ADD-9) | 182,959 B | +0.795 % |
| after diet (batches 1–3) | 175,913 B | **−3.087 %** |

**Reclaimed ≈ 7,046 B gzip** (GLOBAL_CSS raw: 234,569 → 193,608 chars, −40,961). Headroom under the
+0.8 % cap is now 7,055 B. Limit kept at +0.8 %.

## Removed classes

### Batch 1 (195)
active-src active-team-notice bloom-strip bloom-strip-date bloom-strip-item bloom-strip-src 
bloom-strip-title breaking-bar breaking-close breaking-item breaking-label breaking-sep 
breaking-ticker breaking-ticker-inner ed-section-head ed-section-kicker ed-section-label en-subtab 
feed-below follow-card follow-card-emoji follow-card-empty follow-card-head follow-card-headline 
follow-card-kind follow-card-meta follow-card-name follow-card-ticker follow-chip-x follow-edit 
follow-head follow-row follow-source-chip follow-strip follow-title following-chip-team 
following-empty following-label following-row gn-card-img-ph gn-lead gn-lead-meta gn-lead-solo 
gn-lead-source gn-lead-title gn-sources gn-sources-label gs-clear gs-collapse-btn hero-arrow 
hero-band hero-band-badge hero-band-desc hero-band-img hero-band-lead hero-band-side-item 
hero-band-side-label hero-band-side-thumb hero-band-side-title hero-band-text-overlay 
hero-band-title hero-dot hero-dots hero-lead hero-lead-badge hero-lead-desc hero-lead-img 
hero-lead-meta hero-lead-source hero-lead-text hero-lead-title hero-next hero-prev hero-row 
hero-side hero-side-body hero-side-item hero-side-label hero-side-meta hero-side-thumb 
hero-side-title home-hero-row home-hero-side last-updated-dot mobile-logo mobile-strip-chg 
mobile-strip-city mobile-strip-div mobile-strip-item mobile-strip-sym mobile-strip-temp 
my-team-card my-team-card-body my-team-img my-team-src my-team-title my-teams-edit my-teams-head 
my-teams-module my-teams-scroll my-teams-title onboarding-body onboarding-card onboarding-dismiss 
onboarding-tip onboarding-tips onboarding-title onboarding-x ph rec-body rec-row rec-section 
rec-section-sub rec-src rec-thumb rec-title right-now-band rn-divider rn-empty rn-fresh rn-item 
rn-item-kind rn-item-text rn-item-val rn-items rn-label rn-live rn-live-dot rn-pulse rn-stale 
rn-static rn-strip rn-updated rnw-feels saved-empty social-cat-block social-cat-head 
social-cat-plat social-cat-plat-head social-page-grid social-page-header social-page-sub 
social-page-title ss-breaking-head ss-flag-breaking ss-pulse swipe-hint ticker-item ticker-row 
today-ai-btn today-block today-block-count today-block-head today-block-label today-bloom-row 
today-grid today-item today-item-body today-item-src today-item-title today-item-wrap today-main 
today-section today-section-accent today-section-cat today-section-head today-section-label 
today-see-all today-summary today-thumb today-thumb-ph trending-bar trending-bar-label 
trending-card trending-card-badge trending-card-meta trending-card-num trending-card-src 
trending-card-title trending-inline trending-inline-head trending-inline-title trending-row 
trending-section-mobile weather-city-body weather-city-desc weather-city-emoji weather-city-name 
weather-city-row weather-city-temp weather-city-wind weather-widget weather-widget-head whisper-bar 
whisper-inner

### Batch 2 + 3 (52)
briefing-body briefing-date briefing-err briefing-head briefing-icon briefing-inline-refresh 
briefing-left briefing-loading briefing-overview briefing-refresh briefing-sb-gen briefing-title 
fin-chart-frame fin-indices fin-row fin-status-dot gf-meta-cat health-dot houston-img-ph 
houston-label houston-sub kw-chips nav-btn pill-bar-inner pill-body pill-chg pill-icon pill-label 
pill-sub pill-value pill-wx pm-tag sd-icon sidebar-briefing-wrap sport-tab-emoji src-count src-name 
src-row toh-cat toh-compact-cat trend-cat-badge voice-select web-result-meta wx-pill fc-alert-badge 
fc-dot fc-mobile-more-btn fc-more fc-more-lbl fc-more-src fc-thumb-ph fc-title-breaking
