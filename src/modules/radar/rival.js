// AI3 Block B: "Rival check" — PURE matching. Given rival headlines (Reuters/AP/CNN/Fox/CNBC) and the
// hub's own loaded items, find the major stories (>= `minRivals` rivals cover it) that have NO match in
// the hub (title-token similarity OR a shared proper-noun entity). Output drives "Hub covers N of M".
import { entityTokens } from '../clustering/entity.js';

const STOP = new Set('the a an of to in on for and or but with from as at by is are was were be been has have had will would this that these those it its new says said after over amid into more most than what when where who how why'.split(' '));
const tokens = (t) => (String(t || '').toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !STOP.has(w));

/** Do two headlines refer to the same story? >=3 shared content tokens OR a shared proper-noun entity. */
export function sameHeadline(a, b) {
  const at = tokens(a), bt = new Set(tokens(b));
  const shared = at.filter((t) => bt.has(t)).length;
  if (shared >= 3) return true;
  const ae = entityTokens(a), be = entityTokens(b);
  let ent = 0; for (const e of ae) if (be.has(e) && e.length >= 4) ent++;
  return ent >= 1 && shared >= 1; // a shared distinctive entity + at least one shared word
}

/**
 * Cluster rival items by story, keep those covered by >= minRivals DISTINCT rivals, then drop any the
 * hub already covers. rivalItems: [{title, source, url}], hubItems: [{title}]. Returns
 * { total, covered, missing:[{title, rivals:[source], url}] }.
 */
export function rivalGaps(rivalItems = [], hubItems = [], { minRivals = 2 } = {}) {
  // cluster rival items across sources
  const clusters = [];
  for (const it of rivalItems) {
    if (!it || !it.title) continue;
    let c = clusters.find((x) => sameHeadline(x.title, it.title));
    if (!c) { c = { title: it.title, rivals: new Set(), url: it.url }; clusters.push(c); }
    if (it.source) c.rivals.add(it.source);
  }
  const major = clusters.filter((c) => c.rivals.size >= minRivals);
  const hubTitles = (hubItems || []).map((h) => h.title).filter(Boolean);
  const missing = major.filter((c) => !hubTitles.some((h) => sameHeadline(h, c.title)));
  return {
    total: major.length,
    covered: major.length - missing.length,
    missing: missing.map((c) => ({ title: c.title, rivals: [...c.rivals], url: c.url })),
  };
}

// The 5 fixed rivals (public Google-News site: queries — same fallback path the app already uses).
export const RIVALS = ['reuters.com', 'apnews.com', 'cnn.com', 'foxnews.com', 'cnbc.com'];
export const rivalFeedUrl = (domain) => `https://news.google.com/rss/search?q=site:${domain}%20when:1d&hl=en-US&gl=US&ceid=US:en`;
