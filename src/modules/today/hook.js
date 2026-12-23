// R49 — `mobileHook` in the ?debug report. No-op unless the debug object exists.
const D = { todayRings: 0, ringLabels: [], stripHidden: 'retired-r12', cardsBuilt: 0, cardsViewed: 0, caughtUpShown: false, dividerShown: false, lastSeenSource: 'none', newPill: { shown: false, count: 0 }, voicesCardIncluded: false };
export function hook(p) { const W = typeof window !== 'undefined' && window.__dbg; if (W) W.mobileHook = { ...D, ...W.mobileHook, ...p }; }
