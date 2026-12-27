// R95: did the CONTENT move? The old meter counted every scroll step over 40 px, so a page that was only coasting read
// "12 jumps". This one follows one element near the middle of the screen: when its place IN THE DOCUMENT changes by
// 8 px or more while it stays on the page, something above it grew or shrank — one jump. Sampled every 250 ms, right
// after a frame (layout is clean then, so the read is cheap).
// R132: three places on the screen, and each element WITH the blocks it sits in: when Home put Top Stories above "Top now"
// the followed headline was thrown away in the same moment and nothing was counted; its block was still there, 1,200 px lower.
// Works in Safari, which has no layout-shift entries.
const STEP = 8;
export function watchMoves(dbg, every = 250) {
  let follow = [], tapped = -1e9, off = false, id = 0;
  const free = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (/fixed|sticky/.test(s.position) || (/auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1)) return false; } return true; };
  const place = el => el.getBoundingClientRect().top + window.scrollY;
  const pick = () => { const out = []; for (const f of [0.5, 0.3, 0.75]) { const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight * f); if (!el || el === document.body || el === document.documentElement || !free(el)) continue;
    const chain = []; for (let e = el; e && e !== document.body && chain.length < 8; e = e.parentElement) chain.push([e, place(e)]); out.push(chain); } return out; };
  const name = el => `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : ''} "${(el.textContent || '').trim().slice(0, 40)}"`;
  const look = () => {
    if (off) return; const now = performance.now(); let worst = null;
    // the innermost block that is still on the page speaks for its place; one look counts one jump at most
    for (const chain of follow) { const hit = chain.find(([e]) => e.isConnected && e.getBoundingClientRect().height); if (!hit) continue; const d = place(hit[0]) - hit[1]; if (Math.abs(d) >= STEP && (!worst || Math.abs(d) > Math.abs(worst.d))) worst = { d, el: hit[0] }; }
    if (worst && now - tapped > 500) { dbg.scrollJumps++; dbg.lastShift = { px: Math.round(worst.d), atMs: Math.round(now), near: name(worst.el) }; }
    follow = pick();
  };
  const tick = () => { if (off) return; requestAnimationFrame(() => setTimeout(look, 0)); id = setTimeout(tick, every); };
  const onTap = () => { tapped = performance.now(); }; // what a tap opens is not a jump
  window.addEventListener('click', onTap, true); tick();
  return () => { off = true; clearTimeout(id); window.removeEventListener('click', onTap, true); };
}
