# Batch BI: the AI editor, and one list on Home (Round 16, merge A: R122 to R125)

**The AI editor is built and ships switched OFF. It did not pass its test.** On 150 headlines it had never seen it blocked 1 of 86 real news stories (allowed: 1) but let 32 of 53 fillers through (allowed: 20). The word rules let 41 through. Better than the rules, not twice as good.

## Units
| unit | label | proof |
|---|---|---|
| R122 bytes | DONE | First load 178,896 → 177,124 B (limit 178,000), with R123 to R125 in it |
| R123 AI editor | BUILT, SWITCHED OFF | Scores below. Off = no call, no label, no download |
| R124 one list, one truth | DONE | `one-list-r124`; Home compared on two recorded pools |
| R125 search words | DONE | Four of four targets; `x-pulse-r120`'s 20-headline table still passes |

## R122: what moved off the first load
| part | loads now |
|---|---|
| The topic, company and person page | when one is opened |
| Saved | when it is opened |
| Finance | when it is opened |
| The code that reads voice signals | when Voices or a voice card asks for it |

Two unused imports went too.

## R123: the scores
304 recorded headlines labelled by hand (138 news, 26 analysis, 140 filler): `test/visual/fixtures/editor-labels-r123.json`. Limits: at most 2 news blocked, at most 47 fillers through.

| on the 304 | news blocked | filler through |
|---|---|---|
| Word rules | 2 of 138 (1.4%) | 94 of 140 |
| **Editor, first version, before any tuning** | **13 of 138 (9.4%)** | **28 of 140** |
| Editor, version 2 | 4 | 50 |
| Editor, version 3 | 15 | 26 |
| Editor, version 4 | 1 | 74 |
| Editor, version 5 | 9 | 20 |
| Editor, version 6 (the one in the code) | 6 | 40 |
| Two of three agree: version 5, version 6, word rules | 2 | 38 |

No single version met both limits. The last row did, but it was the best of about 17 combinations tried on these same 304 headlines, so its score there proves little. The deciding test was 150 other headlines (86 news, 53 filler, 11 analysis), `editor-unseen-r123.json`. The candidate, the limits and "one run only" were written down first.

| on the 150 unseen | news blocked | filler through |
|---|---|---|
| Word rules | 0 of 86 | 41 of 53 |
| Two of three agree | 1 of 86 | **32 of 53 (limit 20): fails** |

**A caveat that matters.** On the unseen set the chain's first model refused every call for rate limits, so a smaller model and Gemini answered. The likeliest reason is this round's own scoring runs. So the test shows what the editor does on a day when the first model is used up. It does not show what it does when that model answers. It was not run again: picking the better of two runs is not a test.

**What is there, for the day it passes:**
- `mode: 'editor'` in `api/summarize.js`. Groq and Gemini steps only, 60 calls a day, always a 200. Labels are checked line by line; free text never leaves the server.
- `src/modules/editor/`: labels kept 48 hours on the device, 12 calls a day, no call under 8 new headlines, never before the page has painted, used only from the next refresh or opening. A story four outlets carry keeps its place whatever the label. `lead` and `minor` move a score by 8 points at most and never past a story with three more outlets.
- The switch: `EDITOR_ON` in `src/modules/editor/labels.js`.
- Tests with the switch on: `editor-r123` (planted instructions, both caps, dead provider, the five filler headlines of the brief). The page test `editor-page-r123` ran on a build with the switch on: asked once, nothing on screen moved, the next opening used the labels, a dead or silent provider changed nothing.

**What still leads because of this.** With the editor off, a filler headline no word rule knows can still get in. R124 catches the usual case: on Home, a story only one outlet carries gives way to wide hard news.

