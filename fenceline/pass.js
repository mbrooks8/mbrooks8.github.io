// The monthly pass's levels (Michael, 2026-12-05: "levels", filled by the regular points earned in the month, with no
// points of its own; docs/events.md). Pure sums, no saved data: events.js keeps the points and gives the rewards.
// - Level 1 takes pass_first points (24), levels 2 to 8 pass_early each (24), every later one pass_step (24; Michael, 2026-12-19: doubled from 12), up to
//   pass_levels (40). Early levels are cheap so a first day already climbs a few.
// - After the last level every pass_after points (300) pay pass_after_points regular points (50), always the same.
// - A month's event has a pass when its list entry has `pass`; the free row's rewards are given the moment their
//   level is reached. A paid row is read and kept, shown only with pass_paid on, and nothing unlocks it yet
//   (real money is Michael's to decide).
import { tune } from './config.js';

export const lastLevel = () => tune('pass_levels');
/** Points that level [l] takes on its own. */
export const needFor = l => (l <= 1 ? tune('pass_first') : l <= 8 ? tune('pass_early') : tune('pass_step'));
/** Points for the whole pass. */
export function passTotal() { let n = 0; for (let l = 1; l <= lastLevel(); l++) n += needFor(l); return n; }

/**
 * Where [points] stand: { reached (levels done), level (the one being filled, the last one when all are done), into,
 * need (points into and of the bar now), full (every level done), extra (after-the-end payouts earned) }.
 */
export function levelAt(points) {
  const last = lastLevel();
  let reached = 0, left = Math.max(0, Math.floor(points) || 0);
  while (reached < last && left >= needFor(reached + 1)) { left -= needFor(reached + 1); reached++; }
  const full = reached >= last, need = full ? tune('pass_after') : needFor(reached + 1);
  return { reached, level: Math.min(reached + 1, last), into: full ? left % need : left, need, full, extra: full ? Math.floor(left / need) : 0 };
}

/** How many points someone with [points] still needs to reach level [level] (0 once there). */
export function pointsTo(points, level) {
  const { reached, into } = levelAt(points);
  let n = -into;
  for (let k = reached + 1; k <= level; k++) n += needFor(k);
  return Math.max(0, n);
}

/** The pass's rows for its page: every level with a reward, [{ at, free, paid, got }] (free / paid: a reward or null). */
export function rowsOf(ev, points) {
  if (!ev || !ev.pass) return [];
  const { reached } = levelAt(points), paidOn = !!tune('pass_paid');
  const ats = [...new Set([...ev.pass.free, ...(paidOn ? ev.pass.paid : [])].map(r => r.at))].filter(at => at <= lastLevel()).sort((a, b) => a - b);
  return ats.map(at => ({ at, free: ev.pass.free.find(r => r.at === at) || null, paid: paidOn ? ev.pass.paid.find(r => r.at === at) || null : null, got: at <= reached }));
}
/** The next free reward after [points] (what the win card shows at the end of the pass bar), or null. */
export function nextReward(ev, points) {
  const { reached } = levelAt(points);
  return (ev && ev.pass ? ev.pass.free : []).find(r => r.at > reached && r.at <= lastLevel()) || null;
}
