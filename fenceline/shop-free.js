// A few free points a day for looking round the Shop (Michael, 2026-12-11: "games get people into the shops by letting
// them claim daily free points by visiting the pages and collecting it in the shop"; his pick of the mockups: a coin on
// every shelf and a free card beside the points packs, counted with the usual number bubble, never a coin mark).
// Each of the Shop's shelves (Pencils, Paper, Wins, Pings) starts with a coin tile once a day, and where points are
// sold the Buy page starts with a free card. A tab's word, the + on the points and home's Shop bag carry a bubble with
// how many still wait. A new day (the phone's own) brings them back; a missed day costs nothing and nothing counts down.
// The points are only for spending: never the points total, a pass level, a task or an achievement, and no video doubles
// them. The store only (store.js shopOn): the website has nothing to spend on. Numbers in Remote Config.
// This file is the rules; the tile, the card's wiring and the bubble are shop-free-ui.js.
import { store, shopOn } from './store.js';
import { buyOn } from './purchases.js';
import { tune } from './config.js';
import * as stats from './stats.js';

/** The Shop's shelves with a coin, and the Buy page's card. */
export const FREE_SHELVES = ['pencils', 'paper', 'wins', 'pings'];
export const FREE_SPOTS = [...FREE_SHELVES, 'buy'];

/** Browser tests leave the coins out unless they ask (FENCELINE_TEST.shopFree): every shelf would start one tile later. */
const quiet = () => typeof window !== 'undefined' && !!window.FENCELINE_TEST && !window.FENCELINE_TEST.shopFree;

/** Pure: the points [spot] gives ([shelf], [card]: the two numbers; [buy]: points are sold here). 0: nothing there. */
export const freePoints = (spot, { shelf, card, buy }) => (spot === 'buy' ? (buy ? Math.max(0, card) : 0) : FREE_SHELVES.includes(spot) ? Math.max(0, shelf) : 0);
/** Pure: the spots still waiting, given what was [taken] today. */
export const freeLeft = (taken, o) => FREE_SPOTS.filter(s => freePoints(s, o) > 0 && !taken.includes(s));

/** The numbers as they stand now. */
export const freeNow = () => ({ shelf: tune('shop_free_shelf'), card: tune('shop_free_card'), buy: buyOn() });
const on = () => shopOn() && !quiet();
/** Does [spot] ('pencils', 'paper', 'wins', 'pings' or 'buy') still have today's free points? */
export const freeWaits = spot => on() && freeLeft(store.freeTaken, freeNow()).includes(spot);
/** How many spots still wait today (home's Shop bag). */
export const freeCount = () => (on() ? freeLeft(store.freeTaken, freeNow()).length : 0);

let watcher = null;
/** Home's bar asks to hear when a coin is taken (one listener: the home on show). */
export const watchFree = fn => { watcher = fn; };

/** Takes [spot]'s free points. Returns the points given (0: none there, or taken already today). */
export function takeFree(spot) {
  if (!freeWaits(spot)) return 0;
  const n = freePoints(spot, freeNow());
  if (!store.takeFree(spot, n)) return 0;
  stats.track('shop_free', { spot, points: n });
  if (watcher) watcher();
  return n;
}
