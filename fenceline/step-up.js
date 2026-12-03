// A new player's Next puzzle steps up by itself (Michael, 2026-12-02, retention audit): after the lessons' 3×3,
// Next puzzle on a plain square Easy gives 5×5, 5×5 again, then 7×7 with one note about the picks on home,
// instead of 3×3 boards for ever. After that (or for anyone with 12 solves) Next puzzle is the same board again.
import { store } from './store.js';

/** Solves after which nobody is a new player any more, whatever they played. */
export const STEP_SOLVES = 12;
export const STEP_NOTE = 'You can pick any shape and size on the first page.';

const solved = () => store.solved('EASY') + store.solved('MEDIUM') + store.solved('HARD');

/**
 * The board Next puzzle should give after a win on [p] (a plain square Easy, no dice): {w, h, note?}, or null to
 * keep the same board. Moves the player's step along (store.stepUp: 0 start, 1 one 5×5 done, 2 finished).
 */
export function nextStep(p, plainSquare) {
  if (!plainSquare || (p.difficulty || 'EASY') !== 'EASY' || p.width !== p.height) return null;
  if (store.stepUp >= 2 || solved() >= STEP_SOLVES) return null;
  if (p.width === 3) return { w: 5, h: 5 };
  if (p.width !== 5) return null;
  if (store.stepUp < 1) { store.stepUp = 1; return { w: 5, h: 5 }; }
  store.stepUp = 2;
  return { w: 7, h: 7, note: STEP_NOTE };
}
