// R105 — keeps the block's space from the first paint and fetches its code only when CB scrolls near it. This file is in the first load.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
const YourTopics = lazy(() => import('./YourTopics.jsx').then(m => ({ default: m.YourTopics })));
export function TopicSlot({ ctx, page }) {
  const ref = useRef(null), [on, setOn] = useState(false);
  useEffect(() => { const io = new IntersectionObserver(e => e.some(x => x.isIntersecting) && setOn(true), { rootMargin: '600px' }); io.observe(ref.current); return () => io.disconnect(); }, []);
  return <div ref={ref} className="yt-slot" data-no-swipe>{on && <Suspense fallback={null}><YourTopics ctx={ctx} page={page}/></Suspense>}</div>;
}
