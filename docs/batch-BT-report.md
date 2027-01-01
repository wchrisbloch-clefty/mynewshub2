# Batch BT: better picks for Today (Round 26, R169 to R173)

All times are Central (CT), read from the clock. Start: **Thursday, December 31, 2026, 11:14 pm**, from `9fa2c04`; main had not moved. The live feeds cannot be reached from here, so the headlines the booth read at 11:10 pm and the recorded pools were used. Merge and production times stand in the pull request and in the closing message.

## Units
| unit | label | proof |
|---|---|---|
| R169 Today picks news | DONE | None of the four stories that stood in Today is picked; each of those rows shows one of the page's own. Business and Sports keep theirs. Nothing but a podcast on Health: "Quiet today". `picks-r169` (r169): 61 failures on `9fa2c04`, 0 now |
| R170 The big stories | DONE | The storm, the tariffs and the oil price are on the full page. Energy's button: prices, the oil price, Texas gas. `picks-r169` (r170): 91 failures before, 0 now |
| R171 Fillers leave Top Stories and Top now | DONE | Outlook, "Prediction: The 1 ...", car review, "Around The Web" and "See the photos" take no place while news waits; no page gets shorter. `picks-r169` (r171): 87 checks pass now, on `9fa2c04` it fails at every size |
| R172 A sentence ends where it ends | DONE | `... “misbehaving.”` ends there, straight and curly. `picks-r169` (r172): 5 of 5 failures before, 0 now |
| R173 Nothing sticks out | DONE | 26 px sideways at 1106 px before, 0 now, on all seven pages, 820 to 1440 px, light and dark. `picks-r169` (r173): 49 failures before, 0 now |

The rules are also tested without a browser in `picks-rules-r169`, with other headlines than the brief's, and it checks that no name from the brief is in the code. Switches, all on: `NEWS_ONLY`, `BIG_FIRST`, `FILLERS_WAIT`, `QUOTE_END`, `HEAD_FITS`. Files: `STATUS.md`.

## Why the California storm was missing
Not its rank: its description. The full page took only stories with a sentence of their own, and a story that comes in through Google News has none. So a story from six outlets was thrown out before anyone counted outlets. This was proven with a copy of that story on the recorded pools; the live feed itself could not be seen from here. Now it stands with headline, outlet and age.

## The five sizes
On the real page, by touch up to 1106 px and by click at 1440 px, light and dark, clock fixed at 11:10 pm CT on December 31, 2026, browser in the America/Chicago time zone. **Chromium at iPhone and iPad size, not a real iPhone or iPad**: WebKit is not installed here.

| unit | 393 x 852 | 430 x 932 | 820 x 1180 | 1106 x 829 | 1440 x 900 |
|---|---|---|---|---|---|
| R169 Today picks news | pass | pass | pass | pass | pass |
| R170 full page and button | pass | pass | pass | pass | pass |
| R171 fillers | pass | pass | pass | pass | pass |
| R172 sentence end | pass | pass | pass | pass | pass |
| R173 Trending heading | not asked | not asked | pass | pass | pass |

R173 was also measured at 1101, 1194 and 1280 px.

## Today, from the headlines of 11:10 pm
| page | picked | |
|---|---|---|
| Business & Markets | Trump hits refined copper imports with 15% tariff | real |
| Energy | Oil prices post biggest annual gain in 5 years as Trump weighs renewed Iran strikes | real |
| AI & Tech | Meta A.I. Chief Apologizes to Colleagues for Comments About A.I. and Human Workers | real |
| Sports | Matt Zollers throws 3 TD passes as Missouri beats Baylor 31-28 in fight-filled Texas Bowl | real |
| Health | A tiny chip reveals a hidden weakness in a rare kidney cancer | real |
| Pop Culture | Kiefer Sutherland charged with three misdemeanors after alleged assault of Uber driver | real |

