// AI2: the article-text resolver chain, reason codes, excerpt mode, budget guard, ring.
import {
  resolveArticleText, makeBudget, makeRing, detectPaywall, publisherUrlFromGNews,
  extractArticle, ampVariants, cleanTitle, dekIsRedundant, MIN_OK, MAX_CHARS,
} from '../../lib/article-text.js';
import { reasonCopy } from '../../src/modules/extractor/index.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

// Build an HTML page whose <article> carries `n` chars of real paragraph text.
function articleHtml(n, title = 'A Title') {
  const sentence = 'The committee reported a concrete figure today and named the people involved in the decision. ';
  let body = '';
  while (body.length < n) body += `<p>${sentence}</p>`;
  return `<html><head><title>${title}</title></head><body><article>${body}</article></body></html>`;
}
// A doFetch stub that returns scripted responses per URL and records the call order.
function scripted(map) {
  const calls = [];
  const doFetch = async (u) => { calls.push(u); const v = map[u]; return v || { status: 404, text: '', finalUrl: u, contentType: 'text/html' }; };
  return { doFetch, calls };
}
const html200 = (n) => ({ status: 200, text: articleHtml(n), finalUrl: 'x', contentType: 'text/html' });

async function run() {
  // (a) RSS full (>=600, not truncated) → via rss, ok, ZERO network calls
  {
    const rssText = 'word '.repeat(200); // 1000 chars
    const { doFetch, calls } = scripted({});
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText, doFetch });
    ok(r.reason === 'ok' && r.via === 'rss' && calls.length === 0, 'RSS full → via rss, no fetch');
  }
  // RSS truncated marker → NOT used, falls to direct
  {
    const rssText = 'word '.repeat(200) + '… [+2451 chars]';
    const { doFetch, calls } = scripted({ 'https://ex.com/a': html200(1500) });
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText, doFetch });
    ok(r.via === 'direct' && calls.length === 1, 'truncated RSS → ignored, uses direct');
  }
  // (b) direct 200 good → via direct, ok
  {
    const { doFetch } = scripted({ 'https://ex.com/a': html200(1500) });
    const r = await resolveArticleText({ url: 'https://ex.com/a', doFetch });
    ok(r.reason === 'ok' && r.via === 'direct' && r.chars >= MIN_OK && !r.excerpt, 'direct 200 → full body');
  }
  // 403 → bot-blocked → excerpt mode (text from rss), never a dead end
  {
    const { doFetch } = scripted({ 'https://ex.com/a': { status: 403, text: '', finalUrl: 'x', contentType: 'text/html' } });
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText: 'excerpt body', doFetch });
    ok(r.reason === 'bot-blocked' && r.excerpt === true && r.via === 'excerpt', '403 → bot-blocked excerpt');
  }
  // paywall markers → excerpt reason paywall, NEVER tries amp/firecrawl (exactly 1 fetch)
  {
    const paywallHtml = { status: 200, text: '<html><body><article><p>' + 'x'.repeat(50) + '</p></article><script>"isAccessibleForFree":false</script></body></html>', finalUrl: 'x', contentType: 'text/html' };
    const { doFetch, calls } = scripted({ 'https://ex.com/a': paywallHtml });
    let fcCalled = false;
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText: 'excerpt', doFetch, firecrawlOn: true, fcScrape: async () => { fcCalled = true; return { text: 'x'.repeat(1000) }; } });
    ok(r.reason === 'paywall' && r.excerpt && calls.length === 1 && !fcCalled, 'paywall → excerpt, no amp/firecrawl bypass');
  }
  // (d) js-only (<400 chars) → tries AMP; amp good → via amp
  {
    const thin = { status: 200, text: '<html><body><article><p>' + 'short '.repeat(10) + '</p></article></body></html>', finalUrl: 'x', contentType: 'text/html' };
    const amp = ampVariants('https://ex.com/a')[0];
    const map = { 'https://ex.com/a': thin }; map[amp] = html200(1500);
    const { doFetch } = scripted(map);
    const r = await resolveArticleText({ url: 'https://ex.com/a', doFetch });
    ok(r.reason === 'ok' && r.via === 'amp', 'js-only → AMP variant recovers');
  }
  // (c) GNews redirect → recover publisher url, extract from it
  {
    const gUrl = 'https://news.google.com/rss/articles/CBxyz';
    const interstitial = { status: 200, text: '<html><body data-n-au="https://pub.com/story">loading</body></html>', finalUrl: gUrl, contentType: 'text/html' };
    const map = { [gUrl]: interstitial, 'https://pub.com/story': html200(1500) };
    const { doFetch } = scripted(map);
    const r = await resolveArticleText({ url: gUrl, doFetch });
    ok(r.reason === 'ok' && r.via === 'gnews-redirect', 'GNews link → publisher recovered');
  }
  // (e) all fail + firecrawl on + budget ok → via firecrawl
  {
    const { doFetch } = scripted({ 'https://ex.com/a': { status: 404, text: '', finalUrl: 'x', contentType: 'text/html' } });
    const budget = makeBudget(40);
    const r = await resolveArticleText({ url: 'https://ex.com/a', doFetch, firecrawlOn: true, budget, fcScrape: async () => ({ text: 'f'.repeat(1200) }) });
    ok(r.reason === 'ok' && r.via === 'firecrawl' && budget.state().dayUsed === 1, 'firecrawl fallback + budget spent');
  }
  // budget exhausted → excerpt budget-exhausted, fcScrape NOT called
  {
    const budget = makeBudget(1); budget.check('https://other.com'); // 1/1 day cap used
    const { doFetch } = scripted({ 'https://ex.com/a': { status: 500, text: '', finalUrl: 'x', contentType: 'text/html' } });
    let fcCalled = false;
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText: 'ex', doFetch, firecrawlOn: true, budget, fcScrape: async () => { fcCalled = true; return { text: 'x'.repeat(1000) }; } });
    ok(r.reason === 'budget-exhausted' && !fcCalled, 'over budget → no firecrawl call, budget-exhausted reason');
  }
  // not-html (pdf) → excerpt not-html
  {
    const { doFetch } = scripted({ 'https://ex.com/a.pdf': { status: 200, text: '', finalUrl: 'x', contentType: 'application/pdf' } });
    const r = await resolveArticleText({ url: 'https://ex.com/a.pdf', rssText: 'ex', doFetch });
    ok(r.reason === 'not-html' && r.excerpt, 'pdf → not-html excerpt');
  }
  // timeout (status 0 timedOut) → retried then excerpt timeout
  {
    let n = 0;
    const doFetch = async () => { n++; return { status: 0, text: '', finalUrl: 'x', contentType: '', timedOut: true }; };
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText: 'ex', doFetch });
    ok(r.reason === 'timeout' && n === 2, 'timeout → one retry then timeout reason');
  }
}