## R124: one list, one truth
- **Home's box and the Briefing** come from the same saved briefing: the paragraph's stories in the paragraph's order, one sports story at most.
- **Google News** stories show the real outlet, from the feed's own field or from the headline's ending. If neither has it, the row says "Google News", another member leads when there is one, and it never counts as an outlet.
- **"Comments", or nothing but links,** is an empty description.
- **Home's Top Stories:** a story one outlet carries gives its place to hard news under 12 hours old that three or more carry. Business and Energy keep theirs.
- **A bug of my own, caught by `hero-once-r53`:** the chip bill had split into groups of 3, 2 and 1 outlets, and the new rule threw out the "one-outlet" piece, so the event showed twice. A one-outlet story that shares two real words with one that others carry is now left alone.

## R125: search words
| headline | before | now |
|---|---|---|
| Storms continue to disrupt travel as the holidays provide no break from winter's grasp | storm grasp provide | winter storm travel |
| Stampede at Christmas charity event in Nigeria leaves at least 19 dead | Stampede event death | Nigeria stampede |
| Devon Faces $50MM Court Order in Wastewater Row | Devon 50MM Row | Devon wastewater |
| Finland says object it shot down was likely to have been a Russian cruise missile | Finland missile cruise | Finland Russian missile |

One row of the R120 table changed: "Norvania missile cruise" is now "Norvania missile".

## Gates
| gate | result |
|---|---|
| Suites without a browser | 193 of 193 pass |
| Browser suites, after the last code change | 97 of 102 pass. `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`: allowed. `startup-taps-r68`: see below |
| 410-cell sweep | pass, 0 failures |
| Startup race, 14 loads a side | pass. Phone tap p95 71 → 75 ms, iPad 73 → 81 ms. iPad longest slice 27 → 32.5 ms: +17% against a 16% limit, a pass because the rule also asks for more than 5 ms |
| First paint, 24 pairs a device | phone 4 ms faster, iPad 8 ms slower (limit 50) |
| Layout shift | 0 in 16 loads on both builds |
| `ls api` | 12 |

**`startup-taps-r68` (rule 2).** It failed one check in the full run: no rows under the top sections at 390 px. Then 10 loads per build, live and new side by side, four at a time: at normal speed both 0 of 10 failed; at 3x slowdown both 3 of 10 failed. Alone it passes three times out of three on both.

## Decisions I made
- **The editor is off**, by the rule in the round. The code stays; only the small label reader is on the first load.
- **When it is on, its "news" beats the word rules.** The rules wrongly blocked two real stories out of 138.
- **24 headlines per call, not 40.** Longer lists were cut off by the provider.
- **A label that contradicts itself** ("filler" and "lead") is thrown away.
- **Home may show more than one non-general story** when wide hard news takes a one-outlet story's place. Sports, culture and comedy never enter this way.
- **The before-noon rule of the Morning five** is unchanged.

## Not proven here
- The editor with the chain's first model on unseen headlines.
- Live results are added below after the merge, or in the pull request if a push would cost a deploy.

## Live results after the merge (production `9546941`, 26 December 2026)
Seven pages opened, no errors.

| page | top three |
|---|---|
| Home | China warns of "chaos" if Trump signs chip exports bill; King Charles's Christmas message; Storms continue to disrupt travel |
| AI & Tech | 2026 was the year AI pace-quitting became a thing; New US chip export controls could delay Xi Jinping's strategy; Anthropic employee confirms Opus 5.6's paranoia about rules |
| Business | Rate Approval Could Be A Big Deal For Duke Energy Stock (DUK); AI is accelerating cyberattacks; South Korea battles oil spill |

**Home's box and the Briefing agree:** the same five in the same order. Morning's five: the chip bill, King Charles, Bears fans upset with Zaire Franklin, the storms, Finland's airspace.

**X Pulse:** "winter storm travel" 4 posts (0 the day before); "Finland Russian missile" 4 found, none good enough to show; "Crowd handout food" for the Nigeria crowd crush: 0. That last one is a fault in R125; merge B makes it "Nigeria stampede".

**Still wrong:** Business leads with a stock-tip piece one outlet carries, AI & Tech with an essay. No word rule knows them. This is what the editor is for.
