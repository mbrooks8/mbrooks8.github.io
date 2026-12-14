// Game Stats and Events for the player's Play Games profile (Android app, signed in to Play Games; docs/game-stats.md).
// Game Stats: one event per thing that happened ("puzzle_solved" with its board, time, points...); Play adds them up
// into the stats set in Play Console (Grow users > Play Games Services > Game Stats). Events: plain counters (Play
// Console > Events), ids in games.xml as ev_*. The names and properties here must match Play Console exactly, or Play
// drops the event: the list is store/game-stats/PlayerGameEvent.csv. Per-event values only, never running totals
// (Google's rule), except progressUpdate, which is meant to carry the player's current total.
// Nothing here may count bought points or watching an ad (Google's rule too), and made puzzles never count (MAK-05).
import { Edge } from './core.js';
import { gamesStat, gamesEvent } from './native.js';

const SHAPES = { SQUARE: 'square', HEX: 'hexagon', TRIANGLE: 'triangle', CAIRO: 'cairo' };
const int = (n) => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);
/** A tiling's name as the stats know it ('hexagon'), from the core's ('HEX'). */
export const shapeWord = (name) => SHAPES[name] || 'square';

/**
 * The puzzle_solved event's properties for a finished game [g]. mode: solo, daily, coop or versus; points: what the
 * win paid (0 on a board paid before); players: how many took part; place: 1 for a race won, else 0.
 */
export function solvedProps(g, { mode = 'solo', points = 0, players = 1, place = 0, clean = false } = {}) {
  const p = g.puzzle, s = p.shape, t = s.tiling || s;
  let fences = 0;
  for (let e = 0; e < g.marks.length; e++) if (g.marks[e] === Edge.LINE) fences++;
  return {
    mode, shape: shapeWord(t.name), outline: s.outline ? String(s.outline.name).toLowerCase() : 'none',
    difficulty: String(p.difficulty || 'EASY').toLowerCase(), board_size: `${p.width}x${p.height}`,
    cells: int(g.grid.cellCount), seconds: int(g.elapsedMs / 1000), clean: !!clean, hints: int(g.hintsUsed),
    points: int(points), fence_pieces: fences, players: Math.max(1, int(players)), place: int(place),
  };
}

// A race's place comes from the host after the loop closes, so a versus win waits for it (raceWon), or for the
// next board, or two minutes, and then goes with place 0.
const HOLD_MS = 120000;
let held = null, heldTimer = 0;
function sendHeld(place) {
  if (!held) return;
  clearTimeout(heldTimer);
  const props = { ...held, place };
  held = null;
  gamesStat('puzzle_solved', props);
}

/** A board was finished and counted (not a lesson, not a made puzzle, not one paid before on this phone). */
export function puzzleSolved(g, o) {
  sendHeld(0);
  const props = solvedProps(g, o);
  gamesEvent('puzzle_solved');
  if (props.clean) gamesEvent('clean_solve');
  if (props.mode === 'coop') gamesEvent('coop_solved');
  if (props.mode !== 'versus') { gamesStat('puzzle_solved', props); return; }
  held = props;
  heldTimer = setTimeout(() => sendHeld(0), HOLD_MS);
}
/** This phone finished a race first (play.js payWinner: once a round). */
export function raceWon() { gamesEvent('race_won'); sendHeld(1); }

/** Today's daily, the first time today: the streak it made (rain days included), its time and whether it was clean. */
export function dailyDone(g, streak, clean) {
  gamesEvent('daily_done');
  gamesStat('daily_completed', { streak: int(streak), seconds: int(g.elapsedMs / 1000), clean: !!clean });
}
/** The player's running numbers: at the start (once signed in) and after each win. currentProgress is the points total. */
export function progress(points, solved, bestStreak) {
  gamesStat('progressUpdate', { currentProgress: int(points), puzzles_solved: int(solved), best_streak: int(bestStreak) });
}
/** A hint was taken (or wrong marks erased, which counts as one) on a real board. */
export const hintUsed = () => gamesEvent('hint_used');
/** An achievement was collected (goals.js collect). */
export const achievementEarned = (id) => gamesStat('achievement_earned', { achievement: String(id) });
/** A daily or weekly task was collected. */
export const taskDone = (period) => gamesStat('task_completed', { period });
/** Stars landed on a board's mark (marks.js); key is the kind of board ("SQUARE_10x10_MEDIUM"). */
export function markEarned(key, stars) { if (stars > 0) gamesStat('mark_earned', { board_kind: String(key), stars: int(stars) }); }
/** A new page in the Tricks notebook; shape is the one shape it is for, or 'any'. */
export const trickFound = (id, shape) => gamesStat('trick_found', { trick: String(id), shape });
/** The player made a puzzle (Make a puzzle). */
export function puzzleMade(shape, difficulty) {
  gamesEvent('puzzle_made');
  gamesStat('puzzle_made', { shape: shapeWord((shape && (shape.tiling || shape).name) || ''), difficulty: String(difficulty || 'EASY').toLowerCase() });
}
/** A friend solved a puzzle this player made. */
export const madeSolvedByFriend = () => gamesStat('made_puzzle_solved', { by_friend: true });
