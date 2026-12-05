// AJ4-B: newsletter parser. SYNTHETIC fixture only (never a real email). Proves: tracking pixels are
// dropped, click-tracking links unwrap to the real URL when plain, utm_ params are stripped, sections
// are attached, blurbs are capped at 240, chrome (unsubscribe/view-in-browser) is skipped, dedupe hash
// is stable, and NO full body is stored.
import { parseNewsletter, unwrapTracking, cleanUrl, rawHash, MAX_BLURB, senderAllowed, MAX_ITEMS } from '../../lib/newsletters.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

// ---- unwrapTracking ----
ok(unwrapTracking('https://r.smartbrief.com/resp/abc?url=https%3A%2F%2Fwww.reuters.com%2Fenergy%2Flng-deal') === 'https://www.reuters.com/energy/lng-deal', 'SmartBrief resp?url= unwrapped');
ok(unwrapTracking('https://click.example.com/ls/click?upn=xyz&l=https%3A%2F%2Fapnews.com%2Farticle%2Fpipeline') === 'https://apnews.com/article/pipeline', 'click tracker &l= unwrapped');
ok(unwrapTracking('https://r.smartbrief.com/resp/OPAQUEONLY') === 'https://r.smartbrief.com/resp/OPAQUEONLY', 'opaque tracker kept (cannot resolve offline)');
ok(unwrapTracking('https://www.eia.gov/todayinenergy?utm_source=smartbrief&utm_medium=email') === 'https://www.eia.gov/todayinenergy', 'plain url: utm_ stripped');
ok(cleanUrl('https://x.com/a?utm_campaign=z&id=5#frag') === 'https://x.com/a?id=5', 'cleanUrl keeps real params, drops utm_ + hash');

// ---- parse a synthetic API-SmartBrief-shaped email ----
const FIXTURE = `
<html><body>
<img src="https://r.smartbrief.com/o.gif?e=open" width="1" height="1" alt="">
<h2>Top Story</h2>
<a href="https://r.smartbrief.com/resp/aaa?url=https%3A%2F%2Fwww.reuters.com%2Fbusiness%2Fenergy%2Flng-export-approved%2F&utm_source=sb">US approves major LNG export expansion on the Gulf Coast</a>
<p>The Department of Energy signed off on a new Gulf Coast terminal, the latest in a string of approvals that could reshape natural-gas export flows for the rest of the decade and beyond and into many future years ahead indeed truly.</p>
<h2>Refining &amp; Pipelines</h2>
<a href="https://r.smartbrief.com/resp/bbb?url=https%3A%2F%2Fapnews.com%2Farticle%2Fhouston-refinery-restart">Houston-area refinery restarts after extended turnaround</a>
<p>Operations resumed this week.</p>
<a href="https://r.smartbrief.com/resp/ccc">Read more from API</a>
<h2>&nbsp;</h2>
<a href="https://smartbrief.com/unsubscribe">Unsubscribe</a>
<a href="https://smartbrief.com/account">Manage your subscription</a>
<a href="https://smartbrief.com/view">View in browser</a>
</body></html>`;
const rec = parseNewsletter(FIXTURE, { publisher: 'API SmartBrief', subject: 'Energy news for Dec 5', receivedAt: '2026-12-05T12:10:00Z' });

ok(rec.publisher === 'API SmartBrief' && rec.subject === 'Energy news for Dec 5', 'meta carried');
ok(rec.items.length === 2, `exactly 2 real stories (got ${rec.items.length}) — pixel, "Read more", and chrome excluded`);
ok(rec.items[0].url === 'https://www.reuters.com/business/energy/lng-export-approved/', 'item 1 url unwrapped + utm stripped');
ok(rec.items[0].section === 'Top Story', 'item 1 section');
ok(rec.items[1].section === 'Refining & Pipelines', 'item 2 section (entities decoded)');
ok(rec.items[0].blurb.length <= MAX_BLURB && rec.items[0].blurb.startsWith('The Department of Energy'), `blurb <=240 (len ${rec.items[0].blurb.length})`);
ok(!rec.items.some(i => /resp\/ccc/.test(i.url)), '"Read more" (headline too short) excluded');
ok(!rec.items.some(i => /unsubscribe|manage|view/i.test(i.headline.toLowerCase())), 'unsubscribe/manage/view-in-browser chrome excluded');

// no full body stored — only headline/url/blurb/section keys
const keys = new Set(rec.items.flatMap(i => Object.keys(i)));
ok([...keys].every(k => ['headline', 'url', 'blurb', 'section'].includes(k)), 'items store only headline/url/blurb/section (no full body)');
ok(!JSON.stringify(rec).includes('<img') && !JSON.stringify(rec).includes('o.gif'), 'tracking pixel never stored');

// dedupe hash: stable for same content, differs when a headline changes
ok(rec.raw_hash === parseNewsletter(FIXTURE, { publisher: 'API SmartBrief', subject: 'Energy news for Dec 5', receivedAt: 'later' }).raw_hash, 'raw_hash stable across receivedAt (dedupe identical email)');
ok(rawHash('a') !== rawHash('b'), 'hash differs for different content');

// R3(a): sender allow-list is domain-equality / true-subdomain, never substring.
ok(senderAllowed('API SmartBrief <news@smartbrief.com>', ['smartbrief.com']) === true, 'exact domain allowed');
ok(senderAllowed('x@mail.smartbrief.com', ['smartbrief.com']) === true, 'true subdomain allowed');
ok(senderAllowed('x@smartbrief.com.evil.net', ['smartbrief.com']) === false, 'smartbrief.com.evil.net BLOCKED (not substring)');
ok(senderAllowed('x@notsmartbrief.com', ['smartbrief.com']) === false, 'notsmartbrief.com blocked');
ok(senderAllowed('x@evil.com', ['smartbrief.com']) === false, 'unrelated domain blocked');
ok(senderAllowed('', ['smartbrief.com']) === false, 'empty sender blocked');
// R3(c): items capped at MAX_ITEMS.
{
  let html = ''; for (let i = 0; i < 60; i++) html += `<a href="https://ex.com/${i}">Story number ${i} with a long enough headline</a><p>blurb ${i}</p>`;
  const rec = parseNewsletter(html, { publisher: 'P' });
  ok(rec.items.length === MAX_ITEMS, `items capped at ${MAX_ITEMS} (got ${rec.items.length})`);
}

console.log(`\nNEWSLETTERS — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
