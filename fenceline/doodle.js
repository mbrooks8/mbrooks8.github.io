// Doodle (Michael, 2026-12-16: "something that requires very little thinking", to play before bed; 2026-12-17: "it's
// mostly solved but then you need to fix some stuff that is wrong"): an Easy board that opens with its loop drawn and a
// few things wrong, some pieces missing and some stray fences. A tap on a stray fence erases it, a tap on a missing gap
// draws it, and every other tap does nothing, so it never gets worse. After a quiet while one thing to fix glows.
// No timer, tools, points, Clean, ads, History, tasks or saved game: the loop's Trace, then a small card with Next doodle
// and Home. Home's level row has it as a fourth word (app.js). docs/doodle.md.
import { Edge } from './core.js';
import { el, button } from './ui.js';
import { icon } from './icons.js';
import { footCard, footed } from './card-foot.js';
import { pause } from './testing.js';

/** How long the board waits, untouched, before one thing to fix glows. */
export const NUDGE_MS = 20000;

/** How many things are wrong on a loop of [n] pieces: 2 to 6, about one for every 10 pieces. */
export const faultCount = n => Math.max(2, Math.min(6, Math.round(n / 10)));

/** A small seeded random (the same board always breaks the same way). */
function rng(seed) {
  let s = (Number(seed) >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Draws the answer on the fresh game [g] with a few faults: about half the faults are missing pieces, the rest stray
 * fences that touch the loop. Not an undo step. Returns { missing, extra } (edge lists).
 */
export function breakLoop(g) {
  const gr = g.grid, sol = g.solution, rand = rng(g.puzzle.seed);
  const loop = [], onLoop = new Set();
  for (let e = 0; e < gr.edgeCount; e++) if (sol[e]) { loop.push(e); onLoop.add(gr.edgeVertices[2 * e]); onLoop.add(gr.edgeVertices[2 * e + 1]); }
  const k = faultCount(loop.length), want = Math.ceil(k / 2);
  const take = (list, n) => { const a = list.slice(), out = []; while (a.length && out.length < n) out.push(a.splice(Math.floor(rand() * a.length), 1)[0]); return out; };
  const missing = take(loop, want);
  const near = [];
  for (let e = 0; e < gr.edgeCount; e++) if (!sol[e] && (onLoop.has(gr.edgeVertices[2 * e]) || onLoop.has(gr.edgeVertices[2 * e + 1]))) near.push(e);
  const extra = take(near, k - missing.length);
  g.autoCross = false;
  const gone = new Set(missing);
  for (const e of loop) if (!gone.has(e)) g.setMark(e, Edge.LINE);
  for (const e of extra) g.setMark(e, Edge.LINE);
  g.undoStack.length = 0; g.redoStack.length = 0;
  return { missing, extra };
}

/** What still needs fixing: a missing piece or a stray fence (missing first). */
export function faults(g) {
  const out = [];
  for (let e = 0; e < g.grid.edgeCount; e++) if (g.solution[e] && g.marks[e] !== Edge.LINE) out.push(e);
  for (let e = 0; e < g.grid.edgeCount; e++) if (!g.solution[e] && g.marks[e] === Edge.LINE) out.push(e);
  return out;
}

/** Only a fix takes a tap: a stray fence (erased) or a missing gap (drawn). A long-press (an X) never does. */
export const doodleTap = (g, edge, long) => !long && !!g && (g.solution[edge] ? g.marks[edge] !== Edge.LINE : g.marks[edge] === Edge.LINE);

/** The board in Doodle: no X, no Draw pen, no sketch, and only fixes answer a tap. */
export function doodleBoard(board, g) {
  g.autoCross = false;
  board.crossPen = false; board.drawPen = false; board.guessPen = false; board.tintPen = false;
  board.allowTap = (edge, long) => doodleTap(g, edge, long);
}

/** After each change: nothing glows, and after a quiet while one thing to fix does. */
export function doodleNudge(board, g) {
  clearTimeout(board.doodleTimer);
  board.setGuide([], false);
  if (!g || g.isSolved()) return;
  board.doodleTimer = setTimeout(() => {
    if (board.game !== g || g.isSolved()) return;
    const f = faults(g);
    if (f.length) board.setGuide([f[0]], false);
  }, pause(NUDGE_MS));
}

/** The card after a doodle: a moon, the shaded Next doodle and a quiet Home. No numbers. */
export function doodleCard({ next, home }) {
  const fc = footCard('wincard doodlecard');
  fc.setRows(el('div', { class: 'doodlemoon', 'aria-hidden': 'true' }, icon('moon', 40, 'var(--hint)', 1.8)));
  fc.setFoot(button('Next doodle', next, { size: 21, kind: 'primary' }), [button('Home', home, { size: 17, kind: 'link' })]);
  return { node: fc.node, shown: () => footed(fc.node) };
}
