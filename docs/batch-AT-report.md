# Batch AT — completion report (U1 → U6)

_Generated at the end of the AT session. All work is merged to `main` and live in production._

## Bundle (U6)

| Metric | Value |
|---|---|
| Current initial JS (gzip-9, sum of every initial chunk) | **146,733 B** |
| Pre-AQ baseline | 189,070 B |
| **Cumulative vs pre-AQ** | **−22.4% (42,334 B below)** — requirement was ≥5% below (≥9,454 B) |
| Pre-U1 baseline (post-T6) | 144,258 B |
| **U-series delta (U1→U5.4)** | **+2,475 B (+1.72%)** over the pre-U1 baseline |

The U-series delta (+1.72%) exceeds U6's 1% soft-trigger. The reclaim it points to
(State-of-Play + old-chip dead code) is the **deferred fresh-session refactor**
(see `sop-dedupe-refactor-plan.md`). Because the cumulative is still −22.4% below
pre-AQ, there is ample headroom; no forced trim was taken this session.

**Per-PR budget:** every U PR landed ≤+0.8% except U1 (granted +1.3% exception; shipped +1.16%).
U4c1 +0.199% · U4c2 +0.109% · U4c3 +0.337% · U2-polish / U3 / U4a / U4b-lite / U4d / U5.4 ≈ 0 or negative.

## Merged PRs

**Batch AS**

| Unit | PR | SHA |
|---|---|---|
| T1 Home reorg | #126 | `5b2e998` |
| T2 shared chip row | #127 | `d0cf1c4` |
| T3·1 Sports badge/crash | #128 | `559c4e8` |
| T4 Bleacher Report feed | #129 | `26e4576` |
| T5 live-report fixes | #130 | `caad18e` |
| T3·2 league short labels | #131 | `5156ed2` |
| T6 bundle diet (CSS→file) | #132 | `21e270d` |

**Batch AT**

| Unit | PR | SHA | What |
|---|---|---|---|
| U1 | #133 | `b269d4d` | importance scorer + Home Top Stories order (core) |
| U2-fixes | #134 | `93534bc` | Breaking colour, Sources "N unavailable", empty rail boxes |
| U2-polish | #135 | `9d0abbb` | neutral GAS/OIL, followed-teams-first scores, drop CI tiles |
| U3 | #136 | `33fa9a9` | Trending chips → tidy rows (context line, one border, ≤6) |
| U4a | #137 | `1db340d` | chip row one-line + sticky offset from measured header |
| U4c1 | #138 | `48e78cb` | surface importance on Home Top Stories + why-it-matters chip |
| U4c2 | #139 | `391967a` | category Top Stories importance ranking |
| U4c3 | #140 | `f3639d9` | shared quote cache → +15 market boost + market-move banner |
| U4b-lite | #141 | `0ecf0ba` | stop rendering SoP on category pages (rail = Developing→Trending→Connections) |
| U4d | #142 | `2688e95` | Sports layout: one-line league row, ≤96px rows, no SoP |
| U5.4 | #143 | `0653c7a` | cap /api/feed batch per-feed timeout at 3s |

## The 8 AT "did not hold" items — all fixed, each with a proving number

1. Breaking strip text was link-blue — `.brk-strip-title` used undefined `--text1` → `--text` (U2-fixes).
2. Sources "0/25 live" → "N unavailable", shown only when ≥1 down (U2-fixes).
3. Empty rail boxes (Prediction Markets / Sources) render nothing when empty (U2-fixes).
4. GAS/OIL ticker now neutral (`--text2`); equity indices/crypto keep red/green — runtime-verified (U2-polish).
5. Home scores bar: followed teams first (comparator proven) (U2-polish).
6. "CI"-style initials fallback tiles removed; plain token field (DOM-verified marks=0) (U2-polish).
7. Chip row one line, never wraps (Energy's 10 chips scroll) (U4a).
8. Sticky chip-row offset follows the measured header (gap 0px at 1366/1280/1101/820) (U4a).

## Gate discipline

Every PR passed before merge: non-browser suites 0 failures (57→59 pure as tests were added);
browser suites `empty-box` / `conformance` / `text-overlap` plus each unit's dedicated acceptance
probe; `ls api | wc -l` = **12** throughout; `check:tokens` green; per-PR bundle within budget;
no env/secret/SQL/Supabase/Vercel changes. After each merge: deploy reached READY and the Vercel
runtime logs showed **no new error group** (only the chronic dead/blocked-feed 404/406/429s).

## Device matrix

UI changes proven via Playwright at **390×844, 820×1180, 1194×834, 1366×892, 1440×900, light + dark**.
`conformance` runs the full matrix; U3 / U4a / U4c / U4d / U4b-lite carry dedicated acceptance probes.

## Verification limits

- **NEEDS-BOOTH:** the post-merge live 3-URL POST to `/api/feed` — the sandbox cannot reach
  `mynewshub2.vercel.app`. Verified instead via Vercel runtime logs: all deploys READY, `/api/feed`
  serving 200 with results, no new error group.
- **NEEDS-DEVICE:** the real-iPad more-menu latency number (U5.3) — per the spec, only the
  4×-CPU-throttle sandbox shell≤150ms is machine-provable here.

## What remains (fresh session — "AU")

See `sop-dedupe-refactor-plan.md` for the SoP dead-code/dedupe refactor, the five remaining U5
report items, and the Sports follow-up (Local Teams → compact "My teams" + hero ≥400×225 guard).
