// R116 — HOME'S TOP STORIES, as one function. It was written inside App.jsx, so the Briefing had to rank the news a second
// time and disagreed with Home. Moved here unchanged: Home shows `top`, the Briefing reads `top` + `pool`.
// Pure apart from the clock, node-tested (test/visual/briefing-home-r116.test.mjs).
import { clusterStoriesGen } from '../clustering/index.js';
import { isAncient } from '../freshness-gate.js';
import { isPromoItem, hasStrongTerm } from '../breaking/index.js';
import { excludeFromBreadth } from '../opinion/index.js';
import { hasUsableImage } from '../source-image/detect.js';
import { rankHomeTop, isWideHard, isLone, freshTopStories, TOP_FRESH_H } from './select.js';
import { linkVia, mergeSameEventGen, topicKeyOf, collapseRendered, readableVia } from './event.js';
import { joinEntriesGen, needsSettle, settle, softOf, named, newsAt, WIDE_FIRST } from './entries.js';
import { nudge } from '../editor/labels.js';
import { isEvergreen, subjectName } from '../evergreen/index.js';
import { importanceScore, wideFirst, wideNews, leadFirst, takesLead, expandMembers, clusterBreadth } from '../importance/index.js';
import { isAlt as isAltSource } from '../ranking/index.js';
import { familySet, outletFamily } from '../ranking/family.js';
import { laneVerdict, isSportsContent, isWager } from '../lanes/index.js';
import { phase } from '../perf/sliced.js';
import { limitTop, plainFirst, withLeft } from '../subject/index.js'; // R142
import { isRoundup, blogOnly, lookBack, filler } from '../importance/roundup.js'; // R139, R140

export const LEAD_TEXT = true; // R151: off = a lead without a picture is not in Top Stories
export const LEAD_JOINS = true; // R151: a row about the lead's own event goes into the lead
export const storyKey = a => (((a && a.title) || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));

