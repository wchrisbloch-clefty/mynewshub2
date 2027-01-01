# Batch BU: Health, AI & Tech and Pop Culture carry real news (Round 27, R174 to R180)

All times are Central (CT), read from the clock. Start: **Friday, January 1, 2027, 9:14 am**, from `e7bd8b0`; main had not moved. Merged 1:19:58 pm, in production 1:20:20 pm. The outside sites cannot be reached from here (checked at 9:36 am), so the headlines the booth read at 8:57 to 9:11 am were used. **After the merge it turned out that the app's own feed service can be reached. The live reading found faults; they were fixed in the one follow-up, described in the next section.** What stands below that section is the first merge.

## The follow-up: what the live stories showed
Read at 1:23 pm CT with 135 live feeds (2,384 stories), at 1106 px, all real. On Pop Culture three of the six Top Stories, all three of Top now and one of Top Headlines were no news; AI & Tech showed two stories twice.

| page | before, live | after, the same stories |
|---|---|---|
| Pop Culture, Top Stories | an old film free to stream, a red carpet gallery, "TV Premiere Dates 2027: The Complete Guide" among the six | Devil Wears Prada 3 / Chappell Roan's album / Louie Pérez dies / Hilary Duff on New Year's Eve / Alicia Keys hosts the Grammys / Dave Chappelle's joke |
| Pop Culture, Top now | "The Most Anticipated Films of 2027", a free game "With Major Diablo Vibes", "Only 7 Thriller Books Are As Good As Gone Girl" | London's New Year's Eve show / Marvel's $4.4 billion year / 'Avengers: Doomsday' |
| AI & Tech | the Anthropic data story and the chip bill each stood twice; "How to regain control of your feed" led Top now | each once, both in Top Stories; Top now has three news stories |
| Health | the UK smoking ban stood twice | once, first in Top Stories |

Why, and what changed (general words, each with a test that failed before):
- **Shapes without a rule (R176).** Lists, complete guides, premiere dates, "most anticipated", galleries, quizzes, old films that are free to stream, "how to" and "what if" now wait.
- **The wrong face (R176).** A story with a news headline in it could still show the gallery or the list in front. It now shows the news headline.
- **Two films joined by sales words (R178).** "Officially", "R-rated", "free", "streaming" joined different films, so they counted as covered by several outlets. Six such pairs are apart.
- **One story twice (R178).** Data given away by mistake by the same company, the same ban in the same country, and the same bill about to become law are one story. Newly joined: the two Anthropic headlines, the two smoking ban headlines, the two chip bill headlines. In all recorded and live pools nothing else changed.

Not fixed, because it is outside the three pages: Today's Business row was a stock-pick column ("Warren Buffett found 3 'magic beans' ...") and its Energy row a market column ("AMERICAN ENERGY SNAPSHOT ...").

Gates of the follow-up, all after the last change of code and tests, compared with the build that was live (`9ed78a2`):
- Suites without a browser 225 of 225. New checks that failed before: 15 in `standing-r175`, 4 in `onestory-r178`. Sweep 410 of 410. `newspages-r174` 0 failures at all five sizes. First load 177,976 B, 324 B free. `api/` 12 files.
- Browser suites: the allowed four, and two that depend on timing. Rule 2, 12 alternating loads per build and speed (failures live / new): `houston-phone-r46` at normal speed 3 / 3, at a third of the speed 0 / 2, always the same "2 images instead of 0" from picture addresses that are blocked here; `more-cold-r59` at normal speed 0 / 0 (slowest 118 / 94 ms), at a third 5 / 4 (slowest 499 / 491 ms).
- Startup race all pass. Phone: tap 123 to 128 ms, longest slice 47.5 to 38, longest gap 175 to 167. First paint at most 20 ms later.
- Movement: Home 0 at 393 and 500 px. **AI & Tech at 500 px is not always 0**: it jumped in 5 of 300 loads on live and 2 of 300 on the new build, worst .67 on both. It is an old, rare jump, not fixed. The other pages are as on live.

## Units
"Before" is the same browser test on `e7bd8b0`. Each unit also has checks without a browser.

