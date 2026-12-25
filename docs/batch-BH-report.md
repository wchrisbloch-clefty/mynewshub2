# Batch BH — Round 15: the Briefing waits for the news, and every page leads with news (R115–R121)

Base `main` @ `9733346` (#307). **Built:** all seven items. Nothing was cut and nothing is switched off. No new features.

Labels: PASS = checked by node tests. MOCKED = passes against fixtures in a real Chromium. NEEDS-DEVICE = only CB's phone can confirm. NEEDS-BOOTH = needs a live outside service.

## Gates
| gate | result |
|---|---|
| Non-browser suites | PASS, 190 of 190 |
| Browser suites | PASS, 96 of 101 on the final code. Four are the four allowed (alt-governance, images-ap3, metric-images-t5, top-stories-images-s1). The fifth, `houston-phone-r46`, is the old flake Round 14 recorded: it failed in the full run and passed on its own. The movement it caught (0.0036, one Top Stories row) happens on live too: 7 of 8 loads on a busy machine, 0 of 10 on a quiet one, the same for both builds |
| Consistency sweep | PASS, 410 of 410 cells |
| Startup race | PASS on every limit, 32 loads per build per device. Live → new: tap 95th percentile 126 → 124 ms on both; median tap iPad 50 → 50, phone 62 → 63; longest block of work iPad 39 → 34.5, phone 37.5 → 36.5; longest frame gap iPad 225 → 233, phone 742 → 775 |
| Phone's longest startup freeze | PASS, no growth that can be told from noise. Three builds in rotating order, 32 rounds, medians: live 742 ms, identical copy of live 717 ms, new 775 ms. Round by round the new build is worse than live in 15 of 32 (typical difference 17 ms better) and worse than the copy in 18 of 32 (typical difference 17 ms worse). Live and its own copy differ by 26 ms |
| First paint, 4x slowdown | PASS, 60 pairs per device: phone 822 → 806 ms (typical pair 2 ms faster), iPad 716 → 730 ms (typical pair 2 ms slower); limit +50 |
| Initial JS | PASS, **178,695 B** (limit 179,000, base 178,446 measured the same way) |
| `ls api` | PASS, 12 |
| Phone | no new pictures; 44 px targets and reduced motion checked by the sweep and the suites; Briefing movement 0.0002 while it fills and when the paragraph arrives |

## Units
| unit | label | proof |
|---|---|---|
| R115 waits for the news | MOCKED · NEEDS-DEVICE | Feeds arriving over 10 s: the five equal the five of the full set, one AI call, after the last feed. The same file fails on `9733346`. A feed that never answers: written at 13 s from what is in, marked partial, redone once when the rest came. |
| R116 the same five as Home | PASS · MOCKED · NEEDS-DEVICE | 15 checks on the Dec 25 shape. The five are the Pope, the chip bill, the missile, the truce and the King. Two sports stories from general feeds never give more than one. |
| R117 opinion, tips and forum posts stop leading | PASS · MOCKED · NEEDS-DEVICE | 83 checks; 0 news titles marked soft. |
| R118 undated stories | PASS · NEEDS-DEVICE | 12 checks. Both 2023 CNN shapes are gone before anything counts them. No dated story moved. |
| R119 own words | PASS · NEEDS-DEVICE | Rates below, 118 sentences from the real AI chain. |
| R120 X Pulse | PASS · NEEDS-BOOTH | 15 checks on recorded-shape answers. The three live reads happen after the deploy and are in the final message. |
| R121 one topic, one event | PASS · MOCKED | 11 checks. Lists below. |

## A crash found on the way
On today's real feeds the first build of this round **stopped the whole AI & Tech page**. A story carried only by Hacker News or a link list has no outlet, so it had no date, and Top Headlines threw on it. No fixture had that shape. It is fixed and has a test. It showed up only because the real Dec 25 feeds (114 answering, 1,975 stories) were recorded and run through both builds.

Three more things came out of the same run:
- 28 of 1,632 feed descriptions were cut at "U.S.", "Dr." or "Rep.", so the AI wrote "… after reports that U.S." and stopped. Fixed.
- "Watch King Charles' full 2026 Christmas message" led the five while seven outlets had a news headline for the same event. A "Watch … full message" title is now a video and does not lead.
- The first version of "says something happened" had too few verbs and left Health and Pop Culture with no Top Headlines. Nine words and up now count as a sentence.

## R119: the rates
| set | inventions let through | honest sentences replaced by the fact check | copies replaced |
|---|---|---|---|
| 80 new stories, scored once | **3 of 80** (limit 3) | 75 of 80 | 0 |
| The 720 of Round 11 | 0 of 240 | 55 of 720 (7.6%, unchanged) | 108 of 720 |
| **Real AI chain, 118 sentences, 20 calls on today's feeds** | not measurable: nobody planted any | **6 (5%)** | **14 (12%)** |

- **3 of 80 is at the limit, not under it.** One reversed a result ("beat" for "lost to"); two swapped who did what. The fact check has the same rules as before, as asked.
- **75 of 80 is the weak spot, said plainly.** Those honest sentences were written by someone told to reword freely. The check replaces almost all of them. The real AI is told to use the story's own words in its own order, and loses 5%.
- With real sentences 17% are replaced in all, under the 30% line. None of the six was an invention. They were fair rewordings ("hindered" for "hinders", "artificial intelligence" for "AI", "cannot" for "can't"), a corrected typo ("Shake Shack" where the feed says "Shake Shake"), a word the feed had glued to the next one ("West BankIsrael") and a roundup of books.
- 16 answers came from Groq and 4 from Gemini. The calls were spread over about two minutes and are inside the daily caps.
- No shown sentence shares more than 8 words in a row with the outlet's description.

## Before and after
**Morning five.** Left: what CB's phone showed when the Briefing wrote itself too early. Right: this build on the feeds recorded two hours later. Given that complete recording, live's own five are the storm, the Pope, the missile, the King and the truce: the ranking was close, the timing was wrong.

| CB's phone, 10:25 am, live | this build |
|---|---|
| Pope | King Charles says tech must not eclipse humanity, compassion |
| Storm | Trump says he'll sign bipartisan bill curbing exports of AI chips |
| Truce | US storms leave over 200,000 without power |
| Zach Ertz denied a catch record | Pope Leo highlights suffering in Ukraine, Gaza and Sudan |
| Knicks sign Towns | Trump questions cause of deadly Serbia blasts |

**AI & Tech, Top Stories,** both builds on the same recording

| live | this build |
|---|---|
| Jensen Huang and the dark side of the founder myth | Volkswagen is the canary in China's automotive coal mine |
| 4 Tips to Get the Most Out of Your New OLED Touchscreen MacBook Pro | Amazon in talks to connect with OpenAI's and Meta's AI agents |
| In defense of OpenAI's anti-capitalist poet AI agents | China threatens countermeasures if Trump signs the chip controls bill |
| Amazon in talks … | Frontier Model Forum coordinates AI firms' compliance with Trump's safety accord |
| Ask HN: Does Anthropic use … | Pope Leo XIV warns of AI risks in his Christmas sermon |
| The Grug Brained AI-Developer (2025) | METR's Ajeya Cotra says AI risk grows faster than it can be assessed |

The Volkswagen title is a headline with a flourish over a real loss report. On a thin holiday page that is the honest lead.

## Every other ranking difference on that pool
- **Home:** the King's story leads with a news headline and moves to second; the Pope leads.
- **AI & Tech Top Headlines:** "Pelican brass band Christmas carols" leaves; "Tiny trackers are unlocking the lives of insects", "Celebrate nature's wild and wacky creatures" and "Rabbit R1 gets a 'rebirth'" come in.
- **Energy Top Stories:** two places filled ("Texas Upstream Oil Jobs Count Holds Steady", "NNPC Starts Up First Pipeline"). Top Headlines had no rows and now has three.
- **Trending:** the 32-hour-old "eBay plans 24.9MW data center" leaves In your world; "US natural gas storage" (a statistics page) leaves; two labels now match their lead.

On the older recorded pools Home, Business, Energy and AI & Tech are the same line for line, apart from printed capitals on two search chips, one Trending count (7 → 5 outlets) and one ERCOT label.
**Trending topics, live-shaped pool,** 74 → 73 rows: "Iran seizes tanker…" → "Iran fires missiles near the Strait of Hormuz"; "ERCOT says grid ready…" → "ERCOT issues winter alert as demand hits record"; "OpenAI launches new model for coding agents" → "… for developers and agents"; "Texans top Chiefs in overtime" → "Texans clinch playoff spot with win over Chiefs"; "Trump delays data center power plan…" is gone (industry words only). The evening and Dec 12 pools are identical.

## Bytes
The round's own code pushed the first load over the limit. To pay for it: the saved-feed migration loads only on a device with an old list, the scores strip lives with Sports, and an old scoreboard no page could reach is deleted. An old saved list was migrated in Chromium on both builds: the same feeds, own feeds kept.

## Decisions I made
**Gates**
- The race and the freeze control are one measurement: live, an identical copy of live, and the new build, in rotating order, 32 loads each. The machine-speed filter was off, as in Round 14. The test's limits are unchanged.
- Three old tests were updated because this round changes what they expected: Trending rows are as tall as their label (R121.5), search chips keep printed capitals (R121.4), and one line of source moved.

**Briefing**
- The paragraph's space is kept while it is written. If the AI fails, the space is given back, so the page moves once (0.17, against 0.83 on live).
- Before noon Home's box shows the saved Morning five if there is one.
- An outlet that only publishes opinion counts as opinion when choosing a lead.
- On a page with no news at all, soft pieces may still lead.
- Industry puts a title with a verb before one without.

**Stories**
- A date read from an address means the start of that day.
- A story without a date never sits in Top now.
- A title ending in a year in brackets, as forum links to old articles do, is a forum post.

**X Pulse**
- "Real engagement" is 10 likes, 3 reposts or 5 replies. Below that a post needs a known or verified account.

**Trending**
- A topic whose newest story is over 24 hours old moves to Beyond your world and is not started afresh.

## Not proven here
- Real iPhone behaviour, and what tomorrow morning's five look like.
- Whether X has useful posts for a given story: that depends on the day.

# Follow-up merge: five faults the live check found

The live check after #308 found four faults in this round's own units, and the booth found a fifth (1:14 pm CT). One merge, same limits. Base `main` @ `b74bf61`.

| # | Fault on the live site | Cause | Now |
|---|---|---|---|
| 1 | 9 of 23 good Briefing sentences replaced | A word kept the quote mark beside it, so ‘Likely’ was not "likely". The same pattern was in three places: the fact check, its sentence-start test, and the copy count (`marks`) | All three read the word alone. Nothing else was loosened |
| 2 | "NFL Week 16 Christmas Day Games discussion" in the Morning five | Talk threads were not a known form | "… thread", "Game Thread: …", "… Games discussion", "live discussion" are forum posts. "House panel opens discussion on Medicaid cuts" stays news |
| 3 | "Target's Agent Autonomy Ladder" led AI & Tech | A label could lead on score alone | A title that says nothing happened, from one outlet, stays on the page but does not lead while a story with a verb is there |
| 4 | X Pulse empty on two of three stories | The search words were a holiday, "Day", or a verb | Who, the thing, what happened: "Christmas storm power", "Trump chip bill", "Meta glasses ban" |
| 5 | Full day's paragraph ended on fantasy plays and an outfits page; the Finland missile story was left out | Those rows were ranked as Sports stories above it | Fantasy, betting, outfits and arrivals, all-time rankings and highlight reels are never briefing stories, in any type. The paragraph takes the six best-ranked, one Sports at most |

## Proof
- **Fact check, scored again:** 55 of 720 honest sentences replaced and 0 of 240 inventions through, both unchanged. Unseen set: 3 of 80 inventions through (limit 3), 75 of 80 freely reworded honest sentences replaced, both unchanged. A sentence that drops "likely" still fails.
- **New tests fail on the code that was live:** 12 checks in `live-faults-r15b`, 19 in `x-pulse-r120` (the 20-headline table), 2 in `briefing-own-words-r119`.
- **Same feeds, same minute, real AI, before the merge.** Live's fifth line: "Cash games are about consistency, value and avoiding costly lineup mistakes." Its sixth: the NBA arrivals page. The new build's six: the chip bill, the Serbia blasts, the storms, the Pope, the King's church service, Wembanyama's injury. One of six sentences was replaced ("asking" is not in that story).
- **1,926 recorded headlines read by eye for wrong catches.** That found two before the merge: a lawsuit over daily fantasy contests, and a story on prediction market odds. Both stay now. Plain verbs the label rule did not know ("Trump Taps Agen", "Storm Lashes Northeastern US") now count as verbs.

## Gates
| gate | result |
|---|---|
| Non-browser suites | PASS, 191 of 191 |
| Browser suites | PASS, 95 of 101. Four fails are the four allowed. The other two, `houston-phone-r46` and `home-phone-r70`, each caught one 0.0036 movement on Home under load and both pass on their own. Rule 2 numbers: at normal speed 42 loads per build, alternating, worst value 0.0070 on both (live 7 loads, new 5); at 3x slowdown 12 loads per build, worst value 0.0074 on both (live 3 loads, new 1). This merge touches nothing that moves there |
| Consistency sweep | PASS, 410 of 410 cells |
| Startup race | PASS on every limit, 14 loads per build per device, machine-speed filter off. Live → new: tap 95th percentile phone 115 → 113 ms, iPad 129 → 130; median tap 61 → 60.5 and 47 → 47; longest block of work 35 → 36.5 and 35.5 → 36 |
| Longest freeze at startup | Phone 667 → 658.5 ms, iPad 208.5 → 217 ms (limit +25%) |
| First paint, 4x slowdown | PASS, 24 pairs per device: phone 574 → 580 ms, iPad 562 → 566 ms; limit +50 |
| Initial JS | PASS, 178,897 B of 179,000 (live 178,696). About 100 B are left: the next round has to free space first |
| `ls api` | 12 |

## Decisions I made
- **Christmas in the search words.** The round asks for no holidays and also for "Christmas storm power". A holiday is used only when the headline names nobody.
- **Highlight reels** ("Week 16 NFL highlights: Best plays …") were not on the list. They took a Sports place on the new build, so they are out of the Briefing too.
- **One Sports line** applies to Full day only. Industry keeps its Sports when Sports is the pick.
- **A label that three outlets carry**, or a page with nothing but labels, may still lead with it.
- The verb pattern moved from Top Headlines to the shared title rules, so it is not in the app twice.

## Live results after the merge (production `d093cc1`, 25 December 2026)
**Three Briefing loads (Full day), all 118 sources in, all answered by the AI in 5 to 7 seconds.** The fact check replaced 0 of 18 sentences. Three of 18 were replaced for copying (10, 11 and 11 of the outlet's words in a row; the limit is 8). A fourth load, read just before, had 1 of 6 replaced by the fact check ("asking" is not in that story). No "Headlines only". The Finland missile story was in all four.

**AI & Tech top three:** Google finds a year-old backdoor in Linux utility Anacron; Target's Agent Autonomy Ladder; Amazon in talks to connect with OpenAI's and Meta's AI agents.

**X Pulse, two reads:** the chip bill, searched "Trump chip bill": 6 found, 5 shown, 1 refused ("a slogan in capitals"). The storms, searched "storm grasp provide": 0 found, "X search came back empty".

**Still wrong, for the next round:**
- X words: "Storms continue to disrupt travel as the holidays provide no break from winter's grasp" gives "storm grasp provide". It should be "storm travel" or "winter storm travel".
- Full day's Sports list still had "NFL Injury Statuses and Fantasy Impact for Week 16", "NFL Expert Panel Partially Backs Bills …" and a "Watch Shaq …" clip. None was in the paragraph.
- About 100 B are left under the initial JS limit.
