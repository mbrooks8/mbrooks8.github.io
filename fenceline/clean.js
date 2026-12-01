// The Clean stamp (Michael, 2026-11-30): when a finished board was played clean (taps.js, docs/scoring.md), a big
// stamp lands at the top left of the finish screen (on the results card's corner in Play together), after the win show, with a thunk. Nothing to tap: it only shows.
import { el } from './ui.js';
import { play } from './sound.js';

let current = null;

/**
 * Stamps "Clean" on the screen (once; a second call does nothing until clearClean). [card]: on that card's top
 * right corner instead (Play together's results card, so it never covers the players' names).
 */
export function stampClean(buzz = null, card = null) {
  if (current) return current;
  current = el('div', { class: 'cleanstamp' + (card ? ' oncard' : ''), role: 'img', 'aria-label': 'Clean! Bonus points for playing clean' },
    el('span', { text: 'Clean' }));
  (card || document.body).append(current);
  // The thunk lands with the stamp (the animation's 60% mark).
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => { if (!current) return; play('stamp'); if (buzz) buzz(35); }, reduce ? 0 : 230);
  return current;
}

/** Takes the stamp away (a new board, leaving the screen). */
export function clearClean() {
  if (current) current.remove();
  current = null;
}