| unit | label | proof |
|---|---|---|
| R174 Real news feeds | DONE | Nine feeds, added once and only added. Tested: a saved list, one with two feeds removed and one off, a synced account, a new device. Podcasts take no news place. `newspages-r174`: 35 failures before, 0 now. `feeds-r174`: 11 before, 0 now |
| R175 A search result earns its place | DONE | None of section 4's junk stands in a news place. Four searches of the app's own per page. 54 failures before, 0 now |
| R176 News leads | DONE | The squid, the trailer and Dracula are in Latest only. Health's button appears. 110 failures before, 0 now |
| R177 The chips too | DONE | Same rules under every chip, and none is empty because of it. 45 failures before, 0 now |
| R178 One story is one story | DONE | The three wrong pairs are apart, the ceasefire pair is one. No real story of three or more outlets falls apart. 10 failures before, 0 now. `onestory-r178`: 6 before, 0 now |
| R179 It keeps working | DONE | "terminated" costs one feed, no longer the batch. Half of the feeds silent: six Top Stories stay. Clock 30 and 60 days on: the same. 15 failures before, 0 now. `cutoff-r179`: 4 before, 0 now |
| R180 Read as a whole | DONE | Every one of the first six on each page is news, at 1106 and 393 px. With the booth's headlines, **not with live stories** |

Switches, all on, are listed in `STATUS.md`. No name from the brief is in the code.

## What "terminated" was
An outside site broke the connection while its page was still being read. That error threw away the whole batch, up to 12 feeds, not the one feed. Now only that feed is lost, and it is reported as cut off.

## The five sizes
On the real page, by touch up to 1106 px and by click at 1440 px, light and dark, clock fixed at 9:10 am CT on January 1, 2027. **Chromium at iPhone and iPad size, not a real iPhone or iPad**: WebKit is not installed here.

| unit | 393 x 852 | 430 x 932 | 820 x 1180 | 1106 x 829 | 1440 x 900 |
|---|---|---|---|---|---|
| R174 feeds | pass | pass | pass | pass | pass |
| R175 search results | pass | pass | pass | pass | pass |
| R176 news leads | pass | pass | pass | pass | pass |
| R177 chips | pass | pass | pass | pass | pass |
| R178 one story | pass | pass | pass | pass | pass |
| R179 half silent, 30 and 60 days on | pass | pass | pass | pass | pass |
| R180 read as a whole | pass | not read | not read | pass | not read |

The brief asks for R180 at 1106 and 393 px.

## The three pages, at 1106 px (the six Top Stories are the same at 393 px)
"Real" headlines are from the brief; "invented" ones were written by Code to fill the pool. The descriptions were not recorded, so **every sentence in "What's happening" is invented**; each one here stands for a real headline.

| | Health | AI & Tech | Pop Culture |
|---|---|---|---|
| Top 1 | N.Y. Hospital Made Lucrative Deals to Give U.S. Organs to Overseas Patients (real) | SpaceXSI launches Grok 5 in beta ... (real) | Alicia Keys to Return as Host of the 2027 Grammys (real) |
| Top 2 | Lifelong smoking ban for under-18s starts in UK (real) | OpenAI, Anthropic, and SpaceX face 72-hour AI safety reporting deadline ... (real) | Louie Pérez, Los Lobos Co-Founder & Lyricist, Dies at 73 (real) |
| Top 3 | South Africa confirms Zika virus in traveler from Vietnam (real) | China proposes law to curb runaway AI models ... (real) | Lana Del Rey Announces New Albums ... (real) |
| Top 4 | With few federal or state rules on kratom, counties make their own (real) | Anthropic's data scandal grows ... (real) | Netflix Officially Confirms 'The Witcher' Season 5 Release Window (real) |
| Top 5 | Study links overlooked RNA sequences to ALS ... (real) | Microsoft patches Windows flaw used in hospital attacks (invented) | Raye Closes Out the Year With Plenty of 'Joy' ... (real) |
| Top 6 | New year flu surge possible ... (real) | Waymo opens robotaxi service in Denver (invented) | Kiefer Sutherland Charged With Battery and Assault ... (real) |
| Top now | New compound slows bone loss in mice / FDA approves first vaccine against Lyme disease / Scientists find gene behind rare heart defect (all invented) | Engineers print a working battery on paper / Intel sells its network chip unit for $4 billion / Simon reads the new model card (all invented) | Andy Cohen Details Proposal ... (real) / Anderson Cooper Loses It ... (real) / Warner Bros. delays superhero film to 2028 (invented) |
| Top Headlines | none left | Apple loses appeal over App Store fees / Rocket carrying 24 satellites fails after launch / Quantum computer corrects its own errors for an hour (all invented) | 'Avatar' sequel passes $1 billion (invented) / Pitchfork Festival moves to Detroit (invented) / Taylor Swift Surprises ... (real) |
| Also moving | Nutrition coach says ... (real) | Bill Ackman Says ... (real) / Physical AI's big year ... (real) | Lainey Wilson Announces ... (real) / Prime Video's 8-Part Sci-Fi Masterpiece ... (real) |
| What's happening, for | organ deals / smoking ban / Zika | Grok 5 / China's law / data scandal | Alicia Keys / Louie Pérez / Lana Del Rey |

