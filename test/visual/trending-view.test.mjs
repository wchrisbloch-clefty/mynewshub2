// AL2 — Trending surface view logic: status, heating-up fallback, cache age, copy.
import { trendingStatus, heatingUp, cacheAgeMin, TRENDING_COPY } from '../../src/modules/trending-v2/view.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

// status
ok(trendingStatus(null) === 'loading', 'no signals yet → loading');
ok(trendingStatus({}) === 'loading', 'empty signals → loading');
ok(trendingStatus({ googleTrends:{ok:true,count:20,ms:120}, wikipedia:{ok:true,count:40,ms:90}, hn:{ok:true,count:30,ms:70} }) === 'ok', 'all ok → ok');
ok(trendingStatus({ googleTrends:{ok:false,count:0,ms:5000}, wikipedia:{ok:true,count:40,ms:90}, hn:{ok:false,count:0,ms:5000} }) === 'ok', 'one ok → ok');
ok(trendingStatus({ googleTrends:{ok:false,count:0,ms:5000}, wikipedia:{ok:false,count:0,ms:5000}, hn:{ok:false,count:0,ms:5000} }) === 'error', 'all failed → error');
ok(trendingStatus({ googleTrends:{ok:true,count:0,ms:120} }) === 'error', 'ok but zero items → error (no usable signal)');

// heating-up: own clusters, ≥2 outlets, ranked, capped.
const clusters = [
  { key:'a', title:'Big story', outlets:5 },
  { key:'b', title:'Mid story', outlets:3 },
  { key:'c', title:'Singleton', outlets:1 },
  { key:'d', title:'', outlets:9 },
];
const h = heatingUp(clusters);
ok(h.length === 2, 'drops <2-outlet and title-less clusters');
ok(h[0].term === 'Big story' && h[1].term === 'Mid story', 'ranked by outlet count');
ok(h[0].tier === 'heating' && h[0].why === '5 outlets', 'heating tier + why');
ok(heatingUp([]).length === 0, 'no clusters → empty (no crash)');
ok(heatingUp(null).length === 0, 'null clusters → empty');
ok(heatingUp(Array.from({length:20},(_,i)=>({key:i,title:'t'+i,outlets:5}))).length === 8, 'capped at 8');

// cache age
ok(cacheAgeMin(null) === null, 'no timestamp → null');
ok(cacheAgeMin(Date.now() - 5*60000, Date.now()) === 5, '5 min old → 5');
ok(cacheAgeMin(Date.now() + 99999, Date.now()) === 0, 'future clamps to 0');

// copy present
ok(/reach trend sources/i.test(TRENDING_COPY.errorRetry), 'error copy present');
ok(!!TRENDING_COPY.pageEmpty && !TRENDING_COPY.beyondEmpty && !TRENDING_COPY.inEmpty, 'R100: one honest empty line for the page, none per lane');

console.log(`\nTRENDING-VIEW — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
