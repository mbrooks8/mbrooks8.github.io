// Usage stats and speed (Android app built with Firebase only): how far players get, so drop-off shows up in Firebase
// Analytics funnels, and how long the slow parts take on real phones (Firebase Performance: startTrace, appReady). Everything goes through
// the app (Stats.kt). On the web and the iPhone the same events and traces go to the Fenceline web app in Firebase
// (firebase-web.js, with its own Settings switch); in older apps every function here does nothing.
//
// Nothing personal: no names, no codes, no room ids, no times of day. Only what kind of board, how far, how long
// (in buckets), and counts. The Settings switch "Send crash reports and stats" turns all of it off (the app keeps it).
// The event list and how to read it: docs/analytics.md; the traces: docs/performance.md.
import { native, isApp } from './native.js';
import { webLogEvent, webUserProp, webTrace } from './firebase-web.js';

const has = (name) => isApp && !!native && typeof native[name] === 'function';
function call(name, ...args) {
  if (!has(name)) return undefined;
  try { return native[name](...args); } catch (e) { return undefined; }
}

/** Firebase's rules: a name starts with a letter, then letters, digits and _, 40 at most. */
const NAME = /^[a-z][a-z0-9_]{0,39}$/;
/** Firebase keeps these names (and anything starting firebase_, google_, ga_) for itself. */
const RESERVED = /^(firebase_|google_|ga_)/;
const MAX_PARAMS = 25;

/** Only names, numbers and short words go out (anything else is dropped). Exported for the tests. */
export function cleanParams(params) {
  const out = {};
  let n = 0;
  for (const [k, v] of Object.entries(params || {})) {
    if (n >= MAX_PARAMS || !NAME.test(k) || RESERVED.test(k) || v === undefined || v === null || v === '') continue;
    if (typeof v === 'number') { if (!Number.isFinite(v)) continue; out[k] = Math.round(v * 100) / 100; }
    else if (typeof v === 'boolean') out[k] = v ? 1 : 0;
    else out[k] = String(v).slice(0, 100);
    n++;
  }
  return out;
}

/** Does this app send stats? (Built with Firebase, and the app knows statEvent.) */
export const statsOn = () => has('statEvent') && call('crashOn') === true;

/** One event: track('level_end', { shape: 'HEX', size: '7x7' }). Bad names never leave the page. */
export function track(name, params) {
  if (!NAME.test(name) || RESERVED.test(name)) return false;
  if (!isApp) return webLogEvent(name, cleanParams(params)); // the web (nothing without its config or with the switch off)
  if (!statsOn()) return false;
  call('statEvent', name, JSON.stringify(cleanParams(params)));
  return true;
}

/** A user property: who this player is, roughly ("build" = "testing"). Values up to 36 letters. */
export function userProp(name, value) {
  if (!NAME.test(name) || name.length > 24) return;
  if (!isApp) { webUserProp(name, value); return; }
  if (!statsOn()) return;
  call('statUser', name, value == null ? '' : String(value).slice(0, 36));
}

// ---- buckets: a rough number says enough and keeps each player blurry ----

/** Playing time: "under_1m", "1_3m", "3_10m", "10_30m", "30m_plus". */
export function timeBucket(ms) {
  const m = (Number(ms) || 0) / 60000;
  return m < 1 ? 'under_1m' : m < 3 ? '1_3m' : m < 10 ? '3_10m' : m < 30 ? '10_30m' : '30m_plus';
}
/** Points to spend: "0", "1_99", "100_499", "500_1999", "2000_9999", "10000_plus". */
export function pointsBucket(n) {
  const v = Number(n) || 0;
  return v <= 0 ? '0' : v < 100 ? '1_99' : v < 500 ? '100_499' : v < 2000 ? '500_1999' : v < 10000 ? '2000_9999' : '10000_plus';
}
/** How many players: "1", "2", "3_4", "5_8", "9_plus". */
export function playersBucket(n) {
  const v = Number(n) || 0;
  return v <= 1 ? '1' : v === 2 ? '2' : v <= 4 ? '3_4' : v <= 8 ? '5_8' : '9_plus';
}

/** What kind of board: tile shape, outline ('none'), size and level. */
export function boardParams(p) {
  if (!p || !p.shape) return {};
  const s = p.shape;
  return {
    shape: (s.tiling || s).name,
    outline: s.outline ? s.outline.name : 'none',
    size: `${p.width}x${p.height}`,
    difficulty: p.difficulty || 'EASY',
  };
}

