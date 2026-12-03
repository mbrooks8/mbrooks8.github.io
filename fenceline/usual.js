// "That was quicker than your usual." on a win (Michael, 2026-12-02, retention audit): when a solo time beats the player's own
// usual time for that kind of board by a clear step. The usual is the middle one of their earlier times on the same
// shape, size and difficulty, from History (nothing new is saved, no server). Feedback only: it pays nothing.

/** Earlier solves needed before there is a "usual". */
export const USUAL_MIN = 3;
/** A time counts as quicker at 90% of the usual or less. */
export const QUICKER = 0.9;
export const QUICKER_WORDS = 'That was quicker than your usual.';

/** A puzzle code without its seed: the kind of board ("F2-7x7E"). */
const kindOf = code => { const s = String(code || ''); const i = s.lastIndexOf('-'); return i > 0 ? s.slice(0, i) : ''; };

/** The usual time (ms) for [code]'s kind of board from [history] rows ({code, ms, kind}); 0 when there are too few. Solo only. */
export function usualMs(history, code) {
  const k = kindOf(code);
  if (!k) return 0;
  const times = (history || []).filter(h => h && h.ms > 0 && (h.kind === '' || h.kind === 'daily') && kindOf(h.code) === k).map(h => h.ms).sort((a, b) => a - b);
  if (times.length < USUAL_MIN) return 0;
  const m = times.length >> 1;
  return times.length % 2 ? times[m] : Math.round((times[m - 1] + times[m]) / 2);
}

export const isQuicker = (ms, usual) => usual > 0 && ms <= usual * QUICKER;
