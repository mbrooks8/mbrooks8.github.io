// While a win plays on the board (board-win.js says so every frame), a living paper steps at its slower rate, about
// 30 a second, so the Trace, Fill and Show get the phone's time; a quarter second after the last frame of the win it
// is back at 60 (paperfx.js; audit 5, 2026-12-10).
// A win also starts with a cheer the paper can join (Michael's pick p5, 2026-12-17): the first frame of a win after a
// quiet second is the moment the loop closed, and winBegan() says when that was.
let until = 0, began = -Infinity;
const QUIET_MS = 1000;
/** The board: a frame of a win was just drawn. */
export const winBusy = (ms = 250) => { const now = performance.now(); if (now - until > QUIET_MS) began = now; until = now + ms; };
/** When the win now playing, or the last one, began (performance.now(); -Infinity before the first). */
export const winBegan = () => began;
/** Is a win playing right now? */
export const winIsBusy = () => performance.now() < until;
