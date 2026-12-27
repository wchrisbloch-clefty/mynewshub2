# Batch BJ: the leftover list (Round 16, merge B: R126 to R131)

## Units
| unit | label | proof |
|---|---|---|
| R126 Home jump | DONE | Loads with any movement: 40 of 40 → 0 of 40 at normal speed, and 40 of 40 → 1 of 40 at a third of the speed (one word, less than a pixel wide of change, scored 0.0000). Both jump tests pass 10 times in a row inside the full run |
| R127 dead feeds | DONE in the app; five things only the phone can confirm | A full load asks 14 dead addresses fewer |
| R128 connections | DONE | Both bad ones gone; list below |
| R129 For Me | DONE | 7 topics, 340 stories: 7 found, no filler |
| R130 topic chips | DONE | "+ travel" gone; one test over four recorded sets of headlines |
| R131 settings stick | see the table | real browser on the live site at 393 px |

## R126: what was moving on Home
Three small jumps on the phone, none of them the font, which was my first guess:
1. A photo that failed after it was on screen was taken away, and the headline slid from x 114 to x 12. It now keeps its space until the next opening. The phone remembers which photos failed (80 at most), so that opening is text from the start.
2. The buttons at the top right grew from 116 to 233 px when the app took over from the first drawing. They now have their full width from the start.
3. The debug box's own counters widened. Only seen with `?debug=1`.

Desktop and iPad keep the old behaviour for the first one: an empty space there pushed a Sports row off the first screen.

**Left:** when the headline font arrives more than a second late, one line moves by one pixel (0.0008). It was there before.

## R127: feeds
| source | before | now |
|---|---|---|
| Click2Houston, Kiplinger, Investopedia, Entertainment Weekly, Vulture | dead address first, then Google News | Google News first |
| ESPN | an address that answers with nothing | Google News for espn.com, 20 stories |
| ESPN league feeds, Bleacher Report | the old address saved on the phone | the app's current one, checked live |
| Reuters Top News, Reuters Business | dead | removed; Sources says the Google News entry stands in for them |
| Kentucky Sports Radio | refused (403) | not asked at all; Sources says "This site blocks us", with Remove |
| EIA Today in Energy | refused | as before: read through Google News only, and Sources now says so |

- **Requests on one full load** of the 14 sources above, from an old saved list: 31 addresses asked for (14 dead) → 15 (0 dead). Calls to our own server: 11 → 6.
- **It also learns.** An address that is gone or refuses us on three loads in a row, while its second address works, is left alone for seven days. One good answer clears it.
- **A source the reader added is never touched.**

**Feeds left for CB**
1. **Kentucky sports has no feed of its own.** Kentucky Sports Radio blocks us, and Google News has nothing from it. What is left is national: on the recorded day CBS Sports CBB had 3 Kentucky headlines and ESPN CBB had 1, both men's basketball. Nothing covered Kentucky football or recruiting. Send me the address of a Kentucky feed you like and it goes in.
2. **EIA** comes only through Google News.

## R128: connections
Shared trade words ("ai", "data center", "streaming", "tv", "movie") no longer connect two stories. At least one shared thing must be a real name that stands in the headlines on both pages. "Trump", "Texas" and the like count only beside another name. Fewer than two good connections: the block is hidden.

| Dec 25 recording, before | after |
|---|---|
| league + united | gone |
| new york knicks + spurs | stays |
| ai + artificial intelligence | gone |
| texan + texans | gone |
| eve + houston | gone |
| potter + tv | stays |
| doumbe + paul | stays |
| box office + movie | gone |
| ertz + sirianni | stays |
| texa + texas | gone |
| christmas + trump | gone |
| huang + nvidia | stays |
| | new: pope leo + AI, dell + texan, iran + trump, korea + AI, willis + hard, anthropic + openai, agen + white house |

| second recording, before | after |
|---|---|
| claus + doncic | same story, now "christmas day + doncic" |
| rams + seahawks, celtics + heat | stay |
| franklin + monangai, bears + packers | one now: bears + monangai |
| madison square garden + knicks | gone |
| opus + protein, james + redick | gone (the name is not in the headlines on both pages) |
| portfolio + stock market | gone |
| ai + artificial intelligence | gone |
| christmas + trump | gone |
| chip + congress | now chip + nvidia |
| | new: home alone + trump, anthropic + AI, potter + tv, pope leo + AI, iran + oil |

The two words under a connection are still raw matches ("willis + hard" for Bruce Willis and Die Hard). The stories belong together; the label could read better.

## R129: For Me
Why it found nothing: on Home it only read the News page's stories. A topic like LNG lives on Energy. It also skipped any topic of two letters, so "AI" could never match.
- On Home it now looks on every page.
- 49 common topics know their other names (LNG = liquefied natural gas), and plurals count.
- At most two rows for one topic while another topic has something.
- The debug report has `followedTopics`: words, number found, nearest miss.
- Nothing for 14 days: Edit my hub says so beside the topic, with "Suggest sources". The count starts with this version.

## R130: chips
A suggested topic must be a name, a place or one of the app's own topics, judged by how the headlines print it. A search chip may still be a phrase ("winter storm"), but one word alone must be a name.

## A fix to merge A
"Crowd crush kills 19 in Nigeria …" was searched on X as "Crowd handout food". It is now "Nigeria stampede".

## R131
Real browser on the live site after merge B, 393 px, real taps, no sign-in: **12 of 12 hold.**

