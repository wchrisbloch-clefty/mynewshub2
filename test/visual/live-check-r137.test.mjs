// R137 — the bypass secret reaches mynewshub2.vercel.app and nobody else. MOCKED: every host name leads to one local server
// that writes down which host was asked and with which headers. Nothing leaves this machine; the secret here is made up.
//   node test/visual/live-check-r137.test.mjs
import https from 'node:https'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { run, HOST, LEFT } from '../live/check-home.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + m); };
const FAKE = 'made-up-value-for-this-test-0001', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r137-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=stub', '-keyout', `${dir}/k.pem`, '-out', `${dir}/c.pem`], { stdio: 'ignore' });
const OTHERS = ['site.api.espn.com', 'api.open-meteo.com', 'pictures.example', 'evil-mynewshub2.vercel.app', 'mynewshub2.vercel.app.example'], seen = []; let mode = 'open';
const strip = (cat, k) => `<div class="toh-strip">${[1, 2, 3].map(i => `<p class="toh-title">${cat} story ${i}</p><span data-outlets="${k}">${k} Confirmed</span>`).join('')}</div>`;
const page = `<!doctype html><title>stub</title><button>AI & Tech</button><button>Business</button><button>Briefing</button><main>${strip('Home', 3)}</main>
<img src="https://pictures.example/a.png"><img src="/api/img?to=pictures.example"><script>window.__dbg={scrollJumps:0};
${OTHERS.map(h => `fetch('https://${h}/x').catch(()=>{});`).join('')}fetch('/api/feed').catch(()=>{});fetch('/api/away').catch(()=>{});
document.querySelectorAll('button').forEach(b=>b.onclick=()=>{document.querySelector('main').innerHTML=b.textContent==='Briefing'?'<div class="tb"><div class="briefing-quick-cat">'+[1,2,3,4,5,6].map(i=>'<li><a>Brief '+i+'</a></li>').join('')+'</div></div>':${JSON.stringify(strip('NAME', 2))}.replaceAll('NAME',b.textContent)})</script>`;
const server = https.createServer({ key: fs.readFileSync(`${dir}/k.pem`), cert: fs.readFileSync(`${dir}/c.pem`) }, (q, s) => {
  seen.push({ host: q.headers.host, url: q.url, all: JSON.stringify([q.url, q.rawHeaders]), got: q.headers['x-vercel-protection-bypass'], cookie: q.headers['x-vercel-set-bypass-cookie'] });
  const h = { 'access-control-allow-origin': '*' };
  if (q.url.startsWith('/api/img')) { s.writeHead(302, { ...h, location: 'https://pictures.example/moved.png' }); return s.end(); }
  if (q.url.startsWith('/api/away')) { s.writeHead(302, { ...h, location: 'https://site.api.espn.com/moved' }); return s.end(); }
  if (q.url.startsWith('/?')) { if (mode === 'checkpoint') { s.writeHead(429, { 'content-type': 'text/html', 'x-vercel-mitigated': 'challenge' }); return s.end('<title>Vercel Security Checkpoint</title>'); }
    s.writeHead(200, { 'content-type': 'text/html' }); return s.end(page); }
  s.writeHead(200, h); s.end('{}');
}); await new Promise(z => server.listen(0, '127.0.0.1', z));
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/proxy/i.test(k))); // straight to the local server
const b = await chromium.launch({ env, args: [`--host-resolver-rules=MAP * 127.0.0.1:${server.address().port}`, '--no-proxy-server'] });
const go = async (env, n, settle = 500) => { const out = []; seen.length = 0; const r = await run({ env, n, say: s => out.push(s), browser: b, settle, gap: 20, context: { ignoreHTTPSErrors: true } }); return { r, out: out.join('\n') }; };
const V = { VERCEL_AUTOMATION_BYPASS_SECRET: FAKE };
{ const { r, out } = await go({}, 2); ok(r.left && out === LEFT && !seen.length, `no variable: "${out}", ${seen.length} requests`); }
{ const { r, out } = await go(V, 2), ours = seen.filter(x => x.host === HOST), rest = seen.filter(x => x.host !== HOST);
  ok(ours.length >= 8 && ours.every(x => x.got === FAKE && x.cookie === 'true'), `${HOST} gets it on every request (${ours.length})`);
  ok(OTHERS.every(h => rest.some(x => x.host === h)), `the page did call the ${OTHERS.length} other hosts (${rest.length} requests)`);
  ok(rest.some(x => /moved.png/.test(x.url)) && rest.some(x => x.url === '/moved'), 'and was sent on from our host to two of them');
  ok(!rest.some(x => x.all.includes(FAKE) || /x-vercel/i.test(x.all)), 'none of them gets it, in a header, a cookie or the address');
  ok(!seen.some(x => x.url.includes(FAKE)), 'it is in no address'); ok(!out.includes(FAKE), 'it is not printed');
  ok(!r.left && r.loads === 4 && (out.match(/^(first|return) visit \d: movement 0\.\d{4}, content jumps 0, first headline \d+ ms$/gm) || []).length === 4, `two first and two return visits (${r.loads} loads)`);
  ok(/^Home: Home story 1 \[outlets 3\] \| Home story 2 .*3/m.test(out) && /^AI & Tech: AI & Tech story 1/m.test(out) && /^Business: Business story 1/m.test(out) && /^Briefing: Brief 1 \| Brief 2 \| Brief 3 \| Brief 4 \| Brief 5$/m.test(out), 'the top three of three pages and the Briefing\'s five'); console.log(out.replace(/^/gm, '    ')); }
{ mode = 'checkpoint'; const { r, out } = await go(V, 2); ok(r.left && out === LEFT && r.loads === 1, `the checkpoint appears: "${out}" after ${r.loads} load, no second try`); mode = 'open'; }
{ const { r } = await go(V, 50, 20); ok(r.loads === 20, `asked for 50 and 50: ${r.loads} loads`); }
{ const e = { ...process.env }; delete e.VERCEL_AUTOMATION_BYPASS_SECRET; const o = execFileSync('node', [new URL('../live/check-home.mjs', import.meta.url).pathname], { env: e }).toString().trim(); ok(o === LEFT, `run by hand without the variable: "${o}", ends with 0`); }
await b.close(); server.close(); fs.rmSync(dir, { recursive: true }); console.log(fail ? `FAIL (${fail})` : 'ALL PASS'); process.exit(fail ? 1 : 0);
