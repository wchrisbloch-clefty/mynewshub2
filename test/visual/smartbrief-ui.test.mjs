// AO5 + AP1 — SmartBrief UI: the "From your inbox" card renders populated headlines on Energy
// ONLY when this device has the owner token (AP1). With no token it makes NO /api/discover call
// and shows nothing. Never fabricates data.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0;
const browser = await chromium.launch();

async function energy(newslettersResponse, { ownerToken = 'test-owner-token' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 1000 }, deviceScaleFactor: 1 });
  await installRealFixtures(ctx);
  // AP1: seed (or clear) the device owner token before any app code runs
  await ctx.addInitScript((tok) => { try { if (tok) localStorage.setItem('mnh_owner_token', tok); else localStorage.removeItem('mnh_owner_token'); } catch {} }, ownerToken);
  const p = await ctx.newPage();
  let newslettersCalls = 0, sentOwnerHeader = null;
  // override the discover stub for mode=newsletters (registered after realfix → wins)
  await p.route('**/api/discover**', async (r) => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch {}
    if (body.mode === 'newsletters') { newslettersCalls++; sentOwnerHeader = r.request().headers()['x-newshub-owner'] || null; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(newslettersResponse) }); }
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) });
  });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('bloom')).catch(() => {});
  await p.waitForTimeout(2200);
  const r = await p.evaluate(() => ({
    card: document.querySelectorAll('.sb-card').length,
    items: document.querySelectorAll('.sb-item .sb-link').length,
    empty: document.querySelectorAll('.sb-empty').length,
    firstTitle: document.querySelector('.sb-title')?.textContent || null,
    hasEmptyImg: document.querySelectorAll('.sb-card img').length,
  }));
  await ctx.close();
  return { ...r, newslettersCalls, sentOwnerHeader };
}

// populated + owner token → card with headlines, no images, and the owner header was sent
const populated = { newsletters: [{ publisher: 'API SmartBrief', subject: 'Energy — Dec 8', received_at: new Date().toISOString(), items: [
  { headline: 'LNG exports hit a record as the ship channel clears', url: 'https://ex.com/n/1', blurb: 'b', section: 'Energy' },
  { headline: 'ERCOT forecasts a tight grid this week', url: 'https://ex.com/n/2', blurb: 'c', section: 'Grid' },
] }] };
let r = await energy(populated);
if (r.card >= 1 && r.items === 2 && /LNG exports/.test(r.firstTitle || '') && r.hasEmptyImg === 0 && r.newslettersCalls === 1 && r.sentOwnerHeader === 'test-owner-token') console.log('PASS populated+token: card with 2 linked headlines, no images, owner header sent');
else { fail++; console.log('FAIL populated+token:', JSON.stringify(r)); }

// AP1: NO owner token on this device → NO call is ever made, and no card renders (even if the
// server would have returned data). This is the client half of the owner gate.
r = await energy(populated, { ownerToken: '' });
if (r.newslettersCalls === 0 && r.card === 0) console.log('PASS no-token: zero /api/discover newsletters calls, no card');
else { fail++; console.log('FAIL no-token:', JSON.stringify(r)); }

// empty + non-owner (sandbox is not signed in) → NO card (never fakes data, no empty state for others)
r = await energy({ newsletters: [] });
if (r.card === 0 && r.empty === 0) console.log('PASS empty+non-owner: no card rendered (no fake data)');
else { fail++; console.log('FAIL empty+non-owner:', JSON.stringify(r)); }

console.log(`\nSMARTBRIEF-UI — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
await browser.close();
process.exit(fail ? 1 : 0);
