// ─── SNAPSHOT CARD ────────────────────────────────────────────────────────────
// A deduped story card: category accent bar, source/badge meta row, Source Serif 4
// headline, Inter snippet, "N sources" row, and a Save button. Clicking the
// card calls onRead (host decides what "read" means). App-agnostic: category
// theming and date formatting are INJECTED.
//
// Props:
//   a              (article)  { title, source, pubDate, desc?, img?, matchedKw?, isAlert?, _clusterSize?, _clusterMembers? }
//   meta           ({ color, bg })  accent color + tint for the category
//   isSaved        (bool)     saved state
//   onSave(a)      (fn)       toggle save
//   onRead(a)      (fn)       open/read
//   onPerspectives (fn)       (a) -> open the Perspectives panel (sources + X Pulse + AI)
//   formatDate     (fn)       (pubDate) -> string
//
// Styling: co-located SnapshotCard.css + design tokens (src/styles/tokens.css).

import { outletFamily } from '../ranking/family.js'; // AV.2 J1a: the outlet, never a feed's section name
import { useState, useEffect, useRef } from 'react';
import { listen } from '../listen/registry.js'; // R47: Listen next / Add to queue
import { useSeenAfterView } from '../since/index.js'; // C3: the new-since dot clears once seen
import { hasUsableImage, imgReferrerPolicy, imageVerdict, pickCardImage, logImageReject } from '../source-image';
import { FollowSourceContext } from '../follow-source';
import { useContext } from 'react';
import { TierBadge } from '../provenance';
import { storyBreadth, countOutlets } from '../importance';
import { confirmationRung } from '../ladder/index.js'; // C2 // R7: one breadth per story
import { perspectiveOf, perspectiveLabel } from '../perspective';
import { dekIsRedundant } from '../../../lib/titles.js'; // AP4: never show a snippet that repeats the headline
import { freshMs } from '../freshness'; // AQ10.2: items < 15 min old show their age in the accent colour
import './SnapshotCard.css';

const defaultFormatDate = d => { try { return new Date(d).toLocaleString(); } catch { return ''; } };

// AV.2 B6 (D11): ONE ghost "⋯" overflow per card — Follow source / Follow topic live here instead of
// an inline "+ FOLLOW" chip and a topic tag on every row. ≥44px target via the shared ::after pattern.
function CardMore({ a, topKw }) {
  const ctx = useContext(FollowSourceContext);
  const [open, setOpen] = useState(false);
  if (!ctx) return null;
  const src = a && a.source;
  const srcFollowed = !!(src && ctx.isSourceFollowed && ctx.isSourceFollowed(src));
  const topicFollowed = !!(topKw && ctx.isTopicFollowed && ctx.isTopicFollowed(topKw));
  if (!src && !topKw) return null;
  return (
    <span className="snap-more-wrap">
      <button type="button" className="snap-more" aria-label="More options" aria-haspopup="menu" aria-expanded={open}
        onClick={e => { e.stopPropagation(); setOpen(o => !o); }}>⋯</button>
      {open && (
        <span className="snap-more-menu" role="menu" onClick={e => e.stopPropagation()}>
          {src && <button type="button" role="menuitem" disabled={srcFollowed} onClick={() => { setOpen(false); if (!srcFollowed) ctx.followSource(src, a.sourceUrl); }}>{srcFollowed ? `Following ${src}` : `Follow ${src}`}</button>}
          {topKw && ctx.toggleTopic && <button type="button" role="menuitem" onClick={() => { setOpen(false); ctx.toggleTopic(topKw); }}>{topicFollowed ? `Unfollow topic: ${topKw}` : `Follow topic: ${topKw}`}</button>}
        </span>
      )}
    </span>
  );
}