await run();

// ADD-9 makeBudget: atomic check+consume, <=1 per URL/day, day cap + monthly soft cap
{
  const b = makeBudget(2, 600);
  const r1 = b.check('u1');
  ok(r1.allowed && r1.dayUsed === 1 && r1.monthUsed === 1, 'budget allows first, counts day+month');
  ok(!b.check('u1').allowed && b.check('u1').reason === 'dup', 'same URL blocked same day (dup)');
  ok(b.check('u2').allowed, 'second distinct URL allowed');
  const r3 = b.check('u3');
  ok(!r3.allowed && r3.reason === 'budget-day', 'daily cap (25→2 here) reached → budget-day');
  ok(b.state().dayUsed === 2 && b.state().dayCap === 2, 'state reports dayUsed/dayCap');
}
// ADD-9 monthly soft cap hit before daily cap
{
  const b = makeBudget(25, 3); // tiny month cap to exercise it
  ok(b.check('m1').allowed && b.check('m2').allowed && b.check('m3').allowed, 'first three (month cap 3) allowed');
  const r = b.check('m4');
  ok(!r.allowed && r.reason === 'budget-month', 'monthly soft cap reached → budget-month');
}
// makeRing summary rates
{
  const ring = makeRing(10);
  ring.push({ domain: 'a.com', reason: 'ok', ms: 10 });
  ring.push({ domain: 'a.com', reason: 'bot-blocked', ms: 20 });
  ring.push({ domain: 'b.com', reason: 'ok', ms: 5 });
  const s = ring.summary();
  const a = s.domains.find(d => d.domain === 'a.com');
  ok(a.rate === 0.5 && s.total === 3, 'ring summary computes per-domain rate');
  ok(s.topFailing.some(d => d.domain === 'a.com') && s.recentFailures.length === 1, 'ring lists failing + recent failures');
}
// detectPaywall + publisherUrlFromGNews
ok(detectPaywall('{"isAccessibleForFree":false}') && !detectPaywall('<p>free article</p>'), 'detectPaywall');
ok(publisherUrlFromGNews('<body data-n-au="https://pub.com/x">', 'https://news.google.com/x') === 'https://pub.com/x', 'publisherUrlFromGNews recovers');
ok(extractArticle(articleHtml(1500)).text.length >= MIN_OK, 'extractArticle pulls body');

