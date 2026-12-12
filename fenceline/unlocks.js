// The unlock path for new players (Michael, 2026-12-12, audit 6 u1: "quick progression to unlock the different
// features"): a player who first opens this version starts with the lessons, square boards from 3x3 to 7x7 at Easy and
// Medium, Start drawing and Learn, and the rest of the game opens a piece at a time as they solve puzzles:
//   1 solved            the Daily row
//   3                   Shop and Me
//   5, or day 2         Play together and Friends (Michael: early, "we can unlock at 5 or day 2")
//   8                   Goals, Hard, and every square size
//   10                  hexagon and triangle boards
//   12                  Cairo boards, the outlines and the dice
//   15, or day 3        event tickets, the pass, the Noticeboard and its news pages
// Each number is Remote Config (`unlock_*`, 0 = open from the start; `unlock_*_day` 0 = no day rule), so the order can
// be tuned or tried against today's home with no release. "Day 2" is any later calendar day the game is opened.
// Locked things are hidden, never shown faint with a lock (the page's pick). Never locked: a friend's invite link,
// room code or puzzle link (they open at once), hints, Settings, Learn. Players who had the game before this version,
// or who come back with progress, keep everything open: the path starts only on a first launch with nothing solved.
// Each newly opened thing drops onto home once, with no words (`fresh`), and the step goes to the usage stats.
import { store, today } from './store.js';
import { tune } from './config.js';
import { Shape, Boards } from './core.js';
import { LADDER } from './testing.js';

/** The steps in order: [name, Remote Config key, its day rule's key or null]. */
export const STEPS = [
  ['daily', 'unlock_daily', null],
  ['shop', 'unlock_shop', null],
  ['together', 'unlock_together', 'unlock_together_day'],
  ['goals', 'unlock_goals', null],
  ['shapes', 'unlock_shapes', null],
  ['cairo', 'unlock_cairo', null],
  ['events', 'unlock_events', 'unlock_events_day'],
];
const P = 'fenceline.';
const get = k => { try { return localStorage.getItem(P + k); } catch (e) { return null; } };
const put = (k, v) => { try { localStorage.setItem(P + k, String(v)); } catch (e) { /* storage blocked */ } };

/** Puzzles solved, the path's measure (points can be bought; a count is easy to show). */
export const solvedCount = () => store.solved('EASY') + store.solved('MEDIUM') + store.solved('HARD');

/** The day the path started on this phone ('' = no path: everything is open). */
export const ladderStart = () => get('ladder') || '';

/** A first launch (app.js boot, before anything else): a new player with nothing solved starts on the path. */
export function startLadderIfNew() {
  if (!LADDER || store.seenIntro || ladderStart() || solvedCount() > 0) return false;
  put('ladder', today());
  return true;
}

/** Days the game has been opened on, counted as calendar days from the first: 1 on the first day. */
const dayOf = () => { const s = ladderStart(); return s ? Math.floor((Date.parse(today()) - Date.parse(s)) / 864e5) + 1 : 1; };

/** Is [step] open now? */
export function isOpen(step) {
  if (!ladderStart()) return true;
  const s = STEPS.find(x => x[0] === step);
  if (!s) return true;
  const need = tune(s[1]);
  if (!(need > 0) || solvedCount() >= need) return true;
  const day = s[2] ? tune(s[2]) : 0;
  return day > 0 && dayOf() >= day;
}

/** Board tilings open now. */
export const tilings = () => Shape.entries.filter(t => t === Shape.SQUARE || (t === Shape.CAIRO ? isOpen('cairo') : isOpen('shapes')));
/** The outlines and the dice. */
export const extras = () => isOpen('cairo');
/** The difficulties open now. */
export const levels = () => (isOpen('goals') ? ['EASY', 'MEDIUM', 'HARD'] : ['EASY', 'MEDIUM']);
/** [sizes] of a board shape, without the ones still locked: up to 7x7 squares before Goals opens. */
export function sizesOpen(shape, sizes = Boards.sizes(shape)) {
  if (isOpen('goals') || shape.outline || shape.tiling !== Shape.SQUARE) return sizes;
  return sizes.filter(s => { const [w, h] = s.split('x').map(Number); return w <= 7 && h <= 7; });
}

/** A board pick { shape, size, diff } moved onto open boards (a pick made before the path, or a link's board). */
export function fit(shape, size, diff) {
  let sh = shape;
  if (!tilings().includes(sh.tiling)) sh = Shape.SQUARE;
  if (sh.outline && !extras()) sh = Shape.with(sh.tiling, null);
  const sizes = sizesOpen(sh);
  return { shape: sh, size: sizes.includes(size) ? size : (sizes.includes('5x5') ? '5x5' : sizes[Math.min(1, sizes.length - 1)]), diff: levels().includes(diff) ? diff : 'EASY' };
}

/**
 * The steps that opened since home last showed them: each is shown with one small drop once (app.js), and goes to the
 * stats. [track] is called once per step. Nothing on a phone with no path.
 */
export function fresh(track = () => {}) {
  if (!ladderStart()) return new Set();
  const seen = new Set(String(get('unlockSeen') || '').split(',').filter(Boolean));
  const now = STEPS.map(s => s[0]).filter(n => !seen.has(n) && isOpen(n));
  if (!now.length) return new Set();
  put('unlockSeen', [...seen, ...now].join(','));
  for (const n of now) track(n);
  return new Set(now);
}
