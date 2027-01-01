// Pull to refresh: the small turning arrow. Moved out of App.jsx as it was, in Round 25, to make room in the first load.
import { RefreshCw } from 'lucide-react';
export function PtrIndicator({ distance, threshold, refreshing }) {
  const visible = distance > 10 || refreshing;
  const progress = Math.min(distance / threshold, 1);
  const top = refreshing ? 18 : Math.max(distance - 36, -20);
  return (
    <div className={`ptr-indicator ${!visible?'hidden':''} ${refreshing?'refreshing':''}`}
         style={{ top:`${top}px`, transform:`translateX(-50%) rotate(${progress * 360}deg)` }}>
      <span className={refreshing?'ptr-spin':''}><RefreshCw size={14} aria-hidden="true"/></span>
    </div>
  );
}
