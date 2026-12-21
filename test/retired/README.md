# Retired browser tests (K1, Round 3 session 5)

These tests assert UI that was **removed on purpose** by later units. Each one failed on every run
since that removal (part of the "known 13"), and another, current test covers what replaced it. They
are kept here for history, outside `test/visual/`, so the suite no longer reports them.

| Test | Asserted | Removed by | Current coverage |
|---|---|---|---|
| `sop-up-front` | a State of Play card up front on every category page | U4b / A6 (State of Play removed from the feed pages) | `sop-removal-u4b` asserts it is gone; the two contradicted each other |
| `my-teams-list-v1d` | an in-column "My Teams" list (`.my-teams-list`) after Top Stories on Sports | X1 / R13 (My Teams lives in the Sports rail; the in-column list and the bottom cards are gone) | `sports-rail-dom-w3`, `team-visuals-r13-dom`, `exec-myteams-v1b` |
| `p5-sports-index` | a `.sport-index` grid of league tiles | T2 (one shared `ChipRow` for every page's sub-tabs) | `chip-row-t2` |
