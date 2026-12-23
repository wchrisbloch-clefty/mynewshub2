// R86: where a More menu really is, measured TWICE per open: `opening` (the first frame) and `settled` (after the
// open animation, or 400 ms when there is none). Debug chunk only. Kinds: nav-more (iPad), sheet-top (the "More" chip), sheet-bottom
// (the tab bar's MORE). `lastRowBottom` is where the last row ends once the sheet is scrolled to its end.
const KINDS = [['nav-more', '.nav-more-menu:not([hidden])', '.nav-more-item'], ['sheet-top', '.more-sheet', '.more-sheet-item'], ['sheet-bottom', '.menu-sheet-overlay .menu-sheet', '.menu-sheet-item']];
export function measureMenu(el, rows) {
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el), bar = document.querySelector('.bottom-tabs'), b = bar && bar.getBoundingClientRect(); const R = Math.round;
  const last = [...el.querySelectorAll(rows)].at(-1), l = last && last.getBoundingClientRect();
  const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const on = b && b.height ? document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) : null; // R95: a sheet drawn over the tab bar says so
  return { coversTabBar: !!on && !bar.contains(on), rect: { top: R(r.top), bottom: R(r.bottom), w: R(r.width), h: R(r.height) }, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight,
    lastRowBottom: l ? R(l.bottom - (el.scrollHeight - el.clientHeight - el.scrollTop)) : null, lastRowH: l ? R(l.height) : null, tabBarTop: b && b.height ? R(b.top) : null,
    visibility: cs.visibility, opacity: cs.opacity, zIndex: cs.zIndex, atCenter: at ? String(at.className || at.tagName).slice(0, 30) : null, centerInsideMenu: !!at && el.contains(at),
    inViewport: r.top >= 0 && r.bottom <= window.innerHeight + 1 && r.left >= 0 && r.right <= window.innerWidth + 1 };
}
const find = () => { for (const [menu, sel, rows] of KINDS) { const el = document.querySelector(sel); if (el) return { menu, el, rows }; } return null; };
const push = e => { const D = window.__dbg; if (!D) return; const a = D.moreTrace = D.moreTrace || []; a.push({ ts: Math.round(performance.now()), type: 'open-geom', ...e }); while (a.length > 20) a.shift(); };
let last = null;
function onClick(e) {
  const t = e.target.closest && e.target.closest('.nav-more-btn,.chip-more,.bottom-tab'); if (!t) return;
  requestAnimationFrame(() => {
    const m = find(); if (!m) { last = null; return; } const id = last = {};
    push({ menu: m.menu, phase: 'opening', ...measureMenu(m.el, m.rows) });
    const run = m.el.getAnimations ? m.el.getAnimations() : [];
    const wait = run.length ? Promise.race([Promise.allSettled(run.map(x => x.finished)), new Promise(r => setTimeout(r, 1000))]) : new Promise(r => setTimeout(r, 400));
    wait.then(() => requestAnimationFrame(() => { if (last === id && m.el.isConnected && !m.el.hidden && m.el.getBoundingClientRect().width) push({ menu: m.menu, phase: 'settled', ...measureMenu(m.el, m.rows) }); }));
  });
}
if (typeof document !== 'undefined') document.addEventListener('click', onClick, true);