## The full page
| part | stories |
|---|---|
| News | California storm, 6 outlets, headline alone (event and count real, wording invented) / Supreme Court rejects challenge to Texas voting map (invented) / Ukraine and Russia trade prisoners in New Year exchange (invented) |
| Business & Markets | Trump hikes Canada auto tariffs to 35% (real) / Trump hits refined copper imports with 15% tariff (real). Two only: nothing else passed |
| Energy | Oil prices post biggest annual gain ..., headline alone (real) / Texas Natural Gas Cash Prices Sink Below $1 ... (real) / Houthis deploy mines at oil chokepoint ... (real) |
| AI & Tech | Meta A.I. Chief Apologizes ... (real) / Anthropic to audit data practices ... (real) / The FCC authorizes Nvidia-backed Starcloud ..., headline alone (real) |
| Sports | Matt Zollers throws 3 TD passes ... (real) / Rockets trade for a center (invented) / Kentucky wins at the buzzer (invented) |
| Health | A tiny chip ... (real) / Scientists unlock nature's secret recipe ... (real) |
| Pop Culture | Kiefer Sutherland charged ... (real) / Singer cancels a Boston show (invented) / Comic returns to late night (invented) |

## What's happening, six pages
Descriptions were not recorded, so every sentence below is invented; it stands under a real headline unless marked. Prices are made up.

| page | lines |
|---|---|
| Business & Markets | S&P 500, Dow, Nasdaq / The White House said the new rate takes effect on January 15 and covers finished vehicles and most engines. / The duty starts on February 1 and spares ore and scrap. |
| Energy | WTI crude, Henry Hub gas / **Oil prices post biggest annual gain in 5 years as Trump weighs renewed Iran strikes** (real headline in place of a sentence) / Waha hub traded at 84 cents on Thursday, its lowest in six weeks. (under the real Texas gas headline) |
| AI & Tech | He told staff in a memo that his remarks on a podcast were careless. / Two outside firms will report to the board by the end of March. / **The FCC authorizes Nvidia-backed Starcloud ...** (real headline) |
| Sports | Two players from each side were sent off after a scuffle in the third quarter. / Rockets trade for a center (invented headline) / Kentucky wins at the buzzer (invented headline) |
| Health | Cells from 40 patients stopped growing when one enzyme was blocked. / Two enzymes in a tropical plant fold the molecule in a single step. |
| Pop Culture | Police in Los Angeles said the driver was not badly hurt, and a hearing is set for January 20. / Singer cancels a Boston show (invented headline) / Comic returns to late night (invented headline) |

## Every Today row that changes on the recorded pools
19 rows. "Recorded" pools are real headlines; "mixed" are rebuilt from a booth report; "made up" are written by Code, some of them word salad for speed tests. No real news story loses its row to a feature.

