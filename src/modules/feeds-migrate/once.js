// R174: the feeds marked `_new` in DEFAULT_FEEDS join a saved list ONCE, by adding only. Nothing else in the list changes. Not added:
//   · a feed the list already has, under the same name or address, on that page, or switched off on any page
//   · a feed that always stood on another page and is not there any more: it was removed
// `have`: this device's own list, already brought up to date. Then only the ones it still holds are added, as they stand there.
// Pure, node-tested (test/visual/feeds-r174.test.mjs).
export function addOnce(saved, defaults, have = null) {
  const out = { ...saved }, all = Object.entries(saved || {}).flatMap(([c, l]) => (Array.isArray(l) ? l : []).filter(Boolean).map(f => [c, f]));
  for (const [cat, list] of Object.entries(defaults)) for (const f of list) {
    if (!f._new) continue;
    const same = x => !!x && (x.url === f.url || x.name === f.name), was = all.filter(([, x]) => same(x));
    if (was.some(([c, x]) => c === cat || !x.on) || (!was.length && Object.entries(defaults).some(([c, l]) => c !== cat && l.some(same)))) continue;
    const mine = have ? (have[cat] || []).find(same) : f; if (mine) out[cat] = [...(out[cat] || []), { ...mine }];
  }
  return out;
}
