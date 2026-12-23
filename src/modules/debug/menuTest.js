// R95: the overlay's own More tests press the control the reader can SEE: the tab bar's MORE on phone, the header's
// More on iPad. A hidden one (the desktop menu, parked off-screen on a phone) is never clicked.
const seen = el => { if (!el || el.hidden) return false; const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth && r.bottom > 0 && r.top < window.innerHeight && s.visibility !== 'hidden' && s.display !== 'none'; };
export const visibleMore = () => ['.bottom-tab[aria-label="More"]', '.nav-more-btn', '.chip-more', '.menu-trigger'].flatMap(q => [...document.querySelectorAll(q)]).find(seen) || null;
export const visibleItems = () => [...document.querySelectorAll('.nav-more-menu:not([hidden]) .nav-more-item, .menu-sheet-overlay .menu-sheet-item, .more-sheet .more-sheet-item')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth; });
const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
// open → { open: ms to the first frames, menu, settled: the geometry once the open animation is over }
export async function openSettled(btn) {
  const trace = () => (window.__dbg && window.__dbg.moreTrace) || [], t0 = performance.now(), ts = Math.round(t0); btn.click(); await frames(); const open = Math.round(performance.now() - t0);
  let e = null; while (!e && performance.now() - t0 < 1600) { await new Promise(r => setTimeout(r, 40)); e = trace().find(x => x.phase === 'settled' && x.ts >= ts) || null; }
  const o = e || trace().find(x => x.phase === 'opening' && x.ts >= ts);
  return { open, menu: o ? o.menu : null, settled: e ? { rect: e.rect, inViewport: e.inViewport, lastRowBottom: e.lastRowBottom, tabBarTop: e.tabBarTop, coversTabBar: e.coversTabBar } : null };
}
export function closeMenu() { const c = document.querySelector('.menu-sheet-overlay,.more-sheet-overlay,.more-sheet-backdrop'); if (c) c.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }
