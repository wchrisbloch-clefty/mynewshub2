// R69 — "Import voices": one voice per line, `Name, platform, handle` (commas, tabs, semicolons or | all
// work; an optional 4th field is the category). Parsed on the device, previewed, then saved as confirmed —
// the reader typed the handle, so nothing is guessed. A line that is not clear is refused with the reason.
const PLATFORM = { x: 'x', twitter: 'x', youtube: 'youtube', yt: 'youtube', linkedin: 'linkedin', li: 'linkedin', instagram: 'instagram', ig: 'instagram', insta: 'instagram' };
const CATS = { news: 'general', general: 'general', business: 'business', markets: 'finance', finance: 'finance', energy: 'bloom', bloom: 'bloom', tech: 'tech', ai: 'tech', 'ai & tech': 'tech', sports: 'sports', health: 'health', 'pop culture': 'popculture', popculture: 'popculture' };
const HOST = { x: /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\//i, youtube: /^(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/(?:c\/|user\/)?/i, linkedin: /^(?:https?:\/\/)?(?:[a-z]+\.)?linkedin\.com\//i, instagram: /^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i };
const SHAPE = { x: /^[A-Za-z0-9_]{1,15}$/, instagram: /^[A-Za-z0-9._]{1,30}$/, youtube: /^(?:channel\/UC[\w-]{22}|UC[\w-]{22}|[\w.·-]{3,30})$/, linkedin: /^(?:(?:in|company|school)\/)?[\w%-]{2,100}$/ };
export function cleanHandle(platform, raw) {
  const h = String(raw || '').trim().replace(HOST[platform] || /^$/, '').replace(/^@/, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
  return SHAPE[platform] && SHAPE[platform].test(h) ? (platform === 'x' || platform === 'youtube' && !/^(channel\/|UC[\w-]{22}$)/.test(h) ? '@' + h : h) : null;
}
export function parseVoices(text, { category = 'general' } = {}) {
  const by = new Map(), errors = [];
  String(text || '').split(/\r?\n/).forEach((line, i) => {
    const raw = line.trim(); if (!raw || /^#/.test(raw) || /^name\s*[,\t;|]\s*platform/i.test(raw)) return;
    const f = raw.split(/\s*[,\t;|]\s*/).map(x => x.trim()).filter(Boolean); const bad = why => errors.push({ line: i + 1, text: raw, why });
    if (f.length < 3) return bad('needs Name, platform, handle');
    const pl = PLATFORM[f[1].toLowerCase()]; if (!pl) return bad(`"${f[1]}" is not X, YouTube, LinkedIn or Instagram`);
    const h = cleanHandle(pl, f[2]); if (!h) return bad(`"${f[2]}" does not look like a ${f[1]} handle`);
    if (f[3] && !CATS[f[3].toLowerCase()]) return bad(`"${f[3]}" is not a category`);
    const k = f[0].toLowerCase(), e = by.get(k) || { name: f[0], handles: {}, category: CATS[(f[3] || '').toLowerCase()] || category }; e.handles[pl] = h; by.set(k, e);
  });
  return { voices: [...by.values()], errors };
}
