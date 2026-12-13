// Work done ahead, in quiet moments, so a screen opens at once (Michael, 2026-12-13: "I want everything to feel
// instant"), and still pictures kept from one opening of a card to the next.
// - idle(job): runs [job] when the phone has nothing else to do, one small job at a time, so a tap is never kept waiting
//   for more than one of them. Jobs are small on purpose: one board, one picture.
// - keepPic(key, make): a still picture (a canvas) made once and handed out again the next time a card opens, as long
//   as it is not on the page already. [key] must say everything the picture shows (its pencil, day or night...).

const queue = [];
let asked = 0;
const later = (f) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 50));

function run(deadline) {
  asked = 0;
  // While the phone is quiet, a few jobs; each one is small. Always at least one, so the queue moves on a busy phone too.
  let n = 0;
  while (queue.length && (n++ === 0 || (deadline && deadline.timeRemaining && deadline.timeRemaining() > 8))) {
    const job = queue.shift();
    try { job(); } catch (e) { /* a job ahead of time must never break the screen in view */ }
  }
  if (queue.length) asked = later(run);
}

/** Runs [job] in a quiet moment. */
export function idle(job) {
  queue.push(job);
  if (!asked) asked = later(run);
}

const kept = new Map();
const MAX = 160;

/** The kept picture for [key], or a new one from [make]() (kept for next time). */
export function keepPic(key, make) {
  const c = kept.get(key);
  if (c && !c.isConnected) { kept.delete(key); kept.set(key, c); return c; } // (moved to the end: the newest)
  const made = make();
  kept.set(key, made);
  if (kept.size > MAX) kept.delete(kept.keys().next().value); // the oldest goes
  return made;
}

/** Makes the picture for [key] ahead of time, in a quiet moment, unless it is kept already. */
export function warmPic(key, make) {
  idle(() => { if (!kept.has(key)) keepPic(key, make); });
}
