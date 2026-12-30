// R143 — what a tap on the Voices page does, moved out of App.jsx as it was: loads on that tap, not with the app.
import { makeVoice, upsertVoice, clearTombstone, voiceId } from './model.js';

export function importVoices(people, { setVoices, setVoiceTombstones, sv }) {
  setVoices(prev => {
    let out = prev;
    for (const p of people) {
      const handles = p.platform === 'youtube' ? { youtube: p.handle } : { x: p.handle };
      const v = makeVoice({ type: p.type, name: p.name, category: p.category, handles, status: 'confirmed', confirmedAt: Date.now() });
      v.confirmedBy = 'aetherhub-import';
      out = upsertVoice(out, v);
    }
    sv('voices', out); return out;
  });
  setVoiceTombstones(prev => { let n = prev; for (const p of people) n = clearTombstone(n, voiceId(p.name, p.type)); sv('voiceTombstones', n); return n; });
}

export async function resolveVoice(partial, { addOrUpdateVoice, setVoiceResolve, fetchWithTimeout }) {
  const v = partial.id ? partial : makeVoice({ ...partial, status: partial.status || 'unconfirmed' });
  addOrUpdateVoice(v);
  setVoiceResolve({ voice: v, loading: true, data: null });
  try {
    const r = await fetchWithTimeout(`/api/signals?kind=voice-resolve&name=${encodeURIComponent(v.name)}&type=${encodeURIComponent(v.type)}`, 9000);
    const data = r.ok ? await r.json() : { enabled: false, note: `Discovery unavailable (HTTP ${r.status}).`, platforms: {} };
    setVoiceResolve(cur => cur && cur.voice.id === v.id ? { ...cur, loading: false, data } : cur);
  } catch (e) {
    setVoiceResolve(cur => cur && cur.voice.id === v.id ? { ...cur, loading: false, data: { enabled: false, note: 'Discovery unreachable — add handles manually.', platforms: {} } } : cur);
  }
}

export async function testVoices(voices, { setVoicesTest, fetchWithTimeout }) {
  const confirmed = (voices || []).filter(v => v.status === 'confirmed' && v.handles && Object.keys(v.handles).length);
  if (!confirmed.length) { setVoicesTest({ loading: false, summary: 'No confirmed voices to test.', results: [] }); return; }
  setVoicesTest({ loading: true, summary: 'Testing…', results: [] });
  try {
    const r = await fetchWithTimeout('/api/signals?kind=voice-test', 20000, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voices: confirmed }) });
    const d = r.ok ? await r.json() : { results: [], summary: { total: 0, ok: 0, failed: 0 } };
    const s = d.summary || {};
    setVoicesTest({ loading: false, summary: `${s.ok || 0} ok · ${s.failed || 0} failed · ${s.unverifiable || 0} unverifiable`, results: d.results || [] });
  } catch {
    setVoicesTest({ loading: false, summary: 'Test unreachable from here.', results: [] });
  }
}
// R157, moved from App.jsx unchanged: one step up or down in the list, and a handle CB accepts in the look-up sheet
export function reorderVoice(id, dir, { setVoices, sv }) {
  setVoices(prev => {
    const i = prev.findIndex(v => v.id === id); if (i < 0) return prev;
    const j = i + dir; if (j < 0 || j >= prev.length) return prev;
    const n = prev.slice(); const [m] = n.splice(i, 1); n.splice(j, 0, m);
    sv('voices', n); return n;
  });
}
export function acceptCandidate(pk, cand, { setVoiceResolve, addOrUpdateVoice }) {
  setVoiceResolve(cur => {
    if (!cur) return cur;
    const v = cur.voice;
    const handles = { ...(v.handles || {}), [pk]: cand.handle };
    const updated = { ...v, handles, status: 'confirmed', confirmedAt: Date.now() };
    addOrUpdateVoice(updated);
    return { ...cur, voice: updated };
  });
}
