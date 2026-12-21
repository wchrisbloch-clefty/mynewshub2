// R27 — EIA 403s Vercel production (valid feed, 200 from elsewhere). HYPOTHESIS fix: an honest,
// descriptive User-Agent + RSS-first Accept for eia.gov; no browser spoof there; fallback unchanged.
// Every other host keeps exactly the headers it had. Live result NEEDS-BOOTH (fallbackUsed:false).
import { feedHeaders, feedHost, EIA_UA } from '../../lib/feed-hosts.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const BASE = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122', Accept: 'application/rss+xml, */*', 'Accept-Language': 'en-US,en;q=0.9' };
const eia = feedHeaders('https://www.eia.gov/rss/todayinenergy.xml', BASE);
console.log('  host:', feedHost('https://www.eia.gov/rss/todayinenergy.xml'));
ok(eia['User-Agent'] === EIA_UA && /^MyNewsHub\/1\.0 \(personal news reader\)$/.test(EIA_UA) && !/Mozilla|Chrome/.test(eia['User-Agent']), 'EIA: honest descriptive UA, no browser spoof');
ok(eia.Accept === 'application/rss+xml, application/xml;q=0.9, */*;q=0.8', 'EIA: RSS-first Accept');
ok(eia['Accept-Language'] === BASE['Accept-Language'], 'EIA: other base headers kept');
for (const u of ['https://www.cnbc.com/id/19836768/device/rss/rss.html', 'https://www.utilitydive.com/feeds/news/', 'https://news.google.com/rss/search?q=x']) ok(JSON.stringify(feedHeaders(u, BASE)) === JSON.stringify(BASE), `unchanged headers: ${feedHost(u)}`);
ok(feedHeaders('https://www.theguardian.com/x/rss', BASE).Referer === 'https://www.theguardian.com/', 'existing per-host overrides unchanged');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
