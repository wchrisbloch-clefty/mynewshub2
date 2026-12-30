// R154 — how a search word and a headline are read, everywhere: an apostrophe (straight, curly or none) and a hyphen (or a space) make
// no difference. Used by the full search (rank.js) and by the search field of phone and iPad (App.jsx). Pure.
export const FOLD = true;
export const fold = s => { s = String(s || '').toLowerCase(); return FOLD ? s.replace(/(\w)['’‘ʼ`](?=\w)/g, '$1').replace(/(\w)[-‐‑–](?=\w)/g, '$1 ') : s; };
// R160 — an iPhone types curly double quotes: they mean the same as straight ones, and in the search field the marks are never searched for.
export const CURLY = true;
export const straight = s => (CURLY ? String(s || '').replace(/[“”„‟]/g, '"') : String(s || ''));
// R158 — the ONE test for a search, a topic and a source, for the page's own stories and for the wide scan. No filter → null.
export const ONLY_MATCHES = true;
export const matcher = (search, topic, source) => {
  if (!search && !topic && !source) return null;
  const word = s => fold(CURLY ? straight(s).replace(/"/g, '') : s).trim(), q = word(search), t = word(topic), text = a => `${a.title} ${a.desc || ''}`;
  return a => (!q || word(`${text(a)} ${a.source || ''}`).includes(q)) && (!t || word(text(a)).includes(t)) && (!source || a.source === source || a._feedName === source);
};