| pool | page | before | after |
|---|---|---|---|
| `live` (made up) | Sports | Ukraine questions zoo brewery after locksmith doubles down on vineyard delay | Senate draws fire for permit boycott after glass artist questions library rescue |
| `big` (made up) | Business | Google abruptly loses refinery near Tulsa after contract review 93 | Kroger unanimously cuts clinic near Kansas after battery review 12 |
| `big` (made up) | Energy | Kroger suddenly approves pipeline near Denver after budget review 66 | Airbus again drops bridge near Idaho after refinery review 82 |
| `big` (made up) | Sports | Airbus formally freezes forecast near Dallas after orchard review 41 | Spotify formally approves vaccine near Vermont after budget review 38 |
| `big` (made up) | Pop Culture | Target again tests warehouse near Dallas after pipeline review 31 | Equinor abruptly loses merger near Tulsa after airport review 24 |
| `tech` (recorded) | Energy | AMERICAN ENERGY SNAPSHOT: Who Sets the Price of Oil? How a Global Market Decides - EnergyNow.com | Private survey of oil inventories shows a headline crude oil build vs. small draw expected - TradingView |
| `tech` (recorded) | AI & Tech | The 21 top consumer, edtech, and social impact startups from this year’s Battlefield | FTC sues Roblox for allegedly deceiving parents about child safety |
| `tech` (recorded) | Sports | Broncos' depth chart for today's game vs. Bills [2] | Jaxson Dart returns to practice field, but 2026 return remains a "stretch" - NBC Sports |
| `tech` (recorded) | Health | Boosting one protein helps the brain clear its own Alzheimer’s plaques | Japanese scientists discover a powerful anti-aging compound in aged garlic |
| `tech` (recorded) | Pop Culture | Marvel Teases the Return of Thanos in ‘Avengers: Secret Wars’ [2] | Domestic box office crosses the $10 billion mark for the first time all decade |
| `evening` (mixed) | Sports | Quarterback plans to enter transfer portal after bowl game [2] | Star receiver to enter transfer portal [2] |
| `dec30` (made up) | AI & Tech | Snap opens its glasses to developers | OpenAI ships a smaller model |
| `day2` (made up) | Pop Culture | Netflix cancels three series in one day [2] | Clint Eastwood honored at the Kennedy Center [2] |
| `editor-labels-r123` (recorded) | Energy | AMERICAN ENERGY SNAPSHOT: Who Sets the Price of Oil? How a Global Market Decides - EnergyNow.com | Private survey of oil inventories shows a headline crude oil build vs. small draw expected - TradingView |
| `editor-labels-r123` (recorded) | AI & Tech | Tiny trackers are unlocking the lives of insects | FTC sues Roblox for allegedly deceiving parents about child safety |
| `editor-labels-r123` (recorded) | Sports | Spurs have NBA Finals rematch vs. Knicks ‘circled’ for Christmas Day tilt [3] | Jaxson Dart returns to practice field, but 2026 return remains a "stretch" - NBC Sports |
| `editor-labels-r123` (recorded) | Health | Boosting one protein helps the brain clear its own Alzheimer’s plaques | Japanese scientists discover a powerful anti-aging compound in aged garlic |
| `editor-labels-r123` (recorded) | Pop Culture | Marvel Teases the Return of Thanos in ‘Avengers: Secret Wars’ [2] | Domestic box office crosses the $10 billion mark for the first time all decade |
| `editor-unseen-r123` (recorded) | Pop Culture | Michael Che admits the Weekend Update joke swap is getting "harder and harder" | Citadel, XO, Kitty, Brothers, and a bunch more series quietly canceled |

## Every part of the full page that changes
46 parts, none shorter than before. Left: what went out. Right: what came in.

