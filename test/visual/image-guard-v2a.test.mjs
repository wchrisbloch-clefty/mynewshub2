// V2.1a (AU): a content-image slot rejects logo/sprite/placeholder/avatar/icon URLs (path-token
// bounded so "iconic"/"logout" don't false-match). The render-time width<400 / aspect-outside-1.2–2.4
// guard lives in SourceImage.onLoad (covered by the browser suites). Pure checks here.
import { hasUsableImage, isLogoLikeUrl } from '../../src/modules/source-image/detect.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

ok(isLogoLikeUrl('https://x.com/assets/logo.png'), 'logo.png → logo-like');
ok(isLogoLikeUrl('https://x.com/team-logo-dark.svg'), 'team-logo-dark → logo-like');
ok(isLogoLikeUrl('https://x.com/avatars/u123.jpg'), 'avatars/ path → logo-like');
ok(isLogoLikeUrl('https://x.com/icon.png'), 'icon.png → logo-like');
ok(isLogoLikeUrl('https://cdn.x.com/sprite_sheet.png'), 'sprite_sheet → logo-like');
ok(!isLogoLikeUrl('https://x.com/iconic-moment-480.jpg'), 'iconic (no token boundary) → NOT logo-like');
ok(!isLogoLikeUrl('https://x.com/logout-story-wide.jpg'), 'logout → NOT logo-like');
ok(!isLogoLikeUrl('https://cdn.x.com/2026/12/story-photo-800x450.jpg'), 'real photo → NOT logo-like');

ok(!hasUsableImage('https://x.com/company-logo.png'), 'hasUsableImage=false for a logo URL');
ok(hasUsableImage('https://cdn.x.com/2026/photo-800x450.jpg'), 'hasUsableImage=true for a real photo');

console.log(`\nIMAGE-GUARD-V2A — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
