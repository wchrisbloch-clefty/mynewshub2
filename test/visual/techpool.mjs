// R136 — AI & Tech in the shape the booth saw on Dec 27: real one-outlet headlines (editor-labels-r123, three days' feeds),
// the attack on Orlando Health told three ways (one row on the page, two in News), and three stories about chip export
// controls that each stand alone on the page. Every story sits on a real feed of its section.
import { readFileSync } from 'node:fs';
import { FEEDS } from './livepool.mjs';
export const ARTEX = "Florida's Orlando Health says an attack using AI hacking tool ARTEX disrupted some of its systems";
export const LONE = ["It's Official. I'm a Widget Guy Now", 'The 21 top consumer, edtech, and social impact startups from this year’s Battlefield', "Target's Agent Autonomy Ladder"];
export function techPool({ now = Date.now(), days = ['d1', 'd2', 'd3'], extra = true } = {}) {
  const out = [], n = {}, add = (cat, source, title, min) => out.push({ cat, source, title, link: `https://pool.example/${cat}/${out.length}`, pubDate: new Date(now - min * 6e4).toISOString(), desc: `${title}. A standfirst sentence for this story.`, img: '' });
  if (extra) {
    add('tech', 'Techmeme', `${ARTEX} (Bloomberg)`, 17); add('general', 'CNN', 'Orlando Health hit by cyberattack built with ARTEX', 48); add('general', 'NBC News', 'What we know about ARTEX, the tool behind the Orlando Health attack', 95);
    add('tech', 'Wired', LONE[0], 25); add('tech', 'TechCrunch', LONE[1], 40); add('tech', 'Simon Willison', LONE[2], 33);
    add('tech', 'Techmeme', 'House passes chip export bill aimed at China (Reuters)', 190); add('tech', 'Ars Technica', 'Nvidia warns new chip export controls will hurt sales', 260); add('tech', 'The Verge', 'Taiwan says chip export controls need allies', 330);
  }
  for (const [title, source, cat, day] of JSON.parse(readFileSync(new URL('./fixtures/editor-labels-r123.json', import.meta.url)))) if (days.includes(day)) { const i = n[cat] = (n[cat] || 0) + 1; add(cat, source, title, 30 + i * 23); }
  return out;
}
const bare = s => s.toLowerCase().replace(/[^a-z]/g, '');
export function byFeedName(items) { // the feed that carries the outlet; else the section's feeds in turn
  const m = new Map(); let k = 0;
  for (const { cat, source, ...x } of items) { const fs = FEEDS[cat], f = fs.find(f => bare(f.name) === bare(source)) || fs.find(f => bare(f.name).startsWith(bare(source).slice(0, 6))) || fs[k++ % fs.length]; if (!m.has(f.url)) m.set(f.url, []); m.get(f.url).push(x); }
  return m;
}
export async function installPool(ctx, items, { ms = c => 200, wide = [], scan = 700 } = {}) { // eslint-disable-line no-unused-vars
  const pool = byFeedName(items), catOf = u => Object.keys(FEEDS).find(c => FEEDS[c].some(f => f.url === u)) || '';
  await ctx.route('**/api/feed**', async r => {
    const post = r.request().method() === 'POST', urls = post ? JSON.parse(r.request().postData() || '{}').urls || [] : [new URL(r.request().url()).searchParams.get('url')];
    await new Promise(z => setTimeout(z, Math.max(...urls.map(u => ms(catOf(u))))));
    const res = urls.map(u => ({ url: u, items: pool.get(u) || [], status: 200 })); return r.fulfill({ json: post ? { results: res } : res[0] }).catch(() => {});
  });
  await ctx.route('**/api/discover**', async r => { if (r.request().method() !== 'POST') return r.fallback(); let c = ''; try { c = JSON.parse(r.request().postData()).category; } catch { /* none */ } await new Promise(z => setTimeout(z, scan)); return r.fulfill({ json: { items: c === 'tech' ? wide : [] } }).catch(() => {}); });
}
