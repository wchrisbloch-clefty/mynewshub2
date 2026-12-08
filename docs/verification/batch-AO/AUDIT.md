# Batch AO · AO4 — AI5 audit (dark mode / motion / 2-col / empty states)

Grep-first: AI5 tokens, anatomy doc, coverage pips + freshness dot, image-fallback tiles,
2-column iPad/desktop rails, hero reflow (AL7) and category-accent page headers are already
shipped. This PR runs the audits, fixes what they found, and standardises the empty state.

## Screenshots
`docs/verification/batch-AO/<page>-<width>-<theme>.png` — 8 pages × {390 phone, 1194 iPad
landscape} × {light, dark} = 32 images. 820 and 1440 are covered programmatically by the
contrast / empty-box / >96px-gap / text-overlap gates (all green at every breakpoint). Pages:
Home/News, Business, Energy, AI & Tech, Sports, Briefing, Trending, Radar. **0 console errors
during capture at every page/width/theme.**

## Defects found & fixed
1. **Hero clip from the new dek (AI4.4 × AL7).** On a long headline the one-line dek pushed the
   title past the hero overlay and clipped the last line (see the first capture of home-1194-dark).
   **Fixed:** the dek now renders ONLY when the headline is ≤85 chars; a long headline keeps the
   whole title (AL7). Re-captured — the full "Supply-Chain Snarls…Gulf" headline now shows.

## Audit results (AI5.7–5.10)
- **5.7 Dark mode — PASS.** Elevated surface tokens, pearl text (not pure #fff on #000), category
  accents re-tuned; the contrast gate scans **7,886 text leaves, 0 failures** across light + dark.
  Images already carry the dark dim token. No pure-white-on-pure-black found in the captures.
- **5.8 Motion — PASS (already tokenised).** Durations are `--dur-fast` / `--dur-base` (2 values,
  under the "max 3" rule), ease-out; no layout-shifting or auto-playing animation; skeletons are
  static. Touch targets ≥44px (touch-mode gate green).
- **5.9 2-column iPad/desktop — PASS (shipped).** Content + right rail (State of Play, Trending,
  prediction markets); rail collapses under content on phone; no horizontal page scroll in any
  capture.
- **5.10 Empty states — BUILT.** ONE consistent empty state everywhere: a single-stroke line-art
  glyph (currentColor, 1.6px, no image file / dependency) over the message, with the calm voice —
  the feed-empty message now reads "Nothing new in the last 2 hours." (not "No results") when the
  category has loaded but has nothing fresh. No section renders as an empty bordered box
  (empty-box gate green) and no vertical gap > 96px (gate green).

## Not changed
Wordmark + favicon unchanged (AI5.10 — needs CB approval to change). Number/time formats already
consistent ("17m", "2h", "Dec 1").

## Gates
check:tokens PASS · conformance ALL CONFORMANT · contrast 0/7886 · image-slots 0 · empty-box PASS
(incl. >96px) · text-overlap 0 · raw hex outside tokens.css = 0 for touched files · font-network
gate green (no new host) · 0 console errors.
