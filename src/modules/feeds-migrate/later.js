import { migrateFeedsR26 } from './r26.js';
import { migrateFeedsR127 } from './r127.js';
export function laterMoves(saved, defaults) { const a = migrateFeedsR26(saved, defaults), b = migrateFeedsR127(a.feeds, defaults); return { feeds: b.feeds, changed: a.changed || b.changed }; }
