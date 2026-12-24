// R105 — which page a topic belongs to, and which sources ALREADY in the app cover it. Names only: the address comes from the
// app's own feed list or the Mailbox Money list, so no address is ever typed or guessed here. Lazy.
import { CURATED } from '../interests/onboarding.js';
import { MAILBOX_FEEDS } from '../mailbox/feeds.js';

export const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
export const PAGES = [['general', 'News'], ['business', 'Business & Markets'], ['bloom', 'Energy'], ['tech', 'AI & Tech'], ['sports', 'Sports'], ['health', 'Health'], ['popculture', 'Pop Culture']];
const PAGE_OF = { Energy: 'bloom', 'AI & Tech': 'tech', Markets: 'business', Business: 'business', 'Mailbox money': 'business', Sports: 'sports', Health: 'health', 'Pop Culture': 'popculture', Houston: 'general', World: 'general', Science: 'general' };
const GROUP = {
  Energy: 'Rigzone|Oilprice.com|Oil & Gas Journal', 'AI & Tech': 'TechCrunch|The Verge|Ars Technica', Markets: 'MarketWatch|Bloomberg|CNBC Finance', Business: 'CNBC Business|NPR Business|WSJ Business', Houston: 'KHOU Houston|Chron.com|Community Impact',
  Sports: 'ESPN|Yahoo Sports|CBS Sports NFL', World: 'BBC News|AP (Google News)|Reuters (Google News)', Science: 'Ars Technica|MIT Tech Review|IEEE Spectrum', Health: 'ScienceDaily Health|Peter Attia — The Drive|FoundMyFitness', 'Pop Culture': 'Variety|Hollywood Reporter|Vanity Fair', 'Mailbox money': 'Sure Dividend|Of Dollars And Data|Financial Samurai',
};
const OWN = {
  LNG: 'Natural Gas Intelligence|Rigzone|CNBC Energy', 'Natural gas': 'Natural Gas Intelligence|EIA Today in Energy|Oil & Gas Journal', 'Oil prices': 'Oilprice.com|Rigzone|World Oil', ERCOT: 'Utility Dive|Power Magazine|Natural Gas Intelligence', Refining: 'Hydrocarbon Processing|Oil & Gas Journal', Pipelines: 'Oil & Gas Journal — Pipelines|Natural Gas Intelligence', Renewables: 'Canary Media|Utility Dive', Nuclear: 'Power Magazine|Utility Dive', Grid: 'Utility Dive|Power Magazine|Data Center Dynamics',
  OpenAI: 'OpenAI|Simon Willison|TLDR AI', Anthropic: 'Simon Willison|Latent Space|TechCrunch', 'Artificial intelligence': 'MIT Tech Review|Import AI|TLDR AI', 'Data centers': 'Data Center Dynamics|Data Center Frontier', Semiconductors: 'IEEE Spectrum|Stratechery|Techmeme', Apple: '9to5Mac|The Verge', Google: '9to5Google|Google DeepMind',
  Bitcoin: 'MarketWatch|Yahoo Finance|Bloomberg', 'Housing market': 'BiggerPockets|MarketWatch|CNBC Finance', 'Real estate': 'BiggerPockets|WSJ Business', 'Houston flooding': 'KHOU Houston|Chron.com', 'College football': 'ESPN CFB|CBS Sports CFB|On3 Recruiting', NFL: 'ESPN NFL|CBS Sports NFL|Pro Football Talk', NBA: 'ESPN NBA|CBS Sports NBA', Nutrition: 'FoundMyFitness|Huberman Lab|ScienceDaily Health', 'Mental health': 'Huberman Lab|ScienceDaily Health',
  Movies: 'Variety|IndieWire|Collider', 'TV shows': 'The AV Club|Deadline|Screen Rant', Music: 'Billboard|Rolling Stone|Pitchfork', Celebrities: 'BuzzFeed Celebrity|Vanity Fair|NME', Streaming: 'Deadline|Variety|Collider',
  Dividends: 'Sure Dividend|Of Dollars And Data', REITs: 'Sure Dividend', Royalties: 'Sure Dividend|Niche Pursuits', 'Buying a business': 'Acquiring Minds|Codie Sanchez|Empire Flippers', 'Search funds': 'Acquiring Minds', 'SBA loans': 'Acquiring Minds|Codie Sanchez', Franchises: 'Codie Sanchez|Acquiring Minds', 'Online business': 'Niche Pursuits|Empire Flippers', Newsletters: 'Niche Pursuits', 'Digital products': 'Niche Pursuits|Empire Flippers', 'Financial independence': 'Financial Samurai|Rich Dad|Of Dollars And Data', 'Cash flow': 'Rich Dad|Codie Sanchez|Sure Dividend',
};
const LEAGUE = { nfl: 'ESPN NFL|CBS Sports NFL|Pro Football Talk', nba: 'ESPN NBA|CBS Sports NBA', mlb: 'ESPN MLB|CBS Sports MLB|Baseball America', cfb: 'ESPN CFB|CBS Sports CFB|On3 Recruiting', cbb: 'ESPN CBB|CBS Sports CBB' };
export const TOPICS = CURATED.filter(c => c.type !== 'team' && c.type !== 'place');
const entry = label => TOPICS.find(c => norm(c.label) === norm(label));
export const isMailTopic = label => (entry(label) || {}).group === 'Mailbox money';
export const LANE_OF = label => (/^(buying|search|sba|franch)/i.test(label) ? 'buying' : /^(online|newsl|digital)/i.test(label) ? 'online' : 'dividends');
// The page for a topic: the catalog's, else the one CB picked for it, else null = "no clear page yet".
export const pageOf = (label, tc) => { const e = entry(label); return e ? PAGE_OF[e.group] : (tc || {})[norm(label)] || null; };
export const topicsFor = page => TOPICS.filter(c => PAGE_OF[c.group] === page);

// Every source the app knows, by name → { name, url, cat, mailbox? }
export function known(allFeeds) {
  const m = new Map(); for (const [cat, list] of Object.entries(allFeeds || {})) for (const f of Array.isArray(list) ? list : []) if (f && f.url && !m.has(f.name)) m.set(f.name, { name: f.name, url: f.url, cat });
  for (const f of MAILBOX_FEEDS) m.set(f.name, { name: f.name, url: f.url, cat: 'business', mailbox: true, label: f.label }); return m;
}
export function suggestedSources(label, allFeeds, league) {
  const e = entry(label), names = (OWN[e && e.label] || (e && GROUP[e.group]) || LEAGUE[league] || '').split('|'), k = known(allFeeds); return names.map(n => k.get(n)).filter(Boolean);
}
// Search's "Add a source": the topics whose name is in the query.
export function sourcesForQuery(q, allFeeds) {
  const words = ` ${norm(q)} `, out = new Map(); for (const c of TOPICS) if (words.includes(` ${norm(c.label)} `)) for (const s of suggestedSources(c.label, allFeeds)) if (!s.mailbox) out.set(s.name, { ...s, topic: c.label });
  return [...out.values()].slice(0, 4);
}
export const catalogNames = () => [...new Set([...Object.values(GROUP), ...Object.values(OWN), ...Object.values(LEAGUE)].flatMap(v => v.split('|')))];
