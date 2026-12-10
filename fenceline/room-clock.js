// Co-op: one clock for the room (audit 5 n5). The host's time so far rides with every whole board (STATE, coop-board.js),
// so a friend who joins, a phone that opens the app again and a solo board turned into a room all show the room's
// time, and a solved board's time is the host's exactly: every results card says one time. Older hosts send none.

/** ctx: the game screen's shared state (game, resumedAt). counting(): a 3-2-1 runs. onFinal(): a solved board's time changed (redraw the results). */
export function createRoomClock(ctx, counting, onFinal) {
  /** The room's time so far on this phone, in ms (the timer's, with what has run since it was last banked). */
  const now = () => {
    const g = ctx.game;
    const running = g && !g.isSolved() && !counting() && ctx.resumedAt > 0 && document.visibilityState === 'visible';
    return g ? Math.round(g.elapsedMs + (running ? performance.now() - ctx.resumedAt : 0)) : 0;
  };
  /** Guest: the host's time came with the board. A board still open follows it when it is a second or more off; a solved one takes it exactly. */
  const take = ms => {
    const g = ctx.game;
    if (!g || (g.isSolved() ? g.elapsedMs === ms : Math.abs(now() - ms) < 1000)) return;
    g.elapsedMs = ms; ctx.resumedAt = performance.now();
    if (g.isSolved()) onFinal();
  };
  return { now, take };
}