/** Something from the store: what kind, its price tier (never shown to players) and its price. */
export const goodParams = (g) => (g ? { kind: g.kind, tier: g.rarity || 'free', price: g.price } : {});
// ---- speed: a trace runs from start() to stop() in the app (Firebase Performance) ----

/**
 * Starts a trace: const t = startTrace('puzzle_generate', { shape: 'HEX' }); ... t.stop({ cells: 49 }).
 * Up to 5 attributes (short words) and any number of counts. Without the app, it only keeps time (t.ms()).
 */
export function startTrace(name, attrs) {
  if (!isApp) return webTrace(name, cleanAttrs(attrs)); // the web: Firebase Performance there (a timer only when it's off)
  const at = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const id = NAME.test(name) && statsOn() && has('perfStart') ? call('perfStart', name, JSON.stringify(cleanAttrs(attrs))) : '';
  let done = false;
  const ms = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) - at;
  return {
    ms,
    /** Adds attributes before it stops (an answer that came back: ok = yes). */
    attr(more) { if (id && !done) call('perfAttrs', String(id), JSON.stringify(cleanAttrs(more))); },
    stop(metrics) {
      if (done) return;
      done = true;
      if (!id) return;
      const m = {};
      for (const [k, v] of Object.entries(metrics || {})) if (NAME.test(k) && Number.isFinite(v)) m[k] = Math.round(v);
      call('perfStop', String(id), JSON.stringify(m));
    },
  };
}
const cleanAttrs = (a) => {
  const out = {};
  for (const [k, v] of Object.entries(cleanParams(a)).slice(0, 5)) out[k] = String(v);
  return out;
};

let appReadySent = false;
/** The menu is on screen for the first time: ends the app's own start trace (from the app opening to here). */
export function appReady() {
  if (appReadySent) return;
  appReadySent = true;
  if (statsOn() && has('perfAppReady')) call('perfAppReady', Math.round(typeof performance !== 'undefined' ? performance.now() : 0));
}

// ---- how smooth the board is (board_draw) and how quick the cards open (card_open) ----

/** A full frame slower than this misses a 60 Hz screen's frame; slower than JANK_MS players see it stutter. */
const SLOW_MS = 17, JANK_MS = 50;
/** Fewer frames than this say nothing (a board left at once): no trace. */
const MIN_FRAMES = 5;

/**
 * Times the board's frames while one puzzle is on screen, then sends one board_draw trace with the totals:
 *   const m = drawMeter(); board.onDrawn = m.add; m.begin({ shape, size, mode, players, fx }); ... m.end();
 * Only frames that drew the whole board count towards slow / jank / worst (a tap's patch is always quick).
 * Exported pieces (sum) let the tests check the numbers without the app.
 */
export function drawMeter(send = (attrs, metrics) => { const t = startTrace('board_draw', attrs); t.stop(metrics); }) {
  let attrs = null, frames = 0, full = 0, fullMs = 0, slow = 0, jank = 0, worst = 0;
  const reset = () => { frames = full = fullMs = slow = jank = worst = 0; };
  return {
    begin(a) { this.end(); attrs = a || {}; reset(); },
    add: (ms, wasFull) => {
      if (!attrs || !Number.isFinite(ms)) return;
      frames++;
      if (!wasFull) return;
      full++; fullMs += ms;
      if (ms > SLOW_MS) slow++;
      if (ms > JANK_MS) jank++;
      if (ms > worst) worst = ms;
    },
    sum: () => ({ frames, full_frames: full, avg_ms: full ? fullMs / full : 0, slow, jank, worst_ms: worst }),
    end() {
      if (!attrs) return;
      const a = attrs, m = this.sum();
      attrs = null; reset();
      if (m.frames >= MIN_FRAMES) send(a, { ...m, avg_ms: Math.round(m.avg_ms * 10) / 10 });
    },
  };
}

/**
 * card_open: from a tap on a home button to its card on screen (the second frame after it was built).
 * Use: iconButton('me', 'Me', timedCard('me', () => meDialog(build))). Counts: build_ms (making the card alone).
 */
export function timedCard(card, open) {
  return (...args) => {
    const t = startTrace('card_open', { card });
    const at = t.ms();
    let r;
    try { r = open(...args); } finally {
      const built = t.ms() - at;
      const done = () => t.stop({ build_ms: built });
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(done)); else done();
    }
    return r;
  };
}
