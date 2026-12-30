# Batch BR: search that answers, on every screen (Round 24, R158 to R162)

All times are Central (CT), read from the clock. Start: **Wednesday, December 30, 2026, 9:07 am**, from `205e45d`. Merge and production times stand in the pull request and in the closing message.

## Units
| unit | label | proof |
|---|---|---|
| R158 Results hold only matches | DONE | Ten words, one topic and one source on Home, Business, Energy, AI & Tech, Health and Pop Culture: 168 filtered pages, 406 stories on them, every one a match. `results-r158`: 151 failures on `205e45d` at 393 px alone, 0 now at all sizes |
| R159 Search works on every page | DONE | 19 pages at four sizes: tap, type, an answer, close, same page, same place. `everywhere-r159`: 39 failures before at 393 px, 0 now |
| R160 Curly quotes | DONE | “wall street” gives the same list as "wall street" in both places. `quotes-r160`: 11 failures before, 0 now |
| R161 Listen and money | DONE | The four rows of the brief, 19 more, and 1,355 recorded headlines with a number (343 with money or a percentage): no word glued to the next. `money-r161`: 18 failures before, 0 now |
| R162 The gap under the paragraph | DONE | Two sentences: 14 px at 393, 26 at 430, 26 at 820, 28 at 1440 (177, 200, 105 and 143 before). `gap-r162`: 3 failures before at 393 px, 0 now |

Switches, all on: `ONLY_MATCHES`, `SEARCH_EVERYWHERE`, `CURLY`, `MONEY_WORDS`, `SNUG`. Files: `STATUS.md`.

## The four sizes
On the real page, by touch up to 820 px and by click at 1440 px, clock fixed at 9:04 am CT on December 30, 2026. **Chromium at iPhone and iPad size, not a real iPhone or iPad**: WebKit is not installed here. The keyboard is a screen made 336 px shorter.

| unit | 393 x 852 | 430 x 932 | 820 x 1180 | 1440 x 900 |
|---|---|---|---|---|
| R158 only matches | pass | pass | pass | pass |
| R159 every page | pass | pass | pass | pass |
| R160 curly quotes (one rule for all sizes, tested without a page) | pass | pass | pass | pass |
| R161 spoken money (one rule for all sizes, tested without a page) | pass | pass | pass | pass |
| R162 the gap | pass | pass | pass | pass |

At 820 and 1440 px there is no small field: R158 is tested there with the topic and the source filter. The source list only appears when one of the reader's sources is down, so the test gives the reader one that fails. R162 also passes at 360, 500 and 1180 px. Dark was looked at for R162 at 430 px.

## What Search does on each page
| page | phone, before | phone, now | iPad and desktop, before and now |
|---|---|---|---|
| Home, Business, Energy, AI & Tech, Health, Pop Culture, Comedy | small field, but only near the top of the page: further down the tap showed nothing | small field from anywhere; Clear closes it and goes back to where you were | full search |
| Briefing, Markets, Trending, Voices, Radar, Podcasts, Sources, Saved, State of Play, a topic page, Mailbox Money | a field that changed nothing on the page | full search, ready to type | full search |
| Sports | a field; with no match it said the sports feeds are slow | full search, ready to type | full search |
| Social | there is no page with that name in the app | - | - |

The search field in the More sheet lost its letters after the first one. It now carries what you type into the small field or the full search.

## The Briefing, movement
Total movement of the page while the news arrives and the paragraph is written, same stories on both builds.

| size | two sentences | five sentences | none |
|---|---|---|---|
| 393 | 0.0001 → 0.0001 | 0.0029 → 0.0001 | 0.159 → 0.077 |
| 430 | 0.0001 → 0.0001 | 0.0001 → 0.0001 | 0.163 → 0.078 |
| 820 | 0 → 0 | 0 → 0 | 0.090 → 0.053 |
| 1440 | 0 → 0 | 0 → 0 | 0.046 → 0.024 |

A paragraph longer than its room is cut at the last line that fits, with "Show all" (44 px high). The list moves only when you tap it.

## Without a filter
Home, Business, Energy, AI & Tech, Health and Pop Culture at 393, 500, 820 and 1440 px: the same stories in the same order on both builds, wide scan included. No story with three or more outlets is gone.

## Decisions I made
- Sports, Markets, topic pages and Mailbox Money get the full search, not the small field: their pages are not one list of stories.
- Opening the small field takes the page to the top, where the field and the first result are. Clear brings you back.
- While a filter is on, results are always newest first, and the page's lead stands among them.
- Top Stories and Top Headlines are kept as they were while a filter is on, so they come back unchanged. My first version reshuffled AI & Tech after a search; the test caught it.
- A topic word is looked for in headline and description, not in the source, as before. A space at the end of a search word is ignored.
- "No results" promises web results below only when there are some.
- The search fields use 16 px letters on phones. Below that an iPhone zooms in and pushes the first result away.
- "$1" is "one dollar", "$0.75" is "seventy-five cents", "$3-4 billion" is "three to four billion dollars", "US$5" drops the US, "$45m" is read as million.
- A short paragraph stands in the middle of its room, so what is left over is shared above and below.
- The times and outlet counts of the test morning are mine, and so are the sentences: the AI cannot be called from here.

## Found, not fixed
- Radar is 5 px wider than a 393 px phone.
- "6,912.4" is still spoken wrongly outside Markets.
- The web search behind the small field starts again with each letter and does not cancel the one before, so an older answer can land late.
- The `/` key on desktop looks for search fields that are no longer there.
- A trending pill on State of Play sets a search without leaving the page.
- Web results need three letters.
- A phrase cannot be left out of a search (-"wall street"), with either kind of quote.

## Gates (ended 10:47 am, all after the last change to code and tests)
| gate | result |
|---|---|
| Non-browser suites | 219 of 219 (217 and two new) |
| Browser suites | 107 of 111; the other four are the allowed ones: `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`. `more-cold-r59`, a speed test, failed once while other suites shared the machine (217 ms, limit 150) and passed five of five alone (35 to 129 ms; `205e45d` 20 to 97 ms) |
| Consistency sweep | 410 of 410 |
| Startup race, against `205e45d` | pass on iPad and phone, no tie-break. Taps at the 95th percentile: 133 → 122 ms and 124 → 121 ms |
| First paint, against `205e45d`, middle of 10 loads | 393 px: 168 → 160 ms, return 160 → 144; 500 px: 172 → 168 and 152 → 148; 1440 px: 144 → 160 and 132 → 132; 393 px at a third of the speed: 396 → 404 and 272 → 268. Limit 50 ms |
| Movement at 393 and 500 px | Home 0 in 40 loads, first and return; AI & Tech 0 in 16 alternating loads. One earlier load of AI & Tech, with the suites running beside it, jumped (0.76) |
| Movement at 1440 px | Home 0.032 → 0.032 |
| First load | 177,557 B, limit 178,300 |
| Files in `api/` | 12 |
