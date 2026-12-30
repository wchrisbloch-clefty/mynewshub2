// R154 — how a search word and a headline are read, everywhere: an apostrophe (straight, curly or none) and a hyphen (or a space) make
// no difference. Used by the full search (rank.js) and by the search field of phone and iPad (App.jsx). Pure.
export const FOLD = true;
export const fold = s => { s = String(s || '').toLowerCase(); return FOLD ? s.replace(/(\w)['’‘ʼ`](?=\w)/g, '$1').replace(/(\w)[-‐‑–](?=\w)/g, '$1 ') : s; };
