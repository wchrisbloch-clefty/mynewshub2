# ADD-1 — article-text resolver: why Firecrawl didn't show, and the fix

## Root cause (investigated, not guessed)
CB's 3:34 PM test = 3/8 PASS; every failure showed `via:""`, `chars:0`, no step detail.

1. **Variable name is correct.** `process.env.FIRECRAWL_API_KEY`, spelled exactly, in both the
   `firecrawlOn()` gate and `fcScrape()` (`api/extract.js`). No typo.
2. **The Firecrawl step IS wired and IS reached when a–d fail** — gated only on
   `lastReason !== 'paywall' && firecrawlOn && fcScrape`, which bot-blocked/js-only pass.
3. **The report hid everything (observability bug).** On a failure with no `rssText` — exactly the
   "Test article text" case (it sends URLs with no RSS) — excerpt mode returned empty text and the
   handler fell to a branch returning `{error, reason, …}` with **no `via`, no steps, no Firecrawl
   status**. So `via:""` and no way to see whether Firecrawl ran.
4. **The function couldn't run long enough (latent).** `vercel.json` had no `functions` config and no
   api file set `maxDuration`, so `/api/extract` ran at Vercel's **default 10s**. The worst-case chain
   (direct 8s + retry + 4×AMP 6s + Firecrawl 20s) exceeds 10s → once the key is live the function
   would be killed before Firecrawl returns. The client also aborted at 14s < Firecrawl's 20s.
5. **Most likely at test time:** the key was not yet active on that build, so `firecrawlOn()` was
   false → Firecrawl skipped → fast excerpt. The short times (ESPN 71ms, Chronicle 532ms, GNews
   1.7s) confirm the chain returned *without* spending AMP/Firecrawl time — but the report never said
   `skipped(no-key)`.

## Fix (committed)
- **Every step recorded** — `steps:[{step,status,ms,reason,chars}]` on EVERY response, including
  failures. `via` shows the step that worked or the last step tried.
- **`firecrawl` status** — `ran | skipped(no-key) | skipped(budget) | skipped(deadline)`. The debug
  "Test article text" rows now print the trail + `fc:` status per family.
- **`maxDuration: 30`** on `/api/extract` + a **26s chain deadline**: each step's timeout is capped at
  the time left; AMP trimmed to 2 variants; Firecrawl given the remaining time and skipped
  (`skipped(deadline)`) if < 4s remain, so the function always returns a labelled result.
- **Client timeout raised to 30s** for the tapped action (was 14s).
- **Text cap 8000 → 16000** (`MAX_CHARS`); client cache keeps its own size cap.
- **`cleanTitle`** strips a trailing " - Publisher" / " | Publisher"; **`dekIsRedundant`** detects a
  dek that just repeats the title. (Extracted titles are cleaned; feed-title application follows.)
- No new `api/` file; no secret logged or returned (telemetry carries counts/reasons only).

## Per-domain tactics (the chain now applies; live confirmation = NEEDS-DEVICE after the key is set)
| family | observed | chain response |
|---|---|---|
| **Reuters / AP wire** | bot-blocked (403/429) | direct → (no AMP for a hard 403) → **Firecrawl** → excerpt. Never bypass a paywall. |
| **ESPN** | js-only (71ms shell) | direct(thin) → **AMP/print** variant → Firecrawl → excerpt. |
| **Houston Chronicle / Hearst** | js-only | direct(thin) → **AMP** → Firecrawl → excerpt. |
| **Guardian** | bot-blocked (51ms) | RSS `content:encoded` first (when the caller passes it) → direct → **Firecrawl** → excerpt. |
| **Google News redirect** | js-only (1.7s) | **resolve the publisher URL** (`publisherUrlFromGNews`: follow redirect / `data-n-au` / canonical), run the chain on the publisher, never summarize the Google wrapper; else RSS description. |

## Acceptance
- **Fixtures (`article-text` 36/36):** steps[] recorded; `skipped(no-key)` when no key; `firecrawl:ran`
  + step recorded when key present; `skipped(deadline)` near the deadline (fcScrape not called); cap
  16000; `cleanTitle` / `dekIsRedundant`; GNews publisher-URL resolution; AMP attempted on js-only.
- **NEEDS-DEVICE:** CB adds `FIRECRAWL_API_KEY` in Vercel, re-runs "Test article text" on the preview.
  Each failing family now prints its step trail + `fc:` status; target ≥ 6/8 PASS, the rest ending in a
  labelled excerpt (never a dead end).
