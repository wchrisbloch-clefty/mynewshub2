# batch-AI-local-sources — ADD-8 (hero rule + Houston Local gate + CB neighbourhoods)

## ADD-8a — Houston Local relevance + CB neighbourhoods

**Problem.** The Houston Local strip selected purely by SOURCE (`HOUSTON_SOURCES` = KHOU / Chron.com /
Click2Houston / Houston Public Media / Houston Chronicle). A local station re-runs national wire
copy, so syndicated national stories — the **Epstein files**, an **Alicia Keys** tour — surfaced as
"Houston Local".

**Fix.** `src/modules/houston.js`:
- `houstonLocalSignal(item)` — a story is local only when the title/dek carries a real signal:
  a metro/county/suburb name (Houston, Harris County, Sugar Land, The Woodlands, Pearland, Galveston,
  Fort Bend, NRG Stadium, Minute Maid, Texas Medical Center, Bush Intercontinental, Hobby, Buffalo
  Bayou …) **or** a CB neighbourhood. The strip now filters on this, so national syndication drops out.
- `neighbourhoodBoost(item)` — CB's blocks lead the strip:
  - **FOCUS (+3):** Bellaire, West University Place (+ "West U"), River Oaks, Meyerland
  - **SECONDARY (+2):** The Heights (Houston/Greater Heights), Galleria, Memorial
  - strip order = boost desc, then recency.
- **False-positive guards** (blanked before matching): `Bellaire, Ohio` (a real other Bellaire),
  `Memorial Day` (the holiday), `Memorial Hermann` (the hospital system) — none fire the Memorial
  neighbourhood boost / Bellaire focus.

**Fixture — `test/visual/houston-local.test.mjs` (19 cases):** Epstein / Alicia Keys / SCOTUS excluded;
Houston / Harris County / Sugar Land included; Bellaire / River Oaks / West University Place / Meyerland
→ +3; The Heights / Galleria / Memorial → +2; Bellaire-Ohio / Memorial-Day / Memorial-Hermann guarded
to 0; a focus hit outranks a secondary hit.

## ADD-8b — hero rule

**Rule.** The page lead is chosen, not just "first image item". `selectHero()`
(`src/modules/ranking/score.js`): among image-bearing, non-alt candidates, the **highest-scoring
cluster carried by ≥ 2 CORE outlets within 6h**, tie-broken toward a **neutral wire headline**
(AP / Reuters) so the front leads on wire framing when a wire is in the cluster. Nothing qualifying →
`null`, and the caller keeps the first image item (the lead never disappears).

**Fixture — `test/visual/hero-rule.test.mjs` (6 cases):** ≥2-core in-window beats a higher-scoring
lone-outlet scoop; a >6h cluster is excluded; a score tie goes to AP over cable; nothing qualifying →
null; missing injectors → null (safe).

## Flood / severe-weather area surfacing

The existing `HOUSTON_MAJOR_EVENT` list (hurricane, flood, flash flood, storm surge, tornado, severe
storm/weather, hail, winter storm …) already opens the Houston gate so a weather emergency surfaces
immediately into the main feed/Top now; a Bellaire/Meyerland flood story also carries a FOCUS +3, so
CB's flood-prone blocks lead the local strip during an event.

## Local sources (unchanged, documented)

`HOUSTON_SOURCES`: KHOU Houston, Chron.com, Click2Houston, Houston Public Media, Houston Chronicle.
These feed the strip; ADD-8a adds the relevance gate on top so only genuinely local items from them
appear, and `rankOf` keeps them in the `local` rank (never counts toward national coverage, gated by
`houstonGateOpen`).

## Gates

check:tokens PASS · conformance 0 violations · contrast 0 failures · ai1-ranking + ranking PASS ·
houston-local 19/19 · hero-rule 6/6. Initial JS gzip 177,549 B = −2.185% vs main (ADD-8 modules are
small; the dead-CSS diet keeps the initial chunk well under the +0.8% cap).
