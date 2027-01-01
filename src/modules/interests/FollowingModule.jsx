// Following on Home's side column (K5): followed topics, closed by default. Moved out of App.jsx as it was, in Round 25, to make room.
import { useState, lazy, Suspense } from 'react';
import { ChevronDown, X as XIcon } from 'lucide-react';
import { R102_EDITOR } from '../hub/flags.js';
const FollowAdd = lazy(() => import('./FollowAdd.jsx').then(m => ({ default: m.FollowAdd })));
export function FollowingModule({ myTopics, navigate, toggleTopic, hubCtx, isTeamFollowed, isTopicFollowed, followTeam, teamSlug, ld, sv }) {
  const [showFollowAdd, setShowFollowAdd] = useState(false);
  const [followingOpen, setFollowingOpen] = useState(() => ld('followingOpen', false)); // K5: Following collapsed by default
  return (
      <div className="sidebar-section sb-following">
        <button className="sidebar-sec-collapse" onClick={()=>setFollowingOpen(o=>{const n=!o;sv('followingOpen',n);return n;})} aria-expanded={followingOpen}>
          <span className="sidebar-sec-label">Following · {myTopics.length}</span>
          <ChevronDown size={13} aria-hidden="true" style={{transform:followingOpen?'none':'rotate(-90deg)',transition:'transform .15s',color:'var(--text4)'}}/>
        </button>
        {followingOpen && (
          <div className="following-chips">
            {myTopics.map((t, i) => (
              <span key={`tp-${i}`} className="following-chip">
                <button type="button" className="following-chip-main" onClick={()=>navigate('general','topic',teamSlug(t))}>
                  <span className="following-chip-name">{t}</span>
                </button>
                <button type="button" className="following-chip-x" onClick={()=>toggleTopic(t)} aria-label={`Unfollow ${t}`}><XIcon size={16} aria-hidden="true"/></button>
              </span>
            ))}
            <div className="follow-add-wrap">
              {R102_EDITOR && <button className="following-add-btn" onClick={() => hubCtx.edit('topics')} aria-label="Edit my hub">Edit</button>}
              <button className="following-add-btn" onClick={()=>setShowFollowAdd(v=>!v)} aria-expanded={showFollowAdd}>+ Add</button>
              {showFollowAdd && (
                <Suspense fallback={null}><FollowAdd
                  isFollowingTeam={t => isTeamFollowed(t.name, t.league)}
                  isTopicFollowed={isTopicFollowed}
                  onAddTeam={t => followTeam(t.name, t.league)}
                  onAddTopic={topic => toggleTopic(topic)}
                  onClose={() => setShowFollowAdd(false)}/></Suspense>
              )}
            </div>
          </div>
        )}
      </div>
  );
}
