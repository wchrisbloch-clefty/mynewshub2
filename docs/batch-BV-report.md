# Batch BV: Home shows the biggest stories, each on its own (Round 28, R181 to R184)

All times are Central (CT), read from the clock. Start: **Friday, January 1, 2027, 4:12 pm**, from `4a07e6a`; main had not moved. The times of the merge and of production stand in the pull request and in the closing message. The code was run on production's live feeds at 4:13, 4:46, 4:52 and 5:04 pm, before the merge.

## Why the California storm was missing
It was not too low, and nothing held it back. It was **inside the storm in France**. `src/modules/top-stories/entries.js`, `sameWeather`, last line:

`return reaches(a, b) || reaches(b, a) ? 'weather:linked' : null;`

Two weather stories became one entry as soon as one headline of each was linked by words. One California headline, "California Storm Photos: See How the Rain and Flooding Have Impacted Travel and Businesses", shares *storm*, *travel* and *rain* with "Storm Eric slams France, snarling holiday travel with wind, rain and snow". Nothing asked where the two storms were. So all of California, 8 outlets, went into Storm Eric and stood only under "+8 more on".

Ruled out first: its score (high enough), a soft lead headline, the lane rule.

Two storms were treated as one in three more places, all fixed: the links under a Top Story (`threads/index.js`), the subject (`sameSubject`), and the last check before drawing (`collapseRendered`: three shared words, here *storm*, *cuts*, *power*, threw the second storm away and left an empty place). The last one was found by the new test.

## Units
"Before" is the same test on `4a07e6a`.

| unit | label | proof |
|---|---|---|
| R181 The biggest story on Home | DONE | With the brief's stories the California storm is in the six, 8 outlets. On all four live readings every News story of Trending with six or more outlets stands in the six. Seven wider than it: first in Top now, and the report names it |
| R182 The first part of a headline | DONE | The four Waltz pairs are false for both functions; the two Cuba drone headlines are joined as before. Waltz, Cuba and Iran are three stories; the embassy story is with Iran |
| R183 One story is one story | DONE | Both pairs count as one. No story of three or more outlets falls apart. The pairs of R178 stay as they were |
| R184 Lists and tips wait | DONE | The five headlines wait on every page and stay in Latest. No block is emptier |

`biggest-r181.test.mjs` (no browser): 0 failures now; before: R181 6, R182 13, R183 2, R184 10. `biggest-page-r181.test.mjs` (the real page, five sizes, light and dark): 0 now, 70 before.

Switches, all on: `BIG_STANDS`, `TWO_STORMS`, `FIRST_PART`, `ONE_STORY`, `LISTS_TOO` (files in `STATUS.md`). No name from the brief is in the code.

## The five sizes
On the real page, by touch up to 1106 px and by click at 1440 px, light and dark, clock fixed at 3:45 pm CT on January 1, 2027. **Chromium at iPhone and iPad size, not a real iPhone or iPad.**

| unit | 393 x 852 | 430 x 932 | 820 x 1180 | 1106 x 829 | 1440 x 900 |
|---|---|---|---|---|---|
| R181 biggest story | pass | pass | pass | pass | pass |
| R182 first part | pass | pass | pass | pass | pass |
| R183 one story | pass | pass | pass | pass | pass |
| R184 lists wait | pass | pass | pass | pass | pass |

## Live, the same stories on the old and the new build (1106 px)
News stories of Trending with six or more outlets, and where they stand on Home:

