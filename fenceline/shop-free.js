// A few free points a day in the Shop (Michael, 2026-12-11: "games get people into the shops by letting them claim daily
// free points by visiting the pages and collecting it in the shop"). Since 2026-12-15 (Michael: "the first collect has no
// ads but they can watch an ad to collect more points with maybe like a 15 minute cooldown ... then we can get rid of that
// string of 7 daily free points") the top of the Shop has one spot: today's free points, with no video; once they are
// collected, the same spot offers a video for more, again and again, with a wait between them. Before, it was a 7 day
// track (2026-12-12), and before that a coin tile on each shelf and a free card on the Buy page.
// Home's Shop bag carries the usual number bubble only while today's free collect waits; the videos never call anyone.
// The points are only for spending: never the points total, a pass level, a task or an achievement. The store only
// (store.js shopOn): the website has nothing to spend on, and no ads. Numbers in Remote Config.
//
// The wait between videos is not timed by the phone's clock alone, which the player can set: in the app it is timed by
// the time since the phone started (native.js bootMs, sleep included, and setting the clock can't move it). Only after
// the phone restarts, or in an app from before that, is it the clock, and a clock set back starts the wait again.
// This file is the rules; the spot and the bubble are shop-free-ui.js.
import { store, shopOn } from './store.js';
import { tune } from './config.js';
import { bootMs } from './native.js';
import * as stats from './stats.js';

/** The ads (only when a video is wanted: ads.js draws cards, so the rules here stay loadable without a page, as in Node tests). */
const ads = () => import('./ads.js');

/** Browser tests leave the spot out unless they ask (FENCELINE_TEST.shopFree): the Shop's shelves would start a row lower. */
const quiet = () => typeof window !== 'undefined' && !!window.FENCELINE_TEST && !window.FENCELINE_TEST.shopFree;

/** The numbers as they stand now: today's free points, a video's, and the wait between videos in ms. */
export const freeNow = () => ({ day: tune('shop_free_day'), video: tune('shop_free_video'), gapMs: tune('shop_free_gap_min') * 60000 });

/**
 * Pure: ms still to wait before the next video, given the last one ([at]: { wall, boot }, as store.freeVideoAt) and now
 * ([wall]: the phone's clock, [boot]: bootMs or null). The phone's start time counts when both have it and it has not
 * gone back (no restart since); else the clock, and a clock earlier than the last video waits the whole gap.
 */
export function waitLeft(at, wall, boot, gapMs) {
  if (!(gapMs > 0) || !at || !(at.wall > 0)) return 0;
  const since = boot != null && at.boot >= 0 && boot >= at.boot ? boot - at.boot : wall - at.wall;
  if (since < 0) return gapMs;
  return Math.max(0, gapMs - since);
}

/**
 * Pure: what the spot shows. 'day' (today's free points wait: [points]), 'video' (a video for [points] may be offered),
 * 'wait' (one was watched [left] ms ago... still to wait), or null (nothing: switched off, or no videos and today's taken).
 */
export function spotState({ taken, day, video, left }) {
  if (!(day > 0)) return null;
  if (!taken) return { kind: 'day', points: Math.round(day) };
  if (!(video > 0)) return null;
  return left > 0 ? { kind: 'wait', points: Math.round(video), left } : { kind: 'video', points: Math.round(video) };
}

const on = () => shopOn() && !quiet();
/**
 * Pure: the note [at] mended for a clock set back past it (null: nothing to mend). With the phone's start time still
 * good, only the clock's note moves (the wait goes on as it was); else the wait starts again from now, so setting the
 * clock forward again gains nothing. The 2x video's wait uses it too (ads.js doubleWaitLeft).
 */
export function mendAt(at, wall, boot) {
  if (!(at.wall > wall)) return null;
  if (boot != null && at.boot >= 0 && boot >= at.boot) return { wall: wall - (boot - at.boot), boot: at.boot };
  return { wall, boot: boot ?? -1 };
}
function mendClock() {
  const m = mendAt(store.freeVideoAt, Date.now(), bootMs());
  if (m) store.freeVideoAt = m;
}
/** The spot as it stands (spotState), or null where there is none. */
export function freeSpot() {
  if (!on()) return null;
  mendClock();
  const o = freeNow();
  return spotState({ taken: store.freeTaken.includes('track'), day: o.day, video: o.video, left: waitLeft(store.freeVideoAt, Date.now(), bootMs(), o.gapMs) });
}
/** 1 while today's free points wait (home's Shop bag), else 0. The videos never count. */
export const freeCount = () => { const t = freeSpot(); return t && t.kind === 'day' ? 1 : 0; };

let watcher = null;
/** Home's bar asks to hear when today's is collected (one listener: the home on show). */
export const watchFree = fn => { watcher = fn; };

/** Collects today's free points. Returns the points given (0: none here, or collected already today). */
export function takeFree() {
  const t = freeSpot();
  if (!t || t.kind !== 'day' || !store.takeFree('track', t.points)) return 0;
  stats.track('shop_free', { spot: 'day', points: t.points });
  if (watcher) watcher();
  return t.points;
}

/** Is a video for more to be had now? Resolves its offer, or null (then no button: none can play here, or not yet). */
export async function videoOffer() {
  const t = freeSpot();
  return t && t.kind === 'video' ? (await ads()).freeOffer() : null;
}
/** Plays the video. Returns the points given (0: closed early, or not due). The wait starts only after a video that paid. */
export async function takeVideo(offer) {
  const t = freeSpot();
  if (!t || t.kind !== 'video' || !(await (await ads()).watchForFree(offer))) return 0;
  store.addFreePoints(t.points);
  store.freeVideoAt = { wall: Date.now(), boot: bootMs() ?? -1 };
  stats.track('shop_free', { spot: 'video', points: t.points });
  return t.points;
}
