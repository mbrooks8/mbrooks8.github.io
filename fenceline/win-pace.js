// While a win plays on the board (board-win.js says so every frame), a living paper steps at its slower rate, about
// 30 a second, so the Trace, Fill and Show get the phone's time; a quarter second after the last frame of the win it
// is back at 60 (paperfx.js; audit 5, 2026-12-10).
let until = 0;
/** The board: a frame of a win was just drawn. */
export const winBusy = (ms = 250) => { until = performance.now() + ms; };
/** Is a win playing right now? */
export const winIsBusy = () => performance.now() < until;