| read at | story | outlets | old build | new build |
|---|---|---|---|---|
| 4:13 pm | Box truck explosion, New York | 11 | Top Stories | Top Stories, 1st |
| | California storm | 9 | under "+8 more on" Storm Eric | Top Stories, 3rd |
| | "Making a Murderer" subject commuted | 8 | Top Stories | Top Stories, 4th |
| | Cuba drones | 6 (4 without the Waltz headlines) | under "+26 more on" Waltz | Top Headlines, 1st |
| 4:46 pm | Box truck explosion | 11 | Top Stories | Top Stories, 2nd |
| | Iran, possible strikes | 10 | Top Stories | Top Stories, 1st |
| | California storm | 8 | under "+7 more on" Storm Eric | Top Stories, 3rd |
| 4:52 pm | Box truck explosion | 11 | Top Stories | Top Stories, 2nd |
| | California storm | 8 | under Storm Eric | Top Stories, 3rd |
| | Iran, possible strikes | 6 | Top Stories | Top Stories, 1st |
| 5:04 pm | Box truck explosion | 11 | Top Stories | Top Stories, 2nd |
| | California storm | 8 | under "+7 more on" Storm Eric | Top Stories, 3rd |
| | New strikes on Iran | 7 | Top Stories | Top Stories, 1st |

Nobody was left out, so `wideOut` in `?debug=1` was empty all four times.

Other pages, same stories: AI & Tech, the software stocks leave the six, a science story takes the place. Health, the smoking ban stands once (3 outlets) and the free place is filled. Pop Culture, Business, Sports and Energy, no difference at 4:52 pm.

## Pairs newly joined or separated
Read in 20 recorded pools and the live pools of 1:23, 4:13, 4:46 and 5:04 pm, old build against new.

**Joined**
- Every two headlines on the California storm: "Massive winter storm drenches Southern California ...", "New Year's storm batters California ...", "California starts new year drenched ...", "Massive storm ramps up in Southern California", "Winter storm batters California ...", "Prolonged winter storm drenches California ...", "New Year starts in California with more drenching rains ...", "During California Storm, Altadena Tornado Flips a Trailer ...", "California Storm Photos ...".
- "Blizzard conditions snarl Midwest holiday travel" with "Winter storm brings heavy Midwest snow, threatens Christmas travel" and with "Heavy snow from winter storm hits Midwest ahead of Christmas travel" (recorded; one storm).
- "Lifelong smoking ban for under-18s starts in UK" with "Law creating 'smoke-free generation' enters into force in UK". On Health "What to Know About the UK's New Smoking Ban ..." goes with them: 3 outlets.

**Separated**
- The Waltz headline from: "Trump orders new strikes on Iran ...", "Trump gets Iran strikes in under the wire ...", "Trump launches new strikes on Iran ...", "Trump reportedly meets with aides ...", "Scoop: Trump, Eisenkot speak ahead of New Year's Day U.S. meeting on Iran", "Himes: Trump Striking Cuba ...", "Trump officials say China and possibly Russia are helping Cuba with drones", "Iran to Host Talks With Regional Powers ...", "Trump Meets National-Security Team on Iran ...", "Trump celebrates New Year at Mar-a-Lago ...", "Trump says he expects Castros to leave Cuba ...".
- "Storm Eric slams France ..." from "California Storm Photos ...".
- "Oil Prices Jump 5.7% as Trump Weighs New Iran Strikes" and "Oil prices post biggest annual gain in 5 years as Trump weighs renewed Iran strikes" from "Trump Weighs Fresh Round of Iran Strikes, Report Says": two are about oil.
- "A draft for China's new AI law ..." from "Trump signs a bill banning imports ... of cars ...".

No wrong join. No story of three or more outlets fell apart: the Iran story went from 6 headlines to 4 (4:46 pm) and from 7 to 5 (5:04 pm) because the two Waltz headlines left it.

## The follow-up (the one that standing rule 9 allows)
The live check at 6:01 pm CT, after the merge, found a fault in R181's own rule: the truck explosion in New York, 12 outlets, stood on Home under "Preliminary 3.0-magnitude earthquake rattles Los Angeles as city battles mega storm". The old build did the same. Two causes, both in how headlines are grouped:
- "New York" counted as two shared names, so a law of New York State joined the explosion. It now counts as one (`offStrike` in `importance/roundup.js`).
- "Preliminary" at the start of a headline counted as a place, and an earthquake and an explosion are both disasters (`COMMON` in `clustering/entity.js`).

