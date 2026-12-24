// Points packs and Remove ads: real-money purchases through Google Play, in the Play Store app only (every track: Alpha
// testers get the same build as production since 2026-12-14, ADS-27). The website, iPhone and the website APK never
// show any of this (buyOn() is false there).
// The Android side (android/app/src/ads/.../Billing.kt) talks to Play; this file turns purchases into points.
// See docs/purchases.md.
//
// - Points packs are consumable: Play sends the purchase, we add the points (once per purchase token), then tell Play
//   to consume it so it can be bought again. A purchase that arrives twice (app closed halfway) only counts once.
//   Bought points can be spent like earned ones, but never count towards the points total (leaderboards, stats).
// - Remove ads is bought once and kept by Play: the app asks Play at every start, so it comes back after a reinstall.
// - The month's paid pass is consumable too (pass-buy.js, through sells() below), so it can be bought again next month.
// - Nothing here is random: every pack and every good says exactly what you get.
import { native, isApp, onNative } from './native.js';
import { store } from './store.js';

/**
 * The six packs: Play product id, points, and how much extra that is over the base rate (100 points a dollar).
 * The $1.99 pack (ADS-26, Michael 2026-12-14: "a cheaper first buy") is the low spender's one small buy: plain points at
 * the base rate, sold as often as any pack, no once-only bundle and no discount. From $9.99 up the extra climbs by 20% a
 * step, +20 / +40 / +60 / +80% (Michael, 2026-12-19: "to make it more enticing to buy larger packs"; +10 to +40% before).
 */
export const POINT_PACKS = [
  { id: 'points_2', points: 200, extra: 0 },
  { id: 'points_5', points: 500, extra: 0 },
  { id: 'points_10', points: 1200, extra: 200 },
  { id: 'points_25', points: 3500, extra: 1000 },
  { id: 'points_50', points: 8000, extra: 3000 },
  { id: 'points_100', points: 18000, extra: 8000 },
];
export const REMOVE_ADS = 'remove_ads';
export const packById = id => POINT_PACKS.find(p => p.id === id) || null;
/** How much a pack gives on top of the base rate, in whole percent (0, 0, 10, 20, 30, 40). */
export const extraPercent = p => (p.extra ? Math.round((p.extra / (p.points - p.extra)) * 100) : 0);
/** What the same money buys at the base rate (500 for $4.99): the pack's points without its extra. The Buy page crosses it out (ADS-44). */
export const basePoints = p => p.points - p.extra;
/** The pack that gives the most points for each dollar: the one the Buy page marks "Best value". */
export const bestValue = () => POINT_PACKS.reduce((a, b) => (extraPercent(b) > extraPercent(a) ? b : a));

function call(name, ...args) {
  if (!isApp || !native || typeof native[name] !== 'function') return undefined;
  try { return native[name](...args); } catch (e) { console.error('billing', name, e); return undefined; }
}
const json = (s, def) => { try { return JSON.parse(s || '') ?? def; } catch (e) { return def; } };

/** Prices from Play, by product id ("$4.99", in the player's own currency). Empty until Play answers. */
export function prices() {
  const out = {};
  for (const p of json(call('billingProducts'), [])) if (p && p.id && p.price) out[p.id] = String(p.price);
  return out;
}

/** Can this app sell points? Only the Play Store app, and only once Play knows the products (set up in Play Console). */
/** The smallest pack Play sells that covers [need] points (else the largest it sells), or null (the Shop's and the event card's "N more points"). */
export const packFor = need => { const sold = POINT_PACKS.filter(p => prices()[p.id]); return sold.find(p => p.points >= need) || sold[sold.length - 1] || null; };
export const buyOn = () => isApp && call('billingOn') === true && POINT_PACKS.some(p => prices()[p.id]);
/** Can this app sell Remove ads? (It has ads, Play knows the product, and it isn't bought yet.) */
export const canRemoveAds = () => isApp && call('billingOn') === true && call('adRewards') === true && !!prices()[REMOVE_ADS] && !adsRemoved();
/** Has this player bought Remove ads? (Play's answer, remembered on the phone.) */
export const adsRemoved = () => call('billingAdsRemoved') === true;

