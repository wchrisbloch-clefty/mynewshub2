// R83 — moved out of App.jsx (first bundle) to pay for the one-event ranking: page footers and the two AI text
// layouts. Nothing here is on screen at startup; markup and styles are unchanged.
import React, { useState, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { DEFAULT_SOCIAL } from '../social/defaults.js';
import { matcher } from '../search-v2/fold.js';
export function socialUrl(platform, handle) {
  const h = handle.replace(/^@/,'');
  switch(platform) {
    case 'twitter':   return `https://twitter.com/${h}`;
    case 'linkedin':  return `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(h)}`;
    case 'instagram': return `https://www.instagram.com/${h.toLowerCase()}`;
    case 'youtube':   return `https://www.youtube.com/@${h}`;
    default:          return '#';
  }
}
export const SOCIAL_META = {
  twitter:   {label:'X / Twitter', color:'var(--black)', bg:'var(--wash-cool)', icon:'𝕏'},
  linkedin:  {label:'LinkedIn',    color:'var(--brand-linkedin)', bg:'var(--wash-cool)', icon:'in'},
  instagram: {label:'Instagram',   color:'var(--brand-instagram)', bg:'var(--wash-pink)', icon:'IG'},
  youtube:   {label:'YouTube',     color:'var(--text2)', bg:'var(--surface2)',    icon:'▶'},
};

export function TakeawaysContent({text}) {
  if (!text) return null;
  const lines = text.split('\n').filter(l=>l.trim());
  return (
    <div className="takeaways-list">
      {lines.map((line,i) => {
        const m = line.match(/\*\*(\d+)\.\s*([^*]+)\*\*\s*[—–-]\s*(.*)/);
        if (m) return (
          <div key={i} className="takeaway-item">
            <span className="takeaway-num">{m[1]}</span>
            <div><span className="takeaway-head">{m[2].trim()}</span><span className="takeaway-body"> — {m[3].trim()}</span></div>
          </div>
        );
        return <div key={i} className="takeaway-item"><div style={{fontSize:'var(--fs-meta)',color:'var(--text2)',lineHeight:1.55}}>{line.replace(/\*\*/g,'')}</div></div>;
      })}
    </div>
  );
}


export const SOURCE_URLS = {
  'BBC News':'https://www.bbc.com/news','Reuters Top News':'https://www.reuters.com',
  'CNBC Top News':'https://www.cnbc.com','Fox News':'https://www.foxnews.com',
  'NY Post':'https://nypost.com','The Hill':'https://thehill.com',
  'TechCrunch':'https://techcrunch.com','Washington Times':'https://www.washingtontimes.com',
  'The Guardian US':'https://www.theguardian.com/us','Axios':'https://www.axios.com',
  'Bloomberg':'https://www.bloomberg.com/markets',
  'Breitbart':'https://www.breitbart.com','KHOU Houston':'https://www.khou.com',
  'Click2Houston':'https://www.click2houston.com','Chron.com':'https://www.chron.com',
  'ESPN NFL':'https://www.espn.com/nfl','ESPN NBA':'https://www.espn.com/nba',
  'ESPN MLB':'https://www.espn.com/mlb','ESPN CFB':'https://www.espn.com/college-football',
  'ESPN CBB':'https://www.espn.com/mens-college-basketball',
  'CBS Sports NFL':'https://www.cbssports.com/nfl','CBS Sports NBA':'https://www.cbssports.com/nba',
  'CBS Sports MLB':'https://www.cbssports.com/mlb','CBS Sports CFB':'https://www.cbssports.com/college-football',
  'CBS Sports CBB':'https://www.cbssports.com/college-basketball',
  'Pro Football Talk':'https://profootballtalk.nbcsports.com','Bleacher Report':'https://bleacherreport.com',
  'The Ringer':'https://www.theringer.com','Athlon Sports':'https://athlonsports.com',
  '247Sports':'https://247sports.com','Kentucky Sports Radio':'https://kentuckysportsradio.com',
  'On3 Recruiting':'https://www.on3.com','The Spun':'https://thespun.com',
  'Reuters Business':'https://www.reuters.com/business','CNBC Energy':'https://www.cnbc.com/energy',
  'Oilprice.com':'https://oilprice.com','Utility Dive':'https://www.utilitydive.com',
  'Data Center Dynamics':'https://www.datacenterdynamics.com','Power Magazine':'https://www.powermag.com',
  'Rigzone':'https://www.rigzone.com','MIT Tech Review':'https://www.technologyreview.com',
  'AI News':'https://artificialintelligence-news.com','Canary Media':'https://www.canarymedia.com',
  'The Guardian Business':'https://www.theguardian.com/business','CNBC Tech':'https://www.cnbc.com/technology',
  'MarketWatch':'https://www.marketwatch.com','Yahoo Finance':'https://finance.yahoo.com',
  'Kiplinger':'https://www.kiplinger.com','Motley Fool':'https://www.fool.com',
  'Investopedia':'https://www.investopedia.com','BiggerPockets':'https://www.biggerpockets.com',
  'CNBC Finance':'https://www.cnbc.com','The Babylon Bee':'https://babylonbee.com',
  'The Onion':'https://www.theonion.com',
};


export function ExplainContent({ text }) {
  if (!text) return null;
  const lines = text.split('\n').filter(l => l.trim());
  const sections = [];
  let cur = null;
  for (const line of lines) {
    const m = line.match(/^\*\*([^*]+)\*\*\s*[—–-]?\s*(.*)/);
    if (m) {
      if (cur) sections.push(cur);
      cur = { head: m[1].trim(), body: m[2].trim() };
    } else if (cur) {
      cur.body += (cur.body ? ' ' : '') + line;
    } else {
      sections.push({ head: null, body: line });
    }
  }
  if (cur) sections.push(cur);
  return (
    <>
      {sections.map((s, i) => (
        <div key={i} className="fc-explain-section">
          {s.head && <div className="fc-explain-head">{s.head}</div>}
          <div className="fc-explain-body">{s.body}</div>
        </div>
      ))}
    </>
  );
}



export function SocialFollows({cat, social}) {
  const catSocial = (social || DEFAULT_SOCIAL)[cat];
  if (!catSocial) return null;
  const platforms = Object.keys(catSocial).filter(p=>catSocial[p]&&catSocial[p].length>0);
  if (!platforms.length) return null;
  return (
    <div className="social-block">
      <div className="social-block-head">
        <span className="social-block-title">Social Follows</span>
        <span className="social-block-sub">Tap to open</span>
      </div>
      <div className="social-platforms">
        {platforms.map(p=>{
          const meta=SOCIAL_META[p];
          const handles=catSocial[p];
          return (
            <div key={p} className="social-plat">
              <div className="social-plat-head">
                <div className="social-plat-icon" style={{background:meta.color}}>{meta.icon}</div>
                <span className="social-plat-label">{meta.label}</span>
                <span className="social-plat-count">{handles.length}</span>
              </div>
              <div className="social-handles">
                {/* W1: no inline brand colour on the handle text — the brand colour is
                    kept on the ICON badge only (.social-plat-icon). The handle pill uses
                    --text2 on --surface with the chip border, readable in dark + light. */}
                {handles.map((h,i)=>(
                  <a key={i} className="social-handle" href={socialUrl(p,h)} target="_blank" rel="noreferrer">{h}</a>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


export function SourceFooter({cat, feeds, arts}) {
  let sources = [];
  if (!cat) {
    const seen=new Set();
    Object.values(feeds).flat().forEach(f=>{if(f.on&&!seen.has(f.name)&&SOURCE_URLS[f.name]){seen.add(f.name);sources.push(f);}});
    const counts={}; Object.values(arts).flat().forEach(a=>{counts[a.source]=(counts[a.source]||0)+1;});
    sources.sort((a,b)=>(counts[b.name]||0)-(counts[a.name]||0)); sources=sources.slice(0,20);
  } else {
    const counts={}; (arts[cat]||[]).forEach(a=>{counts[a.source]=(counts[a.source]||0)+1;});
    sources=(feeds[cat]||[]).filter(f=>f.on&&SOURCE_URLS[f.name]).sort((a,b)=>(counts[b.name]||0)-(counts[a.name]||0));
  }
  if (!sources.length) return null;
  return (
    <div className="src-footer">
      <div className="src-footer-label">Sources</div>
      <div className="src-footer-links">
        {sources.map((f,i)=>(
          <span key={f.name} style={{display:'inline-flex',alignItems:'center'}}>
            <a className="src-footer-link" href={SOURCE_URLS[f.name]} target="_blank" rel="noreferrer">{f.name}</a>
            {i<sources.length-1&&<span className="src-footer-sep">·</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── R147: parts of the page that show only after a search, a filter, a sub-topic or a failed source.
// web results, under the feed
export function WebResults({ title, loading, rows, cleanTitle, fmtDate }) {
  return (
    <div className="web-fallback">
      <div className="rail-label" style={{ margin: '24px 0 12px' }}>{title}</div>
      {loading && <div style={{ fontSize: 'var(--fs-meta)', color: 'var(--text3)', fontStyle: 'italic', padding: '10px 0' }}>Searching the web…</div>}
      {rows.map((r, i) => (
        <a key={i} data-card-tier="row" className="web-result" href={r.link} target="_blank" rel="noreferrer">
          <div className="web-result-title">{cleanTitle(r.title, r.source)}</div>
          {r.desc && <div className="web-result-desc">{r.desc.slice(0, 160)}</div>}
          <div className="web-result-src">{r.source}{r.pubDate && <span className="web-result-date"> · {fmtDate(r.pubDate)}</span>}</div>
        </a>
      ))}
    </div>
  );
}
// the side column's list for the keyword or source in use
export function RailFiltered({ catArts, activeKw, activeSource, onRead, fmtDate }) {
  const items = catArts.filter(matcher('', activeKw, activeSource)); // R158: the page's own test
  const sbItems = items.slice(0, 8);
  return (
      <div className="sidebar-section">
        <div className="sidebar-sec-head">
          <span className="sidebar-sec-label">
            {activeKw ? `${activeKw}` : `${activeSource}`}
          </span>
        </div>
        {sbItems.length === 0
          ? <div style={{padding:'10px 0',fontSize:'var(--fs-label)',color:'var(--text3)'}}>No stories yet</div>
          : sbItems.map((a, i) => (
              <div key={i} data-card-tier="compact" className="trend-row" onClick={()=>onRead(a)}>
                <div className="trend-num">{i+1}</div>
                <div className="trend-body">
                  <div className="trend-title">{a.title}</div>
                  <div className="trend-src">{a.source} · {fmtDate(a.pubDate)}</div>
                </div>
              </div>
            ))
        }
      </div>
  );
}
// "Sources · N unavailable"
export function RailSources({ sources, srcDown, activeSource, setActiveSource, health, catArts, ld, sv }) {
  // L3: Sources collapsed by default AND remembered (persisted), like Trending / Following
  // / Prediction Markets. Still force-opens when a source filter is active.
  const [showSources, setShowSources] = useState(() => ld('sourcesOpen', false));
  const [showAllSrcs, setShowAllSrcs] = useState(false);
  useEffect(() => { sv('sourcesOpen', showSources); }, [showSources]);
  useEffect(() => { if (activeSource) setShowSources(true); }, [activeSource]);
  const visibleSrcs = showAllSrcs ? sources : sources.slice(0, 10), srcStatusLabel = `Sources · ${srcDown} unavailable`;
  const srcCounts = {}; catArts.forEach(a => { srcCounts[a.source] = (srcCounts[a.source] || 0) + 1; });
  return (
        <div className="sidebar-section">
          <div className="sidebar-sec-head">
            <button className="sidebar-sec-collapse" onClick={()=>setShowSources(s=>!s)}>
              <span className="sidebar-sec-label">
                {activeSource ? `Source: ${activeSource}` : srcStatusLabel}
              </span>
              <span className="gs-collapse-chevron" style={{fontSize:'var(--fs-label)',color:'var(--text4)'}}><ChevronDown size={11} aria-hidden="true" style={{transform:showSources?'none':'rotate(-90deg)',transition:"transform .15s"}}/></span>
            </button>
            {activeSource && showSources && <button className="sidebar-sec-action" onClick={()=>setActiveSource(null)}>Clear</button>}
          </div>
          {showSources && (
            <>
              <div className="src-pills">
                {visibleSrcs.map((name,i)=>{
                  const h=health[name];
                  const dotCls=h==='green'?'h-green':h==='yellow'?'h-yellow':h==='red'?'h-red':'h-gray';
                  return (
                    <button key={i}
                      className={`src-pill${activeSource===name?' active':''}`}
                      onClick={()=>setActiveSource(activeSource===name?null:name)}>
                      <span className={`src-pill-dot ${dotCls}`}/>
                      {name}
                      <span className="src-pill-count">{srcCounts[name]||0}</span>
                    </button>
                  );
                })}
              </div>
              {sources.length > 10 && (
                <button className="src-show-more" onClick={()=>setShowAllSrcs(s=>!s)}>
                  {showAllSrcs ? 'Show less ▴' : `+${sources.length-10} more ▾`}
                </button>
              )}
            </>
          )}
        </div>
  );
}