The live pools of 4:13, 4:46, 4:52, 5:04, 6:01 and 6:06 pm, old grouping against new: the explosion keeps every headline of its own (11 in each, 9 outlets) and stands in the six every time. What came apart was wrong: the RAISE Act story, "A look at state tech laws ...", the earthquake, "New York rings in the New Year ...", "Mamdani's first year ...", "Mullion Sold to Foggy Bottom Farm in New York", "Minnesota Vikings at New York Jets". Joined: "New York's AI safety law takes effect ..." with the RAISE Act story. Tests: `biggest-r181`, three new checks, two fail on the build before.

## Gates, after the last change of code and tests (the follow-up)
- Suites without a browser: 226 of 226. Browser suites: 114, only the allowed four fail (`alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`); `newspages-r174` and `startup-taps-r68` 0 failures. Sweep 410 of 410.
- First load 177,977 B, 323 B free. `api/` 12 files. Requests to the app's own services on Home, AI & Tech and Pop Culture: the same number as before Round 28. No AI call.
- Startup race against the build before Round 28, all pass. Phone: 95 of 100 taps within 100 ms (96 before), median 49 (51), longest slice 30 (31), longest gap 133 (150).
- First paint: from 20 ms sooner to 8 ms later.
- Movement: Home 0 at 393 and 500 px. AI & Tech at 500 px jumped in 2 of 232 loads on each build (worst .67 on both, an old and rare jump, not fixed). Pop Culture at 1106 px: .0464 in 2 of 60 loads on the new build, .019 in 8 of 60 on the old one. The other pages as before; Business at 820 px is .0242 or .0256 on both builds, by timing.

## Decisions I made
- "As wide or wider" is counted in outlets: a story with six or more may take the place of any row with fewer, except the first.
- North America is one place to a storm, and one name ("Storm Eric" in France and the UK) is one storm.
- A town's own storm news, and a game put off because of the storm, are not the storm.
- A two-part headline still belongs to the country of its second part when the first part names the same one ("UK withdraws embassy staff from Iran as Trump weighs ...").
- Room on the first load: the report's texts moved into a file that is only loaded with `?debug=1`; lazy files no longer list what the page already has; four small shared pieces are one file; the preload helper for old Safari versions is out (they load the same files a moment later). No new request.
- The follow-up changes how headlines are grouped on every page. I did it because a 12-outlet story was hidden and every pair that came apart in six live pools was wrong.
- `formats.js` is frozen, so "New Year" is taken out of a headline where the links are made.

## Found, not fixed (outside the units)
- At 6:01 pm the strikes on Iran hold two of the six: "U.S. and Israel launch major strikes against Iran" and "Trump Cites Iran's Conduct ... in Announcing the New Strikes".
- `wideOut` in `?debug=1` can name a story that does stand, when a second copy of it waits behind ("Making a Murderer", 6:01 pm).
- **At 4:46 pm the strikes on Iran began. Home had "U.S. and Israel launch major strikes against Iran" (Axios, 3 minutes old) under "+10 more on" and in Also moving, while an older headline ("'nothing imminent' on Iran strikes") led the Iran story.** The old build does the same with the same stories. The newest headline of a story does not take its lead until more outlets carry the news. By 5:04 pm the strikes led Home with 7 outlets; the Axios headline still stood apart in Also moving.
- Trending can count more outlets than Home for one story, because it groups by topic.
- Trending on Home sometimes shows "Around The Web: Stories You Will Want To Read" and rows from Google Trends.
- Business, Top now: "What Warren Buffett's Investing Philosophy Can Teach Stock Buyers in 2027". Pop Culture, Top Headlines: "'The Thing' Meets 'Blade Runner' in This Wild 2-Season Sci-Fi Horror Series". Neither is one of R184's forms.
- Today's Energy row was a market column ("AMERICAN ENERGY SNAPSHOT ...").
