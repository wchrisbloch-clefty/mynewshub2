// The Briefing's two pickers, one copy: Customize → Briefing uses them, and so does "Edit" on each briefing type (R103).
export function SourcePicker({ names, value, onChange, defaults }) {
  return <>
    <div className="cp-briefing-src-grid">
      {[...new Set(names)].sort((a, b) => a.localeCompare(b)).map(name => { const on = value.includes(name); return (
        <label key={name} className={`cp-briefing-src${on ? ' on' : ''}`}>
          <input type="checkbox" style={{ accentColor: 'var(--accent)' }} checked={on} onChange={() => onChange(on ? value.filter(s => s !== name) : [...value, name])}/>
          <span>{name}</span>
        </label>); })}
    </div>
    <div style={{ marginTop: '8px', fontSize: 'var(--fs-label)', color: 'var(--text3)' }}>{value.length ? `${value.length} source${value.length === 1 ? '' : 's'} selected` : `Using defaults: ${defaults.join(', ')}`}</div>
  </>;
}
// `on` = the picked keys. `max`: the others wait once that many are picked.
export function CategoryPicker({ cats, on, onToggle, max = Infinity }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
      {cats.map(([cat, label]) => { const yes = on.includes(cat); return (
        <label key={cat} className="cp-briefing-cat" style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', background: yes ? 'var(--surface)' : 'var(--surface2)', border: `1px solid ${yes ? 'var(--accent)' : 'var(--border)'}`, borderRadius: '20px', padding: '5px 12px', fontSize: 'var(--fs-meta)', fontWeight: 600, color: yes ? 'var(--text)' : 'var(--text3)', transition: 'all 0.15s' }}>
          <input type="checkbox" style={{ accentColor: 'var(--accent)' }} checked={yes} disabled={!yes && on.length >= max} onChange={() => onToggle(cat, yes)}/>
          {label}
        </label>); })}
    </div>
  );
}
