// T2 / V1(AU): the ONE sub-topic row used by every category page that has sub-topics (Energy, AI &
// Tech, Pop Culture, Business & Markets, Sports leagues). It only RENDERS the items — each page
// supplies the data ({key,label,icon?,logo?,count?}) + the active key + onSelect, so there is ONE
// look / height / active state across the platform. One line, horizontal scroll, sticky under the
// header at ≥768px, ≥44px tap target.
//   variant="tabs" (V1): executive ESPN/Yahoo-style underline tabs — no pill borders/fills, the
//   active tab carries a 2px accent underline, counts are muted tabular numerals, and a 1px hairline
//   runs under the whole row. A 24px edge fade on whichever side is clipped is the scroll affordance
//   (CB: "Clean Energy clipped with no scroll affordance"); the active tab is scrolled into view on
//   mount.
import './ChipRow.css';
import { useRef, useEffect, useState, useCallback } from 'react';

export function ChipRow({ items = [], active, onSelect, showIcons = false, ariaLabel = 'Sub-topics', variant = '' }) {
  const rows = (items || []).filter(Boolean);
  const scrollRef = useRef(null);
  const [edge, setEdge] = useState({ l: false, r: false });

  const updateEdges = useCallback(() => {
    const el = scrollRef.current; if (!el) return;
    const l = el.scrollLeft > 2;
    const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdge(prev => (prev.l === l && prev.r === r) ? prev : { l, r });
  }, []);

  useEffect(() => {
    const el = scrollRef.current; if (!el) return;
    updateEdges();
    // V1: bring the active tab into view on mount (it can start off-screen in a long scroll row).
    const act = el.querySelector('[aria-selected="true"]');
    if (act && act.scrollIntoView) { try { act.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch { /* older engines */ } }
    const onScroll = () => updateEdges();
    el.addEventListener('scroll', onScroll, { passive: true });
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(updateEdges); ro.observe(el); }
    return () => { el.removeEventListener('scroll', onScroll); if (ro) ro.disconnect(); };
  }, [updateEdges, rows.length]);

  if (rows.length < 2) return null;

  const cls = `cat-chip-row${variant ? ' ' + variant : ''}${edge.l ? ' fade-l' : ''}${edge.r ? ' fade-r' : ''}`;
  return (
    <div className={cls} ref={scrollRef} role="tablist" aria-label={ariaLabel} data-no-swipe>
      {rows.map((t) => {
        const on = active === t.key || (active == null && t.key === 'all');
        const Icon = t.icon;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            className={`cat-chip${on ? ' active' : ''}`}
            title={t.title || t.label}
            onClick={() => onSelect && onSelect(t.key, t)}
          >
            {showIcons && Icon ? <Icon size={14} aria-hidden="true" /> : null}
            {t.logo ? <img className="cat-chip-logo" src={t.logo} alt="" width={t.logoSize || 20} height={t.logoSize || 20} loading="lazy" /> : null}
            <span className="cat-chip-label">{t.label}</span>
            {t.count != null ? <span className="cat-chip-count">{t.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
