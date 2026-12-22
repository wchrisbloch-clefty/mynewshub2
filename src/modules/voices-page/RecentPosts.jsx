// R48 — X "Recent posts": X's OFFICIAL embedded timeline, and nothing at all until the tap. No X API, no
// scraping, no login. If X does not draw it (blocked, private, slow) we say so and link out.
import { useEffect, useRef, useState } from 'react';
let script = null;
const widgets = () => (script = script || new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = 'https://platform.twitter.com/widgets.js'; s.async = true; s.charset = 'utf-8';
  s.onload = () => (window.twttr && window.twttr.ready ? window.twttr.ready(res) : rej(new Error('no widget'))); s.onerror = () => { script = null; s.remove(); rej(new Error('blocked')); };
  document.head.appendChild(s);
}));
export function RecentPosts({ url, name }) {
  const [open, setOpen] = useState(false); const [st, setSt] = useState('loading'); const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined; let alive = true; setSt('loading');
    const late = setTimeout(() => alive && setSt(s => (s === 'loading' ? 'failed' : s)), 12000);
    widgets().then(tw => tw.widgets.load(box.current)).then(() => { if (alive) setSt(box.current && box.current.querySelector('iframe') ? 'ok' : 'failed'); }).catch(() => alive && setSt('failed'));
    return () => { alive = false; clearTimeout(late); };
  }, [open]);
  return (
    <>
      <button type="button" className="vp-btn" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Hide posts' : 'Recent posts'}</button>
      {open && <div className="vp-embed">
        {st === 'loading' && <p className="vp-note">Asking X for {name}’s timeline…</p>}
        {st === 'failed' && <p className="vp-note" role="status">X did not send the timeline. <a href={url} target="_blank" rel="noreferrer">Open on X</a></p>}
        <div ref={box} hidden={st === 'failed'}><a className="twitter-timeline" data-height="480" data-dnt="true" data-chrome="noheader nofooter" data-theme={document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'} href={url.replace('//x.com/', '//twitter.com/')}>{''}</a></div>
      </div>}
    </>
  );
}
