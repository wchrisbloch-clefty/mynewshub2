// R62 — spoken lines for modules that hand over raw data (weather, live scores). In the lazy engine
// chunk so the page bundle only registers a reference. Pure.
const deg = (n) => (Number.isFinite(Number(n)) && n !== null && n !== '' ? `${Math.round(Number(n))} degrees` : null);
export function weatherItems(list) {
  return (list || []).filter(w => w && w.name && deg(w.temp)).map(w => {
    const d = w.daily || [], a = d[0], b = d[1];
    const bits = [`${w.name}: ${deg(w.temp)}, ${String(w.desc || '').toLowerCase()}.`];
    if (a && deg(a.hi)) bits.push(`High ${Math.round(a.hi)}, low ${Math.round(a.lo)}.`);
    if (b && deg(b.hi)) bits.push(`Tomorrow: ${String(b.desc || '').toLowerCase()}, high ${Math.round(b.hi)}.`);
    return { id: 'wx:' + w.name, kind: 'module', text: bits.join(' ') };
  });
}
export function scoreItems(games) {
  return (games || []).map((g, i) => {
    const a = g.awayName || g.awayAbbr, h = g.homeName || g.homeAbbr; if (!a || !h) return null;
    const as = Number(g.awayScore), hs = Number(g.homeScore);
    const lg = g._leagueLabel ? `${g._leagueLabel}. ` : '';
    let text;
    if (g.state === 'pre') { const t = new Date(g.date); text = `${lg}${a} at ${h}${Number.isFinite(t.getTime()) ? `, ${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : ''}.`; }
    else if (!Number.isFinite(as) || !Number.isFinite(hs)) return null;
    else if (as === hs) text = `${lg}${a} and ${h}, tied at ${as}${g.state === 'post' ? ', final' : ''}.`;
    else { const w = as > hs; text = `${lg}${w ? a : h} ${g.state === 'post' ? 'beat' : 'lead'} ${w ? h : a}, ${Math.max(as, hs)} to ${Math.min(as, hs)}.`; }
    return { id: 'game:' + (g.id || i), kind: 'module', text };
  }).filter(Boolean);
}
export function expandPayload(p) {
  if (!p) return p;
  if (p.wx) return { ...p, items: weatherItems(p.wx), closing: 'That’s the weather.' };
  if (p.games) return { ...p, items: scoreItems(p.games), closing: 'Those are the scores.' };
  return p;
}
