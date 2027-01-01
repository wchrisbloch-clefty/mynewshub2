import { FULL } from '../glance/flags.js';
// The phone's More sheet (bottom bar → More). Moved out of App.jsx as it was, in R102: it is built just after startup, so it does
// not need to be in the first load. New here: Edit my hub, and Search when CB took it off the bar.

export function MenuSheet({ open, tab, onTabChange, onClose, onCustomize, onRefresh, dark, setDark, search, onSearch, trendingTopics, savedCount = 0, IconGear, prefetchPage, markInteraction, onSearchOpen, onHub, searchOffBar }) {
  // M2: Sources and Saved left the bottom bar; they stay reachable here (<=2 taps).
  const items = [
    { key:'briefing',   emoji:'', label:'The Briefing' },
    { key:'podcasts',   emoji:'', label:'Podcasts' },
    { key:'sources',    emoji:'', label:'Sources' },
    { key:'saved',      emoji:'', label:savedCount>0?`Saved (${savedCount})`:'Saved' },
  ];
  return (
    <div className={open ? 'menu-sheet-overlay' : 'menu-sheet-parked'} inert={open ? undefined : ''} aria-hidden={open ? undefined : true} onClick={onClose}>
      <div className="menu-sheet" onClick={e=>e.stopPropagation()}>
        <div className="menu-sheet-grab"/>
        <div className="ms-search-wrap">
          <input
            className="ms-search-input"
            placeholder="Search news…"
            value={search}
            onChange={e=>{ onSearch(e.target.value, true); if(e.target.value) onClose(); }}
            onKeyDown={e=>{ if(e.key==='Enter'&&search) onClose(); }}
            autoFocus={false}
          />
        </div>
        {trendingTopics && trendingTopics.length > 0 && (
          <div className="ms-trending">
            {trendingTopics.slice(0,6).map((t,i)=>(
              <button type="button" key={i} className="ms-trending-chip" onClick={()=>{ onSearch(t); onClose(); }}>{t}</button>
            ))}
          </div>
        )}
        {searchOffBar && <button className="menu-sheet-item" onClick={() => { onSearchOpen(); onClose(); }}>{/* R102: Search left the bottom bar */}
          <span className="menu-sheet-item-emoji">⌕</span>
          <span className="menu-sheet-item-label">Search</span>
        </button>}
        <div className="menu-sheet-head">More sections</div>
        {/* T3: entry into the full single-column State of Play view (no new bottom-bar tab). */}
        <button className={`menu-sheet-item ${tab==='stateofplay'?'active':''}`}
          onClick={() => { onTabChange('stateofplay'); onClose(); }}>
          <span className="menu-sheet-item-emoji">◆</span>
          <span className="menu-sheet-item-label">{FULL ? 'Today' : 'State of Play'}</span>
          <span className="menu-sheet-item-chevron">›</span>
        </button>
        {items.map(it => (
          <button key={it.key}
            className={`menu-sheet-item ${tab===it.key?'active':''}`}
            onPointerDown={() => prefetchPage(it.key)}
            onClick={() => { markInteraction('more.pick'); onTabChange(it.key); onClose(); }}>
            <span className="menu-sheet-item-emoji">{it.emoji}</span>
            <span className="menu-sheet-item-label">{it.label}</span>
            <span className="menu-sheet-item-chevron">›</span>
          </button>
        ))}
        <div className="menu-sheet-divider"/>
        <div className="menu-sheet-head">Actions</div>
        <button className="menu-sheet-item" onClick={() => { onRefresh(); onClose(); }}>
          <span className="menu-sheet-item-emoji">↺</span>
          <span className="menu-sheet-item-label">Refresh all feeds</span>
        </button>
        <button className="menu-sheet-item" onClick={() => setDark(d=>!d)}>
          <span className="menu-sheet-item-emoji">{dark
            ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/></svg>
            : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>}</span>
          <span className="menu-sheet-item-label">{dark?'Light mode':'Dark mode'}</span>
        </button>
        <button className="menu-sheet-item" onClick={() => { onCustomize(); onClose(); }}>
          <span className="menu-sheet-item-emoji"><IconGear/></span>
          <span className="menu-sheet-item-label">Customize</span>
          <span className="menu-sheet-item-chevron">›</span>
        </button>
        {onHub && <button className="menu-sheet-item" onClick={() => { onHub(); onClose(); }}>
          <span className="menu-sheet-item-emoji">☰</span>
          <span className="menu-sheet-item-label">Edit my hub</span>
          <span className="menu-sheet-item-chevron">›</span>
        </button>}
      </div>
    </div>
  );
}