export function SnapshotCard({ a, meta = {}, isSaved, onSave, onRead, onPerspectives, onAsk, formatDate = defaultFormatDate, hideImage = false, lead = false, opinionLabel = null, newSince = false, local = false }) {
  // V2: category colour no longer painted on the source name / topic tag (meta.color/.bg unused).
  const [imgErr, setImgErr] = useState(false);
  const topKw = a.matchedKw?.[0] || null;
  const ctx = useContext(FollowSourceContext) || {}; // H4: mute
  const nSrc = countOutlets(a); // R7 → R35: the ONE registered count every label uses
  const [newRef, newSeen] = useSeenAfterView(!!newSince, a && a.link); // C3
  const showNew = !!newSince && !newSeen;
  const rung = confirmationRung(nSrc, (a._members && a._members.length ? a._members : (a._clusterMembers || [a]))); // C2
  const multi = nSrc > 1;
  // W8: perspective chip — "Alt view" for controversial/alt outlets, "Satire" for satire. Never red,
  // never implying coverage, never hidden/unlabelled. (Was the longer "Alternative perspective".)
  const persp = perspectiveOf(a);
  const perspLabel = perspectiveLabel(persp);
  // F2: a lead WITH an image renders as a hero — 16:9 cover image, a bottom-up dark
  // gradient, and the source + headline overlaid in white (meta in one fixed position).
  // The no-image lead keeps the D5 typographic treatment. Regular cards are unchanged.
  // R5: a generic-card / video / logo URL is REJECTED (counted in imageRejects) and the card adopts a
  // usable image from its cluster members, else it falls back to a text row. `cardImg` is what paints.
  const pick = pickCardImage(a);
  const cardImg = pick.img;
  useEffect(() => { if (pick.rejected && !hideImage) logImageReject(pick.rejected.src, pick.rejected.reason); }, [pick.rejected && pick.rejected.src, hideImage]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasImg = hasUsableImage(cardImg) && !imgErr && !hideImage; // X1: generic fallback-card URLs are "no image"
  const heroImg = lead && hasImg;
  // Y3.1: stamp this card's image decision so the ?debug=1 image report can show src/host/verdict
  // for EVERY slot — including ones that render no <img> (dropped as generic-card / 404 / blank /
  // empty). `imgErr` is the runtime 404/blank signal; `iv` is the static (URL-shape) verdict.
  const iv = imageVerdict(cardImg);
  const imgState = imgErr ? 'blank-or-404' : (hideImage ? 'hidden' : iv.verdict);
  // AQ10.2/AQ10.4: freshness + coverage-breadth signals, both derived from data the card
  // already has (no new host wiring). < 15 min → age in accent; >= 5 clustered sources → heat pip.
  const _fms = freshMs(a.pubDate);
  const isNew = Number.isFinite(_fms) && (Date.now() - _fms) < 15 * 60e3;
  const hotCoverage = nSrc >= 5;
  // R47 (+R49 H4): long-press (touch, 500 ms) or right-click opens quick actions — Save, Listen next,
  // Add to queue. The press that opened the sheet never also opens the story.
  const [quick, setQuick] = useState(false);
  const lp = useRef({ t: 0, x: 0, y: 0, fired: false });
  const lpStart = (e) => { if (e.pointerType === 'mouse') return; lp.current = { x: e.clientX, y: e.clientY, fired: false, t: setTimeout(() => { lp.current.fired = true; setQuick(true); }, 500) }; };
  const lpEnd = () => clearTimeout(lp.current.t);
  const lpMove = (e) => { if (Math.abs(e.clientX - lp.current.x) > 10 || Math.abs(e.clientY - lp.current.y) > 10) clearTimeout(lp.current.t); };
  const speakItem = () => { const n = countOutlets(a); const L = confirmationRung(n, a._members || a._clusterMembers || []); return { id: a.link || a.title, kind: 'story', title: a.title, outlets: n, ladder: L && L.rung !== 'single' ? L.rung[0].toUpperCase() + L.rung.slice(1) : '', page: '' }; };
  const quickAct = (fn) => (e) => { e.stopPropagation(); setQuick(false); fn(); };
  return (
    <article data-card-tier={lead ? 'lead' : 'row'} className={`snap-card ${quick ? 'is-quick ' : ''}${a.isAlert ? 'snap-breaking' : ''}${lead ? ' snap-lead' : ''}${lead && !hasImg ? ' snap-lead-noimg' : ''}${heroImg ? ' snap-lead-hero' : ''}${!heroImg ? ' snap-row' : ''}`} onClick={() => { if (lp.current.fired) { lp.current.fired = false; return; } onRead(a); }} onPointerDown={lpStart} onPointerUp={lpEnd} onPointerCancel={lpEnd} onPointerMove={lpMove} onContextMenu={(e) => { e.preventDefault(); setQuick(true); }}
      data-img-src={cardImg || ''} data-img-state={imgState} data-img-replaced={pick.rejected ? pick.rejected.reason : undefined} data-img-orig={pick.replaced ? String(pick.rejected.src).slice(0, 120) : undefined} data-img-pattern={iv.pattern || ''} data-img-unverified={iv.unverified ? '1' : ''} data-newsince={showNew ? '1' : undefined} ref={newRef}>
      {/* K6: STANDARD row — the image is on the LEFT at a fixed 4:3 (112x84 / 88x66),
          its space reserved via aspect-ratio so nothing shifts; a text-only row keeps
          the same min-height so the list rhythm holds (no placeholder tile). The accent
          left bar + card box chrome are removed in CSS. */}
      {!heroImg && hasImg && <img className="snap-thumb" src={cardImg} loading="lazy" decoding="async" alt="" referrerPolicy={imgReferrerPolicy(cardImg)} onError={() => setImgErr(true)} onLoad={e => { if (!e.currentTarget.naturalWidth) setImgErr(true); }} />}
      {heroImg && (
        <div className="snap-hero-media">
          <img className="snap-hero-img" src={cardImg} loading="lazy" alt="" referrerPolicy={imgReferrerPolicy(cardImg)} onError={() => setImgErr(true)} onLoad={e => { if (!e.currentTarget.naturalWidth) setImgErr(true); }} />
          <div className="snap-hero-overlay">
            <div className="snap-meta snap-hero-meta">
              <span className="snap-hero-source">{outletFamily(a.source, a.title) || a.source}</span>
              {persp && <span className={`snap-persp snap-persp-${persp}`}>{perspLabel}</span>}
              {opinionLabel && <span className="snap-opinion">{opinionLabel}</span>}
              {a.isAlert && <span className="snap-live">● LIVE</span>}
              <span className="snap-hero-time">{formatDate(a.pubDate) || (a.pubDate ? '' : 'date not given')}</span>
            </div>
            {/* AL7: long hero headlines step the font down one token (CSS .is-long) so the WHOLE
                title shows within the 16/9 overlay — never a clipped line or ellipsis. */}
            <h3 className={`snap-title snap-hero-title${(a.title || '').length > 90 ? ' is-long' : ''}${(a.title || '').length > 140 ? ' is-xlong' : ''}`}>{a.title}</h3>
          </div>
        </div>
      )}
      <div className="snap-main">
        {!heroImg && lead && (<>
        <div className="snap-meta">
          {showNew && <span className="snap-new-dot" aria-hidden="true" title="New since your last visit"/>}
          {local && <span className="snap-local" title="Local story" aria-label="Local"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></span>}
          <span className="snap-source">{outletFamily(a.source, a.title) || a.source}</span>
          {/* B6: no inline "+ Follow" (it is in ⋯); a byline only on an opinion piece. */}
          {a.author && opinionLabel && <span className="snap-byline">{a.author}</span>}
          {a.isAlert && <span className="snap-live">● LIVE</span>}
          <TierBadge item={a}/>
          {persp && <span className={`snap-persp snap-persp-${persp}`}>{perspLabel}</span>}
          {opinionLabel && <span className="snap-opinion">{opinionLabel}</span>}
          {/* B6: the topic tag moved into ⋯ (Follow topic). */}
        </div>
        <h3 className="snap-title">{a.title}</h3>
        </>)}
        {/* AV.2 A4a (D7): a STANDARD row is the headline + ONE meta line ("SOURCE · time · N sources",
            labels, ghost Ask/Save at the right) — no top meta row, no deck, no blank gap. The lead keeps
            its meta row and 2-line deck. */}
        {!heroImg && !lead && <h3 className="snap-title">{a.title}</h3>}
        {lead && a.desc && !dekIsRedundant(a.title, a.desc) && <p className="snap-snippet">{a.desc}</p>}
        {/* F3: ONE meta row — timestamp (+ sources) left, Ask/save right. The hero shows
            its time in the overlay, so the foot omits it there to avoid duplication. */}
        <div className="snap-foot">
          <span className="snap-foot-left">
            {!lead && showNew && <span className="snap-new-dot" aria-hidden="true" title="New since your last visit"/>}
            {!lead && local && <span className="snap-local" title="Local story" aria-label="Local">●</span>}
            {!lead && a._favTeam && <span className="snap-fav" title={`Your team: ${a._favTeam}`}>★ {a._favTeam}</span>}{/* A6 guarantee 1 */}
            {!lead && <span className="snap-source">{outletFamily(a.source, a.title) || a.source}</span>}
            {!lead && a.isAlert && <span className="snap-live">● LIVE</span>}
            {!lead && persp && <span className={`snap-persp snap-persp-${persp}`}>{perspLabel}</span>}
            {!lead && opinionLabel && <span className="snap-opinion">{opinionLabel}</span>}
            {!heroImg && (formatDate(a.pubDate) || !a.pubDate) && <span className={`snap-time${isNew ? ' snap-time-new' : ''}`}>{formatDate(a.pubDate) || 'date not given'}</span>}{/* B6: a feed with no date (CNN) shows no empty time + dangling '·' */}
            {multi &&
              <button className="snap-sources snap-sources-btn"
                onClick={e => { e.stopPropagation(); onPerspectives?.(a); }}>
                {/* F8: the "N sources" count reuses the shared .sources-tag pill (State of
                    Play style); the button still opens Perspectives. */}
                <span className="snap-sources-n"><span className={`ladder ladder-${rung.rung}`} data-outlets={nSrc} data-wire={rung.wire ? '1' : '0'}>{rung.label}</span></span>{/* C2 */}{/* B6: plain meta text — no pill, no blue dot */}
                {lead && <span className="snap-sources-cta">Perspectives</span>}
                {lead && <svg className="snap-cov-caret" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>}
              </button>}
          </span>
          {/* Y1.2: on the LEAD the actions are GHOST ICONS (no boxed button, 16px glyph, >=44px hit via
              ::after) sitting on the meta foot — the hero already carries strong chrome, so a pair of
              bordered buttons there was heavy. Distinct classes (.snap-lead-act), NOT the .snap-ask /
              .snap-save secondary-button equivalence class, so the one-look conformance gate is
              unaffected (a hero's inline icon actions are their own affordance). Every OTHER card keeps
              the bordered Ask / Save. */}
          {lead ? (
            <span className="snap-foot-actions snap-lead-actions">
              {onAsk && (
                <button className="snap-lead-act" onClick={e => { e.stopPropagation(); onAsk(a); }}
                  aria-label="Ask about this story" title="Ask the assistant about this story">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </button>
              )}
              <button className={`snap-lead-act ${isSaved ? 'saved' : ''}`}
                onClick={e => { e.stopPropagation(); onSave(a); }} aria-label={isSaved ? 'Saved' : 'Save'} title={isSaved ? 'Saved' : 'Save'}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
              </button>
              <CardMore a={a} topKw={topKw}/>
            </span>
          ) : (
            <span className="snap-foot-actions">
              {/* D7: Ask the assistant about this specific story. */}
              {onAsk && (
                <button className="snap-ask" onClick={e => { e.stopPropagation(); onAsk(a); }}
                  aria-label="Ask about this story" title="Ask the assistant about this story">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                  Ask
                </button>
              )}
              <button className={`snap-save ${isSaved ? 'saved' : ''}`}
                onClick={e => { e.stopPropagation(); onSave(a); }} aria-label={isSaved ? 'Saved' : 'Save'}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
              </button>
              <CardMore a={a} topKw={topKw}/>
            </span>
          )}
        </div>
      </div>
      {quick && (
        <div className="snap-quick" role="menu" aria-label="Quick actions" onClick={(e) => e.stopPropagation()}>
          {onSave && <button type="button" role="menuitem" onClick={quickAct(() => onSave(a))}>{isSaved ? 'Unsave' : 'Save'}</button>}
          <button type="button" role="menuitem" onClick={quickAct(() => listen({ type: 'item', mode: 'next', item: speakItem() }))}>Listen next</button>
          <button type="button" role="menuitem" onClick={quickAct(() => listen({ type: 'item', mode: 'add', item: speakItem() }))}>Add to queue</button>
          {topKw && ctx.muteTopic && <button type="button" role="menuitem" onClick={quickAct(() => ctx.muteTopic(topKw))}>Mute “{topKw}”</button>}
          <button type="button" role="menuitem" onClick={quickAct(() => {})}>Close</button>
        </div>
      )}
    </article>
  );
}
