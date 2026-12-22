// R47 — Listen queue state machine (pure). States: idle | playing | paused | ended.
// Queue holds up to QUEUE_MAX tracks; a track = { id, title, kind, chunks:[...] , source }.
export const QUEUE_MAX = 20;
export const SPEEDS = [0.8, 1.0, 1.25, 1.5];
export const initialQueue = () => ({ state: 'idle', queue: [], index: 0, sentence: 0, interruptions: 0, lastError: null, skipped: 0 });

export function queueReducer(s, a) {
  switch (a.type) {
    case 'load': // replace queue and start playing (a "Listen to this page" tap)
      return { ...s, queue: (a.tracks || []).slice(0, QUEUE_MAX), index: 0, sentence: 0, state: (a.tracks || []).length ? 'playing' : 'idle', lastError: null };
    case 'add': { // Add to queue (end)
      if (s.queue.length >= QUEUE_MAX) return s;
      const queue = [...s.queue, a.track];
      return { ...s, queue, state: s.state === 'idle' || s.state === 'ended' ? 'playing' : s.state, index: s.state === 'ended' ? queue.length - 1 : s.index, sentence: s.state === 'ended' ? 0 : s.sentence };
    }
    case 'playNext': { // insert right after the current track
      if (s.queue.length >= QUEUE_MAX) return s;
      if (!s.queue.length || s.state === 'idle' || s.state === 'ended') return queueReducer(s, { type: 'load', tracks: [a.track] });
      const queue = [...s.queue.slice(0, s.index + 1), a.track, ...s.queue.slice(s.index + 1)];
      return { ...s, queue };
    }
    case 'play': return s.queue.length ? { ...s, state: 'playing', index: s.state === 'ended' ? 0 : s.index, sentence: s.state === 'ended' ? 0 : s.sentence } : s;
    case 'pause': return s.state === 'playing' ? { ...s, state: 'paused' } : s;
    case 'interrupt': return { ...s, state: s.state === 'playing' ? 'paused' : s.state, interruptions: s.interruptions + 1 };
    case 'sentence': return { ...s, sentence: a.sentence };
    case 'trackEnd':
    case 'next': {
      if (s.index + 1 >= s.queue.length) return { ...s, state: a.type === 'next' && s.state !== 'playing' ? s.state : 'ended', sentence: 0, index: a.type === 'next' ? s.index : s.index };
      return { ...s, index: s.index + 1, sentence: 0, state: s.state === 'paused' ? 'paused' : 'playing' };
    }
    case 'prev': return { ...s, index: Math.max(0, s.index - 1), sentence: 0 };
    case 'error': { // a failed track is skipped, never a dead player
      const n = { ...s, lastError: a.error || 'error', skipped: s.skipped + 1 };
      if (s.index + 1 >= s.queue.length) return { ...n, state: 'ended', sentence: 0 };
      return { ...n, index: s.index + 1, sentence: 0, state: 'playing' };
    }
    case 'close': return { ...initialQueue(), interruptions: s.interruptions };
    default: return s;
  }
}
