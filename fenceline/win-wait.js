// The wait between the loop closing and the win card (Michael, 2026-12-06, animation audit): the card comes once the
// win's Trace has run (board-celebrate.js playSolved says how long), and a tap on the board brings it right away: the
// Trace and Fill finish at once and the Show plays on behind the card. Nobody has to tap; nobody has to wait.
import { pause, signal } from './testing.js';

/**
 * Runs [run] after [ms], or at the first tap on [area] (the board's frame) before then. The tap is the card's alone:
 * it draws nothing and does not end the Show. Returns a function that calls the wait off (a room's next round).
 *
 * Play together gives [rest] (Michael, 2026-12-10: "I'm still tapping and dragging around [when the board completes
 * and] the score board showed up too fast"): in a room the loop can close under a finger that is still playing, so
 * a tap brings the card only once `rest.lock` ms have gone by since the loop closed and the fingers have been off
 * the board for `rest.quiet` ms. Taps and drags before that are play that came late: they do nothing at all.
 */
export function winWait(ms, board, area, run, rest = null) {
  let done = false;
  const now = () => performance.now();
  const lockEnd = rest ? now() + pause(rest.lock) : 0, quiet = rest ? pause(rest.quiet) : 0;
  let touched = rest ? now() : 0, down = rest && board.pointers ? board.pointers.size : 0; // the last time a finger was on the board, and how many are on it now
  const MOVES = ['pointermove', 'pointerup', 'pointercancel'];
  const touch = e => {
    if (e.type !== 'pointermove') down = Math.max(0, down - 1);
    else if (!down && !e.buttons) return; // a mouse passing over is no finger
    touched = now();
  };
  const open = () => !rest || (now() >= lockEnd && !down && now() - touched >= quiet);
  const stop = () => {
    done = true;
    clearTimeout(timer);
    area.removeEventListener('pointerdown', tap, true);
    for (const t of MOVES) area.removeEventListener(t, touch, true);
  };
  const go = (now = false) => {
    if (done) return;
    // The win paused for a stall (board-win.js winClock): the card waits as much longer, so it still comes on cue.
    const later = board.takeWinShift ? board.takeWinShift() : 0;
    if (later > 1 && !now) { timer = setTimeout(go, later); return; }
    stop();
    run();
  };
  const tap = e => {
    e.stopPropagation();
    e.preventDefault();
    const ok = open();
    if (rest) { down++; touched = now(); }
    if (!ok) { signal('win-tap-early'); return; }
    board.finishSolved();
    signal('win-tap');
    go(true);
  };
  let timer = setTimeout(go, pause(ms));
  if (ms > 0) {
    area.addEventListener('pointerdown', tap, true);
    if (rest) for (const t of MOVES) area.addEventListener(t, touch, true);
  }
  stop.open = open; // would a tap bring the card right now? (tests)
  return stop;
}
