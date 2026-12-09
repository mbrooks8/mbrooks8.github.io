// The wait between the loop closing and the win card (Michael, 2026-12-06, animation audit): the card comes once the
// win's Trace has run (board-celebrate.js playSolved says how long), and a tap on the board brings it right away: the
// Trace and Fill finish at once and the Show plays on behind the card. Nobody has to tap; nobody has to wait.
import { pause, signal } from './testing.js';

/**
 * Runs [run] after [ms], or at the first tap on [area] (the board's frame) before then. The tap is the card's alone:
 * it draws nothing and does not end the Show. Returns a function that calls the wait off (a room's next round).
 */
export function winWait(ms, board, area, run) {
  let done = false;
  const stop = () => {
    done = true;
    clearTimeout(timer);
    area.removeEventListener('pointerdown', tap, true);
  };
  const go = () => {
    if (done) return;
    stop();
    run();
  };
  const tap = e => {
    e.stopPropagation();
    e.preventDefault();
    board.finishSolved();
    signal('win-tap');
    go();
  };
  const timer = setTimeout(go, pause(ms));
  if (ms > 0) area.addEventListener('pointerdown', tap, true);
  return stop;
}
