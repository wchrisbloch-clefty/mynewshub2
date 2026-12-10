// T2: the ONE sub-topic chip row used by every category page that has sub-topics (Energy, AI &
// Tech, Pop Culture, Business & Markets, Sports leagues). It only RENDERS the chips — each page
// supplies the data ({key,label,icon?,count?}) and the active key + onSelect handler, so there is a
// single chip look / height / active state / spacing across the whole platform. Placed by the page
// directly under the header and above Top Stories; one line, horizontally scrollable on narrow
// screens, sticky under the header at ≥768px, ≥44px tap target on a coarse pointer.
import './ChipRow.css';

export function ChipRow({ items = [], active, onSelect, showIcons = false, ariaLabel = 'Sub-topics', variant = '' }) {
  const rows = (items || []).filter(Boolean);
  if (rows.length < 2) return null;
  return (
    <div className={`cat-chip-row${variant ? ' ' + variant : ''}`} role="tablist" aria-label={ariaLabel} data-no-swipe>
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
