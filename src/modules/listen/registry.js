// R47 — Listen registry: the ONLY Listen code in the initial bundle (tiny). Pages and modules register
// a toSpeech() provider; a tap calls listen(cmd), which lazy-loads the engine + root mini-player.
// Adding a tab or module later: registerSpeakable('page:<key>', label, 'page', () => ({title, items}))
// in a useEffect, and <ListenButton target="page:<key>"/> in its header (~10 lines).
const _reg = new Map();
const _subs = new Set();
let _wanted = false;
export function registerSpeakable(key, label, kind, fn) {
  _reg.set(key, { key, label, kind, fn });
  return () => { const e = _reg.get(key); if (e && e.fn === fn) _reg.delete(key); };
}
export function getSpeakable(key) { return _reg.get(key) || null; }
export function listSpeakables() { return [..._reg.values()].map(({ key, label, kind }) => ({ key, label, kind })); }
export function listenWanted() { return _wanted; }
export function onListenWanted(f) { _subs.add(f); return () => _subs.delete(f); }
/** cmd: {type:'target', key} | {type:'item', item:{id,title,text,kind}, mode:'now'|'next'|'add'} */
export function listen(cmd) {
  if (!_wanted) { _wanted = true; _subs.forEach(f => { try { f(true); } catch {} }); }
  return import('./engine.js').then(e => e.dispatch(cmd)).catch(() => {});
}
