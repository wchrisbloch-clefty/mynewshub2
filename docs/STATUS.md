# mynewshub2: where it stands

Written at the close of Round 28, January 1, 2027. Rules for working on it: `code-standing-rules.md`. Every round's proof: `batch-*-report.md`.

## What it does today
- **Home**: Top Stories, Houston, Top Headlines, Top now, your topics, Latest, Trending. It draws once and holds still. New stories wait behind a button; a return visit shows the last six at once.
- **Pages**: Home, Business & Markets (with Mailbox Money), Energy, AI & Tech, Sports, Health, Pop Culture, Trending, Radar, Voices, Podcasts, Sources, Saved.
- **Today**: a block on Home with one line for each page (its biggest news that is not in Top Stories), first in the right column on wide screens, under Top Stories elsewhere. "Full picture" opens the page Today (`/stateofplay`): News and the six pages, up to three stories each, News by the number of outlets; a story whose feed gives no sentence stands with its headline, outlet and age. It is at the top of the More menu on every size. Each page has a button "What's happening" with up to three lines. Only news is picked: no reviews, podcasts, outlooks, lists, background or quote pieces; what may happen waits behind what has happened, a page's own first Top Stories come first, and with nothing to show a row says "Quiet today". All from the feeds, no AI.
- **Health, AI & Tech, Pop Culture**: news first, advice, shopping, tests and "what to expect" behind it. A search result needs the page's subject and an outlet the app knows (or a second outlet); otherwise it stays in Latest or out. Health may reach back 48 hours in Top Stories and Top now before it shows advice. Nine feeds of large newsrooms were added in Round 27, once per account.
- **For Me**: has Edit in its heading; while you add topics the other suggestions stay until Done.
- **Ranking**: by how many outlets carry a story, how new it is and what it is about. The row says Single source, Developing or Confirmed. Alt view and Satire are labeled and never counted as confirmation. A newsletter headline that names two events joins nothing and leads nothing; it stays in Latest. One military strike is one entry. One writer's blog is not in Home's Top Stories unless three outlets carry the story. On AI & Tech a story under 12 hours old from two or more outlets leads before any one-outlet story.
- **One event, a limited number of places**: two of the six Top Stories (three when 25 outlets are on it), one Top Headline, two of the Morning five, two Trending rows on Home. One hearing gets one of the six, unless four outlets carry each story. The rest is behind "+N more on" and in Latest. The widest hard news story leads Home, with or without a picture. News that six outlets carry, with something new in six hours, stands in the six, or first in Top now when the six are as wide or wider; `?debug=1` names any other one under `wideOut`, with the reason.
- **Storms, betting, background**: a storm told in different words is one story, and a deadly one is hard news. Two storms in two countries are two stories, unless they carry one name (North America counts as one place). Betting and game previews stay in Latest and Sports. A piece on how it came to this stands below the news.
- **Two-part headlines**: "X happens as Y weighs Z" is about X. It joins nothing because of Y and Z, and does not lead a story that has a plain headline. A look back at the year belongs to no story.
- **Lists and tips**: this week's songs or films, lists of stocks, counts from old shows, praise of an old line and what a series should do next wait behind news on every page and are not in Today.
- **The Briefing**: Morning, Full day and Industry. The list always stands; the paragraph holds only sentences that passed every check and say something their headline does not. Two are enough; with fewer there is no paragraph. A sports story is in the Morning five only when no hard news story from four outlets waits, and a game is told by its result.
- **Search**: works from every page. Pages with a list of stories filter it (phone: the small field); all others open the full search. With a search, a topic or a source on, the page shows only stories that match, newest first; the rest of the page returns when it is cleared.
- **Also**: article summaries, listen, search, paste a link to summarize it, edit my hub, scores, weather, market prices. Works offline from the last copy.

