# Batch BS: Today at a glance, for each page and overall (Round 25, R163 to R168)

All times are Central (CT), read from the clock. Start: **Thursday, December 31, 2026, 8:28 pm**, from `d4cf369`. Feed check at 8:33 pm: the live feeds cannot be reached from here, so recorded pools were used. Merge and production times stand in the pull request and in the closing message.

## Units
| unit | label | proof |
|---|---|---|
| R163 For Me, edited where it stands | DONE | LNG, Natural gas and Oil prices added one after the other on Home: all three followed, all three shown, at most two stories each, the tapped row moved 0 px. Edit in the heading on Home and Sports. `forme-edit-r163`: 7 failures on `d4cf369`, 0 now |
| R164 One story, one place | DONE | The six tariff headlines are one story; refined copper, Mexican cars and Canada's answer are not in it. Year lists and the investing lesson stay in Latest. `tariff-r164`: 12 failures before, 0 now |
| R165 Today on Home | DONE | Six rows, six stories, none in Top Stories, on two evenings. `glance-r165` (today): 41 failures before, 0 now |
| R166 What's happening | DONE | A button on all six pages, three lines each, no line repeats its headline. `glance-r165` (happening): 30 failures before, 0 now |
| R167 The full picture | DONE | `/stateofplay` is named Today: News and six pages, three stories each with a sentence, then Trending. Two taps from every page. `glance-r165` (full): 80 failures before, 0 now |
| R168 No ghost rows | DONE | Reproduced first: two rows with one link. One row for a link, one key for a row. `ghost-r168` fails on `d4cf369`, 0 failures now |

Switches, all on, each tried alone in the off position on Home, Energy and `/stateofplay` at 1106 px: `FORME_EDIT`, `TARIFFS`, `LISTS_WAIT`, `TODAY`, `HAPPENING`, `FULL`, `ONE_ROW`. Files: `STATUS.md`.

## The five sizes
On the real page, by touch up to 1106 px and by click at 1440 px, light and dark, clock fixed at 8:24 pm CT on December 31, 2026, browser in the America/Chicago time zone. **Chromium at iPhone and iPad size, not a real iPhone or iPad**: WebKit is not installed here.

| unit | 393 x 852 | 430 x 932 | 820 x 1180 | 1106 x 829 | 1440 x 900 |
|---|---|---|---|---|---|
| R163 For Me edit | pass | pass | pass | pass | pass |
| R164 one story, one place | pass | pass | pass | pass | pass |
| R165 Today on Home | pass | pass | pass | pass | pass |
| R166 What's happening | pass | pass | pass | pass | pass |
| R167 the full picture | pass | pass | pass | pass | pass |
| R168 no ghost rows | pass | pass | pass | pass | pass |

On phones there is no full search panel; the small search field inside a page had the same fault and got the same fix, so that is what R168 tests there.

## Two evenings in Today
**Which news is real:** the tariff headlines, the Wall Street Journal list, the Motley Fool lesson, the bowl question and "See the photos" come from the brief. All other stories, sentences and prices below were written for the test.

| page | December 31, 8:24 pm | another evening |
|---|---|---|
| Business & Markets | Oil falls 3% as OPEC+ agrees to raise output in February (1h) | Target cuts 1,800 corporate jobs before the new year (1h) |
| Energy | Freeport LNG shuts one train after power failure (1h) | Diablo Canyon reactor wins 20-year extension (1h) |
| AI & Tech | Nvidia delays its next data center chip to late 2027 (2h) | Google opens its video model to all developers (1h) |
| Sports | Ohio State beats Oregon 31-24 to reach the semifinal (45m) | Rockets beat Lakers 118-109 for ninth straight win (1h) |
| Health | FDA approves first pill for sleep apnea (3h) | Measles outbreak in Utah passes 300 cases (5h) |
| Pop Culture | Beyoncé cancels two Houston shows after stage accident (3h) | Netflix cancels three series in one day (4h) |

## What's happening, six pages
| page | lines |
|---|---|
| Business & Markets | S&P 500 6,912, +0.4% · Dow 48,211, −0.2% · Nasdaq 23,905, +0.7% / Brent settled at $61.20 a barrel after the group said it would add 200,000 barrels a day. (CNBC Business, 1h) / The White House said the new rate takes effect on January 15 and covers finished vehicles and most engines. (CNBC Top News, 30m) |
| Energy | WTI crude $57.31, −3.0% · Henry Hub gas $4.38, +6.0% / Brent settled at $61.20 a barrel after the group said it would add 200,000 barrels a day. (Oilprice.com, 1h) / The Texas plant told regulators the unit would be down for at least five days. (Natural Gas Intelligence, 1h) |
| AI & Tech | The 140-person team builds hands for warehouse machines and will report to the hardware group. (TechCrunch, 1h) / Suppliers were told that a packaging fault cut yields below half in the first test runs. (Ars Technica, 2h) / Regulators in Brussels said users were not given a real choice, and the company plans to appeal. (The Verge, 4h) |
| Sports | A fourth-quarter interception at the 9-yard line ended the last Oregon drive. (ESPN, 45m) / The contract is worth $400 million over ten years, the most ever for a pitcher. (ESPN MLB, 3h) / Davis Mills will start against Indianapolis with the division title at stake. (ESPN NFL, 2h) |
| Health | In trials of 1,094 adults the drug cut breathing stops by more than half over a year. (ScienceDaily Health, 3h) / Nearly 33,000 patients were admitted last week, and children under five were hit hardest. (5h) / Researchers followed 412,000 people in Britain for eleven years. (6h) |
| Pop Culture | No one was hurt when a lighting rig fell during a rehearsal on Wednesday. (Billboard, 3h) / Three quarters of the total came from outside the United States, led by China and France. (Variety, 2h) / She spent nine years at Universal and starts on February 1. (Variety, 3h) |