| pool | part | out | in |
|---|---|---|---|
| `live` (made up) | News | (nothing) | Iran fires missiles near the Strait of Hormuz<br>Iran delays Spokane landfill orchard after economist Lund approves data center<br>Fed cuts refund permit while retired welder rejects monastery delay |
| `live` (made up) | Business | (nothing) | ERCOT calls for conservation as cold snap lifts demand on Tuesday<br>Brent crude spikes on Iran tensions on Tuesday<br>Trump threatens new tariffs on Europe auto industry on Tuesday |
| `live` (made up) | Energy | (nothing) | ERCOT issues winter alert as power demand surges in latest move<br>Trump delays merger turbine after bakery owner questions shipyard fee<br>Senate defends subway turbine after stage hand reverses ferry auction |
| `live` (made up) | AI & Tech | (nothing) | Houston pushes back on airport security overhaul in first interview since<br>Iran orders border wall contract despite GOP pushback<br>House votes to tighten chip exports to Beijing on Tuesday |
| `live` (made up) | Sports | (nothing) | Senate draws fire for permit boycott after glass artist questions library rescue<br>Ukraine questions zoo brewery after locksmith doubles down on vineyard delay<br>Ukraine delays lawsuit cannery after tax preparer opens turbine closure |
| `live` (made up) | Health | (nothing) | Houston pauses audit observatory as violin maker pushes back on sawmill strike<br>Houston orders clinic runway as beekeeper reviews archive rescue<br>Houston cuts casino reservoir as choir teacher rejects audit rescue |
| `live` (made up) | Pop Culture | (nothing) | Texas faces questions over Wichita sawmill merger after author Selma Quist pushes back on AI safety<br>Texas opens Tampa landfill clinic after Prof. Haddix reviews airport security<br>Texas draws fire for El Paso lawsuit lawsuit after pilot Joan Trask says Gaza ceasefire |
| `big` (made up) | Business | Disney quietly raises refinery near Oregon after lawsuit review 17<br>Amazon narrowly drops bridge near Boston after refinery review 54 | Kroger unanimously cuts clinic near Kansas after battery review 12<br>Chevron quietly opens airport near Reno after tariff review 75 |
| `big` (made up) | Energy | Kroger suddenly approves pipeline near Denver after budget review 66<br>Tesla again opens pipeline near Reno after hospital review 11 | Airbus again drops bridge near Idaho after refinery review 82<br>Shell narrowly tests warehouse near Oregon after pipeline review 3 |
| `big` (made up) | AI & Tech | Netflix again doubles tariff near Fresno after orchard review 92<br>Lyft formally tests battery near Kansas after vaccine review 95 | United unanimously rejects forecast near Boston after library review 84<br>FEMA undefined undefined undefined near undefined after undefined review 85 |
| `big` (made up) | Health | Cisco suddenly tests forecast near Alaska after vaccine review 26 | Tesla narrowly approves vaccine near Alaska after budget review 2 |
| `big` (made up) | Pop Culture | Target again tests warehouse near Dallas after pipeline review 31<br>Merck formally recalls bridge near Vermont after clinic review 34 | Nvidia abruptly blocks orchard near Dallas after satellite review 37<br>Delta abruptly cuts factory near Alaska after battery review 40 |
| `tech` (recorded) | News | (nothing) | Orlando Health hit by cyberattack built with ARTEX [2]<br>Exclusive: Trump names Jarrod Agen as White House communications director<br>Democrats rode a wave of frustration to power in 2026. Voters are still angry. |
| `tech` (recorded) | Business | (nothing) | ‘Obsolete in 15 Minutes,’ Says Donald Trump of NVIDIA’s Blackwell Chips. The Stock Has Surged 15% in a Week as [2]<br>Comcast co-CEO Brian Roberts to sell Versant stake to investor Len Blavatnik [2]<br>SpaceX stock donations sparked 2.3 million Trump Account sign-ups. There's still time to claim yours. [2] |
| `tech` (recorded) | Energy | (nothing) | Private survey of oil inventories shows a headline crude oil build vs. small draw expected - TradingView<br>eBay plans 24.9MW data center in Carson City, Nevada<br>Sovereign Green plots potential 1.2GW data center in Western Australia |
| `tech` (recorded) | AI & Tech | (nothing) | FTC sues Roblox for allegedly deceiving parents about child safety<br>Meta ordered to stop selling smart glasses in the Netherlands<br>France suspends online fine payments after ANSSI confirms compromise |
| `tech` (recorded) | Sports | (nothing) | Jaxson Dart returns to practice field, but 2026 return remains a "stretch" - NBC Sports<br>Clarity at QB for UCLA? Bruins officially get rehabilitating Nico Iamaleava back for 2027<br>Jared Goff Received Flamethrower in Lions' Holiday White Elephant Gift Exchange |
| `tech` (recorded) | Health | (nothing) | Japanese scientists discover a powerful anti-aging compound in aged garlic<br>Boosting one protein helps the brain clear its own Alzheimer’s plaques<br>Scientists find a surprisingly effective way to reduce irregular heartbeats |
| `tech` (recorded) | Pop Culture | (nothing) | Domestic box office crosses the $10 billion mark for the first time all decade<br>Carol's new toy looks as impatient as the rest of us in first set photo from Pluribus season 2<br>Cupertino creators politely ask reality to stop ripping off their "evil, incompetent techbro" plots |
| `evening` (mixed) | News | Eisenkot immediate plan includes hostage envoy, Trump told [6] | Clint Eastwood, tough-guy movie star and Oscar-winning director, dies at 96 [14]<br>Trump says his library foundation is buying Red Cross headquarters [8] |
| `evening` (mixed) | AI & Tech | (nothing) | Trump warns China chip curbs could return if talks fail [4] |
| `dec30` (made up) | News | (nothing) | Trump’s envoy lands in Kyiv for talks [4]<br>Clint Eastwood honored at the Kennedy Center [3] |
| `dec30` (made up) | Business | (nothing) | Stocks slip at the open<br>Regional bank merger wins approval<br>Snap shares jump after an upbeat forecast |
| `dec30` (made up) | Energy | (nothing) | Oil steadies before OPEC meeting<br>Snap freeze lifts gas demand in Texas<br>Grid operator warns of a tight January |
| `dec30` (made up) | AI & Tech | (nothing) | OpenAI ships a smaller model<br>Snap opens its glasses to developers<br>Chip export rules tighten again |
| `dec30` (made up) | Sports | (nothing) | Texans rest their starters<br>Kentucky wins at the buzzer<br>Rockets trade for a center |
| `dec30` (made up) | Health | (nothing) | Vaccine uptake rises among adults<br>Trump signs a drug price order<br>Nuclear medicine shortage eases |
| `dec30` (made up) | Pop Culture | (nothing) | Dune sequel holds the top spot<br>Snap verdict: the finale sticks its landing<br>Film festival names its jury |
| `dec29` (mixed) | Sports | (nothing) | Oklahoma State beats Clemson 44-21 in Pop-Tarts Bowl [4] |
| `dec31` (made up) | Health | Study links two cups of coffee a day to lower stroke risk | Vaccine uptake rises among adults |
| `editor-labels-r123` (recorded) | News | (nothing) | King Charles’s Christmas speech calls for compassion in an age of rapid tech advances [2]<br>Hilary Swank gives birth to her third child at age 52 [2]<br>Exclusive: Trump names Jarrod Agen as White House communications director |
| `editor-labels-r123` (recorded) | Business | (nothing) | Comcast co-CEO Brian Roberts to sell Versant stake to investor Len Blavatnik [2]<br>‘Obsolete in 15 Minutes,’ Says Donald Trump of NVIDIA’s Blackwell Chips. The Stock Has Surged 15% in a Week as [2]<br>SpaceX stock donations sparked 2.3 million Trump Account sign-ups. There's still time to claim yours. [2] |
| `editor-labels-r123` (recorded) | Energy | (nothing) | Private survey of oil inventories shows a headline crude oil build vs. small draw expected - TradingView<br>eBay plans 24.9MW data center in Carson City, Nevada<br>Sovereign Green plots potential 1.2GW data center in Western Australia |
| `editor-labels-r123` (recorded) | AI & Tech | (nothing) | FTC sues Roblox for allegedly deceiving parents about child safety<br>Meta ordered to stop selling smart glasses in the Netherlands<br>France suspends online fine payments after ANSSI confirms compromise |
| `editor-labels-r123` (recorded) | Sports | (nothing) | Jaxson Dart returns to practice field, but 2026 return remains a "stretch" - NBC Sports<br>Clarity at QB for UCLA? Bruins officially get rehabilitating Nico Iamaleava back for 2027<br>Jared Goff Received Flamethrower in Lions' Holiday White Elephant Gift Exchange |
| `editor-labels-r123` (recorded) | Health | (nothing) | Japanese scientists discover a powerful anti-aging compound in aged garlic<br>Boosting one protein helps the brain clear its own Alzheimer’s plaques<br>Scientists find a surprisingly effective way to reduce irregular heartbeats |
| `editor-labels-r123` (recorded) | Pop Culture | (nothing) | Domestic box office crosses the $10 billion mark for the first time all decade<br>Carol's new toy looks as impatient as the rest of us in first set photo from Pluribus season 2<br>Cupertino creators politely ask reality to stop ripping off their "evil, incompetent techbro" plots |
| `editor-unseen-r123` (recorded) | News | (nothing) | Winter storm hinders travel with snow, rain, flooding [2]<br>King Charles III's Christmas speech calls for compassion in an age of rapid tech advances [2]<br>While Fighting the U.S. Abroad, Iran Wages a Relentless War on Dissent at Home |
| `editor-unseen-r123` (recorded) | Business | (nothing) | OpenAI’s ‘wedding’ report shows the risks of humanizing AI, experts say [2]<br>Trump signs farm bill into law, shoring up ag safety net and delaying SNAP cuts<br>Stake in Golden State Warriors parent company being sold at roughly $11 billion valuation |
| `editor-unseen-r123` (recorded) | Energy | (nothing) | API reports a surge in US crude stocks – Trading Economics - https://www.engine.online/<br>Michigan renews antitrust lawsuit against major oil companies after setback<br>U.S. Oil Rig Count Continues to Creep Up |
| `editor-unseen-r123` (recorded) | AI & Tech | (nothing) | SpaceX just seized the "holy grail" of rocketry on the mudflats of South Texas<br>Slate starts truck production, says deliveries will start in 2026<br>Palo Alto Networks to acquire Terra Security to tackle AI security threats |
| `editor-unseen-r123` (recorded) | Sports | (nothing) | Historic National Open Dropped From Reduced PGA Tour Schedule [2]<br>Mike Green ruled out, Kyle Hamilton listed as questionable for Ravens<br>Christian Gonzalez was fined for hit on Patrick Mahomes on Chiefs’ final offensive play - NBC Sports |
| `editor-unseen-r123` (recorded) | Health | (nothing) | This simple upgrade to the Mediterranean diet cuts diabetes risk by 31%<br>Stanford scientists discover a surprising way to reverse memory loss through the gut<br>These 3 common sleep habits may be quietly aging your brain |
| `editor-unseen-r123` (recorded) | Pop Culture | (nothing) | Citadel, XO, Kitty, Brothers, and a bunch more series quietly canceled<br>Rick Du Brow, Longtime TV Columnist for UPI, Los Angeles Herald-Examiner and L.A. Times, Dies at 94<br>Johnny Depp's Christmas Carol Movie Removed From 199 Theaters On Christmas Week |
| `dec12fix.mjs:GENERAL` (mixed) | News | (nothing) | Wildfire forces evacuation of thousands near Los Angeles foothills<br>Senate passes stopgap bill as Schumer and Thune strike deal<br>Israeli strikes kill dozens across Gaza as ceasefire talks stall |
| `dec12fix.mjs:SPORTS` (mixed) | News | (nothing) | LSU fires coach Brian Kelly after blowout loss to Texas A&M<br>Chiefs sign veteran kicker after injury to starter<br>Bruins trade captain to Oilers in blockbuster deal |

