# Standing rules for every Code round

Set by CB after Round 13, merge A. They replace any "stop", "ask CB" or "fresh session" line in a round file.

1. Do not stop to ask. Build, test, open the PR, merge, confirm production, smoke-test, report, start the next merge. For any choice that can be undone, pick the safer option, log it under "Decisions I made" in the report, and keep going.
2. Old failures need no waiver. A browser test outside the allowed list counts as allowed for that PR only when ALL are true: the live build fails the same way under the same conditions; at least 10 loads per build, alternating, at normal speed and at 3x slowdown; the new build's worst value is no larger than live; the test does not cover something this round changed. Put the numbers in the merge message.
3. A startup-race failure gets one tie-break: 32 alternating loads per build. It passes as noise only if the new median is within 5% of live and the new build is worse in 19 or fewer of 32 pairs. Otherwise fix it.
4. Never self-waive: non-browser tests, tests for this round's units, the 410-cell sweep, the initial JS limit, ls api = 12, or lost or changed user data. Fix the cause. If one unit is the cause and cannot be fixed, switch that unit off, ship the rest and report it.
5. Deploys: 1 preview + 1 production per merge, plus 1 spare preview per merge for a gate fix. Do not ask for the spare. If Vercel refuses a deploy, stop and report.
6. If production breaks after a merge (blank page, crash on load, no stories), revert at once, confirm it is back, then fix.
7. If context runs low, save state in the batch report, compact and continue. If the round file is no longer in context, read the saved unit text. Save the round's unit text to a local notes file before anything else.
8. Stop and ask only for: secrets, env vars, Vercel settings, Supabase or SQL; new spending; deleting user data; anything on the parked list; or a decision that cannot be undone and could go either way.
9. If the live check after a merge finds faults in that round's own units, fix them without asking, with at most one follow-up merge (1 preview + 1 production). Anything still wrong after that goes in the report for the next round.
10. After a merge, run the live check if the variable is there. If it is not, say so and leave it to the booth. Never look for another way past a site's checkpoint.
