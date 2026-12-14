// A new player's Next puzzle steps up by itself (Michael, 2026-12-02, retention audit): on a plain square Easy, after
// a 5×5 Next puzzle gives 5×5 again, then 7×7. A 3×3 stays a 3×3 (Michael, 2026-12-14: "when starting with the 3x3
// and you press next puzzle it dumps you into a 5x5"). No note about the picks on home interrupts the game (Michael,
// 2026-12-14: "keep that silent"): home marks what is new instead (unlock-marks.js). After that (or for anyone with
// 12 solves) Next puzzle is the same board again.
import { store } from './store.js';

/** Solves after which nobody is a new player any more, whatever they played. */
export const STEP_SOLVES = 12;

const solved = () => store.solved('EASY') + store.solved('MEDIUM') + store.solved('HARD');

/**
 * The board Next puzzle should give after a win on [p] (a plain square Easy, no dice): {w, h}, or null to
 * keep the same board. Moves the player's step along (store.stepUp: 0 start, 1 one 5×5 done, 2 finished).
 */
export function nextStep(p, plainSquare) {
  if (!plainSquare || (p.difficulty || 'EASY') !== 'EASY' || p.width !== p.height) return null;
  if (store.stepUp >= 2 || solved() >= STEP_SOLVES) return null;
  if (p.width !== 5) return null;
  if (store.stepUp < 1) { store.stepUp = 1; return { w: 5, h: 5 }; }
  store.stepUp = 2;
  return { w: 7, h: 7 };
}
