// R95: did the CONTENT move? The old meter counted every scroll step over 40 px, so a page that was only coasting read
// "12 jumps". This one follows one element near the middle of the screen: when its place IN THE DOCUMENT changes by
// 8 px or more while it stays on the page, something above it grew or shrank — one jump. Sampled every 250 ms, right
// after a frame (layout is clean then, so the read is cheap). Works in Safari, which has no layout-shift entries.
const STEP = 8;
export function watchMoves(dbg, every = 250) {
  let a = null, y = 0, tapped = -1e9, off = false, id = 0;
  const free = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (/fixed|sticky/.test(s.position) || (/auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1)) return false; } return true; };
  const place = el => el.getBoundingClientRect().top + window.scrollY;
  const pick = () => { a = null; for (const f of [0.5, 0.4, 0.6]) { const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight * f); if (el && el !== document.body && el !== document.documentElement && el.getBoundingClientRect().height < window.innerHeight && free(el)) { a = el; y = place(el); return; } } };
  const name = el => `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : ''} "${(el.textContent || '').trim().slice(0, 40)}"`;
  const look = () => {
    if (off) return; const now = performance.now();
    if (a && a.isConnected) {
      const r = a.getBoundingClientRect(), at = r.top + window.scrollY, d = at - y; y = at;
      if (r.height && Math.abs(d) >= STEP && now - tapped > 500) { dbg.scrollJumps++; dbg.lastShift = { px: Math.round(d), atMs: Math.round(now), near: name(a) }; }
      if (!r.height || r.bottom < 0 || r.top > window.innerHeight) pick();
    } else pick();
  };
  const tick = () => { if (off) return; requestAnimationFrame(() => setTimeout(look, 0)); id = setTimeout(tick, every); };
  const onTap = () => { tapped = performance.now(); }; // what a tap opens is not a jump
  window.addEventListener('click', onTap, true); tick();
  return () => { off = true; clearTimeout(id); window.removeEventListener('click', onTap, true); };
}
