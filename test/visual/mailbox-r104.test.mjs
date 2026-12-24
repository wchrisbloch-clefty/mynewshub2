// R104 — Mailbox Money, the rules (no browser)
import assert from 'node:assert';
import { LANES, MAILBOX_FEEDS, mailRows, claimToCheck, isMailbox, WINDOW_DAYS } from '../../src/modules/mailbox/feeds.js';
import { SEED_VOICES } from '../../src/modules/voices/seeds.js';
import { CURATED } from '../../src/modules/interests/onboarding.js';
import fs from 'node:fs';
const now = Date.now(), ago = d => new Date(now - d * 864e5).toISOString();
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok', name); };
ok('claim chip', () => {
  for (const t of ['10 Ultra High Dividend REITs With Yields Up To 23.6%', 'This stock yields 10%', 'How I make $5,000 a month', 'Make $10k/month from home', '$200 per day blogging', 'Get rich slowly', 'Guaranteed income']) assert(claimToCheck(t), t);
  for (const t of ['My Favorite Investment Writing of 2026', 'A 4.5% yield you can live with', 'Stocks fell 12% this month', 'He sold a $5 million business', 'Why 90% of founders quit']) assert(!claimToCheck(t), t);
});
const by = {}; MAILBOX_FEEDS.forEach((f, i) => { by[f.url] = Array.from({ length: 12 }, (_, k) => ({ title: `${f.name} ${k}`, link: `https://ex.com/${i}/${k}`, pubDate: ago(k * (i ? 2 : 0.1) + 0.1) })); });
by[MAILBOX_FEEDS[0].url].push({ title: 'old', link: 'https://ex.com/old', pubDate: ago(WINDOW_DAYS + 1) }, { title: 'dup', link: 'https://ex.com/0/1?utm=1', pubDate: ago(1) }, { title: 'no date', link: 'https://ex.com/nd' });
ok('eight feeds, five filters, each filter has rows', () => { assert.equal(MAILBOX_FEEDS.length, 8); assert.equal(LANES.length, 5); for (const [l] of LANES) assert(mailRows(by, l, now).rows.length > 0, l); });
ok('never more than 3 in a row, nothing lost, window and duplicates', () => {
  for (const [l] of LANES) { const { rows, rest } = mailRows(by, l, now), src = new Set(rows.map(r => r.source)); if (src.size > 1) for (let i = 3; i < rows.length; i++) assert(new Set(rows.slice(i - 3, i + 1).map(r => r.source)).size > 1, `${l} ${i}`);
    const every = [...rows, ...rest], want = MAILBOX_FEEDS.filter(f => l === 'all' || f.lanes.includes(l)).length * 12; assert.equal(every.length, want, l); assert(!every.some(r => ['old', 'dup', 'no date'].includes(r.title))); }
});
ok('newest first when sources take turns', () => { const b = { [MAILBOX_FEEDS[1].url]: [{ title: 'a', link: 'https://a/1', pubDate: ago(3) }], [MAILBOX_FEEDS[2].url]: [{ title: 'b', link: 'https://b/1', pubDate: ago(1) }], [MAILBOX_FEEDS[3].url]: [{ title: 'c', link: 'https://c/1', pubDate: ago(2) }] }; assert.deepEqual(mailRows(b, 'all', now).rows.map(r => r.title), ['b', 'c', 'a']); });
ok('YouTube links are told apart by their id', () => { const u = MAILBOX_FEEDS[7].url; assert.equal(mailRows({ [u]: [1, 2].map(i => ({ title: 't' + i, link: 'https://www.youtube.com/watch?v=x' + i, pubDate: ago(i) })) }, 'buying', now).rows.length, 2); });
ok('labels travel with the row', () => { const r = mailRows(by, 'mindset', now).rows[0]; assert.equal(r.label, 'Opinion. Sells courses'); assert(r.mailbox && isMailbox(r) && isMailbox({ source: 'Sure Dividend' }) && !isMailbox({ source: 'BiggerPockets' })); });
ok('no mailbox address is in the app feed list', () => { const app = fs.readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8'); for (const f of MAILBOX_FEEDS) assert(!app.includes(f.url), f.name); });
ok('voices suggested, never added; topics offered', () => { for (const v of ['Codie Sanchez', 'Acquiring Minds']) assert.equal(SEED_VOICES.find(s => s.name === v).status, 'seed'); assert.equal(CURATED.filter(c => c.group === 'Mailbox money' && c.cb).length, 12); });
console.log(`mailbox-r104: ${n} passed`);