## Newly joined pairs
Twelve recorded pools, 4,992 stories. The only newly joined pairs are the fifteen among the six tariff headlines. Six wrong joins of before are gone (a tariff on Canadian steel and Canada's answer with the car tariff). No story with three or more outlets is lost.

## Movement
Total movement of the page while it loads, same stories on both builds.

| page | 393 | 430 | 500 | 820 | 1106 | 1440 |
|---|---|---|---|---|---|---|
| Home | 0 → 0 | 0 → 0 | 0 → 0 | 0.002 → 0.002 | 0.070 → 0.025 | 0.052 → 0.025 |
| AI & Tech | 0 → 0 | 0 → 0 | 0 → 0 | 0.002 → 0.002 | 0.006 → 0.006 | 0.005 → 0.005 |
| Business | 0 → 0 | 0 → 0 | 0 → 0 | 0.044 → 0.041 | 0.054 → 0.032 | 0.048 → 0.027 |
| Energy (opened straight) | 0.699 → 0.650 | 0.746 → 0.686 | 0 → 0 | 0.254 → 0.254 | 0.039 → 0.039 | 0.027 → 0.027 |
| Health | 0 → 0 | 0 → 0 | 0 → 0 | 0.381 → 0.381 | 0.006 → 0.006 | 0.007 → 0.007 |
| Sports, its largest jump (opened straight) | 0.262 → 0.249 | 0.784 → 0.439 | 0 → 0 | 0.475 → 0.375 | 0.725 → 0.605 | 0.767 → 0.668 |
| Pop Culture | 0 → 0 | 0 → 0 | 0 → 0 | **0.2567 → 0.2581** | 0.032 → 0.032 | 0.027 → 0.027 |
| Markets | 0 → 0 | 0 → 0 | 0 → 0 | 0.134 → 0.134 | 0.276 → 0.276 | 0.222 → 0.222 |

One cell is higher: Pop Culture at 820 px, by 0.0014. The cause is R164, not the new parts: "The 25 best albums of 2026" no longer takes a top place there and stands under "Last hour", so the page is a few pixels different while it loads. Without that one headline both builds give 0.2856.

## Decisions I made
- On phones the "What's happening" button has its own 44 px row: there is no room beside refresh, Listen and settings. From 820 px it stands in the row of the name.
- On Energy and Business the price line is the first of the three; two stories follow. Brent is not one of the prices the app loads, so it is not in the price line: no new request was allowed.
- Today is picked after Top Headlines and Houston stand, and avoids their stories. Rows that are filled stay until a refresh.
- On phones and the iPad held upright Today waits for the page to be complete before it fills its rows; its room is there from the start. Filling it earlier moved the page on a return visit.
- "The Briefing" and "Full picture" are the last line of Today. The old "Today's Briefing" box comes back if `TODAY` is switched off.
- To make room, four small parts (the voices strip, Following, pull to refresh, the energy banner) moved out of the first load, unchanged.
- On Markets the button is the last one in the row, so nothing that loads beside it pushes it.
- Six older tests described the page before this round (the first block of the right column, the height of the phone's name row, where the way to the Briefing stands, which parts Listen knows). They now describe the new one.

## Found, not fixed
- AI & Tech at 1106 px, CB's iPad on its side, scrolls 26 px sideways: "See all →" of Trending sticks out. The live build does the same.
- "See the photos: New Year's celebrations" can still take a Top Stories place on Home.
- Canada's own tariff in answer is not the same story, but still counts as the same subject as the car tariff.
- Sports opened straight from a link on a phone jumps in about one load of five, on live as here (0.78 there, 0.44 now).
- Pages other than Home and AI & Tech still move a good deal at 820 px while they load, as on live.

## Gates (ended 11:00 pm, all after the last change to code and tests)
| gate | result |
|---|---|
| Non-browser suites | 210 of 210, counted again this round: 196 in `test/visual` and 14 beside the code |
| Browser suites | 121 of 125; the other four are the allowed ones: `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`. `startup-taps-r68` passed three of three |
| Consistency sweep | 410 of 410 |
| Startup race, against `d4cf369` | pass on iPad and phone, no tie-break. Taps at the 95th percentile: 86 → 85 ms and 78 → 87 ms (limit +25%) |
| First paint, against `d4cf369`, middle of 10 loads | 393 px: 120 → 124 ms, return 156 → 156; 500 px: 124 → 124 and 156 → 160; 1440 px: 116 → 108 and 148 → 152; 393 px at a third of the speed: 336 → 364 and 416 → 420. Limit 50 ms |
| Movement at 393 and 500 px | Home 0 and AI & Tech 0 |
| First load | 177,986 B, limit 178,300: 314 B free |
| Files in `api/` | 12 |
| AI calls added | none |
