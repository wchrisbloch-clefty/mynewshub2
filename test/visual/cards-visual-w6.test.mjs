// W6 (AV): the image guard now treats a /fallbacks/ path or a *-fallback.png file as a generic
// non-photo (the Axios hermesv2 fallback chart), and the markets ticker shows the real symbol with a
// full-name title. Pure checks over the image-guard detector; the ticker is verified in the browser.
import { isLogoLikeUrl, hasUsableImage } from '../../src/modules/source-image/detect.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

// W6: the Axios fallback chart CB saw as a hero "thumbnail".
const axios = 'https://images.axios.com/hermesv2/XYZ/abc/fallbacks/axios-fallback.png';
ok(isLogoLikeUrl(axios), 'a /fallbacks/ … -fallback.png URL is logo-like (generic, not a photo)');
ok(hasUsableImage(axios) === false, 'hasUsableImage rejects the Axios fallback chart');
ok(isLogoLikeUrl('https://cdn.example.com/media/fallback/card.png'), 'a /fallback/ path segment is logo-like');

// Real photos still pass.
ok(hasUsableImage('https://images.example.com/2026/12/story-photo-1600x900.jpg') === true, 'a real story photo is still usable');
ok(isLogoLikeUrl('https://images.example.com/2026/12/story-photo.jpg') === false, 'a normal photo URL is not logo-like');

console.log(`\nCARDS-VISUAL-W6 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
