// R122 — three pages that lived inside App.jsx and only show on their own address: one topic, Saved, Markets. Moved out as
// they were (nothing on screen changed); App passes what they read as `ctx`. Loaded with the page, or once the app is idle.
import { useState, useMemo, useEffect, useRef, Fragment, lazy, Suspense } from 'react';
import { HAPPENING } from '../glance/flags.js';
const Happening = lazy(() => import('../glance/index.js').then(m => ({ default: m.Happening }))); // R166
import { ExternalLink } from 'lucide-react';
import { clusterStories } from '../clustering';
import { TrendingPills } from '../clustering/TrendingPills.jsx'; // R143
import { opinionLabel } from '../opinion';
import { SnapshotCard } from '../snapshot-card';
import { ListenButton } from '../listen/ListenStub.jsx';
import { useMarkets } from '../markets-surface/useMarkets.js';
import { registerSpeakable } from '../listen/registry.js'; // R156
import { marketsSpeech, MARKETS_LISTEN } from './markets-speech.js';

export function EntityHub({ cat, entity, ctx }) {
  const { arts, isTopicFollowed, toggleTopic, navigate, onRead, setChatContext, breakingItems, loadCat, isSavedFn, onSave, setPerspArticle, CATS, StateOfPlay, fmtDate, teamSlug, SourcesDisagree, EmptyState, XPulse } = ctx;
  const cc = CATS[cat] || CATS.general;
  const q = entity.toLowerCase();
  const entityItems = useMemo(
    () => clusterStories(Object.values(arts).flat().filter(a => (a.title + ' ' + (a.desc || '')).toLowerCase().includes(q))),
    [arts, q]
  );
  const followed = isTopicFollowed(entity);
  return (
    <div className="page">
      <div className="entity-hub-header">
        <div className="entity-hub-title-wrap">
          <h1 className="entity-hub-title">{entity}</h1>
          <div className="entity-hub-sub">{entityItems.length} {entityItems.length === 1 ? 'story' : 'stories'} · {cc.label}</div>
        </div>
        <div className="entity-hub-actions">
          <button className={`entity-hub-btn ${followed ? 'on' : ''}`} onClick={() => toggleTopic(entity)}>{followed ? '★ Following' : '☆ Follow'}</button>
          <button className="entity-hub-btn" onClick={() => navigate(cat)}>← {cc.label}</button>
        </div>
      </div>
      {/* D2: wire Breaking into the entity hub SoP (this entity's category only). */}
      <StateOfPlay items={entityItems} meta={cc} onRead={onRead} onAsk={setChatContext} formatDate={fmtDate}
        breakingItems={(breakingItems||[]).filter(b=>b.cat===cat).slice(0,3)}/>
      <TrendingPills label={`Trending · ${entity}`} items={entityItems} onOpen={t => navigate(cat, 'topic', teamSlug(t))} isTopicFollowed={isTopicFollowed} toggleTopic={toggleTopic}/>
      <SourcesDisagree topic={entity} items={entityItems}/>
      {entityItems.length === 0
        ? <EmptyState message={`No recent stories mentioning “${entity}”.`} actionLabel="Refresh" onAction={() => loadCat(cat)}/>
        : <div className="snap-feed" data-no-swipe>
            {entityItems.slice(0, 20).map((a, i) => (
              <Fragment key={a.link || i}>
                <SnapshotCard a={a} meta={cc} isSaved={isSavedFn(a)} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate} opinionLabel={opinionLabel(a)} hideImage={i>=3}/>
                {i === 2 && <XPulse topic={entityItems[0].title} variant="feed"/>}
              </Fragment>
            ))}
          </div>}
    </div>
  );
}

