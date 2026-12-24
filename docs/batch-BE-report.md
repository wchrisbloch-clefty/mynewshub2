# Batch BE — Round 13, merge A (R97-R101)

Base `main` @ `f1d43bf` (#304). Baseline, measured in the environment that built this round: initial JS **177,439 B** gz9 · `ls api` 12 · non-browser 169 of 169 · browser: only alt-governance, images-ap3, metric-images-t5, top-stories-images-s1 fail · sweep 410 cells pass.

**Built:** R97, R98, R99, R100, R101 (all five items). Nothing was cut.

Labels: PASS = checked by node tests. MOCKED = passes against fixtures in a real Chromium. NEEDS-DEVICE = only CB's phone/iPad can confirm.

## Gates
| gate | result |
|---|---|
| Startup race (R97 rule) | PASS, 10 of 10 checks (table under R97) |
| Non-browser suites | PASS, 172 of 172 |
| Browser suites | **NOT MET: one failure outside the allowed four.** 89 of 94 pass. The four allowed ones fail, and so does `houston-phone-r46` (layout shift 0.0037, must be 0). See below |
| Consistency sweep | PASS, 410 cells |
| Initial JS | PASS, **177,408 B** (limit 177,500, base 177,439) |
| `ls api` | PASS, 12 |
| First paint | PASS. Median of 15 loads, 4x slowdown: iPad 612 → 584 ms, phone 564 → 556 ms |

| unit | label | proof |
|---|---|---|
| R97 Startup gate | PASS | False alarms 4.8% iPad, 4.0% phone. A 30% slowdown is caught 90.8% and 91.4%. |
| R98 One storm, one entry | PASS · MOCKED | 3 storm entries → 1. 600 story orders: 0 splits, 0 unrelated stories pulled in. |
| R99 Trending labels | PASS | The labels CB saw, rebuilt with invented names, all read as finished phrases. |
| R100 Trending page + Voices row | MOCKED · NEEDS-DEVICE | Page: 16 rows with no outside signals (was empty). Home: 8 rows, one of them a voice, inside the first 5. |
| R101 Lead, picture, squares, Breaking, counts | PASS · MOCKED · NEEDS-DEVICE | See below. |

## R97
**The rule in one sentence:** old and new build load 14 times each, alternating, and the new one fails when its longest slice is more than 16%, or its taps or longest frame gap more than 25%, worse than the old one AND more than 5 ms, or when it freezes over 250 ms in 4 or more loads while the old one never does.

How it got there, before any Round 13 build was raced:
- 66 loads of the base build were recorded (38 iPad, 28 phone). They are in `test/visual/startup-base-loads-r97.jsonl`; `startup-prove-r97.mjs` replays them.
- The rule as the brief wrote it (median of the loads, 10% and 5 ms) failed the base build against **itself** in 30.6% (iPad) and 27.2% (phone) of 4,000 made-up races. One load's longest slice runs from 27 to 62 ms with nothing changed.
- Change 1: slice and gap compare every new load with every old load (196 pairs) and take the middle pair. Taps are pooled, as asked.
- Change 2: limits 16% for the slice, 25% for taps and gap. Those are the tightest that keep false alarms at 5% while still catching a 30% slowdown nine times in ten.
- Change 3: stutter needs an old build with 0 such loads, not "at most 1". With 1 it raised 5.7% false alarms alone.
- Change 4: a load counts when the neutral speed check reads 300 ms or less (was 220). On this shared machine the old limit voided 6 loads in 10. The rates above were measured with it.
- A stricter cross-check (split the recorded loads in half, no repeats) reads 5.0% / 89.7% on iPad and 4.3% / 90.7% on phone, so iPad sits on the line.
- **What it cannot see:** a slice slowdown under about 16%, or a tap/gap slowdown under 25%.

**What runs in a gap over 200 ms (evidence item 4):** it repeats on the base build, in every phone load. 288 such gaps were logged in the recording. None had garbage collection in it. About 4 in 10 are the app's FIRST render: one React task of 400-1,150 ms at 6x slowdown, about 300 ms after opening. The rest are later React renders with their layout, mostly 200-350 ms, up to 950 ms in the slowest hour. The app's own sliced work is not in them (its longest slice is 27-62 ms). So the next real startup win is splitting that first render, not more slicing.

**The race** (one run, 14 counted loads a side, 5 for Round 10; 69 loads voided for a slow machine; ms):
| | old | new | Round 10 | change, limit |
|---|---|---|---|---|
| iPad tap p95 | 130 | 133 | 129 | +2%, 25% |
| iPad median tap | 61 | 65 | 59.5 | +7%, 25% |
| iPad longest slice | 36.5 | 38 | 41 | 0%, 16% |
| iPad longest gap | 267 | 291.5 | 233 | +6%, 25% |
| iPad loads over 250 ms | 9 | 12 | 2 of 5 | passes: the old build freezes too |
| phone tap p95 | 131 | 143 | 129 | +9%, 25% |
| phone median tap | 72 | 73 | 74 | +1%, 25% |
| phone longest slice | 34.5 | 34.5 | 47 | +3%, 16% |
| phone longest gap | 683 | 858 | 783 | **+22%**, 25% |
| phone loads over 250 ms | 14 | 14 | 5 of 5 | passes: the old build freezes too |

**The phone gap passed close to its limit, so it was checked apart from the race.** +22% is more than 99% of old-against-old races show. 20 fresh phone loads per build and mode, with taps: 583.5 (old) and 575 ms (new) with `?debug=1`, 575 and 575 without. A second check without taps (24 each) read 665 and 705. No steady slowdown was found; the race result stands as printed. Under the brief's own 10% limit it would have failed.

## The browser failure: `houston-phone-r46`
- It failed in both full runs of this build (four tests at a time, then two). It passed in the baseline's full run.
- Alone on a quiet machine: new build 16 of 16 page loads at 0; old build 15 of 16 (one 0.0037).
- At 3x slowdown both builds shift in every load, by the same 0.0037-0.0075. With four copies at once both fail 12 of 12.
- Two causes, both older than this round: a phone headline slides left when its thumbnail turns out unusable after it was drawn, and the header icons slide when the weather arrives.
- Not fixed: the first has no free fix. Either the headline moves or an empty box stays, and that is CB's choice.

## R98
The join sits in `top-stories/entries.js`, because the lead, Top Stories and Trending all pass through it, so they cannot disagree. The weather words moved to one small list (`weather/words.js`) that both use; Trending's own code stays lazy.

Two entries join when at least half of each one's headlines are weather, their newest stories are within 24 h, and either one headline links to half of the other entry or both name the same region. An entry about one city or county stays separate. Figures of speech ("political storm", "cold snap lifts demand", "offshore wind lease") are not weather.

**Ranking differences in the recorded pools** (Dec 23 evening, Dec 12, live-shaped, fixture day; six pages each, old and new build side by side). Only the Dec 23 evening changes:
| | before | after |
|---|---|---|
| Top Stories 3 | "Holiday travel at risk as Texas tornado warnings follow blizzard", 73 | "Heavy snow from winter storm hits Midwest ahead of Christmas travel", 73, 8 outlets |
| Top Stories 6 | "Winter storm brings heavy Midwest snow…", 56 (the same storm again) | "Russian strikes knock out Kyiv power plants and heat", 46 |
| Top Headlines | Russian strikes first | it moved up to Top Stories, the rest unchanged |
| Breaking | storm rows say 6 and 4 outlets | both say 8, the number Top Stories shows |

## R99 — labels before → after
| before | after |
|---|---|
| Democrats draw a line | Democrats draw a line at the Blue Lantern |
| Trump sparks backlash | Trump sparks backlash over library foundation buying Blue Lantern tower |
| Trump, After Meeting | Trump Warns Iran… (the main clause, not the opening) |
| Meeting With oskarin meeting | Trump-Oskarin meeting |
| U.S. extend trade | U.S. and China extend trade truce |
| UAE investors are pulling stake | UAE investors are pulling stake in Corvane chip plant |

Recorded pools: two labels change, both on the live-shaped one. "Supreme Court takes up fight" → "… over birthright citizenship order". "Texas faces questions" → "… over Wichita sawmill merger". Search chips use the finished labels and never a lone common word such as "chip".

## R100
- The page was empty because topic rows were only computed for the strip on Home. It now computes them with the same engine, adds the ones Home shows, and splits them into "In your world" and "Beyond your world", up to 8 each.
- "Already on the page" no longer hides a topic there. An empty lane hides. With nothing at all: one line and a "Choose topics" button that opens Interests.
- Home keeps one of its 8 rows for Voices: a topic a voice earned, else the top post from the Voices page under 24 h. It says "Voices" and the name, keeps "Alt view", counts as no outlet, and is gone when nothing is under 24 h.
- Also fixed: tapping a topic on the Trending page opens its stories; before, a tap followed the topic. A post has no "Follow topic" in its menu, because that would follow the whole headline.
- Test changed: `voices-page-r48` expected the voices topic to be logged "over-cap" on a busy day. It now expects the row.

## R101
1. **Lead = highest score.** Confirmed: the lead was picked before entries were joined, so one under it could grow past it. The lead is now chosen from the finished list, on Home and the category pages. A soft form, a single outlet against five core ones, or a story over 12 h old against a fresh wide one is still passed over, and `hero.skipped` says so with the score. "Top importance" is said only when true. In all 24 recorded page views (4 pools, 6 pages) the lead has the highest score.
2. **Lead picture.** A failed or too-small picture gives way to the next one from the same story. None left: white text in the same place, so nothing moves. Phones never try a second picture.
3. **Squares.** A square of 800 px or more fills the slot, focus at 30% from the top, iPad and desktop only. 600 px squares stay out. The gap above the source line came from a fixed three-line title box; it is gone (3 px now).
4. **Breaking needs news.** When every headline is a soft form the row is dropped and logged `soft-only`. No recorded fixture changes; the new test covers the Eastwood shape.
5. **Counts agree.** The "N outlets covering" chip and the ladder label read one count, and a Trending topic made of one page story shows that story's number.

## First-load bytes
| | bytes |
|---|---|
| base | 177,439 |
| with R97-R100 | 179,154 |
| code that only writes the `?debug=1` report moved to a lazy file | 177,802 (with R101) |
| the rest of it, and the interaction timers | **177,408** |

That code was in every reader's download and never ran without `?debug=1`. It is now `src/modules/debug/app-log.js`. Two tests that read the source for it now read both files. The report itself is unchanged. The first version read the "More" tap time about 60 ms too long, because it ended when the lazy file arrived; fixed, and it matches the base again (18-34 ms against 15-37).

## Not verified here
Live feeds, live voices and real pictures: NEEDS-DEVICE. Phone speed on a real phone: NEEDS-DEVICE.
