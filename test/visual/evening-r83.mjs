// R83/R84 — the evening of Dec 23 as CB's report showed it: headlines and outlet counts per event, spread over the
// app's real feed list. Used by the pure tests and by the browser tests (installEvening).
import { FEEDS, NEW } from './livepool.mjs';
const G = FEEDS.general.map(f => f.name).filter(n => !/houston|click2|khou|chron|kprc|abc13|zerohedge|daily wire|breitbart|watcher|babylon|onion/i.test(n));
// [event, category, [headlines], outlet count, newest age in minutes, minutes between items]
export const EVENTS = [
  ['snl', 'general', ["Never forget the time 'SNL' roasted Clint Eastwood's 'The Mule'", "Never forget: the 'SNL' sketch that roasted Clint Eastwood's 'The Mule'"], 6, 20, 5],
  ['eastwood', 'general', ['Clint Eastwood, tough-guy movie star and Oscar-winning director, dies at 96', 'Clint Eastwood, Oscar-winning director and movie star, dies at 96', 'Clint Eastwood dead at 96: tough-guy star became an Oscar-winning director'], 11, 95, 9],
  ['redcross-a', 'general', ['Trump says his library foundation is buying Red Cross headquarters', 'Trump library foundation buying Red Cross headquarters, he says'], 5, 60, 12],
  ['redcross-b', 'general', ["Trump says planned purchase of government-owned Red Cross HQ would be 'a donation'", "Trump: purchase of government-owned Red Cross HQ would be 'a donation'"], 5, 45, 12],
  ['storm-a', 'general', ['Winter storm brings heavy Midwest snow, threatens Christmas travel', 'Heavy snow from winter storm hits Midwest ahead of Christmas travel'], 6, 50, 14],
  ['storm-b', 'general', ['Blizzard conditions snarl Midwest holiday travel', 'Holiday travel at risk as Texas tornado warnings follow blizzard'], 4, 80, 14],
  ['storm-c', 'general', ['High winds, colder temperatures move into North Texas after Midwest storm', 'North Texas braces for high winds and colder temperatures'], 3, 110, 14],
  ['eisenkot-a', 'general', ['Eisenkot immediate plan includes hostage envoy, Trump told', 'Eisenkot immediate plan leans on Trump for Gaza force'], 5, 70, 10],
  ['eisenkot-b', 'general', ['Trump-Eisenkot meeting ends without joint statement', 'Trump and Eisenkot meet at Mar-a-Lago'], 4, 100, 10],
  ['kansas', 'general', ['Former Kansas mayor who illegally voted receives Trump pardon', 'Trump pardons former Kansas mayor who illegally voted'], 4, 130, 11],
  ['strikes', 'general', ['Russian strikes hit Kyiv power plants, leaving thousands without heat', 'Russian strikes knock out Kyiv power plants and heat'], 5, 140, 13],
  ['dhs', 'general', ['DHS sets Feb. 15 deadline for states to share voter data', 'States face Feb. 15 deadline from DHS on voter data'], 4, 160, 12],
  ['chips', 'tech', ['Trump warns China chip curbs could return if talks fail', 'China chip curbs could return, Trump warns'], 4, 150, 12],
  ['transfer', 'sports', ['Quarterback plans to enter transfer portal after bowl game', 'Star receiver to enter transfer portal', 'Who will enter the transfer portal next'], 5, 90, 15],
];
const FILL = ['Council reviews ferry audit in Duluth', 'Library in Akron reopens after a flood', 'Orchard owner wins zoning case in Provo', 'School board in Omaha delays its budget', 'Bakery in Reno marks 100 years', 'Tunnel repairs start in Boise', 'Judge sets a date for museum lawsuit in Tampa', 'Runway closes for repairs in Spokane'];
export function evening({ now = Date.now() } = {}) {
  const out = []; let n = 0;
  EVENTS.forEach(([ev, cat, heads, k, age, step], e) => { const names = cat === 'general' ? G : (FEEDS[cat] || []).map(f => f.name);
    for (let i = 0; i < k; i++) out.push({ ev, cat, source: names[(e * 3 + i) % names.length], title: heads[i % heads.length], link: `https://eve.example/${ev}/${i}`, pubDate: new Date(now - (age + i * step) * 60000).toISOString(), desc: `${heads[0]}. More on this story.`, img: `https://img.example.com/${ev}-${i}.jpg` }); });
  FILL.forEach((title, i) => out.push({ ev: 'fill', cat: 'general', source: G[i % G.length], title, link: `https://eve.example/fill/${++n}`, pubDate: new Date(now - (30 + i * 25) * 60000).toISOString(), desc: `${title}. Local report.`, img: '' }));
  return out;
}
export async function installEvening(ctx, { now = Date.now(), extra = [], base = evening({ now }) } = {}) {
  const url = Object.fromEntries([...Object.values(FEEDS).flat(), ...NEW].map(f => [f.name, f.url])), by = new Map();
  for (const a of [...base, ...extra]) { const u = url[a.source]; if (!u) throw new Error(`no feed for ${a.source}`); if (!by.has(u)) by.set(u, []); by.get(u).push(a); }
  const one = u => ({ url: u, items: (by.get(u) || []).map(({ ev, cat, source, ...x }) => x), status: 200 }); // eslint-disable-line no-unused-vars
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect fill="#5a6b7c" width="480" height="270"/></svg>';
  await ctx.route('**/img.example.com/**', r => r.fulfill({ body: svg, contentType: 'image/svg+xml' }));
  await ctx.route('**/api/feed**', async r => { let urls = null; if (r.request().method() === 'POST') { try { urls = JSON.parse(r.request().postData() || '{}').urls || []; } catch { urls = []; } } return r.fulfill({ json: urls ? { results: urls.map(one) } : one(new URL(r.request().url()).searchParams.get('url') || '') }); });
}
