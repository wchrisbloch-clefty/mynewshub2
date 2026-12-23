// AV.2 J1a (D1) — canonical OUTLET FAMILY per source. One newsroom publishing through several feeds
// ("ESPN NFL", "ESPN NBA", "ESPN CFB" …; "CNBC Top News" + "CNBC Energy"; "Reuters (Google News)" +
// "Reuters Business (Google News)") is ONE outlet for breadth, the breaking detector, Top Headlines
// "N sources", hero choice and Trending. An aggregator feed ("Google News — Top stories") is never an
// outlet itself: it counts as the publisher named in the item's " - Publisher" title suffix, or not
// at all. Pure; the family name is a display/dedupe key only — RANK is still read from the raw source.
import { memo1 } from '../clustering/memo.js';
const AGGREGATOR = /^(google news|news\.google|techmeme|reddit|hacker ?news|y ?combinator|flipboard|smartnews|apple news|microsoft start|msn|yahoo news|bing news|feedly|ground news|memeorandum)\b/i;

// Ordered prefix rules → family. Read from the feed names in DEFAULT_FEEDS (App.jsx).
const RULES = [
  [/^espn\b/i, 'ESPN'],
  [/^cbs sports\b/i, 'CBS Sports'],
  [/^cbs news\b/i, 'CBS News'],
  [/^cnbc\b/i, 'CNBC'],
  [/^fox sports\b/i, 'Fox Sports'],
  [/^fox news\b/i, 'Fox News'],
  [/^nbc sports\b|^pro football talk\b/i, 'NBC Sports'],
  [/^nbc news\b/i, 'NBC News'],
  [/^npr\b/i, 'NPR'],
  [/^axios\b/i, 'Axios'],
  [/^(wsj|wall street journal)\b/i, 'WSJ'],
  [/^reuters\b/i, 'Reuters'],
  [/^(ap|ap news|associated press)\b/i, 'AP'],
  [/^(the )?guardian\b/i, 'The Guardian'],
  [/^bbc\b/i, 'BBC'],
  [/^(ft|financial times)\b/i, 'FT'],
  [/^yahoo finance\b/i, 'Yahoo Finance'],
  [/^yahoo sports\b/i, 'Yahoo Sports'],
  [/^bloomberg\b/i, 'Bloomberg'],
  [/^(the )?new york times\b|^nyt\b/i, 'The New York Times'],
  [/^(the )?washington post\b/i, 'The Washington Post'],
];

const aggregator = memo1(s => AGGREGATOR.test(s), 1000);
export function isAggregator(source) { return aggregator(String(source || '').trim()); }

// " - Reuters" / " — The Hill" / " | AP News" at the end of an aggregator item's title.
export function titlePublisher(title) {
  const m = String(title || '').match(/\s[-–—|]\s([A-Z][\w.&' ]{1,40})\s*$/);
  return m ? m[1].trim() : null;
}

// source → family name, or null when the source is an aggregator with no recoverable publisher.
// R76: ~25 regexes per call and it is asked for every member of every story — but there are only ~150 sources.
export function outletFamily(source, title) {
  let s = String(source || '').trim();
  if (!s) return null;
  if (isAggregator(s)) { s = titlePublisher(title) || ''; if (!s || isAggregator(s)) return null; }
  return ruleOf(s);
}
const ruleOf = memo1(s => {
  s = s.replace(/\s*\((google news|via [^)]*)\)\s*$/i, '').trim();
  for (const [re, fam] of RULES) if (re.test(s)) return fam;
  return s;
}, 1000);

// Distinct families across a list of items (members of a cluster).
export function familySet(items) {
  const out = new Set();
  for (const m of items || []) { const f = outletFamily(m && m.source, m && m.title); if (f) out.add(f); }
  return out;
}