export function SavedPage({ ctx }) {
  const { clicks, readLinks, arts, saved, onSave, onRead, setPerspArticle, setChatContext, CATS, fmtDate } = ctx;
  // R147: worked out here, on the only page that shows it (App did it on every batch of stories, for every page)
  const readingStats = useMemo(() => {
    const catCounts = {};
    Object.values(arts).flat().forEach(a => { if (a.link && readLinks.has(a.link)) catCounts[a.cat] = (catCounts[a.cat] || 0) + 1; });
    return { total: readLinks.size,
      topSources: Object.entries(clicks).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([src, cnt]) => ({ src, cnt })),
      topCats: Object.entries(catCounts).sort((a, b) => b[1] - a[1]).slice(0, 3) };
  }, [clicks, readLinks, arts]);
  return (
  <div className="page">
    {/* Reading stats panel */}
    {(readingStats.total > 0 || readingStats.topSources.length > 0) && (
      <div className="stats-panel">
        <div className="stats-head">Your Reading Stats</div>
        <div className="stats-grid">
          <div className="stat-block">
            <div className="stat-num">{readingStats.total}</div>
            <div className="stat-label">Articles read</div>
          </div>
          <div className="stat-block">
            <div className="stat-num">{saved.length}</div>
            <div className="stat-label">Saved</div>
          </div>
          {readingStats.topSources.slice(0,1).map(s => (
            <div key={s.src} className="stat-block">
              <div className="stat-num">{s.cnt}</div>
              <div className="stat-label">from {s.src}</div>
            </div>
          ))}
        </div>
        {readingStats.topSources.length > 0 && (
          <div className="stats-sources">
            <div className="stats-sub-label">Top sources</div>
            {readingStats.topSources.map(s => (
              <div key={s.src} className="stats-source-row">
                <span className="stats-source-name">{s.src}</span>
                <span className="stats-source-bar" style={{width:`${Math.min(100,(s.cnt/readingStats.topSources[0].cnt)*100)}%`}}/>
                <span className="stats-source-cnt">{s.cnt}</span>
              </div>
            ))}
          </div>
        )}
        {readingStats.topCats.length > 0 && (
          <div className="stats-cats">
            <div className="stats-sub-label">Top categories</div>
            <div className="stats-cat-chips">
              {readingStats.topCats.map(([c,cnt]) => {
                const cc=CATS[c]||CATS.general;
                return <span key={c} className="stats-cat-chip">{cc.label} ({cnt})</span>;
              })}
            </div>
          </div>
        )}
      </div>
    )}
    {saved.length===0
      ?<div className="empty-state" style={{paddingTop:'80px'}}><div className="empty-msg">No saved items yet<br/><span style={{fontSize:'var(--fs-label)',color:'var(--text3)'}}>Tap Save on any article or episode</span></div></div>
      :<div className="page-grid"><div className="feed-col"><span className="page-header saved-head" style={{marginBottom:'24px',display:'flex',alignItems:'center',justifyContent:'space-between',gap:'8px'}}>Saved — {saved.length} items<ListenButton target="page:saved" label="Play saved"/></span>{saved.map((a,i)=><SnapshotCard key={a.link||i} a={a} meta={CATS[a.cat]||CATS.general} isSaved={true} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate}/>)}</div></div>
    }
  </div>
);
}