## Movement
Total movement of the page while it loads, same stories on both builds, `9fa2c04` → now. Highest load of each build; where two loads differed, highest of 7 to 27. A page that shows two numbers far apart on both builds (Health, Energy and Business on a phone, Markets) either jumps or not, by what answers first.

| page | 393 | 430 | 500 | 820 | 1106 | 1440 |
|---|---|---|---|---|---|---|
| Home | 0 → 0 | 0 → 0 | 0 → 0 | 0.002 → 0.002 | 0.031 → 0.031 | 0.032 → 0.032 |
| AI & Tech | 0 → 0 | 0 → 0 | 0 → 0 | 0.002 → 0.002 | 0.012 → 0.012 | 0.008 → 0.008 |
| Business | 0.483 → 0.483 | 0.447 → 0.447 | 0.079 → 0.079 | 0.289 → 0.289 | 0.028 → 0.028 | 0.020 → 0.020 |
| Energy | 0.484 → 0.484 | 0.450 → 0.450 | 0 → 0 | 0.319 → 0.319 | 0.006 → 0.006 | 0.007 → 0.007 |
| Health | **0.370 → 0.379** | 0.418 → 0.328 | 0.150 → 0.086 | 0.659 → 0.612 | 0.024 → 0.024 | 0.018 → 0.018 |
| Sports | 0 → 0 | 0 → 0 | 0 → 0 | 0.376 → 0.376 | 0.588 → 0.588 | 0.651 → 0.651 |
| Pop Culture | 0 → 0 | 0 → 0 | 0 → 0 | 0.372 → 0.340 | 0.006 → 0.006 | 0.006 → 0.006 |
| Markets | 0 → 0 | 0 → 0 | 0 → 0 | 0.306 → 0.306 | 0.276 → 0.276 | 0.222 → 0.222 |
| Today (full page) | 0.062 → 0.021 | 0.062 → 0.022 | 0.063 → 0.031 | 0.076 → 0.063 | 0.048 → 0.030 | 0.024 → 0.010 |
| Briefing | **0.0816 → 0.0819** | 0.081 → 0.081 | 0.074 → 0.074 | 0.054 → 0.054 | 0.039 → 0.039 | 0.028 → 0.028 |

