import { useState, useEffect } from 'react';
import { X as XIcon } from 'lucide-react';
import { CoverageList } from '../snapshot-card';

export function PerspectivesPanel({ article, onClose, fetchAISummary, TakeawaysContent, XPulse }) {
  const [tk, setTk] = useState('');
  const [tkErr, setTkErr] = useState('');
  const [tkLoad, setTkLoad] = useState(true);
  const members = article._clusterMembers?.length ? article._clusterMembers : [article];

  useEffect(() => {
    let live = true;
    setTkLoad(true); setTk(''); setTkErr('');
    fetchAISummary({ type: 'article', title: article.title, content: article.desc || article.title, mode: 'takeaways', url: article.link })
      .then(r => { if (!live) return; if (r.summary) setTk(r.summary); else setTkErr(r.error || 'Key points unavailable for this story.'); setTkLoad(false); })
      .catch(() => { if (live) { setTkErr('Key points unavailable.'); setTkLoad(false); } });
    return () => { live = false; };
  }, [article.link]);

  return (
    <div className="persp-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="persp-panel" onClick={e => e.stopPropagation()}>
        <div className="persp-head">
          <div className="persp-head-text">
            <div className="persp-kicker">Perspectives</div>
            <div className="persp-title">{article.title}</div>
          </div>
          <button className="persp-close" onClick={onClose} aria-label="Close"><XIcon size={16} aria-hidden="true"/></button>
        </div>
        <div className="persp-body">
          <section className="persp-sec">
            <div className="persp-sec-lbl">Key Points</div>
            {tkLoad ? <div className="persp-muted">Analyzing across sources…</div>
              : tkErr ? <div className="persp-muted">{tkErr}</div>
                : <TakeawaysContent text={tk}/>}
          </section>
          <section className="persp-sec">
            <div className="persp-sec-lbl">Across {members.length} source{members.length === 1 ? '' : 's'}</div>
            <CoverageList members={members}/>
          </section>
          <section className="persp-sec">
            <div className="persp-sec-lbl">On X</div>
            <XPulse topic={article.title} story={article} variant="reader"/>
          </section>
        </div>
      </div>
    </div>
  );
}
