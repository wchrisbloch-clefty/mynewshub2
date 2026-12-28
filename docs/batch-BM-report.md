# Batch BM: one headline, two events (Round 19, R139 and R140)

## Units
| unit | label | proof |
|---|---|---|
| R139 A roundup headline joins nothing | DONE | ten headlines in 600 orders: Cuba one entry (6 outlets), Megaspeed one entry (3), never together, Cuba led by "US strikes Cuba, Trump says, targeting military sites near Havana" every time. The same test on `99f1f8f`: 12 failures |
| R140 The sentence tells the headline's news | DONE | the "fan" sentence is refused and its headline printed. Invented facts let through: R107 0 of 240 before and after, R119 3 of 80 before and after |

## R139
**The rule** is one file, `src/modules/importance/roundup.js`. A story is a roundup when its address or title marks a newsletter ("up-first-newsletter", "Daily Open", "- and other news"), or when its headline states two events ("A. And, B", "A; plus, B", "A, B and more") whose parts share neither a name nor a main word. Everything that groups stories asks it: `clusterStories`, `joinEntriesGen`, Trending and its threads, `across.js`, Top Headlines, the Briefing. The newsletter stays in Latest.

**One strike, one entry.** Headlines join when they name the same place struck and the same side that struck it, with their newest stories at most 24 hours apart. Reactions ("Trump's Cuba strikes draw ...", "UK 'concerned' after ...") join that way, and a headline that says what happened leads before them.

**An older fault found by the new test, and fixed because the brief rules it out:** the clustering counted "U.S." and "Cuba" as two shared names, so "Cuba beats U.S. in baseball classic" joined the strike. Beside a strike headline "U.S." no longer counts as a name. Baseball, travel and migration stories stay out in 200 of 200 orders. Nothing else about names changed.

**The ten headlines.** Six are the booth's. The brief gives no more, so four are my wording: Reuters, Bloomberg, The New York Times and NBC News.

**Home's top six, rebuilt.** The evidence with the booth's outlet counts (Megaspeed 11, Cuba 14); rows 3 to 6 are filler from the test pool. This is the ranking code run on a list, not a picture of the live page.

| | before | after |
|---|---|---|
| 1 | U.S. launched strike on Cuba. And, Megaspeed charged ... (NPR, 12) | Megaspeed, Nvidia chip buyer, charged with illegal transfers to China (11) |
| 2 | Cuba says at least 12 killed in U.S. military strikes (8) | U.S. launches military strikes on Cuba after months of threats (14) |
| 3 | Former Kansas mayor ... pardon (4) | the same |
| 4 | Russian strikes hit Kyiv power plants (5) | the same |
| 5 | DHS sets Feb. 15 deadline (4) | the same |
| 6 | US strikes Cuba after months of threats (3), Cuba again | North Texas braces for high winds (1) |

**Every ranking difference in the recorded pools.** Clusters, scores, joins, Top Stories, Trending, Top Headlines, Breaking and AI & Tech compared with `99f1f8f`:
- `live`, `dec12`, `fixtures`, `evening` and the 1,700-story pool: none.
- `techpool` (real headlines, Dec 2026): six one-outlet rows leave Home's list of 150: "Morning news brief" (a newsletter), and five by Simon Willison (one writer): "Target's Agent Autonomy Ladder", "OpenAI Best Practices for Persistent Mode, Skydive and Dots", "asgi-gzip 0.4", "Quoting Artificial Analysis", "Fetching and streaming user-provided URLs with safehttpx". The order of the rest is unchanged.
- Red Cross, Eisenkot, storm and truce suites pass unedited.

## R140
**The check.** After the fact check and the copying check, a sentence must carry at least half of its headline's main words. If not, the headline is printed, as for a copied sentence. The one request to the AI now also says "tell the headline's own news". There is no new request.

**How many of the 720 honest sentences are replaced**

| | before | now |
|---|---|---|
| fact check | 55 | 55 |
| copying | 108 | 108 |
| main point | - | 55 (7.6%) |
| total | 163 (22.6%) | 218 (30.3%) |

Of the 80 unseen sentences: 75 before, 75 now, none for the main point. I read the 15% as the new check's own share, 7.6%, and kept half. Read as the total, it was over 15% before this round, and a lower share does not repair that: 0.4 gives 211, 0.2 gives 190.

The evidence quotes the headline only in part, so the test uses my wording of it. The sentence carries 36% of its main words.

**One writer's blog** (Substack, Medium, Ghost and the like, and the named ones in the file) is never one of Morning's five and never in Home's Top Stories unless three real outlets carry the story. If one or two carry it, their headline takes the row in Morning. On AI & Tech nothing changed.

## Making room on the first load
The rule has to be there at the first ranking and cost about 2.6 KB. Paid for with:
- a desktop search box that could no longer be reached: removed;
- the requests for scores, weather, newsletters and wide coverage, and the reader's "related" list: moved unchanged into files that load when needed.

## Gates
| gate | result |
|---|---|
| Non-browser suites | 202 of 202 |
| Full browser suite, after the last change to code or tests | 101 of 105. The four that fail are the allowed four: `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`. `tech-wide-r136`, which Round 18 corrected after its full run, passes |
| 410-cell sweep | pass |
| Startup race | pass, 14 loads each. iPad: slow taps 94 → 98 ms, longest gap 158.5 → 167 ms, one load over 250 ms (none before). Phone: slow taps 72 → 78 ms, longest gap 500 → 508.5 ms. All inside the limits, all slightly slower |
| Movement on Home and AI & Tech, 393 and 500 px | `home-once-r132` and `tech-wide-r136` pass |
| First paint against live | in the pull request |
| Serverless functions | 12 |
| First load | 178,279 B (limit 178,300). `99f1f8f` measures 178,057 with the same script |

The startup race was cut off by my own 15-minute cap inside the full run. It then ran alone to the end on the same build; the result above is that run.

## Found, not fixed
- A strike headline that does not say who struck ("Congress demands answers on Cuba strikes") stays its own row.
- The strike with 14 outlets can still rank just under Megaspeed with 11: the existing score gives them 56 and 57 in the test pool. The score was not touched.
- The fact check itself replaces 75 of 80 unseen honest sentences.

## Decisions I made
- **Two sentences with no joining word are never a roundup,** so "Quake hits Chile. Dozens hurt" stays a story.
- **A head of state is not a shared name.** "Trump orders strikes on Cuba. And, Trump pardons a singer" is a roundup.
- **Stories about oil, markets, travel or sport that mention the strike stay separate.** So do headlines that only weigh a strike.
- **A reaction piece may stand alone** when no outlet has the plain headline.
- **Platformer, Stratechery and Simon Willison count as one writer;** TLDR AI does not.
- **Half stays the share** for the main point, see above.