// who may lead: the shared lane rule, with what this reader follows
export function leadVerdictFor({ lane, teams, celebNames, now }) {
  const teamWords = (teams || []).map(t => String((t && (t.match || t.name)) || '').trim().split(/\s+/).pop().toLowerCase()).filter(w => w.length > 3).map(w => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'));
  return (a, members) => {
    const mem = members || expandMembers(a);
    const fam = familySet(mem).size;
    if (isRoundup(a) || (lane === 'general' && blogOnly(a, mem)) || lookBack(String((a && a.title) || ''))) return { ok: false, reason: 'roundup' }; // R164
    const t = new Date(a && a.pubDate).getTime();
    const ageMin = Number.isFinite(t) ? (now - t) / 60000 : null;
    const myTeam = isSportsContent(a) && teamWords.some(re => re.test(a.title || ''));
    return laneVerdict(a, lane, { families: fam, ageMin, myTeam, celebNames, sportsBreaking: myTeam && hasStrongTerm(a) && fam >= 2 && ageMin != null && ageMin <= 120 });
  };
}

// → null (no stories yet) or { top: the six shown, pool: every other entry with its score, byKey, membersByKey }
export function* rankHomeGen({ arts, catLead, kw, teams, mkt, leadVerdict, rankV2 = true, dlog = () => {}, now = Date.now() }) {
  // Home Top Stories = TopOfHourStrip picks (catLead + cross-category images).
  // Mirror its selection exactly so State of Play + the feed exclude what it
  // actually shows — otherwise the hero repeats as State of Play #1.
  // L2: Top Stories = hero + up to 6 more (2-3 text headlines + 3 compact rows). R151: any of them may be text-only.
  const picks = catLead && (LEAD_TEXT || catLead.img) ? [catLead] : []; // R151: without a picture it was left out here while its key went into `used`: the whole story was gone
  // Dedup by storyKey (title), not link: two syndicated copies of one story carry
  // different links but the same title, so a link-only guard let the hero reappear as
  // a text/compact row below it. storyKey matches what every downstream module dedupes on.
  const used = new Set(catLead ? [storyKey(catLead)] : []);
  // S7: rank the WHOLE cross-category pool by how widely the cluster is covered (distinct
  // outlets carrying the same title), then recency — and allow at most ONE non-general
  // category story (only when it is >=2 outlets or breaking). Replaces the old category
  // round-robin that let a niche single-outlet trade/sports item take a national slot. K4's
  // per-category balance still governs the SECTIONS below, not these 4-6.
  // U1: importance context — the reader's own lanes/keywords + followed teams (never hard-coded).
  // marketTrigger is false here (the live S&P quote lives in the ticker component, out of this
  // scope) — breadth+category still lift a widely-covered macro story; the +15 market boost and
  // the market banner are NEEDS-DEVICE until the quote is plumbed through.
  const impCtx = { now, marketTrigger: mkt.moving, marketDominant: mkt.active, marketRecap: mkt.recap, keywords: Object.values(kw || {}).flat(), followedTeams: teams || [] };
  phase('collect'); const flat = [];
  for (const [c, list] of Object.entries(arts)) { for (const a of list || []) if (!isAncient(a, now)) { flat.push({ ...a, cat: a.cat || c }); if (flat.length % 100 === 0) yield; } }
  // AV.2 J1b (D2): the pool is CLUSTERED across categories (clusterStories, indexed — cheap), and
  // every cluster scores importance on its REAL members. Before, members were grouped by exact
  // title key, so a story carried under 7 different headlines scored as 7 one-outlet stories
  // (every booth importance row read `breadth:11, outlets:1`).
  const orig = new WeakMap(), heroMems = [], hero0 = picks[0]; // R83: member → its article
  const toMember = a => { const m = { source: a.source, pubDate: a.pubDate, cat: a.cat, title: a.title, link: a.link, _opinion: excludeFromBreadth(a), _stale: a._stale || undefined }; orig.set(m, a); return m; };
  const membersByKey = new Map();
  for (const k of expandMembers(catLead || {}).map(m => m && m.title ? storyKey(m) : null)) if (k) used.add(k);
  if (catLead && catLead._gallery) used.add(storyKey(catLead._gallery)); // R79: it is a related link under the lead
  const byKey = new Map();
  const impByKey = new Map(); // U4c: key → {score, parts} so the picks carry importance for the chip + __dbg
  const pool = [];
  if (!flat.length) return null; // nothing loaded yet is not a finished ranking
  yield; const homeClusters = yield* clusterStoriesGen(flat);
  const omittedTop = []; // R2 (a): agreement stories not shown, each with its reason
  const topDropped = []; // R9: stories over the 24 h freshness floor
  // R1: clusters whose members span lanes (sports / culture / hard news) — must be 0.
  dlog('laneMix', homeClusters); // R16
  // R41: stories about ONE person split across clusters (news + archive + look-back) share ONE lane
  // verdict — the news cluster's, judged on all their members together — so the archive piece can't
  // pass while the news is dropped (Valli). Only applies when an evergreen cluster shares the subject.
  phase('importance'); yield; const subjVerdict = new Map();
  { const bySubj = new Map();
    let _k = 0; for (const c of homeClusters) { if (++_k % 20 === 0) yield; const sn = subjectName(c.title); if (sn) { if (!bySubj.has(sn)) bySubj.set(sn, []); bySubj.get(sn).push(c); } }
    for (const [sn, cs] of bySubj) {
      if (cs.length < 2 || !cs.some(c => isEvergreen(c.title))) continue;
      const news = cs.find(c => !isEvergreen(c.title)); if (!news) continue;
      yield; subjVerdict.set(sn, leadVerdict(news, cs.flatMap(c => expandMembers(c))));
    } }
  let _n = 0; const carried = []; // R124: every cluster two or more outlets carry, also those Top Stories leaves out
  for (const c of homeClusters) {
    if (++_n % 2 === 0) yield;
    const mems = expandMembers(c);
    const memKeys = mems.map(storyKey), famN = familySet(mems).size; if (famN > 1) carried.push({ title: c.title, clusterSize: famN });
    // one story, one place: any member the hero already holds drops the whole cluster.
    if (memKeys.some(k => used.has(k))) { const u = [...new Set(memKeys)]; if (u.filter(k => used.has(k)).length >= u.length * 0.6) for (const m of mems) heroMems.push(toMember(m)); continue; } // R83: mostly the hero's own headlines → its outlets count for the hero
    // the cluster's lead: the highest-tier NON-alt, non-promo member (AF2.3: alt never leads).
    const soft = m => softOf(m, famN) || (filler(m.title) && 'filler'), fit = m => m && !isPromoItem(m) && !isAltSource(m.source) && !blogOnly(m, mems) && !isWager(m), may = m => fit(m) && !soft(m), each = [c, ...mems], a = named(each.find(may) || each.find(m => fit(m) && soft(m) === 'filler'), mems, may); // R109, R117: a show, a stock tip, an opinion piece or any other soft form is never a Top Story
    if (!a) continue;
    const k = storyKey(a);
    if (used.has(k) || byKey.has(k)) continue;
    // R9: freshness floor — the story's NEWEST member must be ≤24 h old (no 6-day-old Top Story).
    const newest = newsAt(mems); // R149
    if (!freshTopStories([{ title: a.title, pubDate: newest ? new Date(newest).toISOString() : a.pubDate }], { dropped: topDropped, now }).length) continue;
    const members = mems.map(toMember);
    membersByKey.set(k, members);
    // AV.2 J1c (D3/B3): the shared lane rule — routine sports, game threads, auto pages, listings,
    // memes, betting, celebrity never take a Top Stories slot on Home (they stay in Latest).
    const _sn = subjectName(a.title); const lv = (_sn && subjVerdict.has(_sn)) ? subjVerdict.get(_sn) : leadVerdict(a, mems); // R41
    if (!lv.ok) { // R2 (a): an agreement story (≥4 families ≤2 h) never vanishes silently
      const fam = familySet(mems).size, t = new Date(a.pubDate).getTime();
      if (fam >= 4 && Number.isFinite(t) && now - t <= TOP_FRESH_H * 3600e3) omittedTop.push({ key: k, title: (a.title || '').slice(0, 70), families: fam, reason: `lane:${lv.reason || 'rule'}` });
      continue;
    }
    // S1.3: adopt a usable https image from any member (a wire copy often leads image-less).
    const img = hasUsableImage(a.img) ? a.img : (mems.find(m => hasUsableImage(m.img) && /^https:\/\//i.test(m.img)) || {}).img;
    byKey.set(k, img && img !== a.img ? { ...a, img } : a);
    const imp = importanceScore({ title: a.title, desc: a.desc, cat: a.cat, pubDate: a.pubDate, _clusterMembers: members, _breaking: !!(a.isAlert || a._breaking) }, impCtx); // R33: a Breaking item never takes the commerce penalty
    if (soft(a)) imp.score -= 1e3; // R171: an outlook or a review fills a place nothing else wants
    impByKey.set(k, { score: imp.score, parts: imp.parts });
    pool.push({ key: k, cat: a.cat, source: a.source, title: a.title, clusterSize: familySet(members).size || 1, pubDate: a.pubDate, breaking: !!(a.isAlert || a._breaking), importance: imp.score, _impParts: imp.parts, _members: members });
  }
  // R2 (c): angles of ONE event (the Lutnick Senate Banking hearing showed up as three rows) merge
  // into the highest-importance angle with the COMBINED breadth; the other angles leave Top Stories.
  const mergedEvents = []; const inPool = new Map(pool.map((p, i) => [p.key, i])), gone = new Set();
  for (const g of yield* mergeSameEventGen(pool.map(p => ({ key: p.key, title: p.title, pubDate: p.pubDate, members: p._members, cat: p.cat, source: p.source })))) { // R22: lanes; DF over the pool's STORIES (one row each — a story's own repeats don't count as generic)
    if (g.keys.length < 2) continue;
    phase('merge-scoring'); yield;
    const rows = g.keys.map(k => inPool.get(k)).sort((x, y) => x - y).map(i => pool[i]).sort((x, y) => y.importance - x.importance);
    const lead = rows[0]; const seenM = new Set(); const mems = [];
    for (const m of g.members) { const id = `${m.source}|${m.title}`; if (!seenM.has(id)) { seenM.add(id); mems.push(m); } }
    const imp = importanceScore({ title: lead.title, cat: lead.cat, pubDate: lead.pubDate, _clusterMembers: mems }, impCtx);
    Object.assign(lead, { importance: imp.score, _impParts: imp.parts, _members: mems, clusterSize: familySet(mems).size || 1, _angles: rows.slice(1).map(r => r.title) });
    impByKey.set(lead.key, { score: imp.score, parts: imp.parts }); membersByKey.set(lead.key, mems);
    mergedEvents.push({ lead: lead.title, entity: (g.links[0] || {}).entity || null, topicKey: topicKeyOf(lead.title) || null, links: g.links.map(l => ({ ...l, via: readableVia(l.via) })), memberTitles: rows.map(r => r.title), members: mems.length, families: clusterBreadth(mems, { category: lead.cat, repTitle: lead.title }).n }); // R22: the ONE breadth function // R7
    for (const r of rows.slice(1)) gone.add(r);
  }
  // R83: entries about ONE event that two LEAD headlines could not show (the hero included) become one entry
  // here, before slots are given out; its best NEWS headline leads. (top-stories/entries.js)
  { const es = pool.filter(p => !gone.has(p)).sort((x, y) => y.importance - x.importance);
    // R151: the lead was the one entry the pass above never compared: a row with the same event key goes into it, with its outlets
    if (LEAD_JOINS && hero0) { let i = 0; for (const p of es.slice(0, 40)) { if (++i % 8 === 0) yield; if (Math.abs(new Date(p.pubDate) - new Date(hero0.pubDate)) > 6 * 36e5 || !/^key:/.test((linkVia(hero0, p) || {}).via)) continue; heroMems.push(...p._members); gone.add(p); es.splice(es.indexOf(p), 1); } }
    if (hero0) es.unshift({ hero: 1, key: storyKey(hero0), title: hero0.title, cat: hero0.cat, importance: 0, _members: [...expandMembers(hero0).map(toMember), ...heroMems] });
    const all = es.map(e => ({ title: e.title, cat: e.cat, members: e._members }));
    for (const g of yield* joinEntriesGen(all)) {
      yield; if (!needsSettle(g.idx.map(i => all[i])) && !(es[g.idx[0]].hero && heroMems.length)) continue;
      const xs = g.idx.map(i => es[i]), x = xs[0], many = xs.length > 1, { members, lead, passed, hard } = settle(g.idx.map(i => all[i]));
      if (!many && !lead && !(x.hero && heroMems.length)) continue;
      yield; const was = x.hero ? hero0 : byKey.get(x.key), a = lead ? orig.get(lead) : was;
      const art = { ...was, ...a, cat: a.cat || was.cat, img: [a, was, ...xs.map(e => byKey.get(e.key)), ...members.map(m => orig.get(m))].map(m => m && m.img).find(hasUsableImage), _clusterMembers: members.map(m => orig.get(m) || m), _dups: undefined, _merged: many || was._merged };
      const imp = importanceScore({ title: art.title, desc: art.desc, cat: art.cat, pubDate: art.pubDate, _clusterMembers: members, _hard: hard }, impCtx), k = storyKey(art), n = familySet(members).size || 1;
      const score = Math.max(imp.score, ...xs.map(e => e.importance)); impByKey.set(k, { score, parts: imp.parts }); membersByKey.set(k, members); byKey.set(k, art);
      for (const e of xs) if (e !== x) gone.add(e);
      if (x.hero) { picks[0] = { ...art, _heroWhy: `${imp.parts.outlets} outlets covering · ${(was._heroWhy || "top importance").replace(/^\d+ outlets covering · /, "")}`, _heroSkipped: [...passed, ...(was._heroSkipped || [])] }; for (const m of members) used.add(storyKey(m)); }
      else Object.assign(x, { key: k, title: art.title, cat: art.cat, source: art.source, importance: score, _impParts: imp.parts, _members: members, clusterSize: n });
      if (many) mergedEvents.push({ lead: art.title, entity: null, topicKey: topicKeyOf(art.title) || null, links: g.via.map((via, i) => ({ a: x.title.slice(0, 90), b: xs[i + 1].title.slice(0, 90), entity: null, via })), memberTitles: all.filter((_, i) => g.idx.includes(i)).map(e => e.title), members: members.length, families: imp.parts.outlets, familiesSum: xs.reduce((t, e) => t + familySet(e._members).size, 0) });
    } }
  phase('sort'); yield; if (gone.size) pool.splice(0, pool.length, ...pool.filter(p => !gone.has(p)));
  nudge(pool, p => ({ score: p.importance, outlets: (p._impParts || {}).outlets || 1 }), (p, to) => { p.importance = to; const k = impByKey.get(p.key); if (k) k.score = to; }); // R123
  const lead1 = picks[0] || catLead, leadNonGen = lead1 && (lead1.cat || 'general') !== 'general' ? 1 : 0;
  // AA4.5: seed the ≤2/publisher cap with the hero's publisher so lead + rows ≤ 2 per source.
  const seedSources = lead1 && lead1.source ? [lead1.source] : [];
  const best = (from, omitted) => rankHomeTop(from, { max: 6 - picks.length, nonGeneralUsed: leadNonGen, seedSources, seedTitles: lead1 && lead1.title ? [lead1.title] : [], rankV2, omitted, now, all: carried, order: rows => wideFirst(rows, now, lead1 ? 0 : 1) });
  const keys = best(pool, omittedTop); let left = [];
  // R142: one subject holds two of the six (three when 25 outlets are on it). Settled here, before anything is drawn.
  { const rowOf = new Map(pool.map(p => [p.key, p])), hero = picks[0], hk = hero && storyKey(hero), hm = hero && (membersByKey.get(hk) || expandMembers(hero).map(toMember));
    const h = hero && { key: hk, title: hero.title, cat: hero.cat || 'general', source: hero.source, pubDate: hero.pubDate, _members: hm, clusterSize: familySet(hm).size || 1 };
    const was = [...(h ? [h] : []), ...keys.filter(k => !used.has(k)).map(k => rowOf.get(k))], pub = p => outletFamily(p.source, p.title) || p.source, n = (rows, f) => rows.filter(f).length;
    const fits = (x, rows) => x.key !== hk && n(rows, r => pub(r) === pub(x)) < 2 && (x.cat === 'general' || ((x.clusterSize > 1 || x.breaking) && !n(rows, r => r.cat !== 'general')))
      && !(topicKeyOf(x.title) && n(rows, r => topicKeyOf(r.title)) > 1) && collapseRendered([...rows, x]).kept.length > rows.length;
    yield; const L = limitTop(was, wideFirst([...pool].sort((x, y) => y.importance - x.importance), now, 0), { fits, oneHearing: true, wide: WIDE_FIRST ? x => wideNews(x, now) : null, spare: () => best(pool.filter(p => !was.includes(p)), null).map(k => rowOf.get(k)) });
    if (L.left.includes(h)) { const imp = importanceScore({ title: h.title, desc: hero.desc, cat: h.cat, pubDate: h.pubDate, _clusterMembers: hm }, impCtx); pool.push({ ...h, importance: imp.score, _impParts: imp.parts }); byKey.set(hk, hero); membersByKey.set(hk, hm); } // the Briefing still sees it
    if (L.rows !== was) L.rows = [...L.rows.slice(0, 1), ...L.rows.slice(1).sort((x, y) => (y.importance || 0) - (x.importance || 0))];
    left = L.left.map(p => (p === h ? hero : byKey.get(p.key))); picks.length = 0;
    for (const p of L.rows) { const it = p === h ? hero : byKey.get(p.key); if (it) { picks.push(p === h ? hero : { ...it, cat: it.cat || 'general' }); used.add(p.key); } } }
  dlog('omitted', 'general', omittedTop, mergedEvents, topDropped);
  // U4c: carry each pick's importance score + parts onto the rendered item (the hero/catLead
  // is excluded from the pool, so compute it here) — the why-it-matters chip and the
  // window.__dbg.importance block read `_impParts` off the Top Story items.
  phase('render-prep'); yield; const _ts = picks.slice(0, 6).map(p => {
    const k = storyKey(p);
    const known = impByKey.get(k);
    const pm = membersByKey.get(k) || expandMembers(p).map(toMember); // the hero's real members (J1b)
    if (known) return { ...p, importance: known.score, _impParts: known.parts, _members: pm };
    const imp = importanceScore({ title: p.title, desc: p.desc, cat: p.cat, pubDate: p.pubDate, _clusterMembers: pm }, impCtx);
    const [row] = nudge([{ ...p, importance: imp.score, _impParts: imp.parts, _members: pm }, ...pool.map(x => ({ importance: x.importance, _impParts: x._impParts }))], x => ({ score: x.importance, outlets: (x._impParts || {}).outlets || 1 }), (x, to) => { x.importance = to; }); // R123: the lead too
    return row;
  });
  // R14 (c): two rendered Top Stories sharing ≥3 content words or a member URL are one row.
  const _col = collapseRendered(_ts, { membersOf: p => p._members || [p] });
  dlog('set', 'collapsedRows', _col.collapsed);
  // R124: on Home a story one outlet carries never stands above, or instead of, today's hard news that three or more carry
  const rows = _col.kept, wideHard = rows.some(p => isWideHard({ title: p.title, clusterSize: (p._impParts || {}).outlets, pubDate: p.pubDate }, now)), lone = p => isLone(p, carried);
  const led = leadFirst(wideHard ? [...rows.filter(p => !lone(p)), ...rows.filter(lone)] : rows, now, { home: true });
  let top = plainFirst(led); if (top[0] !== led[0]) top = takesLead(top, top[0], () => 'the news itself stands above its follow-up', led[0]);
  return { top: withLeft(wideFirst(top, now), left), pool, byKey, membersByKey };
}
