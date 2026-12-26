// R129 — what a followed topic is matched on: its name, the forms of its last word, and its known other names.
// Whole words only; a short name in capitals (AI, LNG, EV) only in capitals. Pure.
const OTHER = `lng=liquefied natural gas,Henry Hub,Cheniere|natural gas=natgas,Henry Hub,gas prices,LNG|oil prices=crude,oil price,OPEC,Brent,WTI|ercot=Texas grid|refining=refinery,refiner|renewables=renewable energy,solar,wind farm,wind power|nuclear=reactor,uranium|grid=power grid,electric grid,blackout
artificial intelligence=AI,A.I.,chatbot,ChatGPT,machine learning|ai=A.I.,artificial intelligence|openai=ChatGPT|anthropic=Claude|data centers=data centre,datacenter|semiconductors=chipmaker,Nvidia,TSMC,AI chip|electric vehicles=EV,EVs|cybersecurity=hacker,data breach,ransomware
federal reserve=Fed,FOMC,Jerome Powell|interest rates=Fed,rate cut,rate hike,mortgage rate|inflation=CPI,consumer prices|earnings=quarterly profit,quarterly results|bitcoin=BTC|housing market=home prices,home sales,mortgage|real estate=REIT,home sales,home prices|mergers=merger,acquisition,takeover,buyout|supply chain=freight,tariff|jobs=unemployment,jobless,layoffs|dividends=dividend stock|reits=REIT|manufacturing=factory,factories|banking=banker
houston flooding=flash flood,bayou|college football=CFB,CFP,bowl game,playoff semifinal,transfer portal|ukraine=Kyiv,Zelensky,Zelenskyy|middle east=Israel,Gaza,Iran,Lebanon,Syria|china=Chinese,Beijing,Xi Jinping|elections=midterms,ballot|immigration=ICE,immigrant,migrant,deportation|climate=global warming,emissions
space=NASA,SpaceX,astronaut,spacecraft|public health=CDC,vaccine,outbreak|mental health=depression,anxiety|nutrition=diet|biotech=gene therapy,FDA|movies=box office,film|tv shows=TV series|celebrities=Hollywood|streaming=Netflix,Hulu|awards=Oscars,Emmys,Grammys,Golden Globes|video games=gaming,PlayStation,Xbox,Nintendo`;
import { setMatcher } from './forMe.js';
let map = null; const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const others = l => { if (!map) { map = {}; for (const r of OTHER.split(/[|\n]/)) { const [k, v] = r.split('='); map[k] = v.split(','); } } return map[l] || []; };
const caps = w => /^[A-Z.&]{2,5}s?$/.test(w) || /^(?:Fed|Claude)$/.test(w);
export const wordsFor = label => [label, ...others(String(label).toLowerCase().trim())];
const seen = new Map();
export function matcher(label) {
  let m = seen.get(label); if (m) return m; const low = [], cap = [];
  for (const w of wordsFor(String(label || '').trim())) { if (!w) continue; if (caps(w)) { cap.push(esc(w)); continue; }
    const b = esc(w.toLowerCase()).replace(/\s+/g, '[\\s-]+'); low.push(b.length < 4 ? b : /[^aeiou]y$/.test(b) ? `${b.slice(0, -1)}(?:y|ies)` : /ies$/.test(b) ? `${b.slice(0, -3)}(?:y|ies)` : /[^siu]s$/.test(b) ? `${b}?` : `${b}(?:s|es)?`); }
  const wrap = (a, f) => (a.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${a.join('|')})(?![\\p{L}\\p{N}])`, f) : null), A = wrap(low, 'iu'), B = wrap(cap, 'u');
  const Q = low.length ? new RegExp(low.join('|'), 'i') : null, C = cap.length ? new RegExp(cap.join('|')) : null; // the quick look first: it runs over every story
  m = t => !!(Q && Q.test(t) && A.test(t)) || !!(C && C.test(t) && B.test(t)); if (seen.size > 200) seen.clear(); seen.set(label, m); return m;
}
setMatcher(matcher);
