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
