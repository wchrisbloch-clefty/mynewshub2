// ADD-7.8: title hygiene for Google-News-served feeds. Their RSS titles carry a trailing
// " - <Publisher>" / " | <Publisher>" (e.g. "… dies at 96 - AP News"). Strip it ONLY when the suffix
// is a known publisher, so a real hyphenated subtitle is never truncated. Server-side (imported by
// api/feed.js), so it costs the initial client chunk nothing.

// Known publishers (lowercased). Extend as real feeds surface. Matched as the trailing suffix only.
const PUBLISHERS = [
  'ap news', 'ap', 'associated press', 'reuters', 'the guardian', 'guardian', 'cnbc', 'cbs news',
  'cbs sports', 'cbs', 'abc news', 'abc', 'nbc news', 'nbc', 'bbc news', 'bbc', 'npr',
  'the new york times', 'new york times', 'nyt', 'the wall street journal', 'wall street journal', 'wsj',
  'the washington post', 'washington post', 'politico', 'axios', 'the verge', 'techcrunch', 'cnn',
  'fox news', 'the hill', 'bloomberg', 'yahoo news', 'yahoo sports', 'yahoo finance', 'yahoo',
  'usa today', 'newsweek', 'time', 'forbes', 'business insider', 'marketwatch', 'the athletic',
  'espn', 'sports illustrated', 'the daily wire', 'breitbart', 'ny post', 'new york post',
];
const SUFFIX_RE = new RegExp(`\\s[-|\\u2013\\u2014]\\s(?:${PUBLISHERS.map(p => p.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')).join('|')})\\s*$`, 'i');

export function stripPublisherSuffix(title) {
  const s = String(title || '').trim();
  const out = s.replace(SUFFIX_RE, '').trim();
  return out || s;
}

export { PUBLISHERS };
