// ADD-2 (lazy): the NEW AI-panel client pieces — Short|Detailed toggle, the grounding-basis chip,
// and the thin-text "not enough text" block with other outlets' headlines. Loaded only when the
// reader's AI panel is open, so NONE of this (nor its CSS) ships in the initial chunk. CSS is
// injected once here (not in App's GLOBAL_CSS) to keep it out of the initial payload too.

let _cssInjected = false;
function injectCSS() {
  if (_cssInjected || typeof document === 'undefined') return;
  _cssInjected = true;
  const s = document.createElement('style');
  s.textContent = [
    '.fc-ai-toggle{display:flex;gap:6px;margin-bottom:10px;}',
    '.fc-ai-toggle button{font-size:var(--fs-label);font-weight:700;color:var(--text2);background:var(--surface);',
    'border:1px solid var(--border);border-radius:var(--radius-lg);padding:4px 12px;cursor:pointer;font-family:inherit;min-height:32px;}',
    '.fc-ai-toggle button[aria-pressed="true"]{background:var(--accent);color:var(--on-accent);border-color:var(--accent);}',
    '.fc-ai-basis{font-size:var(--fs-label);color:var(--text3);margin-top:8px;font-style:italic;}',
    '.fc-ai-thin{display:flex;flex-direction:column;gap:8px;}',
    ".fc-ai-related-lbl{font-size:var(--fs-label);font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px;}",
    '.fc-ai-related-row{font-size:var(--fs-meta);color:var(--text2);line-height:1.5;margin-bottom:4px;}',
    '.fc-ai-related-src{font-weight:700;color:var(--accent);}',
  ].join('\n');
  document.head.appendChild(s);
}

export function AiExtras({ basis = null, thin = false, members = null, selfLink = '', detail = 'detailed', onDetail, showToggle = false }) {
  injectCSS();
  // Other outlets' headlines in this cluster (computed here so it stays out of the initial chunk).
  const related = (members || []).filter(m => m && m.link !== selfLink).slice(0, 4);
  return (
    <>
      {showToggle && (
        <div className="fc-ai-toggle" role="group" aria-label="Summary length">
          <button type="button" aria-pressed={detail === 'short'} onClick={() => onDetail && onDetail('short')}>Short</button>
          <button type="button" aria-pressed={detail === 'detailed'} onClick={() => onDetail && onDetail('detailed')}>Detailed</button>
        </div>
      )}
      {thin && (
        <div className="fc-ai-thin">
          <span className="fc-ai-error-msg">Not enough text for a real summary — open the full article.</span>
          {related.length > 0 && (
            <div className="fc-ai-related">
              <div className="fc-ai-related-lbl">From other outlets' headlines</div>
              {related.map((m, i) => (
                <div key={i} className="fc-ai-related-row"><span className="fc-ai-related-src">{m.source}</span> {m.title}</div>
              ))}
            </div>
          )}
        </div>
      )}
      {basis && <div className="fc-ai-basis">{basis === 'preview' ? 'Based on the headline and excerpt' : 'Based on the full article'}</div>}
    </>
  );
}

export default AiExtras;
