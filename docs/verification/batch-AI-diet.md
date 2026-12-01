# Initial-chunk diet (before AI4/AI5)

## (1) What's in the initial chunk
Measured from a sourcemap build, attributing minified bytes to source modules (raw mapped bytes).

**Top 15 sources in the initial chunk:**
| rank | source | raw mapped B |
|---|---|---|
| 1 | **src/App.jsx** | 442,214 |
| 2 | react-dom | 130,445 |
| 3 | lucide-react (icons) | 16,244 |
| 4 | react | 7,255 |
| 5 | modules/snapshot-card | 5,853 |
| 6 | modules/share | 4,636 |
| 7 | modules/breaking | 3,947 |
| 8 | scheduler | 3,875 |
| 9 | modules/clustering | 3,764 |
| 10 | modules/ranking | 3,716 |
| 11 | modules/connections | 3,399 |
| 12 | modules/voices | 2,865 |
| 13 | src/lib/cloudSync.js | 2,035 |
| 14 | modules/top-stories | 1,708 |
| 15 | modules/feeds-migrate | 1,447 |

**CSS vs JS split (gzip):**
- `GLOBAL_CSS` (CSS-in-JS inside App.jsx) ≈ **54 KB** of the initial JS (was 55.9 KB; −1.8 KB after this diet).
- `index.css` (`src/styles/fonts.css` @font-face) = **5,957 B**, a `<link>` in index.html — **constant** in main
  and branch (unchanged here), so it never affected the delta; prior `.js`-only measurements simply didn't
  print it.
- The remaining initial JS (React + app logic + eager modules) ≈ **127 KB** gzip.

App.jsx dominates (≈ 56% of its mapped bytes are `GLOBAL_CSS`). Most page components are **already lazy**
(MobileHome, StateOfPlay, Sports, Customize, Briefing, Markets, Analyze, Chat, Podcasts, Sources, Design,
X-Pulse, Resolve/VoiceFinder, AiExtras). Their **CSS**, however, was still in the initial `GLOBAL_CSS`.

## (2) What moved — and what can't
- **Moved:** the 111 top-level `.cp-/.cz-` rules (Customize panel) → a new `src/modules/customize/
  CustomizePanel.css`, imported by the **lazy** `CustomizePanel` so Vite splits it into that chunk. Safe:
  these classes have **0 uses in App.jsx JSX** (only the lazy panel renders them). Pattern mirrors the
  existing `DesignPage.css`.
- **Can't move safely (flagged):** the CSS is a flat, intermixed blob, not clean per-page sections. The
  classes for Briefing (`briefing-inline` is a Home widget), Podcasts, Sports, Markets, Energy, Social,
  Stats are **also rendered from App.jsx's own JSX** (Home first paint), so their rules can't leave the
  initial chunk without breaking Home. Moving them would need a per-page component/CSS refactor (a larger
  change than this diet) — noted for later.

## (3) Bytes reclaimed
- Initial JS: **183,540 → 181,771 B** = **−1,769 B**. vs main 181,516 that is **+0.14%** (was **+1.12%**).
- **Goal (≤ +0.8% vs main) met with ~1.2 KB to spare** — and the +1.1% cap now has ~1.7 KB of headroom for
  AI4/AI5. The 28 B ADD-2 had taken into the +1.3% zone is fully offset; the branch is back under +1.1%.
- No features removed. The reclaimed `?debug` feed-rank telemetry (ADD-2) stays removed (dead/unread).
