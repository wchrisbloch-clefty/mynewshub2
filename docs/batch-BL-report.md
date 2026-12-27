# Batch BL: close-out (Round 18, R136 to R138)

## Units
| unit | label | proof |
|---|---|---|
| R136 Widely covered tech stories lead AI & Tech | DONE | the ARTEX story: "Single source" at number 4 → 3 outlets, "Confirmed", at number 2, ahead of every one-outlet piece. Movement 0 in 80 of 80 loads at 393 and 500 px |
| R137 Live check | DONE, not yet run on production | the bypass goes to `mynewshub2.vercel.app` only; the variable is not set in Code's environment |
| R138 STATUS.md and the live results | DONE | `docs/STATUS.md`; the booth's results are in `docs/batch-BK-report.md` |

## R136
**The cause, in one sentence.** Trending joins stories that tell one event in different words, while Top Stories counted only near-copies of one headline, so three outlets' stories were three "Single source" rows above a Trending row that said 3 outlets.

The brief suspected that Trending counts across every section and Top Stories does not. That is not it: Trending on AI & Tech counts the page's own stories. Counting across sections is still built, as asked.

**Now**
- Before AI & Tech draws, its stories are grouped the way Trending groups them, over every section already loaded and the wide scan. Each story is one row with all its outlets.
- A story under 12 hours old with two or more outlets stands before every one-outlet story. Among those the existing score decides.
- The lane rule, soft forms and Alt view hold: an opinion piece never leads a joined row, and an Alt view outlet is never counted.
- The page draws once. A count that comes later waits for the next refresh; the outlet number on a row may still go up in place, as on Home. Rows and their order do not change.
- No new requests.
- Opened straight from a link, only what is there counts: the page's own stories and the wide scan. Outlets that sit in News join at the next refresh.

**A row is one event.** A Trending topic can be a name with several events under it ("Red Cross": a power plan, school lunches, a headquarters sale). Copying Trending's number there would stamp "Confirmed" on a story one outlet has. So a row counts only the stories that tell the same thing as its own headline. For such a name topic Trending can show a larger number than any one row. For the two stories in the evidence the numbers are the same.

**Every ranking change, base `0936b84` against this build.** Six pools of headlines, eight pages, three loads on the old build and two on the new, plus AI & Tech opened by a tap from Home:

- Home, Business, Energy, Health, Pop Culture: none. Markets and Sports have no Top Stories strip of this kind.
- AI & Tech, the four pools of real headlines from Dec 2026 without the evidence stories: none.
- AI & Tech, the same with the evidence stories: the ARTEX story goes from 4 to 2, 1 outlet → 3. The three under it move down one.
- AI & Tech, the made-up crowded pool:

| | before | after |
|---|---|---|
| 1 | Nvidia tumbles following chip export vote (14 outlets) | House approves chip export controls against China (51) |
| 2 | OpenAI launches new model for coding agents (4) | Red Cross questions data center power plan (33) |
| 3 | OpenAI releases model built for software developers (3) | OpenAI launches new model for coding agents (18) |
| 4 | Iran orders border wall contract (2) | the same (9) |
| 5 | Trump faces questions over AI safety order (1) | Israel expands offshore wind lease (2) |
| 6 | Red Cross says housing tax credit as deadline nears (1) | Tesla recalls 2 million cars over Autopilot flaw (9) |

That pool is 1,700 invented headlines from a few templates ("X faces questions over Y"), so many of them share words by design. The Red Cross row is a false join of that kind. No real headline in the other pools was joined wrongly, but a real story whose only link to another is one common verb could be. Opened straight from a link the same pool gives smaller numbers, because fewer sections are loaded.

The recorded live feeds of earlier rounds are not in the repo, so these are the pools that are.

**Movement on AI & Tech, 20 loads per cell**

| | loads moved | largest | first headline, median |
|---|---|---|---|
| 393 px, by a tap from Home | 0 of 20 | 0 | 75 ms |
| 393 px, opened from a link | 0 of 20 | 0 | 3087 ms (the pretend feeds take 2600) |
| 500 px, by a tap from Home | 0 of 20 | 0 | 79 ms |
| 500 px, opened from a link | 0 of 20 | 0 | 3115 ms |
| 1280 px, both ways | 40 of 40 | 0.0022 (`0936b84`: 0.0014 to 0.0039) | 77 and 3094 ms |

