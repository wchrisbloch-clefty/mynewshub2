# Batch BD — Round 12

Base `main` @ `794bcf0` (#303). Baseline, measured in the environment that built this round: initial JS **177,418 B** gz9 · `ls api` 12 · non-browser 166 of 166 · browser 85 of 89 (alt-governance, images-ap3, metric-images-t5, top-stories-images-s1) · sweep 410 cells pass.

**Built:** R89, R90, R91, R92, R93, R94, R95, R96. Nothing was cut.

Labels: PASS = checked by node tests. MOCKED = passes against fixtures in a real Chromium. NEEDS-DEVICE = only CB's phone/iPad can confirm.

## Gates
**The paired startup gate FAILS, in both runs. Under the round's rules this PR may only be merged if CB waives that gate in chat.**

| gate | result |
|---|---|
| Startup, paired (R93) | **FAIL**, 3 of 8 numbers in the deciding run |
| Non-browser suites | PASS, 169 of 169 |
| Browser suites | PASS, 88 of 92: only alt-governance, images-ap3, metric-images-t5, top-stories-images-s1 fail. The full run read 87: `voices-page-r48` failed on the new cap of 8 (see R90), its test was corrected and passes on the same app build |
| Consistency sweep | PASS, 410 cells |
| Initial JS | PASS, 176,976 B (limit 177,500, base 177,418) |
| `ls api` | PASS, 12 |
| First paint | PASS, new minus old: Home 0, Sports -12, Tech +4, Pop Culture +12 ms (limit +50) |


| unit | label | proof |
|---|---|---|
| R89 Rings off phone Home | MOCKED · NEEDS-DEVICE | Lead card top edge 367.4 → 287.4 px at 393x695 and at 375x667. No ring, no viewer, no Today chunk. 1024 and 1366 geometry identical. |
| R90 One event per Trending label | PASS · MOCKED | At most 8 rows. A row that held two events is split, a label only says "meeting" when two outlets say they met. |
| R91 "+N more on: ..." | MOCKED | 6-angle and 1-angle threads at 375, 393 and 1024: each button names a lead that is on the screen. One line, 44 px. |
| R92 Wire slugs, age never cut | PASS · MOCKED | Ten title cases. Age and ladder label in full at 375, 393 and 1024. |
| R93 Paired startup gate | gate built · **this build FAILS it** | Old and new build alternate in one run. See below. |
| R94 Bytes | PASS | See the table. |
| R95 Voices page, honest numbers | PASS · MOCKED · NEEDS-DEVICE | The page did move, on phone: 40 px. Fixed. |
| R96 One event, one Top Story | PASS | In all 40,320 orders of the Red Cross-shaped fixture: 0 fused clusters. |

## R94 — initial JS, gzip 9
| | bytes | `ls api` |
|---|---|---|
| base | 177,418 | 12 |
| after R89 | 176,325 | 12 |
| before the clean-up below | 177,547 | 12 |
| after the clean-up | 176,880 | 12 |
| **final** (with the slicing fix under R93) | **176,976** | 12 |

R96 and R95 item 4 sit in the first load; R90 and the rest of R95 do not. With every unit in, the total was 47 B over the 177,500 limit. What went: the Top Stories strip's own fallback story-picker (both callers always pass the list, so it could never run) and an unused variable. The text row and the compact row now share one meta-line function. Nothing was moved to a lazy chunk.

## R89
Ring assertions changed: `today-r49` (strip, viewer, Play all and their CLS block → "no strip, no viewer, no Today chunk, hook reads retired-r12"; the iPad no-strip check stays), `rings-report-r80` and `more-sheets-r86` (rings compared with the report → none on screen and none in the report), `polish-r63` (ring rectangles left the pill-overlap check), `home-phone-r70` (ring ticker, names, viewer → "no Today strip"), `voices-page-r48` (no longer waits for the voices ring). New: `today-retired-r89`.

## R96
- Red Cross shape: 6 stories on the headquarters and 2 on the meeting become two clusters. The bridge headline, which names both events, stays with the event it words most alike and fronts neither.
- Eastwood shape: ONE Top Stories entry, 12 outlets, led by the obituary, also when the obituary is member 15 of 15.

**Ranking differences, live-shaped pool only** (the other recorded pools are unchanged; generated with the same recorder):
- Clusters: Iran missiles 27 → 20 outlets, with "Iran seizes tanker" now its own event (6) and "Iran tests missiles" 7 → 9. The EU-tariffs cluster (5 outlets) had swallowed Eisenkot and Supreme Court stories: tariffs is now 2, Eisenkot 14 → 16, Supreme Court 16 → 17.
- Top Headlines: same order. Counts: Iran 27 → 25, Eisenkot 14 → 16.
- Breaking: Iran #1 → #2 (26 → 19 outlets), Supreme Court 14 → 15, and Eisenkot (14 outlets) takes the slot of "House passes chip export bill" (12).
- Top 6: same stories.

## R90
| Fixture | before → after |
|---|---|
| Recorded Dec 23 pool and evening pool | every label identical |
| Phone rows on the acceptance fixture | "Harrow Guild HQ sale" · "Marlow Quist dies at 96" · "Trump-Oskarin meeting" · "Russian missiles slam Ukraine hours before Christmas ceasefire" · "Houston severe storm" |
| Live-shaped pool | Iran row 27 → 20 outlets; rows that held two events are split. Other changes are in its synthetic filler. |

**Side effect of the cap:** a topic that only the confirmed voices are talking about competes for the same 8 rows. On a busy news day it can now be cut where it used to be row 9 or 10; it is logged as `over-cap`. On a quieter day it shows with its Voices chip. `voices-page-r48` tests both.

Three tests changed for the cap of 8: `trending-ten-r45`, `density-a4b`, `voices-page-r48`. `fixtures/ranking-r9.json` was re-recorded for the live pool only.

## R95
**Did the Voices page really shift? Yes, on phone, and not because of late blocks.** The new meter read 2 moves of 40 px. Cause: when the header hides on scroll-down, its 40 px title row was removed from the page as well, so everything below jumped up 40 px, and back down when it returned. This affected every phone page, not only Voices. Fix: the header keeps that 40 px as a margin while hidden (`src/global.css`). After the fix: 0 on phone and iPad while YouTube (5 s) and two of every three feeds (3.5 s) arrive late.

1. Meter: a 12-step glide of 53 px reads 0. A 60 px block above the viewport reads 1.
2. CLS: with the entry type missing the report says `cls: null`, `clsSupported: false`, and the panel says "not measured (Safari)".
4. Breaking lead: obituary + "X's top 3 roles" leads with the obituary. It applies to rows joined from several clusters, and to a cluster whose headline is a listicle or other soft form. Every other row keeps its headline. Which stories qualify, their order and their outlet counts are computed before the headline is chosen.
5. A two-letter post title is a 44 px target: `controlsUnder44` 0.
6. The automatic test measures `sheet-bottom` on phone and `nav-more` on iPad, settled, in the viewport, last row 629 above a tab bar at 635. It leaves the scroll position alone. No hidden control is clicked.

## R92
The slug is stripped where a feed title enters the app. Saved items and read marks go by link, so they keep working. `ladder-c2` changed: it counted three copies of the ladder markup in the source, and two rows now share one.

## R93 — startup race (6x throttle, 1,744 stories, loads alternate)
p95 and median tap = median over loads. Slice and gap = the worst single load.

**Deciding run, 14 counted loads each (Round 10: 5)**
| | tap p95 | median tap | longest slice | longest frame gap | voided |
|---|---|---|---|---|---|
| iPad old | 56.5 | 27 | 31 | 200 | 0 |
| iPad new | **67.5 FAIL (+19%)** | 25 | **40 FAIL (+29%)** | 150 | 1 |
| iPad Round 10 | 71 | 29 | 32 | 133 | 0 |
| phone old | 74.5 | 43 | 43 | 133 | 3 |
| phone new | 75.5 | 41 | 38 | **283 FAIL (+113%)** | 1 |
| phone Round 10 | 68 | 36 | 34 | 150 | 0 |

Drift flags (report only): iPad longest slice is 25% above Round 10; phone longest frame gap is 89% above.

**First run, 7 counted loads each, none voided, on the build BEFORE the slicing fix**
| | tap p95 | median tap | longest slice | longest frame gap |
|---|---|---|---|---|
| iPad old | 73 | 26 | 59 | 150 |
| iPad new | 66 | 25 | 48 | **167 FAIL (+11%)** |
| iPad Round 10 | 60 | 26 | 28 | 117 |
| phone old | 85 | 40 | 31 | 200 |
| phone new | 83 | 43 | **52 FAIL (+68%)** | 133 |
| phone Round 10 | 71 | 40 | 31 | 133 |

**The two runs did not measure the same code.** The first run's phone slice was a real regression, higher in all 7 loads (34-52 against 23-31 ms): the new two-event checks (R96, R90) ran without pausing. They now pause like the code around them, with identical results on every ranking and Trending fixture. The 14-load run measured the fixed build. No third run was made.

**How to read the deciding run**
- iPad longest slice looks like a small real cost. Median of the 14 loads: 27.5 ms new, 23.5 old; the four longest are 33-40 new, 27-31 old. It stays under the old 50 ms line.
- iPad tap p95 is unclear. The two sets of loads overlap almost fully (46-102 new, 49-103 old), and the first run had it the other way round (66 new, 73 old).
- Phone frame gap comes from two loads, 283 and 183 ms. The other 12 are 83-117, and the median is 100 in both builds. Not explained.
- The median tap is not slower: 25 against 27 ms on iPad, 41 against 43 on phone.

**The gate itself is noisy.** A simulation on earlier samples of the SAME code failed 50-63% of 7-load runs and 15-28% after the 14-load rerun, mostly on slice and gap, because those take the single worst load. That does not turn this result into a pass. A median-of-loads rule for slice and gap would be steadier; it is CB's rule to change.


## Waiting on CB, not started
Supabase audio-cache bucket · F1-F4 · the "Official" ladder rung · Brent and ERCOT tiles · the deploy-disable rule for `wip/*` and `claude/*` · X API polling · ancient feed items (counted, not hidden) · two storm entries that may be one weather system · Jocko Willink "Fix handle" · the Watcher Guru handle · Refresh back on the bottom bar.
