// R69 — the Import voices box: paste → preview → save. Nothing leaves the device until a voice is saved.
import { useMemo, useState } from 'react';
import { parseVoices } from './import.js';
import { PLATFORMS } from './model.js';
const L = Object.fromEntries(PLATFORMS.map(p => [p[0], p[1]]));
export function ImportBox({ voices, onSave, open: open0 = false }) {
  const [open, setOpen] = useState(open0); const [text, setText] = useState(''); const [done, setDone] = useState(0);
  const { voices: rows, errors } = useMemo(() => parseVoices(text), [text]); const have = new Map((voices || []).map(v => [v.name.toLowerCase(), v]));
  if (!open) return <div className="vp-import"><button type="button" className="vp-btn" onClick={() => { setOpen(true); setDone(0); }}>Import voices</button>{done > 0 && <span className="vp-note" role="status">{done} saved</span>}</div>;
  const save = () => {
    onSave(rows.map(r => { const old = have.get(r.name.toLowerCase()); return { type: old ? old.type : 'person', name: old ? old.name : r.name, category: old ? old.category : r.category, handles: { ...((old && old.handles) || {}), ...r.handles }, status: 'confirmed', confirmedAt: Date.now() }; }));
    setDone(rows.length); setText(''); setOpen(false);
  };
  return (
    <div className="vp-import" data-vp="import">
      <label className="vp-note" htmlFor="vp-import-text">One voice per line: Name, platform, handle. Platforms: X, YouTube, LinkedIn, Instagram.</label>
      <textarea id="vp-import-text" className="vp-textarea" rows={5} value={text} onChange={e => setText(e.target.value)} placeholder={'Jane Example, YouTube, @janeexample'} autoCapitalize="off" autoCorrect="off" spellCheck={false}/>
      {rows.length > 0 && <ul className="vp-preview" aria-label="Preview">{rows.map(r => <li key={r.name}><b>{r.name}</b> {Object.entries(r.handles).map(([p, h]) => `${L[p]} ${h}`).join(' · ')}{have.has(r.name.toLowerCase()) ? ' (updates a saved voice)' : ''}</li>)}</ul>}
      {errors.length > 0 && <ul className="vp-preview vp-errs" role="status">{errors.map(e => <li key={e.line}>Line {e.line}: {e.why}</li>)}</ul>}
      <div className="vp-acts"><button type="button" className="vp-btn" disabled={!rows.length} onClick={save}>{rows.length ? `Save ${rows.length} ${rows.length === 1 ? 'voice' : 'voices'}` : 'Save'}</button><button type="button" className="vp-btn" onClick={() => setOpen(false)}>Cancel</button></div>
    </div>
  );
}
