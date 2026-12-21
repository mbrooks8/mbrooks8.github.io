// The unlock path for new players (Michael, 2026-12-12, audit 6 u1: "quick progression to unlock the different
// features"): a player who first opens this version starts with the lessons, every board, Start drawing and Learn, and the rest of the game opens a piece at a time as they solve puzzles:
//   3 solved            Shop and Me (the bar comes with them: app.js `onlyplay`)
//   5                   the Daily ticket (audit 7 f10, 2026-12-21: it was 1; the daily is always a 10x10 Medium)
//   5, or day 2         Play together and Friends (Michael: early, "we can unlock at 5 or day 2")
//   8                   Goals
//   15, or day 3        event tickets, the pass, the Noticeboard and its news pages
// Every board is open from the start: every shape, outline, die, size and Hard (Michael, 2026-12-14: "lets remove the
// 10 and 12 game unlocks and the hard and every square size"). A phone that kept the old steps' names in `unlockSeen`
// just carries them unused.
// Each number is Remote Config (`unlock_*`, 0 = open from the start; `unlock_*_day` 0 = no day rule), so the order can
// be tuned or tried against today's home with no release. "Day 2" is any later calendar day the game is opened.
// Locked things are hidden, never shown faint with a lock (the page's pick). Never locked: a friend's invite link,
// room code or puzzle link (they open at once), hints, Settings, Learn. Players who had the game before this version,
// or who come back with progress, keep everything open: the path starts only on a first launch with nothing solved.
// Each newly opened thing drops onto home once, with no words (`fresh`), and the step goes to the usage stats. Nothing
// is said in a game: back on home, the new things wear a small New mark (unlock-marks.js; Michael, 2026-12-14: "keep
// that silent and when they return to the home page ... highlight it") until the player taps one of them, or for
// NEW_VISITS visits to home (`newSteps`, `seenNew`, `homeVisit`).
import { store, today } from './store.js';
import { tune } from './config.js';
import { LADDER } from './testing.js';

/** The steps in order: [name, Remote Config key, its day rule's key or null]. */
export const STEPS = [
  ['daily', 'unlock_daily', null],
  ['shop', 'unlock_shop', null],
  ['together', 'unlock_together', 'unlock_together_day'],
  ['goals', 'unlock_goals', null],
  ['events', 'unlock_events', 'unlock_events_day'],
];
const P = 'fenceline.';
const get = k => { try { return localStorage.getItem(P + k); } catch (e) { return null; } };
const put = (k, v) => { try { localStorage.setItem(P + k, String(v)); } catch (e) { /* storage blocked */ } };

/**
 * Puzzles solved, the path's measure (points can be bought; a count is easy to show): solo ones and Play together
 * boards finished (store.roomSolved, once per puzzle), so a player who mostly plays with friends moves along too.
 */
export const solvedCount = () => store.solved('EASY') + store.solved('MEDIUM') + store.solved('HARD') + store.roomSolved;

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
  const marks = readNew();
  // A step open from the start (its number 0 in Remote Config) is nothing new: no New mark for it.
  for (const n of now) { track(n); if (tune(STEPS.find(x => x[0] === n)[1]) > 0) marks[n] = 0; }
  writeNew(marks);
  return new Set(now);
}

/** Visits to home a step's New marks stay for when none of them is tapped. */
export const NEW_VISITS = 3;
const readNew = () => { try { const o = JSON.parse(get('unlockNew') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
const writeNew = o => put('unlockNew', JSON.stringify(o));

/** The opened steps whose things still wear a New mark on home. */
export const newSteps = () => (ladderStart() ? Object.keys(readNew()).filter(n => STEPS.some(s => s[0] === n) && isOpen(n)) : []);

/** The player tapped one of [step]'s new things: its marks go, for good. */
export function seenNew(step) {
  const o = readNew();
  if (!(step in o)) return;
  delete o[step];
  writeNew(o);
}

/** Home opened again (app.js showMenu, before home is drawn): each mark has been looked at once more, and goes after NEW_VISITS. */
export function homeVisit() {
  const o = readNew();
  const keys = Object.keys(o);
  if (!keys.length) return;
  for (const k of keys) { o[k] = (+o[k] || 0) + 1; if (o[k] >= NEW_VISITS) delete o[k]; }
  writeNew(o);
}
