// R78 — "Needs a handle": people first, sources apart, nobody listed twice (pure, node-tested).
// Named accounts CB asked for that are not outlets with a feed here. What it is, never a handle.
export const KNOWN = { 'Watcher Guru': 'Crypto/markets news account', 'ZeroHedge': 'News account on X', 'The Hormuz Letter': 'News account on X' };
const ORG = /\b(news|press|times|journal|post|magazine|media|network|television|tv|energy|petroleum|power|markets?|bank|reserve|council|institute|university|company|corp|inc|llc|group|labs?|agency|department|league|football|basketball|baseball|radio|podcast|reuters|axios|bloomberg|cnn|cnbc|bbc|espn|nih|cdc|nvidia|microsoft|openai|anthropic)\b/i;
// A person has at least two name words. One word, a bare tag (nfl), or a company word is a source.
export function isPersonVoice(v) {
  if (!v) return false; if (KNOWN[v.name]) return true; if (v.type && v.type !== 'person') return false;
  const w = String(v.name || '').trim().split(/\s+/); return w.length >= 2 && !ORG.test(v.name) && w.every(x => /^[^a-z]/.test(x) || /^(de|da|di|van|von|der|la|le|bin|al|del|el)$/.test(x));
}
const NICK = ['bill william will billy', 'bob robert rob bobby', 'dick richard rick rich', 'jim james jimmy', 'jack john johnny', 'mike michael mick', 'tony anthony', 'ted edward ed theodore', 'liz elizabeth beth betsy', 'kate katherine kathryn catherine kathy katie', 'peggy margaret meg maggie', 'chuck charles charlie', 'hank henry harry', 'larry lawrence', 'steve stephen steven', 'drew andrew andy', 'bernie bernard', 'dave david', 'joe joseph', 'greg gregory', 'sue susan', 'tom thomas'].map(s => new Set(s.split(' ')));
const parts = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(dr|mr|mrs|ms|prof|jr|sr|ii|iii)\b\.?/g, ' ').replace(/[^a-z\s-]/g, ' ').trim().split(/\s+/).filter(Boolean);
// chris = christopher, but not carl = carla or chris = christina
const short = (a, b) => { const [s, l] = a.length < b.length ? [a, b] : [b, a]; return s.length >= 3 && l.length >= s.length + 2 && l.startsWith(s) && !/(a|ie|ine|elle|ette)$/.test(l); };
export function samePerson(a, b) {
  const x = parts(a), y = parts(b); if (!x.length || !y.length) return false; if (x.join('') === y.join('')) return true;
  if (x.length < 2 || y.length < 2 || x[x.length - 1] !== y[y.length - 1]) return false;
  return x[0] === y[0] || short(x[0], y[0]) || NICK.some(s => s.has(x[0]) && s.has(y[0]));
}
// → { people, orgs }: voices already confirmed never appear; one row per name; the known accounts lead.
export function splitNeeds(list, confirmed = []) {
  const people = [], orgs = [];
  for (const v of list || []) {
    if (!v || !v.name || confirmed.some(c => samePerson(c.name, v.name))) continue;
    const to = isPersonVoice(v) ? people : orgs; if (!to.some(o => samePerson(o.name, v.name))) to.push(v);
  }
  const lead = v => (v.name === 'Watcher Guru' ? 2 : KNOWN[v.name] ? 1 : 0); people.sort((a, b) => lead(b) - lead(a));
  return { people, orgs: orgs.filter(o => !people.some(q => samePerson(q.name, o.name))) };
}
