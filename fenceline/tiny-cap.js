// The 3x3 cap (Michael, 2026-12-24, points review c8: "put a cool down on getting points from a 3x3 ... a limit on how
// many points they can get in an hour"). A 3x3 takes a few seconds and pays 1 point, so tapping through them would pay
// more a minute than a real board. It pays for its first `tiny_per_hour` (30) wins in any hour, then nothing until the
// oldest of those is an hour old; the win card says when 3x3 points come back. Only the plain 3x3 square, in every mode
// (each phone counts its own in a room). 0 = no cap.
// Timed like the Shop's videos (shop-free.js waitLeft): by the phone's start time where it can be, so setting the clock
// can't hand the points back. Kept on this phone only (cloud.js NOT_IN_CLOUD).
import { store } from './store.js';
import { tune } from './config.js';
import { bootMs } from './native.js';

export const HOUR_MS = 3600000;

/** The board the cap is for: the plain 3x3 square. */
export const isTiny = (p) => !!p && !p.shape.outline && (p.shape.tiling || p.shape).name === 'SQUARE' && p.width === 3 && p.height === 3;

/** Pure: ms since [at] ({ wall, boot }) at [wall] / [boot] (bootMs or null): the start time while it holds, else the clock (a clock set back: 0). */
export const since = (at, wall, boot) => Math.max(0, boot != null && at.boot >= 0 && boot >= at.boot ? boot - at.boot : wall - at.wall);

/**
 * Pure: ms until a 3x3 pays again (0: it pays now), given the wins that paid ([paid], oldest first), now, and the cap
 * ([per] wins an hour; 0 = none). A paid win from the future (a clock set back with no start time) still counts.
 */
export function capLeft(paid, wall, boot, per) {
  if (!(per > 0)) return 0;
  const recent = paid.filter(t => since(t, wall, boot) < HOUR_MS || t.wall > wall);
  if (recent.length < per) return 0;
  const oldest = recent[recent.length - per];
  return Math.max(1, HOUR_MS - since(oldest, wall, boot));
}

/** ms until this phone's 3x3s pay again (0: now). */
export const tinyWait = () => capLeft(store.tinyPaid, Date.now(), bootMs(), tune('tiny_per_hour'));

/** A 3x3 paid: note it, keeping only the last hour's. */
export function notePaid() {
  const wall = Date.now(), boot = bootMs();
  const keep = store.tinyPaid.filter(t => since(t, wall, boot) < HOUR_MS || t.wall > wall);
  store.tinyPaid = [...keep, { wall, boot: boot ?? -1 }].slice(-Math.max(1, tune('tiny_per_hour') || 1));
}

/** The win card's line in place of the points: "3×3 points come back in 12 min." */
export const capWords = (ms) => `3×3 points come back in ${Math.max(1, Math.ceil(ms / 60000))} min.`;