## Today
| page | picked | |
|---|---|---|
| Business & Markets | Oil falls 3% as OPEC+ agrees to raise output in February, 1 h | invented |
| Energy | Freeport LNG shuts one train after power failure, 1 h | invented |
| AI & Tech | SpaceXSI launches Grok 5 in beta ..., 1 h | real |
| Sports | Texans quarterback C.J. Stroud out for Sunday with ankle sprain, 2 h | invented |
| Health | N.Y. Hospital Made Lucrative Deals ..., 14 h | real |
| Pop Culture | Alicia Keys to Return as Host of the 2027 Grammys, 9 h | real |

## Pairs over the recorded pools
**Newly joined (1):** "Russia violated new year ceasefire killing six people, says Ukraine" and "Russian attacks kill six in Ukraine during new year ceasefire, Kyiv says".

**Newly separated, real headlines:**
| A | B |
|---|---|
| Lana Del Rey Announces New Albums ... | Lainey Wilson Announces New Album ... |
| Raye Closes Out the Year With Plenty of 'Joy' ... | Taylor Swift Surprises New Year's Rockin' Eve ... |
| Andy Cohen Details Proposal ... | Anderson Cooper Loses It When Andy Cohen ... |
| Market Volatility Is Accelerating as the Year Nears a Close ... | AMERICAN ENERGY SNAPSHOT: What the Market Told Us Last Week ... |
| Market Volatility Is Accelerating as the Year Nears a Close ... | Guess What Minneapolis Set Aside $400,000 For ... |
| JISOO Announces Debut Solo Album Title and Release Date ... | Netflix Drops Christmas Day Look at 'Bridgerton' Season 5 ... |
| Jake Paul vs. Cedric Doumbe: Where to Stream ... | World Junior Hockey Championship Livestream ... |
| Not Eli Lilly. Not Novo Nordisk. ... | Prediction: Nvidia Stock Will Make This Move ... |
| Prediction: The 1 Energy Stock That SpaceX's AI Spending ... | Andy Cohen Slams AI During CNN's 'New Year's Eve Live' ... |

**Newly separated, invented headlines (3):** "Russia violated ..." (real) and "Ukraine and Russia trade prisoners in New Year exchange" (invented); two German car tariff headlines, each from "Nvidia stock drops on chip export vote ahead of vote" (all invented).

No wrong join. Stories of three or more outlets are the same in every recorded pool, except that the ceasefire story lost the prisoner exchange, which was wrongly in it.

## Movement while loading (0 is still)
Highest of the quiet loads, live against new.

| page | 393 to 500 px | 820 px | 1106 px | 1440 px |
|---|---|---|---|---|
| Home | 0 / 0 | .0018 / .0018 | .0245 / **.0255** | .0251 / **.0284** |
| AI & Tech | 0 / 0 (40 loads at 500 px; once .93 on live at 430) | .234 / .002 | .264 / .005 | .218 / .005 |
| Health | 0 / 0 | .097 / .088 | .0061 / .0061 | .0066 / .0060 |
| Pop Culture | 0 / 0 | .017 / .015 | .103 / .006 | .129 / .007 |
| Today, full page | .053 / **.054**, at 500 px .044 / **.054** | same | same | same |