Two cells are higher, both on a phone and only when the page is opened straight from a link. Briefing, by 0.0003: the gas story stands where the gallery stood and its headline is longer. Health, by 0.009, in two of 27 loads: a few pixels more in the topics at the foot. Its large jump (0.36) comes less often, in 12 of 27 loads against 17 on live.

## Two faults the gates found before the merge
- **Startup race.** The first version graded ten stories in one go: the longest slice grew from 31 to 37 ms on the phone and from 33.5 to 41 ms on the iPad. The picker now pauses between headlines; the race was run again in full.
- **Movement.** The energy outlook came back under Top Headlines and pushed the right column down (0.006 → 0.043 at 1106 px). Fixed, with a test of its own.

## Decisions I made
- `hasVerb` was not changed, so R169 changes nothing in the Briefing. The missing verbs live in `glance/news.js`.
- A plain statement that only describes ("X is Y") waits behind news, like a maybe. It may fill a place that is free.
- "The page's first three Top Stories" are worked out from that page's own stories with the same ranking, because Home does not hold the other pages' finished lists. Two small steps of the real list are not repeated there: joining stories across sections, and the wider scan for a story many outlets carry.
- Sports and Pop Culture have no list of their own subject: anything filed there counts as theirs. Energy is strict.
- The fillers of R171 leave Top Stories, the first place of Top now and Top Headlines. Top Headlines is not in the brief, but without it the energy outlook left Top Stories and came back alone in the right column, 121 px tall. The rules of Breaking and the Briefing are as before. The Briefing follows Home's order, so one line of it changes on tonight's stories: "See the photos" goes out, "Texas Natural Gas Cash Prices Sink Below $1" comes in.
- A short list stays short: Business and Health show two stories on the full page tonight, not a filler as the third.
- From 1101 to 1319 px Listen in the Trending heading shows its sign without the word. All four controls stay, each 44 px.
- R172: of 31,251 recorded texts, four are cut differently, all four rightly: one ends after 'Trump accounts.' and three are lines of this repository's own documents. Listen reads everything else as before.
- The word lists are wide on purpose, but each is small: of 4,438 recorded headlines six count as an R171 filler (two "Prediction:" stock pieces, three film reviews, one gallery).
- To make room, code that runs once or after a tap (bringing saved sources up to date, following a source, loading podcasts, one debug report) left the first load, unchanged.
- Two older tests described the code before this round and were brought up to date: `glance-r165` expected a sentence under every story, `source-limited-r60` looked for moved code in `App.jsx`.

