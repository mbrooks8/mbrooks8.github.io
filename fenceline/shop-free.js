// A few free points a day for opening the Shop, as a 7 day track (Michael, 2026-12-11: "games get people into the shops
// by letting them claim daily free points by visiting the pages and collecting it in the shop"; 2026-12-12: "move the
// collection to the top of the shop and have it just be the 7 day track"; before that each shelf had a coin tile and
// the Buy page a free card). The top of the Shop has seven squares: one is stamped on each day the player collects,
// and the seventh is a gift that pays more; then a new row starts. A missed day costs nothing: the row waits where it
// was, nothing resets and nothing counts down. Home's Shop bag carries the usual number bubble while today's waits.
// The points are only for spending: never the points total, a pass level, a task or an achievement, and no video doubles
// them. The store only (store.js shopOn): the website has nothing to spend on. Numbers in Remote Config.
// This file is the rules; the row and the bubble are shop-free-ui.js.
import { store, shopOn } from './store.js';
import { tune } from './config.js';
import * as stats from './stats.js';

/** Squares on the track. */
export const TRACK = 7;

/** Browser tests leave the track out unless they ask (FENCELINE_TEST.shopFree): the Shop's shelves would start a row lower. */
const quiet = () => typeof window !== 'undefined' && !!window.FENCELINE_TEST && !window.FENCELINE_TEST.shopFree;

/** Pure: what square [i] (0 to 6) pays ([day]: an ordinary square, [last]: the seventh). 0 for [day] turns the track off. */
export const trackPoints = (i, { day, last }) => (day > 0 && i >= 0 && i < TRACK ? Math.round(i === TRACK - 1 ? Math.max(day, last) : day) : 0);
/**
 * Pure: the track after [visits] collects in all, [taken]: today's is collected. { done: squares stamped, waits: today's
 * square still waits, points: what it pays, pays: all seven }. Null when the track is off. The day the seventh is
 * stamped the row stays full; the next day a new one starts.
 */
export function trackState(visits, taken, o) {
  if (!(o.day > 0)) return null;
  const at = visits % TRACK, done = taken && at === 0 && visits > 0 ? TRACK : at;
  return { done, waits: !taken, points: taken ? 0 : trackPoints(at, o), pays: Array.from({ length: TRACK }, (_, i) => trackPoints(i, o)) };
}

/** The numbers as they stand now. */
export const freeNow = () => ({ day: tune('shop_free_day'), last: tune('shop_free_last') });
const on = () => shopOn() && !quiet();
/** The track as it stands (trackState), or null where there is none. */
export const freeTrack = () => (on() ? trackState(store.freeVisits, store.freeTaken.includes('track'), freeNow()) : null);
/** 1 while today's square waits (home's Shop bag), else 0. */
export const freeCount = () => { const t = freeTrack(); return t && t.waits ? 1 : 0; };

let watcher = null;
/** Home's bar asks to hear when today's is collected (one listener: the home on show). */
export const watchFree = fn => { watcher = fn; };

/** Collects today's square. Returns the points given (0: no track, or collected already today). */
export function takeFree() {
  const t = freeTrack();
  if (!t || !t.waits || !store.takeFree('track', t.points)) return 0;
  stats.track('shop_free', { spot: 'track', points: t.points, stamp: t.done + 1 });
  if (watcher) watcher();
  return t.points;
}
