// R128, R130 — is this phrase a NAME (a person, company, place, product), judged by how the headlines print it? One rule for
// connections, suggested topics and search chips. Pure, lazy.
import { CURATED } from '../interests/onboarding.js';
// R128: words of a trade, a season or a league: they say what a story is about, not who or what it names. Two of them never
// connect two stories, whatever keyword list they come from.
const TOPIC_WORDS = new Set(('ai artificial intelligence tech technology data center centers power grid energy oil gas lng tv streaming music movie movies album box office celebrity hollywood viral red carpet ' +
  'chip chips semiconductor startup llm agi robotics ev crypto bitcoin stock stocks inflation interest rates fed investing portfolio real estate infrastructure utility hydrogen microgrid fuel cell onshoring ' +
  'recruiting transfer portal nfl nba mlb nhl cfb league united season game games team playoff playoffs berth christmas eve holiday holidays new year day sleep nutrition protein exercise muscle health revenue outlook ' +
  'satire parody humor comedy geopolitical tariffs').split(' '));
export const isTopic = e => e.split(' ').every(w => TOPIC_WORDS.has(w));
export const reOf = (e, cap) => new RegExp('\\b' + e.split(' ').map(w => (cap ? w[0].toUpperCase() : w[0]) + w.slice(1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[a-z]/g, c => (cap ? `[${c}${c.toUpperCase()}]` : c))).join('\\s+') + "(?:s|'s|’s)?\\b");
// A name: capitalised after a small word in a text that is not all in capitals, and never written small in these stories.
export function isName(e, texts, known) {
  if (isTopic(e) || e.length < 3 || /\b(?:christmas|holidays?|new year|thanksgiving)\b/.test(e) || /^[ivxl]+$/.test(e)) return false;
  if (known && known.has(e)) return true; // a name on the keyword list
  const up = reOf(e, true), low = reOf(e, false); let yes = false;
  for (const t of texts) { if (low.test(t)) return false; if (yes) continue; const ws = t.match(/[A-Za-z]{4,}/g) || [], m = up.exec(t); yes = !!m && ws.some(w => /[a-z]/.test(w)) && (/^[A-Z]{3,}/.test(m[0]) || ws.filter(w => /^[a-z]/.test(w)).length > ws.length * 0.3 && (e.includes(' ') || (/[a-z,’']\s*$/.test(t.slice(0, m.index)) && m.index > 0))); }
  return yes;
}
const curated = new Set(CURATED.map(c => c.label.toLowerCase()));
const titlesOf = arts => (Array.isArray(arts) ? arts : Object.values(arts || {}).flat()).map(a => (typeof a === 'string' ? a : (a && a.title) || ''));
// R130: a suggested topic is a name, a place or a curated topic, never a common word.
export function nameTopics(list, arts) {
  let t = null; return (list || []).filter(l => { const k = String(l).toLowerCase(); return curated.has(k) || isName(k, (t = t || titlesOf(arts)).filter(x => x.toLowerCase().includes(k))); });
}
// A search chip may be a phrase; one word alone must be a name or a curated topic.
export const oneWordOk = (text, titles) => /\s/.test(text.trim()) || nameTopics([text], titles).length > 0;