## Found, not fixed
- "The AI graveyard: a running list ..." and the computer science board game can still stand in Top Stories on AI & Tech. They are out of Today; R171's list does not name them.
- Pages other than Home and AI & Tech still move a good deal while they load when opened straight from a link, as on live.
- A few soft items still count as news when nothing better waits, for example "Jared Goff Received Flamethrower in Lions' Holiday White Elephant Gift Exchange", third on Sports in two recorded pools.

## Gates (ended 2:20 am on January 1, 2027, all after the last change to code and tests)
| gate | result |
|---|---|
| Non-browser suites | 211 of 211: 197 in `test/visual` and 14 beside the code |
| Browser suites | 122 of 126; the other four are the allowed ones: `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`. `startup-taps-r68` passed three of three |
| Consistency sweep | 410 of 410 |
| Startup race, against `9fa2c04` | pass on iPad and phone, no tie-break. Taps at the 95th percentile: 100 → 88 ms and 77 → 81 ms (limit +25%); longest slice 31.5 → 30 and 31 → 31.5 ms (limit +16%) |
| First paint, against `9fa2c04`, middle of 10 loads | 393 px: 128 → 120 ms, return 156 → 156; 500 px: 124 → 120 and 152 → 156; 1440 px: 112 → 108 and 144 → 148; 393 px at a third of the speed: 324 → 332 and 412 → 404. Limit 50 ms |
| Movement at 393 and 500 px | Home 0 and AI & Tech 0 |
| First load | 177,991 B, limit 178,300: 309 B free |
| Files in `api/` | 12 |
| AI calls and requests added | none |
