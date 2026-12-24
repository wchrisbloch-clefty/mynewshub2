// R102 — one way to change things, with Undo for 5 seconds after a removal. Shared by the editor and the "Your topics" block.
import { useEffect, useMemo, useRef, useState } from 'react';
import { undoOf, tally } from './model.js';
import { TOPICS } from './catalog.js';
export function useHub(ctx) {
  const [undo, setUndo] = useState(null), t = useRef(0); useEffect(() => () => clearTimeout(t.current), []);
  const act = (patch, text, removal) => { if (!patch || !Object.keys(patch).length) return false; const back = undoOf(ctx.get(), patch); ctx.write(patch); clearTimeout(t.current); setUndo({ text, back: removal ? back : null }); t.current = setTimeout(() => setUndo(null), 5000); return true; };
  const bar = undo && <div className="hb-undo" role="status"><span>{undo.text}</span>{undo.back && <button type="button" onClick={() => { ctx.write(undo.back); clearTimeout(t.current); setUndo(null); }}>Undo</button>}</div>;
  return { act, bar };
}
const KEY = 'v26_topicOpens';
export function useOpens(ctx) { // what CB opened, per topic; saved on this device only
  return useMemo(() => { let prev = {}; try { prev = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* none */ } const next = tally(Object.values(ctx.arts || {}).flat(), ctx.opened, ctx.saved, [...new Set([...TOPICS.map(c => c.label), ...ctx.get().myTopics])], prev); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* full or private */ } return next; }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