## Switches
| switch | set to | file |
|---|---|---|
| `EDITOR_ON` (AI editor for headlines) | off | `src/modules/editor/labels.js` |
| `OFFICIAL_ENABLED` ("Official" ladder rung) | off | `src/modules/ladder/index.js` |
| `PHONE_SECTIONED_HOME`, `IPAD_PORTRAIT_SECTIONS` (the old sectioned Home) | off | `src/App.jsx` |
| `SHOW_CHIP_ICONS` | off | `src/modules/cat-icon/index.jsx` |
| `SW_KILL` (on = no offline copy) | off | `src/index.jsx` |
| `WIDE_GROWS`, `MILITARY_NEWS`, `CLEAR_LEAD` (the most covered story leads) | on | `src/modules/importance/index.js` |
| `SUBJECT_LIMITS` (places per subject) | on | `src/modules/subject/index.js` |
| `STORM_WORDS` (nor'easters, outages and deadly storms) | on | `src/modules/weather/words.js` |
| `PREVIEWS` (betting and game previews are not News) | on | `src/modules/lanes/index.js` |
| `BACKGROUND` (how it came to this stands below the news) | on | `src/modules/importance/roundup.js` |
| `JOINED_COUNT` (a joined storm counts all its outlets) | on | `src/modules/weather/words.js` |
| `WIDE_FIRST` (hard news with four outlets stands above one- and two-outlet stories) | on | `src/modules/top-stories/entries.js` |
| `HEARINGS` (one hearing, one place in Home's six) | on | `src/modules/subject/index.js` |
| `LEAD_TEXT` (a lead without a picture keeps its place) | on | `src/modules/top-stories/home.js` |
| `LEAD_JOINS` (a second headline about the lead's event goes into it) | on | `src/modules/top-stories/home.js` |
| `NEWS_WAITS` (hard news before sports in the Morning five) | on | `src/modules/briefing/fiveThings.js` |
| `PLAIN_RESULT` (a game is told by its result) | on | `src/modules/briefing/home-news.js` |
| `OWN_ONLY` (the paragraph from sentences that add something) | on | `src/modules/briefing/check.js` |
| `FOLD` (apostrophes and hyphens make no difference in search) | on | `src/modules/search-v2/fold.js` |
| `ONLY_MATCHES` (a search, topic or source shows only stories that match) | on | `src/modules/search-v2/fold.js` |
| `SEARCH_EVERYWHERE` (Search answers on every page) | on | `src/App.jsx` |
| `CURLY` (curly double quotes work like straight ones) | on | `src/modules/search-v2/fold.js` |
| `MONEY_WORDS` (Listen says dollars and percentages as people do) | on | `src/modules/listen/text.js` |
| `SNUG` (room for two sentences in the Briefing, "Show all" for more) | on | `src/modules/briefing/TypedBriefing.jsx` |
| `FORME_EDIT` (For Me can be edited where it stands) | on | `src/modules/interests/ForYouLane.jsx` |
| `TARIFFS` (one tariff on one country's goods is one story) | on | `src/modules/top-stories/event.js` |
| `LISTS_WAIT` (lists of the year and investing lessons stay in Latest) | on | `src/modules/importance/roundup.js` |
| `TODAY` (the block on Home; off brings back the "Today's Briefing" box) | on | `src/modules/glance/flags.js` |
| `HAPPENING` (the "What's happening" button) | on | `src/modules/glance/flags.js` |
| `FULL` (the full picture; off brings back State of Play) | on | `src/modules/glance/flags.js` |
| `NEWS_ONLY` (Today, "What's happening" and the full page pick news only) | on | `src/modules/glance/news.js` |
| `BIG_FIRST` (the full page by outlets; a headline may stand alone) | on | `src/modules/glance/pick.js` |
| `FILLERS_WAIT` (outlooks, stock predictions, reviews, web round-ups and galleries wait behind news in Top Stories, Top now and Top Headlines) | on | `src/modules/importance/roundup.js` |
| `BIG_STANDS` (news six outlets carry has a place on Home) | on | `src/modules/top-stories/home.js` |
| `TWO_STORMS` (two storms in two countries are two stories) | on | `src/modules/top-stories/event.js` |
| `FIRST_PART` (a two-part headline is about its first part) | on | `src/modules/importance/roundup.js` |
| `ONE_STORY` (one state's storm that day, and one country's smoking ban, are one story) | on | `src/modules/top-stories/event.js` |
| `LISTS_TOO` (weekly lists, stock tips and old shows wait) | on | `src/modules/importance/roundup.js` |
| `NEW_FEEDS` (the nine feeds of Round 27) | on | `src/App.jsx` |
| `WIDE_EARNS` (a search result earns its place) | on | `src/modules/standing/index.js` |
| `NEWS_LEADS` (news before advice, shopping and tests on Health, AI & Tech and Pop Culture) | on | `src/modules/standing/index.js` |
| `CHIPS_TOO` (the same under the chips of AI & Tech and Pop Culture) | on | `src/modules/standing/index.js` |
| `SAME_TOLL` (the same dead, act, place and occasion is one story) | on | `src/modules/top-stories/event.js` |
| `OTHER_STAR` (another main person is another story) | on | `src/modules/top-stories/event.js` |
| `BODY_GUARD` (a feed that breaks off costs only itself) | on | `lib/guarded-fetch.js` |
| `QUOTE_END` (a sentence may end inside a closing quote) | on | `src/modules/listen/text.js` |
| `HEAD_FITS` (the Trending heading fits the narrow right column) | on | `src/modules/trending-v2/TrendingV2Section.jsx` |
| `ONE_ROW` (one search row for one link) | on | `src/modules/search-v2/fold.js` |
| `MARKETS_LISTEN` (the Listen button on Markets) | on | `src/modules/side-pages/markets-speech.js` |
| `MAYBE_OWN` ("may" counts only when it belongs to the event) | on | `src/modules/subject/index.js` |
| `R102_EDITOR`, `R103_BRIEFINGS`, `R104_MAILBOX`, `R105_TOPICS`, `R106_LINKS` | on | `src/modules/hub/flags.js` |

## Caps
| what | cap |
|---|---|
| Firecrawl page reads and searches | 25 a day, 600 a month; web search 5 of the 25 |
| Links read after a tap | 20 videos, 40 X posts a day |
| Neural voice | 60,000 characters a day, then the device's own voice |
| AI editor (off) | 60 calls a day on the server, 12 a day on a device |
| Briefing AI call | 20 seconds, 3 tries |
| Google News | 4 requests at a time per server instance; answers kept 5 minutes, last good one 6 hours |
| Pictures looked up | 24 a minute, 8 per page |

Counts kept in a server's memory start again when that server restarts, so the link, voice and editor caps are per instance.

## Gates and their numbers
| gate | limit | now |
|---|---|---|
| Non-browser suites | all pass | 226 of 226 |
| Browser suites | only the allowed four fail: `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1` | the four |
| Consistency sweep | 410 of 410 | 410 of 410 |
| Startup race | the new build no slower than live | pass |
| First paint against live | within 50 ms | at most 20 ms later |
| First load of JavaScript | 178,300 B | 177,994 B |
| Files in `api/` | 12 | 12 |
| Movement on Home and AI & Tech at phone width | 0 | 0 |

After a merge: `node test/live/check-home.mjs` (rule 10). It needs `VERCEL_AUTOMATION_BYPASS_SECRET`, which CB creates. It is not set in Code's environment today.

## Known weak spots
- A box-office story can stand high in the Briefing.
- The Briefing has no paragraph when fewer than two of its stories have a description of their own.
- First paint on a return visit at a third of the speed is 68 ms later than before Round 17.
- The right-hand column on desktop moves a little, up to 0.09.
- Category pages other than AI & Tech jump once when opened straight from a link on a phone (0.70); by tapping a tab they do not.
- The first load is 306 B under its limit. A new rule for the first screen needs room made for it first.
- Radar is 5 px wider than a 393 px phone.
- Running lists ("The AI graveyard: a running list ...") are out of Today but can still stand in Top Stories.
- Today's rules read headlines with word lists: an unusual verb can make a news story wait as a maybe.
- Kentucky sports has no feed of its own.
- `topics-page-r105`, `trending-sleek-w2` and `startup-taps-r68` fail now and then on a slow machine, on older builds too.
- EIA comes only through Google News.
- On Health at 393 px the "Updated" chip runs under Listen, since before Round 27.
- The subject rules for Health, AI & Tech and Pop Culture are word lists too: an unusual headline from a search can be left out, or wait.
- The AI editor is built and off: on headlines it had not seen, it let too much filler through.

## Parked, needs CB
- Phone alerts, push and email.
- F1 to F4: Game Day, Near You, Energy desk, Markets recap and dividend watchlist.
- Brent and ERCOT tiles.
- The "Official" ladder rung.
- The Supabase audio bucket.
- The deploy rule for `wip/*` and `claude/*` branches.
- X API polling.
- The Jocko Willink and Watcher Guru handles.
- Thesis tracker, money calendar and deal inbox.
