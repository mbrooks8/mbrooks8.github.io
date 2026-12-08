// Watching a friend's solo board (Michael, 2026-12-08: "I can't watch them play", from a friend card that said
// "annomaly is solving a puzzle."). A solo board has no room, so there is no room to join: the friend's own phone sends
// its board down the same line the watcher's hi came in on (friends-net.js), and keeps that line open. Only for a
// proven friend, only with Show friends what I'm playing on, and at most watch_max at once, as with rooms.
//
// What goes down the line (JSON, never sealed: the line is the one the proven hi came in on, and it is end-to-end):
//   { sw: 'B', z: puzzle (room.js puzzleText), mk: one digit per gap }   a board, at the start and with each new one
//   { sw: 'M', mk }                                                       the fences and X marks changed
//   { sw: 'E' }                                                           left the board: nothing more to watch
// The player's phone looks at its board a few times a second while someone watches and sends what changed, so every
// way a mark can change (a tap, Undo, a hint, Clear mistakes, Start over) reaches the watcher the same way. Sketches
// (Guess, Tint) are not marks and never go. Nothing comes back: the watcher's phone sends nothing on the line.
import { puzzleText, parsePuzzle } from './room.js';
import { tune } from './config.js';

/** How often the board is looked at while someone watches. */
export const LOOK_MS = 200;
/** The biggest message a watcher takes. */
const MAX = 200000;

let source = null;
/** The game screen has a solo board friends may watch: [fn]() -> its Game, or null. Returns a function that takes it away. */
export function setSoloSource(fn) { source = fn; return () => { if (source === fn) { source = null; tick(); } }; }
const current = () => { try { return source ? source() : null; } catch (_) { return null; } };

const lines = new Set();
let timer = 0, lastGame = null, lastMarks = '';
/** How many friends are watching this phone's solo board (the ⋯ menu's quiet line, room-watch.js watchingText). */
export const soloWatching = () => lines.size;

/** One digit per gap: 0 open, 1 fence, 2 X. */
export function marksText(game) { let s = ''; for (const m of game.marks) s += m; return s; }
const boardMsg = g => JSON.stringify({ sw: 'B', z: puzzleText(g.puzzle), mk: marksText(g) });
const send = (line, text) => { try { line.send(text); } catch (_) { drop(line); } };
const sendAll = text => { for (const l of [...lines]) send(l, text); };

function drop(line) {
  if (!lines.delete(line)) return;
  try { line.close(); } catch (_) { /* gone */ }
  if (!lines.size) { clearInterval(timer); timer = 0; lastGame = null; }
}

/** Looks at the board and tells every watcher what changed; with no board any more, says so and hangs up. */
export function tick() {
  if (!lines.size) return;
  const g = current();
  if (!g) { sendAll(JSON.stringify({ sw: 'E' })); for (const l of [...lines]) drop(l); return; }
  if (g !== lastGame) { lastGame = g; lastMarks = marksText(g); sendAll(boardMsg(g)); return; }
  const mk = marksText(g);
  if (mk !== lastMarks) { lastMarks = mk; sendAll(JSON.stringify({ sw: 'M', mk })); }
}

/** A proven friend asks to watch: 'ok' (this phone has a solo board to show), 'full', or '' (nothing to watch). */
export function soloAnswer() {
  const g = current();
  if (!g || g.isSolved()) return '';
  return lines.size >= tune('watch_max') ? 'full' : 'ok';
}

/** After the 'ok' answer went down [line]: it gets the board now, and every change from here on. */
export function addSoloWatcher(line) {
  const g = current();
  if (!g || lines.has(line)) return false;
  lines.add(line);
  const gone = () => drop(line);
  try { line.on('close', gone); line.on('error', gone); } catch (_) { /* a test's line */ }
  send(line, boardMsg(g));
  if (!lastGame) { lastGame = g; lastMarks = marksText(g); }
  if (!timer) timer = setInterval(tick, LOOK_MS);
  return true;
}

/** Tests: forget every watcher. */
export function stopSoloWatch() { for (const l of [...lines]) drop(l); }

/**
 * The watcher's side: one message off the line, checked. { t: 'board', puzzle, marks } / { t: 'marks', marks } /
 * { t: 'end' }, or null for anything odd. [edges]: the board's gap count, so a marks line must fit it.
 */
export function readSolo(raw, edges = -1) {
  let m;
  try { m = typeof raw === 'string' && raw.length < MAX ? JSON.parse(raw) : null; } catch (_) { return null; }
  if (!m || typeof m !== 'object') return null;
  const marks = s => typeof s === 'string' && /^[012]*$/.test(s);
  if (m.sw === 'E') return { t: 'end' };
  if (m.sw === 'M' && marks(m.mk) && edges >= 0 && m.mk.length === edges) return { t: 'marks', marks: m.mk };
  if (m.sw === 'B' && typeof m.z === 'string' && marks(m.mk)) {
    let puzzle;
    try { puzzle = parsePuzzle(m.z); } catch (_) { return null; }
    if (!puzzle || puzzle.grid.edgeCount !== m.mk.length) return null;
    return { t: 'board', puzzle, marks: m.mk };
  }
  return null;
}
