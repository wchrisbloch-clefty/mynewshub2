// R143 — moved out of App.jsx as it was. Loads with the Podcasts page, or when the page is idle and the shows are fetched.
export const PODCAST_FEEDS = [
  { name:'Joe Rogan Experience', host:'Joe Rogan',         url:'https://feeds.megaphone.fm/GLT1412515089',   emoji:'' },
  { name:'Ben Shapiro Show',     host:'Ben Shapiro',       url:'https://feeds.megaphone.fm/BVDWV5370667266', emoji:'' },
  { name:'Tucker Carlson Show',  host:'Tucker Carlson',    url:'https://feeds.megaphone.fm/RSV1597324942',   emoji:'' },
  { name:'Candace',              host:'Candace Owens',     url:'https://feeds.megaphone.fm/candace',         emoji:'' },
  { name:'Morning Wire',         host:'Daily Wire',        url:'https://feeds.megaphone.fm/BVDWV8747925072', emoji:'' },
  { name:'All-In Podcast',       host:'Chamath & Besties', url:'https://allinchamathjason.libsyn.com/rss',   emoji:'' },
  { name:'Flagrant',             host:'Andrew Schulz',     url:'https://feeds.megaphone.fm/APPI6857213837',  emoji:'' },
  { name:'NPR Politics',         host:'NPR',               url:'https://feeds.npr.org/510310/podcast.xml',   emoji:'' },
  { name:'Marketplace',          host:'APM',               url:'https://feeds.publicradio.org/public_feeds/marketplace-pm/rss/rss', emoji:'' },
];
export function fmtDuration(s) {
  if (!s) return '';
  const parts = s.split(':').map(Number);
  if (parts.length===3) { const [h,m]=parts; return h>0?`${h}h ${m}m`:`${m}m`; }
  if (parts.length===2) return `${parts[0]}m`;
  const tot=parseInt(s); if (isNaN(tot)) return s;
  const h=Math.floor(tot/3600), m=Math.floor((tot%3600)/60);
  return h>0?`${h}h ${m}m`:`${m}m`;
}

// The first load of every show in one call, moved out of App.jsx as it was (Round 26: room in the first load)
export async function loadAll({ fetchFeedsBatched, setPodLoading, setPodEps }) {
  PODCAST_FEEDS.forEach(p => setPodLoading(l => ({ ...l, [p.name]: true })));
  const by = await fetchFeedsBatched(PODCAST_FEEDS, 'podcasts');
  PODCAST_FEEDS.forEach(p => { const r = by.get(p); if (r) setPodEps(prev => ({ ...prev, [p.name]: (r.items || []).map(e => ({ ...e, show: p.name, host: p.host, emoji: p.emoji })) })); setPodLoading(l => ({ ...l, [p.name]: false })); });
}