| done | there after |
|---|---|
| Search swapped for Trending in the bottom bar | yes |
| Reload | yes |
| Close the browser, open it again | yes |
| Tap Trending in the bar | opens Trending |
| Add the topic "Natural gas", reload | yes |
| Remove it, Undo, reload | gone, back, still there |
| Remove it for good, reload | stays gone |
| Hide Golf, reload | stays hidden |
| Add Golf back, reload | yes |
| Remove Golf, Undo, reload | still there |
| Close and open once more | yes |

## Gates
| gate | result |
|---|---|
| Non-browser suites | 196 of 196 |
| Full browser suite | 97 of 102 pass. `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`: allowed. `startup-taps-r68`: see below |
| 410-cell sweep | 410 of 410 |
| Movement on Home, 40 loads each | 0 at normal speed; at a third of the speed one load of 40, by less than a pixel (before: every load) |
| Startup race, 14 loads each | pass. Phone: slow taps 66 → 63 ms. iPad: 75 → 76 ms, longest gap 150 → 150 ms |
| First paint, 20 pairs | phone +18 ms, iPad +8 ms (limit 50) |
| Serverless functions | 12 |
| First load | 177,784 B, limit 178,300 |

- **The race failed once first**, on iPad: the longest gap was 26% worse, limit 25%. The cause was mine: For Me looked through 1,700 stories again on every step of the start. It now remembers. The race above is the full rerun.
- **`lead-picture-r101` failed once** at 1366 px. It compared the lead picture against a start-up movement that has nothing to do with it and differs on every load (0.005 to 0.098, on the build before this one too: 12 loads each). The test now looks only at what moves once the lead is on screen. It reads 0, and fails when the page is broken on purpose.
- **`startup-taps-r68` (rule 2).** 40 loads per build at each speed together: "no rows under the top sections" at normal speed 6 of 40 before, 8 of 40 now; at a third of the speed 4 of 40 and 7 of 40. Looked at one: the test taps the same spot 28 times and sometimes ends up on the Briefing, where Home's feed is not drawn. Home was never empty.

**Found, not fixed:** on a wide screen the Trending strip starts at the top of its column and drops about 450 px when the box above it arrives, in the first third of a second. Desktop only, and older than this round.

## Decisions I made
- **A failed photo leaves its space empty until the next opening.** The other choice was the jump.
- **Search chips keep phrases that are not names.** You search for "transfer portal"; you do not follow it.
- **The old connections of one test recording were re-recorded**: all four joined copies of one story, or shared only a trade word.
- **ESPN's empty feed was not on the list.** Found while checking the others, and switched.

## The follow-up merge (rule 9)
The live check of merge B (`0e9f01a`) found four faults in this round's own units.

1. **Home still jumped on the live site.** My made-up headlines had hidden it. The line under the lead ("NEWS · BBC · 19m ago · 5 outlets · Confirmed · DEVELOPING FAST") goes from one line to two when more outlets arrive, and everything below drops 18 px (0.0069 to 0.0072). This is the jump CB reported. The lead now has room for two lines from the start. On the day's 1,743 recorded live stories, 20 loads each:

| | loads with the jump, before | after |
|---|---|---|
| first visit | 9 of 20 | 0 |
| coming back | 18 of 20 | 0 |

2. **A connection on "ni, socal".** "El Niño" was cut at the ñ. Accented letters are letters now.
3. **A connection headed by a film list.** Its summary said "pre-Anthropic". Only stories with the name in their own headline join now. One story filed in two sections is no connection, and a game report in the News feed counts as Sports.
4. **For Me showed a baseball feud for "AI".** Its summary mentioned an AI bot. A headline about the topic now comes first; a summary is used only when headlines run out.

Connections on the three recorded days, after: Nvidia, AI + South Korea, Anthropic + OpenAI, Iran + Trump, Harry Potter, Knicks + Spurs, Iran + oil, and the like. All real names, in the headlines on both pages.

**Gates for the follow-up:** 196 of 196 non-browser; 98 of 102 browser, only the four allowed failures; both jump tests 10 of 10 inside the full run; 410 of 410 cells; race passes (phone slow taps 74 → 78 ms, iPad 88 → 83 ms); first paint -4 and +6 ms; 12 functions; first load 177,881 B.

**Left for next round:** on a first visit with nothing saved, Home can draw "Top now" first and then put Houston and Top Stories above it (seen once in 6 live loads, 0.63). Coming back is not affected. Fixing it means either holding stories back or changing the order they arrive in, and that is a choice for CB.

## Live results of #311 and #312 (added in Round 17)
Copied from the pull requests, this report and the booth's check in the Round 17 brief.

| merge | live | result |
|---|---|---|
| #311 (`0e9f01a`), settings that stick (R131) | real browser, 393 px | 12 of 12 held after reload and reopen |
| #311, Home | live check | still jumped 18 px (0.0069 to 0.0072): fixed in #312 |
| #311, connections and For Me | live check | "ni, socal", a film list, a baseball feud for "AI": fixed in #312 |
| #312 (`ed457f8`), Home, coming back | our own live check | 0 of 4 loads moved; first visit 1 of 6 (0.63) |
| #312, Home, coming back | the booth, Dec 25, 9:31 pm CT, 500 x 900 | **4 of 4 loads moved** (0.1128, 0.0862, 0.1135, 0.0862) |
| #312, Home's lead and Top Stories, Home's box and the Briefing | the booth | good; the same five in the same order |

**So "coming back is fixed" was wrong.** Our four loads were too few and happened to get the News feeds first. The cause and the fix are in `docs/batch-BK-report.md` (R132).
