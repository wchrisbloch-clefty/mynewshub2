# Card anatomy (AI5.2)

One card anatomy across every surface — hero, standard row, compact row, developing row, cluster card.
Same slots, same order, same paddings, same baseline grid (4px), same truncation. This is CB's explicit
ask: consistency through pages so News, Business, Energy, AI & Tech and Sports read as one product with
five accents.

## Slot order (top → bottom)

```
┌─────────────────────────────────────────────┐
│ [category kicker]            ← --cat-<cat>-text, uppercase, optional
│ [headline]                   ← --font-serif, 2-line clamp
│ [dek]                        ← optional, 2-line clamp, word-boundary trim (AI4.4)
│ [meta line]                  ← publisher badge · time · trust chip
│ [signal bar]                 ← coverage pips + freshness dot (AI5.4)
└─────────────────────────────────────────────┘
```

| slot | token / rule | notes |
|---|---|---|
| category kicker | `--cat-<cat>-text` | eyebrow only; absent on single-category pages |
| headline | `--font-serif`, `--fs-lead`/`--fs-hero` (hero) or `--fs-body` (row) | **2 lines max**, never clipped mid-crop (AI1.8) |
| dek | `--fs-meta`, `--text2` | optional; trimmed at a word boundary, never mid-word |
| meta line | publisher initials badge · `relTime()` · trust tier chip | one row, `--fs-meta`, `--text3` |
| signal bar | `<CoveragePips outlets ageMin>` | up to 5 pips (`--signal-coverage`), alt-only never fills a pip; still freshness dot fades `--signal → --signal-dim` over 90 min |

## Spacing / radius / motion

- Baseline grid: 4px. Card padding: `--s4` (hero `16-18px`), rows `9-10px` vertical.
- Radius: one token per shape (`--radius-md` thumbs, `--radius-full` chips).
- Motion: ≤3 durations, ease-out, 120–200ms; no layout-shifting animation; the freshness dot is STILL
  (no animation, no polling — colour is computed once at render from item age).
- Red is reserved for Breaking. Pips/freshness use `--signal*`, never red.

## Image rule (GLOBAL RULE A)

Phone (≤640): images only in the slots the existing image-slot rule already allows (hero + the few
thumbnail slots); every other row is **text-only** with the publisher badge + meta — NO fallback tile,
placeholder or pattern in a text-only slot. A designed fallback (category tint + publisher mark, AI5.5)
applies ONLY to a slot already allowed to show an image whose image is missing. Coverage stack,
Developing rail, market strip, scoreboard, Radar and the Voices board are text-only on phone.

## Conformance

`test/visual/conformance.test.mjs` enforces the canonical chip / tile / button / band styling across
every page (0 violations). A stricter slot-ORDER conformance test (asserting each card renders the slots
above in order) is a follow-up — tracked in the batch-AK report; the shared `CoveragePips` component and
the `--signal*` tokens land the signal-bar slot now.
