// R133 — Techmeme shows who reported it. The three titles are the ones the booth saw on Dec 25 (their ends; build ed457f8
// showed "Techmeme" for all). Fails on ed457f8. Node only.
import { parseFeed } from '../../api/feed.js';
import { outletOf, bracketOutlet, noBracket } from '../../lib/titles.js';
import { foldTechmeme, sameArticle } from '../../src/modules/top-stories/oneArticle.js';
import { outletFamily } from '../../src/modules/ranking/family.js';
import { named } from '../../src/modules/top-stories/entries.js';
import { wideFirst } from '../../src/modules/top-stories/across.js'; // R136: moved, and an older one-outlet story no longer stands between
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + m); };
const F = { name: 'Techmeme', url: 'https://www.techmeme.com/feed.xml' }, of = t => outletOf({ title: t }, F, 'Techmeme');
for (const [end, want] of [['(Wall Street Journal)', 'Wall Street Journal'], ['(Joshua McElwee/Reuters)', 'Reuters'], ['(Lawrence Abrams/BleepingComputer)', 'BleepingComputer'], ['(Steven Troughton-Smith/High Caffeine ...)', 'High Caffeine'], ['(CNBC)', 'CNBC'], ['(404 Media)', '404 Media'], ['(FT)', 'FT'], ["(Lara O'Reilly/Business Insider)", 'Business Insider']])
  ok(of(`Kelland chipmaker cuts prices ${end}`) === want && noBracket(`Kelland chipmaker cuts prices ${end}`) === 'Kelland chipmaker cuts prices', `${end} → ${of(`Kelland chipmaker cuts prices ${end}`)}`);
for (const end of ['(Update)', '(2026)', '(DUK)', '(Video)', '(and why it matters)', '(Updated 3 p.m.)']) ok(bracketOutlet(`Kelland chipmaker cuts prices ${end}`) === '' && of(`Kelland chipmaker cuts prices ${end}`) === 'Techmeme', `${end} is left alone`);
ok(of('Kelland chipmaker cuts prices') === 'Techmeme' && outletOf({ title: 'Kelland cuts prices (Reuters)' }, { url: 'https://ex.com/feed' }, 'Ex') === 'Ex', 'no bracket → Techmeme; another feed is not touched');
// the feed as Techmeme writes it
const xml = (title, by, art, say) => `<item><title>${title}</title><link>https://www.techmeme.com/261225/p16#a261225p16</link><description><![CDATA[<A HREF="${art}"><IMG VSPACE="4" SRC="http://www.techmeme.com/261225/i16.jpg"></A>\n<P><A HREF="https://www.techmeme.com/261225/p16#a261225p16" TITLE="Techmeme permalink"><IMG WIDTH=11 HEIGHT=12 SRC="http://www.techmeme.com/img/pml.png"></A> ${by}:<BR>\n<SPAN STYLE="font-size:1.3em;"><B><A HREF="${art}">${title.replace(/ \([^)]*\)$/, '')}</A></B></SPAN>&nbsp; &mdash;&nbsp; ${say}</P>\n]]></description><pubDate>Fri, 25 Dec 2026 20:05:00 -0500</pubDate></item>`;
const HACK = 'Investigation: hackers behind North Korea\'s FaceStealer scheme, tied by the FBI to $400M+ in crypto theft, used US AI tools to write malware and lure targets', WSJ = 'https://www.wsj.com/tech/cybersecurity/north-koreas-hackers-used-american-ai-to-steal-faces-files-and-crypto-64824c5b';
const got = parseFeed(`<rss><channel>${xml(`${HACK} (Wall Street Journal)`, '<A HREF="https://www.wsj.com/">Wall Street Journal</A>', `${WSJ}?st=6SzTEH&reflink=x`, "A trove of the operatives' own data show them using chatbots")}${xml('Old IDEs are over (Steven Troughton-Smith/High Caffeine ...)', 'Steven Troughton-Smith / <A HREF="https://www.highcaffeinecontent.com/">High Caffeine Content</A>', 'https://www.highcaffeinecontent.com/blog/End', 'Over the holiday season')}</channel></rss>`);
ok(got[0].title === HACK && got[0].outlet === 'Wall Street Journal' && got[0].link.startsWith(WSJ) && got[0].desc === "A trove of the operatives' own data show them using chatbots", `the server reads the outlet, the article's own address and first sentence ("${got[0].desc}")`);
ok(got[1].outlet === 'High Caffeine Content' && got[1].title === 'Old IDEs are over', 'a name Techmeme cut short is whole');
ok(parseFeed('<rss><channel><item><title>Plain (Bloomberg)</title><link>https://www.techmeme.com/x</link><description>Plain words</description></item></channel></rss>')[0].title === 'Plain (Bloomberg)', 'an entry written another way is read as before (the page then reads the bracket)');
// one story, one entry
const T = { ...got[0], source: 'Wall Street Journal', _feedName: 'Techmeme' }, own = l => ({ title: "North Korea's Hackers Used American AI to Steal Faces, Files and Crypto", source: 'WSJ', link: l, _feedName: 'WSJ' });
for (const [w, l] of [['by its address', `${WSJ}?mod=rss_technology`], ['through Google News', 'https://news.google.com/rss/articles/abc']]) ok(foldTechmeme([T, own(l)]).map(a => a.source).join() === 'WSJ', `the hackers story is one entry, the WSJ's own (${w})`);
ok(foldTechmeme([T, { ...own('https://ex.com/1'), source: 'Reuters' }]).length === 2 && foldTechmeme([T, { ...own('https://news.google.com/2'), title: 'North Korea fires missiles into the sea' }]).length === 2, 'another outlet, or another WSJ story, is not folded away');
ok(!sameArticle({ link: 'https://www.ft.com/content/9b2d18ba-b173-4bb6-9609-c71bb02b536b' }, { title: 'Banks battle AI attacks', link: 'https://news.google.com/3' }), 'an address without words proves nothing');
ok(outletFamily('Techmeme', 'Kelland chipmaker cuts prices') === null && named({ title: 'a', source: 'Techmeme' }, [{ title: 'b', source: 'Reuters' }]).source === 'Reuters', 'Techmeme never counts as an outlet, and another member leads');
// order on AI & Tech
const now = Date.now(), R = (title, outlets, h) => ({ title, _impParts: { outlets }, pubDate: new Date(now - h * 36e5).toISOString() });
ok(wideFirst([R('one', 1, 2), R('old', 1, 14), R('two', 2, 9), R('three', 4, 11)], now).map(x => x.title).join() === 'two,three,one,old', 'two outlets under 12 h before every one-outlet story, in the order they came');
console.log(fail ? `\nFAIL (${fail})` : '\nTECHMEME R133: ALL PASS'); process.exit(fail ? 1 : 0);
