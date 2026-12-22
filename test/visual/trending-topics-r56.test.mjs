// R56 — Trending supply: news-derived topics on every page; HN-only rejection follows the term. MOCKED
// (topics from CB's live Home list, build 2026-12-22T14:32Z; headlines reconstructed).
import { topicRows } from '../../src/modules/threads/topics.js'; // Round 9 / R66 replaced the word-count engine: rows are topics, so expectations name topics
import { notePageReject, pageRejectedKeys, finalStripRows, termKey, __resetPageRejects, TRENDING_MAX } from '../../src/modules/trending-v2/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); let i = 0;
const S = (title, source, cat = 'general', ago = 60) => ({ title, source, cat, link: 'https://x/' + (++i), pubDate: new Date(now - ago * 60000).toISOString() });
const items = [
  S('US strikes Iran-backed militia sites in Iraq after drone attack', 'Reuters', 'general', 40), S('Pentagon confirms Iraq strikes on militia targets', 'AP', 'general', 70), S('Iraq condemns US strikes near Baghdad', 'BBC', 'general', 90),
  S('Red Cross sells Washington headquarters for $300M', 'Axios', 'general', 100), S('Why the Red Cross is selling its historic HQ', 'Washington Post', 'general', 130), S('Red Cross HQ sale draws preservation concerns', 'NPR', 'general', 160),
  S('Eisenkot meets Netanyahu rivals ahead of coalition talks', 'Times of Israel', 'general', 50), S('Eisenkot weighs run as opposition regroups', 'Haaretz', 'general', 80), S('What Eisenkot wants from a new government', 'Reuters', 'general', 120),
  S('Nvidia shares slide as export bill heads to the White House', 'CNBC', 'business', 30), S('Nvidia warns of China revenue hit', 'Bloomberg', 'business', 60), S('Analysts cut Nvidia targets after export vote', 'MarketWatch', 'business', 95),
  S('Xbox Live outage hits millions of gamers', 'The Verge', 'tech', 20), S('Microsoft says Xbox outage is resolved', 'Engadget', 'tech', 45), S('Xbox network down for hours on Monday', 'IGN', 'tech', 75),
  // noise: a lone famous name, openers, promos, list mentions, single outlet, alt-only
  S('Trump says tariffs will rise', 'Fox News'), S('Trump to visit Texas', 'CNN'), S('Trump signs order', 'AP'),
  S('What We Know About the Storm', 'CNN'), S('What Happens Next', 'NBC'), S('What to Watch Tonight', 'CBS'),
  S('Best Sportsbook Promos & Apps', 'Covers'), S('Apps bonus codes today', 'Covers'), S('Top betting apps ranked', 'Action Network'),
  S('Solo outlet story about Zorbix', 'OnlyOne'), S('Zorbix again', 'OnlyOne'), S('Zorbix third', 'OnlyOne'),
  S('Krellan rally draws crowds', 'Breitbart'), S('Krellan speaks out', 'Gateway Pundit'), S('Krellan responds', 'Breitbart'),
];
const ALT = new Set(['Breitbart', 'Gateway Pundit']);
const rows = topicRows(items, { isAlt: s => ALT.has(s), now });
const terms = rows.map(r => r.term);
console.log('  topics:', JSON.stringify(rows.map(r => `${r.term} [${r.cat}] ${r.outlets} outlets`)));
ok(rows.length >= 3, `≥3 topics qualify (${rows.length})`);
for (const want of ['Iran-backed|strikes|militia', 'Red Cross', 'Xbox']) ok(terms.some(t => new RegExp(want, 'i').test(t)), `topic "${want}" present`);
for (const bad of ['Iraq', 'Trump', 'What', 'Apps', 'Best', 'Zorbix', 'Krellan']) ok(!terms.some(t => t.toLowerCase() === bad.toLowerCase()), `"${bad}" never a topic`);
const nv = rows.find(r => /xbox/i.test(r.term));
ok(nv && nv.cat === 'tech', `category from the SUPPORTING stories (Xbox → ${nv && nv.cat})`);
ok(rows.every(r => /^\d+ outlets · .+ · lead: /.test(r.why)), 'each row: N outlets · age of the newest · lead headline');
ok(rows.length <= TRENDING_MAX, `cap ${TRENDING_MAX}`);
// HN-only rejection follows the TERM across pages
__resetPageRejects();
const ds = 'DeepSeek prices may be causing Anthropic to influence government regulations';
notePageReject('general', termKey(ds), 'hn-no-news-tie');
const onBusiness = finalStripRows([{ term: ds, why: 'Hacker News', cat: 'finance' }, { term: 'Nvidia', why: 'x' }], { rejectedKeys: pageRejectedKeys('business') });
ok(!onBusiness.some(r => r.term === ds), '"DeepSeek prices…" (HN-only) rejected on Home renders nowhere (Business too)');
ok(onBusiness.some(r => r.term === 'Nvidia'), 'other rows unaffected');
console.log(`\nTRENDING-TOPICS-R56 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
