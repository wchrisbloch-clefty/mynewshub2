# Batch BF — Round 13, merge B (R104, R106, R103, R102, R105)

Base `main` @ `d7b3a96` (#305). **Built:** all five items. Nothing was cut and nothing is switched off.

Labels: PASS = checked by node tests. MOCKED = passes against fixtures in a real Chromium. NEEDS-DEVICE = only CB's phone/iPad can confirm. NEEDS-BOOTH = needs a live outside service.

## Gates
| gate | result |
|---|---|
| Non-browser suites | PASS, 176 of 176 |
| Browser suites | PASS, 95 of 99. Only the four allowed ones fail: alt-governance, images-ap3, metric-images-t5, top-stories-images-s1. No waiver used |
| Consistency sweep | PASS, 410 cells. Menus and bottom bar sit where they do on live in 20 of 20 page and size pairs |
| Startup race | PASS, 10 of 10, no tie-break |
| Initial JS | PASS, **178,053 B** (limit 178,500, base 177,408) |
| `ls api` | PASS, 12 |
| First paint | PASS (limit +50 ms). iPad 532 → 516 ms, phone 520 → 560 ms |

**The race** (14 counted loads a side, ms):
| | old | new | change, limit |
|---|---|---|---|
| iPad tap p95 | 124 | 130 | +5%, 25% |
| iPad median tap | 61 | 64 | +5%, 25% |
| iPad longest slice | 35 | 37 | 0%, 16% |
| iPad longest gap | 250 | 233 | -7%, 25% |
| iPad loads over 250 ms | 4 | 2 | |
| phone tap p95 | 131 | 125 | -5%, 25% |
| phone median tap | 70 | 66.5 | -5%, 25% |
| phone longest slice | 31.5 | 35.5 | +8%, 16% |
| phone longest gap | 650 | 641.5 | 0%, 25% |
| phone loads over 250 ms | 14 | 14 | |

**Browser suite history.** It ran in full three times.
1. Three tests at a time: `density-a4b` and `stable-flow-x3d` failed. Real, caused by the new block on Sports, fixed. `houston-phone-r46` also failed with its old 0.0037 shift; it passed in both later runs.
2. Three at a time, after the fix: `hub-page-r102` and `startup-taps-r68` failed. The first read the bottom bar between two painted frames, where the page can report 0 px for a moment (live 4 of 120 pages, new 1 of 112). The test now reads inside a frame, with the same limits. The second found no feed rows on a busy machine: live 7 of 10 and new 7 of 10 at normal speed, 9 and 9 of 10 at 3x slowdown.
3. Two at a time, as for merge A: only the allowed four fail.

| unit | label | proof |
|---|---|---|
| R104 Mailbox Money | PASS · MOCKED · NEEDS-DEVICE | Model 8 of 8, page 12 of 12. Eight feeds in one request, only when the page is open. Nothing leaves the lane. |
| R106 Links | PASS · MOCKED · NEEDS-BOOTH | Model 15 of 15, page 20 of 20. X is read only after a tap, 40 taps a day at most. |
| R103 Briefings | PASS · MOCKED | Model and page suites 0 failures. Switching type makes no AI call. |
| R102 Edit my hub | PASS · MOCKED · NEEDS-DEVICE | Reload, Undo, Reset and a sign-in round trip with a made-up account. All 13 bar choices open the right page at 360 px. |
| R105 Your topics | PASS · MOCKED · NEEDS-DEVICE | Seven pages at 393, 820 and 1366: one block, at most 6 chips; 148 px on phone and 820, 76 px on 1366, the same before and after it fills. Headline order is the same as live in 21 of 21 page and size pairs. |

## What each new screen does
- **Mailbox Money** (Business & Markets): eight money sources in their own lane, with five filters.
- **Voices, paste a link:** summarizes a video, article or post and says what it could and could not read.
- **Briefing:** Morning, Full day or Industry, each with its own sources and its own saved copy.
- **Edit my hub:** Topics, Teams, Leagues and Bottom bar in one place. Every tap is saved and synced.
- **Your topics:** what CB follows on this page, up to four suggestions with a reason, and the sources behind each topic.

## First-load bytes
| | change | total |
|---|---|---|
| base | | 177,408 |
| R104 | +77 | 177,485 |
| R106 | +124 | 177,609 |
| R103 | +205 | 177,814 |
| R102 + R105 | +239 | **178,053** (limit 178,500) |

R102 and R105 share one connection to the app, so they are counted together. Their switches remove about 74 and 39 bytes. The phone More sheet and the search page's source suggestions left the first load to pay for them.

## Decisions I made
**Mailbox Money and links**
- When only one source is left in a Mailbox filter, the rest sits behind a button.
- Video captions are not tried first: there is no official way to read them. The read line says "up to the first 30 minutes".
- "Why it matters" is a word match, not AI. A very short post gets fewer than three key points.
- LinkedIn and Instagram links are refused, redirects included. Pasted text without a link has no Save.
- The X limit is counted on the device and, as far as it can be, on the server. Answers are kept one hour. If the X reader turns out not to work, its button hides for 24 hours and the debug report says why.

**Briefing**
- Industry covers 24 hours, and Mailbox Money 7 days.
- "What to watch" is a wording match on dated headlines, not AI.
- The first sync merges this device's Love, Follow and Mute choices once. After that the account's copy counts.

**Edit my hub and topics**
- Hiding a league removes its tab and its scores. Its stories stay.
- Next to the side column (1,101 px and wider) the block uses one line of chips, not two. With two, Sports lost a story row above the fold, and two older tests caught it.
- A new topic typed on a category page belongs to that page. One typed on Home asks for a page when CB adds his own source.
- Home suggests at most two trending phrases, so they do not crowd out Houston and World.
- Sources CB adds to a Mailbox Money topic show in Mailbox Money only.
- An app source attached to a topic is never deleted when it is detached. It goes back to how it was.
- "What CB opens" is counted on the device and is not synced.
- Markets keeps its own page without the block, because it has no Latest list.
- The commits are per unit, but the topic model R105 uses sits in the R102 commit.

## Not verified here
Live X reading (xAI's docs do not say whether the app's Grok model supports it), live video reading and live feeds. No live X call was made, because CB allowed them only after a tap.