On a machine kept busy on purpose, stories still read 0 in 84 of 84 phone loads. The page's header can score up to 0.006 there, on `0936b84` too: "1 source unavailable" appears beside Listen and the box around them grows. The test counts that apart.

**Also fixed on this page only:** opened straight from a link on a phone, the grey block was pushed down by the stories (0.70). It is 0 now.

**What it costs.** Opened straight from a link, the page waits up to 1.5 seconds after the feeds for the wide scan, because half the outlets come from there. Coming from another page nothing waits: headlines after about 75 ms by a tap, against 35 before.

New test: `tech-wide-r136`, 22 failures on `0936b84`.

## R137
`node test/live/check-home.mjs [N]`: N first visits and N return visits, one at a time, 20 loads at most. It prints movement, content jumps, the time to the first headline, the top three of Home, AI & Tech and Business with their outlet counts, and the Briefing's five.

- Chrome stops only requests to `mynewshub2.vercel.app` and adds the header there. When our server sends a request on to another host, the header stays behind. Playwright's own routing would have carried it along, so I did not use it.
- New test `live-check-r137`, on a local stand-in for every host: 16 of 16 requests to our host had the header, 0 of 32 to five other hosts, two of which our own host had redirected to, and two with names made to look like ours. The value appears in no address and no output. Setting it for all requests makes the test fail.
- No variable, or the checkpoint appears: one line, "live check left to the booth", and a clean end after at most one load.
- Run against the real app on this machine it reads all four pages.
- Standing rule 10 is in `docs/code-standing-rules.md`.

## Gates
| gate | result |
|---|---|
| Non-browser suites | 200 of 200 |
| Full browser suite, final build | 99 of 104 in the full run. `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`: allowed. `tech-wide-r136`, this round's own: see below. `home-once-r132`: see below |
| 410-cell sweep | 410 of 410 |
| Startup race | pass, 14 loads each. Phone: slow taps 106 → 89 ms. iPad: 122 → 121 ms; longest gap 200 → 200 ms |
| First paint | -4 to +12 ms, 12 loads per cell: 393 and 1440 px, first and return visits, and 393 px at 3x slowdown |
| Serverless functions | 12 |
| First load | 178,024 B by my script (limit 178,300; was 178,123) |

- **`tech-wide-r136`** failed in the full run on two loads: one read 0.0043 from the header above, one had not drawn inside the test's fixed 4.5 seconds because three suites ran at once. The test now waits for the drawing and counts the header apart. The app was not changed for it. It passes three at a time and in the run of 20.
- **`home-once-r132` (rule 2).** One check, News 9.5 seconds late, missed in runs of earlier builds of this round (0.0431: a grey card at the bottom edge) and passed in the full run of the final one. `0936b84` misses it the same way with the same value: 1 of 21 loads. Alternating since then: 42 normal-speed loads per build and 11 at 3x slowdown, 0 misses on both. This round changes nothing on Home.
- **Two faults of my own, found by these gates and fixed before the merge:** on desktop the right-hand column was drawn before the stories and pushed down (0.10), and "Also moving" came one frame after Trending (0.04). Both are gone, and the test now does six desktop loads each way.

## Found, not fixed
- The other category pages have the same jump (0.70) when opened straight from a link on a phone. By tapping a tab they do not.
- The header box on category pages grows when "N sources unavailable" appears (up to 0.006, nothing visible jumps).
- On desktop the right-hand column still moves a little on AI & Tech, on both builds.
- Rarely, on a very busy machine, `0936b84` jumped 0.75 on a tap to AI & Tech (1 of 32 loads). Not seen on the new build.
- The outlet count at Trending for a name topic adds up separate events.

## Decisions I made
- **Corrected the brief's suspected cause,** see above.
- **A row counts one event, not a whole topic,** so it can say less than Trending for a name topic.
- **The direct open waits up to 1.5 seconds** for the wide scan, so that nothing has to change after it is drawn.
- **The new code loads after the first paint.** Techmeme's folding moved there too, which made room under the first-load limit.
- **One expectation in `techmeme-r133` changed:** an older one-outlet story used to keep its place between two wide ones. The brief now says every one-outlet story comes after.
- **The live check opens the Briefing once per run.** That can cost one AI call, as any visit does.