// reasonCopy — each reason maps to honest, reason-specific copy (no generic blanket)
for (const [reason, needle] of [['paywall', 'Paywalled'], ['bot-blocked', 'blocked'], ['js-only', 'browser'], ['timeout', 'Timed out'], ['not-html', 'readable'], ['budget-exhausted', 'busy'], ['upstream-error', "reach"]]) {
  ok(reasonCopy(reason, 'cnbc.com').toLowerCase().includes(needle.toLowerCase()), `reasonCopy(${reason}) → "${needle}"`);
}
ok(reasonCopy('paywall', 'cnbc.com').includes('cnbc.com'), 'reasonCopy paywall names the domain');

// ── ADD-1: telemetry steps + firecrawl status + deadline + cap 16000 + title cleanup ──
await (async () => {
  const html200 = (n) => ({ status: 200, text: articleHtml(n), finalUrl: 'x', contentType: 'text/html' });
  // every result carries a steps[] trail
  {
    const { doFetch } = scripted({ 'https://ex.com/a': html200(1500) });
    const r = await resolveArticleText({ url: 'https://ex.com/a', doFetch });
    ok(Array.isArray(r.steps) && r.steps.some(s => s.step === 'direct' && s.reason === 'ok'), 'ADD-1 steps[] records the direct step');
  }
  // no key → firecrawl: skipped(no-key), still returns excerpt (never dead end)
  {
    const { doFetch } = scripted({ 'https://ex.com/a': { status: 403, text: '', finalUrl: 'x', contentType: 'text/html' } });
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText: 'ex', doFetch, firecrawlOn: false });
    ok(r.firecrawl === 'skipped(no-key)' && r.excerpt, 'ADD-1 no key → firecrawl:skipped(no-key)');
  }
  // key present + chain fails → firecrawl: ran, recorded in steps
  {
    const { doFetch } = scripted({ 'https://ex.com/a': { status: 403, text: '', finalUrl: 'x', contentType: 'text/html' } });
    const r = await resolveArticleText({ url: 'https://ex.com/a', doFetch, firecrawlOn: true, fcScrape: async () => ({ text: 'f'.repeat(1200) }) });
    ok(r.firecrawl === 'ran' && r.via === 'firecrawl' && r.steps.some(s => s.step === 'firecrawl'), 'ADD-1 key present → firecrawl:ran + step recorded');
  }
  // deadline already passed → firecrawl skipped(deadline), not called
  {
    let fcCalled = false;
    const { doFetch } = scripted({ 'https://ex.com/a': { status: 403, text: '', finalUrl: 'x', contentType: 'text/html' } });
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText: 'ex', doFetch, firecrawlOn: true, deadline: Date.now() + 1000, fcScrape: async () => { fcCalled = true; return { text: 'x'.repeat(1200) }; } });
    ok(r.firecrawl === 'skipped(deadline)' && !fcCalled, 'ADD-1 near-deadline → firecrawl:skipped(deadline), not called');
  }
  // cap raised to 16000
  ok(MAX_CHARS === 16000, 'ADD-1.4 text cap raised to 16000');

  // ── ADD-6: Firecrawl non-200 is reported as itself, not swallowed into too-short ──
  // 402 insufficient-credits → step shows 402(insufficient-credits); final reason stays the direct
  // failure (bot-blocked), never too-short.
  {
    const { doFetch } = scripted({ 'https://ex.com/a': { status: 403, text: '', finalUrl: 'x', contentType: 'text/html' } });
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText: 'ex', doFetch, firecrawlOn: true, fcScrape: async () => ({ ok: false, status: 402, errCode: 'insufficient-credits', markdown: '', mdLen: 0, bytes: 120, ms: 40 }) });
    const fc = r.steps.find(s => s.step === 'firecrawl');
    ok(fc && fc.status === 402 && fc.reason === '402' && fc.detail === 'insufficient-credits', 'ADD-6 firecrawl 402 → 402(insufficient-credits), not too-short');
    ok(r.reason === 'bot-blocked' && r.firecrawl === 'ran', 'ADD-6 final reason stays bot-blocked after FC fails');
  }
  // firecrawl 200 with < 600 clean chars → the ONLY valid too-short case
  {
    const { doFetch } = scripted({ 'https://ex.com/a': { status: 404, text: '', finalUrl: 'x', contentType: 'text/html' } });
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText: 'ex', doFetch, firecrawlOn: true, fcScrape: async () => ({ ok: true, status: 200, errCode: '', markdown: 'short', mdLen: 5, bytes: 200, ms: 800 }) });
    const fc = r.steps.find(s => s.step === 'firecrawl');
    ok(fc && fc.status === 200 && fc.reason === 'too-short', 'ADD-6 firecrawl 200 + <600 chars → too-short');
  }
  // 401 unauthorized surfaces too
  {
    const { doFetch } = scripted({ 'https://ex.com/a': { status: 429, text: '', finalUrl: 'x', contentType: 'text/html' } });
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText: 'ex', doFetch, firecrawlOn: true, fcScrape: async () => ({ ok: false, status: 401, errCode: 'unauthorized', markdown: '', mdLen: 0, bytes: 90, ms: 30 }) });
    const fc = r.steps.find(s => s.step === 'firecrawl');
    ok(fc && fc.reason === '401' && fc.detail === 'unauthorized', 'ADD-6 firecrawl 401 → 401(unauthorized)');
  }
  // ADD-6.4: AMP variant with the SAME byte length as direct → same-as-direct (not a distinct step)
  {
    const thin = '<html><body><article><p>' + 'x'.repeat(50) + '</p></article></body></html>';
    const amp = ampVariants('https://ex.com/a')[0];
    const map = { 'https://ex.com/a': { status: 200, text: thin, finalUrl: 'x', contentType: 'text/html' } };
    map[amp] = { status: 200, text: thin, finalUrl: amp, contentType: 'text/html' };
    const { doFetch } = scripted(map);
    const r = await resolveArticleText({ url: 'https://ex.com/a', rssText: 'ex', doFetch });
    const ampStep = r.steps.find(s => s.step === 'amp');
    ok(ampStep && ampStep.reason === 'same-as-direct', 'ADD-6.4 amp identical bytes → same-as-direct');
  }
})();

// ADD-1.5 title/dek cleanup
ok(cleanTitle('Sir Michael Caine, actor, dead at 92 - The Guardian') === 'Sir Michael Caine, actor, dead at 92', 'ADD-1.5 strips " - Publisher"');
ok(cleanTitle('CNBC story | CNBC') === 'CNBC story', 'ADD-1.5 strips " | Publisher"');
ok(cleanTitle('A real-hyphenated-headline stays') === 'A real-hyphenated-headline stays', 'ADD-1.5 keeps a hyphenated headline');
ok(dekIsRedundant('Same headline here', 'Same headline here') && !dekIsRedundant('A headline', 'A different, longer standfirst with facts'), 'ADD-1.5 dekIsRedundant');

console.log(`\nARTICLE-TEXT — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