export function FinancePage({ ctx }) {
  const { sorted, navigate, onRead, setChatContext, breakingItems, openCustomize, watchlist, marketData, isSavedFn, onSave, setPerspArticle, social, feeds, arts, voicesStripFor, kw, health, activeKw, setActiveKw, setActiveSrc, activeSrc, ld, sv, fmtDate, MarketsSurface, StateOfPlay, CATS, IconGear, XPulse, SocialFollows, SourceFooter, Sidebar, teamSlug } = ctx;
  const items=sorted('finance');
  const [expandedSym, setExpandedSym] = useState(null);
  const [chartPeriod, setChartPeriod] = useState('3M');
  const [showAllWatchlist, setShowAllWatchlist] = useState(false); // top 5 by default; toggle reveals the rest
  // Collapsible State of Play — shared shell behavior, per-category memory ('finance').
  const [sopCollapsed, setSopCollapsed] = useState(()=>ld('sopCollapsed_finance', false));
  const toggleSop = () => setSopCollapsed(v => { const nx = !v; sv('sopCollapsed_finance', nx); return nx; });

  const CHART_PERIODS = ['1D','5D','1M','3M','YTD','1Y'];
  const periodToTv = {'1D':'1D','5D':'5D','1M':'1M','3M':'3M','YTD':'YTD','1Y':'12M'};

  const fmtPrice=n=>n==null?'—':n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const fmtChg=n=>n==null?'':(n>=0?'+':'')+n.toFixed(2);
  const fmtPct=n=>n==null?'':(n>=0?'+':'')+n.toFixed(2)+'%';

  // Markets data via the extracted module hook (single request + visible-only refresh).
  const { data: mkt, loading: mktLoading, error: mktErr, refresh: loadMarkets } = useMarkets();
  // (c) Finance news → clusterStories dedup → SnapshotCards. FMP payload, RSS fallback.
  const newsItems = useMemo(() => {
    const fmpNews = (mkt?.news||[]).map(n => ({
      title:n.title, link:n.url, desc:n.text||'', source:n.site||'Markets', pubDate:n.publishedDate, img:n.image||'',
    })).filter(a=>a.title&&a.link);
    return clusterStories(fmpNews.length ? fmpNews : items);
  }, [mkt, items]);
  const speak = useRef(null); speak.current = { mkt, news: newsItems };
  useEffect(() => registerSpeakable('page:finance', 'Markets', 'page', () => marketsSpeech(speak.current)), []); // R156: the page moved here in Round 15 and its read-out did not
  return (
    <div className="page">
      <div className="fin-header fin-header-slim">
        <div className="fin-header-top" data-wh-row={HAPPENING || undefined}>
          <div>
            <div className="fin-header-title">Markets</div>
            <div className="fin-header-sub">
              <span style={{color:'var(--text3)'}}>
                {mktErr ? 'Live data unavailable — latest news below' : `Live via Financial Modeling Prep${mkt?.asOf?` · updated ${fmtDate(mkt.asOf)}`:''}`}
              </span>
            </div>
          </div>
          {HAPPENING && <span className="wh-slot"><Suspense fallback={null}><Happening page="business" arts={arts} onRead={onRead} ctx={{ keywords: Object.values(kw || {}).flat() }}/></Suspense></span>}
          <div style={{display:'flex',alignItems:'center',gap:'12px'}}>
            {MARKETS_LISTEN && <ListenButton target="page:finance"/>}
            <button className="fin-refresh" onClick={loadMarkets} disabled={mktLoading}>
              {mktLoading?'⟳ Loading…':'↺ Refresh'}
            </button>
          </div>
        </div>
      </div>
      {/* Business + Markets filter pills — Markets is this page; All/Business route to the feed. */}
      <div className="sport-tabs" data-no-swipe style={{marginBottom:'12px'}}>
        <button className="sport-tab" onClick={()=>navigate('business')}>All</button>
        <button className="sport-tab" onClick={()=>navigate('business','business')}>Business</button>
        <button className="sport-tab active" onClick={()=>navigate('finance')}>Markets</button>
      </div>
      {/* Ticker rail + movers — extracted MarketsSurface module */}
      <MarketsSurface mkt={mkt} loading={mktLoading} error={mktErr}/>

      {/* ── STATE OF PLAY — collapsible top-stories block (shared shell) ── */}
      {/* D2: wire Breaking into the Markets/finance SoP (finance + business relevant). */}
      <StateOfPlay items={newsItems} meta={CATS.finance} onRead={onRead} onAsk={setChatContext} formatDate={fmtDate}
        collapsed={sopCollapsed} onToggleCollapse={toggleSop}
        breakingItems={(breakingItems||[]).filter(b=>b.cat==='finance'||b.cat==='business').slice(0,3)}/>

      <div className="fin-grid">
        <div className="fin-main">

          <section className="fin-watchlist">
            <div className="fin-section-head">
              <span className="fin-section-title">My Watchlist</span>
              <div style={{display:'flex',alignItems:'center',gap:'8px'}}>
                {expandedSym && (
                  <div className="fin-period-row">
                    {CHART_PERIODS.map(p=>(
                      <button key={p} className={`fin-period-btn${chartPeriod===p?' active':''}`}
                        onClick={e=>{e.stopPropagation();setChartPeriod(p);}}>
                        {p}
                      </button>
                    ))}
                  </div>
                )}
                <button className="page-customize-btn" onClick={()=>openCustomize('watchlist','finance')}><IconGear/> Edit</button>
              </div>
            </div>
            <table className="fin-table">
              <thead><tr>
                <th style={{textAlign:'left'}}>Symbol</th>
                <th style={{textAlign:'left',paddingLeft:0}}>Name</th>
                <th style={{textAlign:'right'}}>Price</th>
                <th style={{textAlign:'right'}}>Chg</th>
                <th style={{textAlign:'right'}}>%</th>
              </tr></thead>
              <tbody>
                {watchlist.length===0&&<tr><td colSpan={5} className="fin-empty">No symbols yet — add some in Customize</td></tr>}
                {(showAllWatchlist ? watchlist : watchlist.slice(0,5)).map(w=>{
                  const q=marketData[w.sym];const up=q&&q.chg>=0;
                  const isOpen = expandedSym === w.sym;
                  return (
                    <Fragment key={w.sym}>
                      <tr className={`fin-wl-row${isOpen?' expanded':''}`}
                        onClick={()=>setExpandedSym(isOpen ? null : w.sym)}>
                        <td className="fin-sym">{w.sym}</td>
                        <td className="fin-name">{w.name}</td>
                        <td className="fin-px">{q?fmtPrice(q.price):<em style={{color:'var(--text3)'}}>—</em>}</td>
                        <td className={`fin-px ${up?'fin-up':q?'fin-down':''}`}>{q?fmtChg(q.chg):''}</td>
                        <td className={`fin-px ${up?'fin-up':q?'fin-down':''}`}>
                          {q&&<span className="fin-pct-pill">{up?'▲':'▼'} {fmtPct(q.pct).replace('+','').replace('-','')}</span>}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="fin-chart-row">
                          <td colSpan={5} className="fin-chart-cell">
                            <div className="fin-chart-wrap">
                              <div className="fin-period-pills">
                                {CHART_PERIODS.map(p=>(
                                  <button key={p} className={`fin-period-pill${chartPeriod===p?' active':''}`}
                                    onClick={e=>{e.stopPropagation();setChartPeriod(p);}}>
                                    {p}
                                  </button>
                                ))}
                                <a className="fin-chart-ext" href={`https://finance.yahoo.com/chart/${w.sym}`}
                                  target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}>
                                  Yahoo <ExternalLink size={11} aria-hidden="true" className="ic-nudge"/>
                                </a>
                              </div>
                              <div className="fin-chart-links">
                                <a className="fin-chart-link-btn primary" href={`https://finance.yahoo.com/chart/${w.sym}`} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}>
                                  Full Chart on Yahoo Finance
                                </a>
                                <a className="fin-chart-link-btn" href={`https://www.tradingview.com/chart/?symbol=${w.sym}`} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}>
                                  TradingView <ExternalLink size={11} aria-hidden="true" className="ic-nudge"/>
                                </a>
                                <a className="fin-chart-link-btn" href={`https://www.google.com/finance/quote/${w.sym}`} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}>
                                  Google Finance <ExternalLink size={11} aria-hidden="true" className="ic-nudge"/>
                                </a>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
                {watchlist.length>5 && (
                  <tr className="fin-showmore-row">
                    <td colSpan={5} style={{textAlign:'center',padding:'2px 0'}}>
                      <button className="src-show-more" onClick={()=>setShowAllWatchlist(s=>{
                        const nx=!s;
                        if(!nx && expandedSym && !watchlist.slice(0,5).some(w=>w.sym===expandedSym)) setExpandedSym(null);
                        return nx;
                      })}>
                        {showAllWatchlist ? 'Show less ▴' : `+${watchlist.length-5} more ▾`}
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
          <section className="fin-news">
            <div className="fin-section-head">
              <span className="fin-section-title">Markets News</span>
              <button className="page-customize-btn" onClick={()=>openCustomize('sources','finance')}><IconGear/> Sources</button>
            </div>
            {newsItems.length===0
              ?<div className="empty-state"><div className="empty-icon"></div><div className="empty-msg">Loading Markets news…</div></div>
              :<div className="snap-feed" data-no-swipe style={{padding:'12px 0 0'}}>
                  {newsItems.slice(0, 15).map((a, i) => (
                    <Fragment key={a.link||i}>
                      <SnapshotCard a={a} meta={CATS.finance} isSaved={isSavedFn(a)} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate} opinionLabel={opinionLabel(a)} hideImage={i>=3}/>
                      {i===2 && <XPulse topic={newsItems[0].title} variant="feed"/>}
                    </Fragment>
                  ))}
                </div>
            }
            <SocialFollows cat="finance" social={social}/>
            <SourceFooter cat="finance" feeds={feeds} arts={arts}/>
          </section>
        </div>
        <Sidebar cat="finance" voicesNode={voicesStripFor('finance')} arts={arts} kw={kw} health={health}
          activeKw={activeKw} setActiveKw={k=>{setActiveKw(k);setActiveSrc(null);}}
          activeSource={activeSrc} setActiveSource={s=>{setActiveSrc(s);setActiveKw(null);}}
          onRead={onRead}/>
      </div>
    </div>
  );
}
