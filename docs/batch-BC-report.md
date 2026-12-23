# Batch BC — Round 11

Base `main` @ `bd54505` (#302). Baseline: initial JS **176,404 B** gz9 · `ls api` 12 · non-browser 162 of 162 · browser 83 of 87 (alt-governance, images-ap3, metric-images-t5, top-stories-images-s1) · sweep 410 cells · startup tap p95 103 ms iPad / 122 ms phone at 6x.

**Built:** R83, R84, R85, R86, R87, R88. Nothing was cut.

@@STATUS@@

Labels: PASS = checked by node tests. MOCKED = passes against fixtures in a real Chromium. NEEDS-DEVICE = only CB's phone/iPad can confirm.

| unit | label | proof |
|---|---|---|
| R83 One event, one entry | PASS · MOCKED | Dec 23 evening rebuilt from CB's report: the hero is "Clint Eastwood, tough-guy movie star and Oscar-winning director, dies at 96", 14 outlets covering. Neither Eastwood nor Red Cross is in `importanceOmitted`. |
| R84 Trending rows + labels | PASS · MOCKED | 10 rows → 7, no event twice, no label ends on a dangling word. |
| R85 Quiet voices | PASS · MOCKED | 182-day and 11-day posts are nowhere on the page; both voices are in a closed "Quiet voices (N)". The 3-hour post shows. |
| R86 More sheets, trace, rings | MOCKED · NEEDS-DEVICE | Last row clears the tab bar in both sheets at both sizes. |
| R87 Failing feeds | PASS | Stubbed feeds: third `network` load → skipped 24 h, fallback first. Only items older than 30 days → `dead-feed`. |
| R88 Search chips | PASS · MOCKED | The six live chips become "clint eastwood", "transfer portal", "christmas". |

## R83
**What "agreement stories" means:** a story carried by at least 4 outlet families and still inside the 24-hour window. These get a slot first and may push out weaker rows.
When agreement stories already hold every slot, the next one goes to `importanceOmitted` as `slots-held-by-agreement-stories`. So the SNL retrospective held a slot and the obituary did not.

**Now:** entries about one event are joined before slots are handed out, and the best news headline leads. Two entries join when they share a curated thread, when one is a named person's death and the other is the same death or a retrospective about them, or when at least 60% of the smaller entry's headlines pass the existing pair test. The pair test itself did not change; the R67 false-merge fixtures pass unchanged.

`hero.why`: "14 outlets covering · best news story, score 87". `hero.skipped`: "Never forget the time 'SNL' roasted…" → `format:retrospective, merged-into:Clint Eastwood, tough-guy movie star…`.

**Ranking diff on the live-shaped pool (1,744 stories):** 10 joins, each one event worded two or more ways: tariffs, Iran missiles, chip export controls (a curated thread, so the Nvidia selloff joins the export bill), Brent, the Eastwood death, Hegseth and the boat strikes, ERCOT, OpenAI's model, the Fed decision, the CDC measles plan. The recorded Round 9 ranking, breaking and top-headline fixtures are byte-identical.

**Where this differs from the spec, on purpose**
- `families` is a union, not a sum. A sum counts NBC twice when NBC is in both entries. The sum is reported beside it as `familiesSum`.
- A new lead headline is chosen only for joined entries, or entries led by a retrospective, reaction or service piece. Other entries keep the headline they had.
- A joined or re-led death story scores as hard news. Before, "movie star" gave Eastwood the low celebrity weight.
- Category pages join around the hero only, not rows 2-6.

## R84
| Dec 23 rows, before | now |
|---|---|
| Clint Eastwood, tough-guy movie star | Clint Eastwood dies at 96 |
| Trump says planned purchase | Red Cross HQ sale |
| Winter storm… · Blizzard conditions… · High winds, colder temperatures move | Winter storm brings heavy Midwest snow (3 threads) |
| Eisenkot immediate plan · Trump-Eisenkot meeting | Trump-Eisenkot meeting (2 threads) |
| Russian strikes… | Kyiv power strikes |
| Former Kansas mayor who illegally voted | Kansas mayor pardon |
| DHS Feb. 15 deadline | DHS sets Feb. 15 deadline |

- Two merge rules go beyond the spec. Storm rows about the same area merge, and so do rows that pair one rare name with the same head of state. "Blizzard conditions snarl travel" and "High winds" share no two rare words, so the spec's rule alone would have left them apart.
- Rare = in at most 5% of stories, or 12 stories when the pool is small.
- `trendingRendered` rows carry `mergedFrom`.
- One recorded fixture changed: `ranking-snapshot-r76`, live · trending only. Two rows merged into others and two new ones moved up.

## R85
Nothing older than 7 days shows in Top now, Latest or Also moving. Also moving now holds voices that posted this week but not in the last 3 days. Keep / Drop still appears only from 30 days. A voice read from the saved copy says "(cached)". Report: `voicesReport.quiet`, `voicesReport.needsHandleSplit`.

## R86
| screen | sheet | `lastRowBottom` | `tabBarTop` | before |
|---|---|---|---|---|
| 393×695 | top chip "More" | 629 | 635 | 681 (46 px under the bar) |
| 393×695 | bottom MORE | 629 | 635 | |
| 375×667 | top chip "More" | 601 | 607 | |
| 375×667 | bottom MORE | 602 | 607 | |

- The settled trace reads `inViewport: true`, `centerInsideMenu: true` for all four, and for the iPad menu. `opening` and `settled` are separate entries in `moreTrace`. `lastRowBottom` is where the last row ends once the sheet is scrolled to its end.
- **The "6" ring was "Since you last looked": six new stories.** It now draws "+6" with the label "New". `ringLabels` is read from the rings on screen and carries glyph, label and count.
- The bottom sheet covers the tab bar, so its padding is only spare room there.

## R87
A source without a fallback is always asked. One page load counts once, however often it refreshes. After 24 h the primary gets one try. The report has `sourcesSummary["dead-feed"]` and `sourcesSummary.networkSkipped`. No feed URL was added or changed.

## R88
Search is a plain "contains" match, so a chip is always a phrase that stands in the headlines: "red cross", not the label "Red Cross HQ sale", which would find nothing. Report: `searchChips: [{text, from}]`.

@@STARTUP@@

## Moved out of the first load
Page footers (social follows, source list) and the two AI text layouts. The footers now appear about 5 s after opening. Same code and look.

## Tests changed, and why
- `formats`: two expected reason texts, because the spec renamed them (`format:…`).
- `ranking-snapshot-r76`: the recorded trending rows (above).
- `voices-rules-r48`, `voices-page-r48`: the 7-day rule replaces "a slow voice stays in Also moving".
@@TESTS@@
- New: `one-event-r83`, `home-events-r83`, `trending-events-r84`, `more-sheets-r86`, `feed-dead-r87`, `search-chips-r88`.

## Known, not changed
- A wide obituary that never joined another entry keeps the low celebrity weight.
- A hero with no usable picture is left out of Top Stories on Home. That was so before this round.
- Only a real iPhone can confirm the safe area under the sheets; the test browser has none.
- Not financial advice.

## Gates
@@GATES@@