**In bold is where the new build is higher.** With the same stories on both builds, Home and Today are not higher. Here the new feeds put other stories there: Today's Health part has stories where it was empty, and the row above "Trending" is taller. Not fixed.

One more case: when Health has only **four** news stories, its Top Stories block is shorter than the room kept for it, and the page moves .018 at 1106 px and .013 at 1440 px (live .006 and .007). On live, podcasts filled that room.

Other pages: same as live. Markets jumps between two values on both builds (up to .31), and a direct link to Business or Health on a phone can jump once on both (.65, and Health .49 on live, .37 now).

## Found by the gates before the merge, and fixed
- A chip tapped **before** the page's stories were in could leave AI & Tech with no story at all. The consistency sweep found it in one cell of 410; repeated, 5 loads of 144, and never on the live build. Top Headlines now falls back to the page's own stories. The new test holds the feeds back until the chip is tapped: it fails at all five sizes without the fix.
- Three silent new feeds held all of Health. The new feeds now have their own batch; the page waits for them at most 1.5 seconds.
- AI & Tech drew search results first and then its own stories, so it moved. It now waits for its own.
- Under a chip, off-subject search results were filled in to reach 15 stories. They no longer are.
- On iPad and desktop the line "What X says about" and the right column came in after the rows and pushed them down. On these three pages they now come together.
- Invented headlines of the same form ("... Announces New Album for March") were still joined. They are not now.

## Decisions I made
1. Health stories up to 48 hours old may also stand in Top Stories and Top now, behind newer ones and before advice. The brief says so only for Today and the button; without it those places were advice.
2. A quote that somebody "should" or "needs to" do something waits behind news. This moves the Ackman story from Top Stories to Also moving.
3. Fillers do not stand in Top Headlines either. On Health that block can therefore be empty.
4. CNBC Tech was already under Business. If it was removed there, it counts as removed and is not added to AI & Tech.
5. Code moved to files that load later, to make room. Nothing looks different because of it.
6. Two older tests were reworded, because they read the feed list in its old form. They check the same things.
7. Four invented AI & Tech headlines were added to the test pool: with half its feeds silent the pool had too few stories to fill six places.

## Found, not fixed
- On a settled page with only three stories, a chip with nothing of its own shows none: all three are already that page's Top Stories. Live does the same.
- "Updated" runs under Listen on Health at 393 px. Live does the same.
- Top now and Latest put a source's rank before age, so on AI & Tech a 15 to 19 hour old story can stand above a newer one.
- NYT and BBC section feeds rank as "specialist", not as the outlet itself.
- "From the Web" under the Pop Culture and Energy chips does not follow the new rules.
- Once signed in, the account profile may be fetched more often than needed.
- Markets jumps between two values while loading, on both builds.

## Gates
| gate | limit | result |
|---|---|---|
| Suites without a browser | all pass | 225 of 225 (211 in `test/visual`, 14 beside the code) |
| Browser suites | only the allowed four fail | the allowed four, and `trending-page-r100` once; see below |
| Consistency sweep | 410 of 410 | 410 of 410 |
| Startup race | no slower than live | all pass, no tie-break. iPad: tap 105 to 117 ms, longest slice 32 to 30.5, longest gap 167 to 150. Phone: 89 to 97, 28.5 to 29, 133 to 133 |
| First paint | within 50 ms of live | at most 20 ms later (return visit at a third of the speed); a first visit is 4 to 32 ms earlier |
| First paint, three new feeds silent | within 50 ms of live | at most 8 ms later |
| First load | 178,300 B, 300 B free | 177,742 B, 558 B free |
| Files in `api/` | 12 | 12 |

**`trending-page-r100` under rule 2:** its check "the button opens Interests" failed once in the full run, with other tests running beside it, and passed twice alone. In 12 alternating loads per build and speed: at normal speed it opened every time (slowest 51 ms on live, 55 ms new); at a third of the speed it failed to open in 1 of 12 on live and 1 of 12 on the new build. This round changed what the settings panel saves about feeds, not this button or the Interests part.

All gates ran on the last version of the code and the tests. Only this report and `STATUS.md` were written after them.