const listeners = new Set();
/** Calls [fn] whenever bought points, prices or Remove ads change. Returns an unsubscribe function. */
export function onPurchase(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const changed = () => { for (const fn of [...listeners]) { try { fn(); } catch (e) { console.error(e); } } };

/**
 * A purchase from Play. The pass: the month's paid row becomes the player's, once per purchase, then Play consumes it.
 * A points pack: adds its points once, then asks Play to consume it (consuming twice is harmless).
 * Returns the points added (0 when it was already counted or isn't a points pack).
 */
export function deliver(p, s = store, consume = token => call('billingConsume', token)) {
  const other = p && others.get(p.id);
  if (other) { // something that is not points (the month's pass): its own module gives it
    if (p.token && other(String(p.token), s)) consume(String(p.token)); // not taken: Play keeps it, and it comes again at the next start
    return 0;
  }
  const pack = p && packById(p.id);
  if (!pack || !p.token) return 0;
  const added = s.grantPoints(p.token, pack.points) ? pack.points : 0;
  consume(String(p.token));
  return added;
}

const others = new Map();
/**
 * Another consumable Play product (the month's pass, pass-buy.js). take(token, store) gives it, once per token, and
 * returns true when Play may forget the purchase. Purchases of it that Play sent before this call are handed over now.
 */
export function sells(id, take) {
  others.set(id, take);
  if (isApp) for (const p of json(call('billingPending'), [])) if (p && p.id === id) deliver(p);
}

let waiting = null;
/**
 * Opens Play's purchase sheet for [id] (a pack or Remove ads).
 * Resolves 'ok' (bought), 'pending' (paid by a slower method: points arrive when Play says it went through),
 * 'cancelled' or 'error'.
 */
export function buy(id) {
  if (!isApp) return Promise.resolve('error');
  if (waiting) waiting('cancelled');
  return new Promise(resolve => {
    const timer = setTimeout(() => finish('error'), 10 * 60000);
    const finish = r => { if (waiting !== finish) return; waiting = null; clearTimeout(timer); resolve(r); };
    waiting = finish;
    if (call('billingBuy', String(id)) !== true) finish('error');
  });
}

let restoring = null;
/**
 * Restore purchases: asks Play again for everything bought (Remove ads after a reinstall or on a new phone, and packs
 * or a pass paid for but never handed over). Resolves { ok, points, adsRemoved }: ok false when Play did not answer
 * (offline, Play Store busy) within 20 s; points, the bought points that came back in this ask.
 * Packs Play has already handed over are used up: Play forgets them, so they never come back from here (the points
 * ride in the saved game instead, cloud.js).
 */
export function restore(s = store) {
  if (!isApp || !native || typeof native.billingRestore !== 'function') return Promise.resolve({ ok: false, points: 0, adsRemoved: adsRemoved() });
  if (restoring) return restoring.promise;
  const before = s.boughtPoints;
  let done;
  const promise = new Promise(resolve => { done = resolve; });
  const finish = ok => {
    if (!restoring || restoring.promise !== promise) return;
    clearTimeout(restoring.timer); restoring = null;
    done({ ok, points: Math.max(0, s.boughtPoints - before), adsRemoved: adsRemoved() });
  };
  restoring = { promise, finish, timer: setTimeout(() => finish(false), 20000) };
  call('billingRestore');
  return promise;
}

/** The Buy page's line after Restore purchases, as a person would say it. */
export function restoreNote(r) {
  if (!r || !r.ok) return "Google Play didn't answer. Try again soon.";
  const pts = r.points > 0 ? `${r.points.toLocaleString('en-US')} points are back.` : '';
  if (pts && r.adsRemoved) return pts + ' Remove ads is yours too.';
  if (pts) return pts;
  if (r.adsRemoved) return 'Remove ads is yours.';
  return 'Everything is here already.';
}

if (isApp) {
  onNative('billing-purchase', p => { if (deliver(p)) changed(); });
  onNative('billing-done', r => { if (waiting) waiting(String(r.result || 'error')); changed(); });
  onNative('billing-changed', () => changed());
  onNative('billing-restored', r => { if (restoring) restoring.finish(!!(r && r.ok)); changed(); });
  // Purchases Play sent before this page was listening.
  for (const p of json(call('billingPending'), [])) deliver(p);
}
