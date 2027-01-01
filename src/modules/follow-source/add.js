// Following a source from the feed, moved out of App.jsx as it was (Round 26: room in the first load). It loads on the tap.
export async function addSource(name, url, { tab, sv, setFeeds, footers }) {
    if (!url) url = await footers().then(m => m.SOURCE_URLS[name] || '', () => '');
    const n = name.trim().toLowerCase();
    setFeeds(prev => {
      const next = JSON.parse(JSON.stringify(prev || {}));
      let found = false;
      for (const c of Object.keys(next)) {
        for (const f of (next[c] || [])) {
          if ((f.name || '').trim().toLowerCase() === n) { f.on = true; found = true; }
        }
      }
      if (!found) {
        const cat = tab || 'general';
        if (!next[cat]) next[cat] = [];
        next[cat].push({ name, url, on: true, tier: 'reported' });
      }
      sv('feeds', next);
      return next;
    });
}
