// The win on the board, in three parts the player picks (wins.js): the Trace runs round the loop, the Fill shades the
// inside, the Show plays over the board. This file times them; winfx-trace/-fill/-show.js draw them; sound.js plays
// each part's own sound.
import { Edge } from './core.js';
import { playWin } from './sound.js';
import { pause } from './testing.js';
import { PLAIN_WIN } from './wins.js';
import { traceTimeAt } from './winfx-trace.js';
import { fillMoves, fillLive } from './winfx-fill.js';
import { showMs, showBurstMs, STILL_SHOW_MS } from './winfx-show.js';

/** Zoomed in when the loop closes? The board first eases back out to show it all, for this long. */
export const ZOOM_OUT_MS = 650;
/** The Fill starts when the Trace is this far through its time. */
export const FILL_AT = 0.7;
/** A board whose whole picture takes this long (ms) to draw gets the plain sweep for a Shop Fill (fillWipe). */
const FILL_WIPE_MS = 40;
/** The win card comes this long after the Trace ends; the Show plays on behind it (Michael, 2026-12-06: was 2200). */
export const CARD_WAIT_MS = 1400;
const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/** Methods of BoardView (mixed in by board.js). */
export class BoardCelebrate {
  /**
   * The win, in the look set on the board ([winLook]: { trace, fill, show }): the Trace runs round the loop, the Fill
   * shades the inside, and (with [celebrate]) the Show plays and each part makes its sound. A zoomed-in board first
   * eases out to the whole board, then it all starts. With reduced motion nothing moves: the Fill is simply there and
   * the Show is one still picture for a moment.
   * [endAfter] (ms, for a video): everything is over that long after the loop closed; the Show fades out just before.
   * [show] false (a board solved before, which pays nothing): the Trace and Fill only, and the card comes as the Trace ends.
   * [whole] (Play together, whose results card covers the board; Michael, 2026-12-09): the card waits for the win,
   * the Show too, until the Show has thinned out: CARD_WAIT_MS after its main burst (winfx-show.js showBurstMs), or
   * its end if that comes first, so the finished board never just sits there (audit 5 w8: about 6 s on a 7x7, not
   * 8.5). Returns how long the win card should wait in ms.
   */
  playSolved({ celebrate = true, endAfter = 0, show = true, whole = false } = {}) {
    const calm = this.clock == null && reducedMotion();
    const look = this.winLook || PLAIN_WIN;
    const zoomMs = this.zoomOutToFit(calm);
    const now = this.now() + zoomMs; // the show starts once the whole board is in view
    this.loopPath = calm ? null : this.orderLoop(this.game);
    const n = this.loopPath ? this.loopPath.length : 0;
    this.traceMs = n ? Math.max(1200, Math.min(2800, 500 + n * 40)) : 0;
    this.traceStart = n ? now : 0;
    this.solvedReveal = 0.0001;
    this.revealStart = now + this.traceMs * FILL_AT;
    // A Shop Fill on a board that is slow to draw (a 30x30 on a phone) keeps the sweep that paints only its new rows:
    // its motion would draw every square of the loop each frame (winfx-shop-fill.js). A replay always moves.
    this.fillWipe = this.clock == null && this.lastFullMs >= FILL_WIPE_MS;
    this.showStart = celebrate && show ? now + this.traceMs : 0;
    this.showEnd = celebrate && endAfter ? now + endAfter : 0; // (a video: the Show fades out here)
    this.showStill = calm;
    this.showSeed = (n * 7919 + (this.game ? this.game.grid.edgeCount : 0) * 31) | 0; // the same show for the same board (a video matches the game)
    this.showCache = {};
    // On the page's own clock the win keeps time itself (board-win.js winClock): a stall pauses it instead of making
    // it jump, and its sound starts with its first smooth frames, so the notes still land on the loop's corners.
    const live = this.clock == null && !this.manual && Object.getPrototypeOf(this).now === this.now;
    this.winSince = this.winLast = live ? performance.now() : 0;
    this.winGap = 0; this.winSeen = 0; this.winHeldBack = 0; this.winSound = null;
    if (celebrate && this.sounds) {
      const ms = this.traceMs || 600;
      const opts = { ...look, corners: this.loopCorners(), fillAt: this.traceMs ? FILL_AT : 0 };
      const go = () => playWin(ms, opts);
      if (live && n) this.winSound = go; else if (zoomMs) setTimeout(go, zoomMs); else go();
    }
    this.invalidate();
    if (whole && this.showStart) return zoomMs + this.traceMs + (calm ? STILL_SHOW_MS + 300 : Math.min(showMs(look.show) + 300, showBurstMs(look.show) + CARD_WAIT_MS));
    return zoomMs + this.traceMs + (this.showStart && !calm ? CARD_WAIT_MS : celebrate && !show ? 250 : 900);
  }

  /**
   * A tap right after the loop closed (win-wait.js; Michael, 2026-12-06): the zoom out, the Trace and the Fill are
   * finished at once and the Show starts now, so the win card never has to wait for them.
   */
  finishSolved() {
    if (this.winSound) { const go = this.winSound; this.winSound = null; go(); }
    const now = this.now();
    if (this.zoomStart) { this.zoomStart = 0; this.resetZoom(); }
    if (this.traceStart && now < this.traceStart + this.traceMs) this.traceStart = now - this.traceMs; // the glow fades from here
    if (this.revealStart) { this.revealStart = 0; this.solvedReveal = 1; }
    if (this.showStart > now) this.showStart = now;
    this.invalidate();
  }

  /**
   * When the Trace turns each corner of the loop, as parts of its time (0..1), for the notes to land on. Null when
   * nothing is traced.
   */
  loopCorners() {
    const path = this.loopPath, g = this.game && this.game.grid;
    if (!path || !g) return null;
    const n = path.length, out = [];
    for (let i = 1; i < n; i++) {
      const a = path[i - 1], b = path[i], c = path[(i + 1) % n];
      const turn = (g.vx[b] - g.vx[a]) * (g.vy[c] - g.vy[b]) - (g.vy[b] - g.vy[a]) * (g.vx[c] - g.vx[b]);
      if (Math.abs(turn) > 1e-6) out.push(traceTimeAt(i / n));
    }
    return out;
  }

  /**
   * Starts easing the view back to the whole board, if the player had zoomed in or moved it.
   * Returns how long that takes (0: already showing it all, or [calm]: it just jumps there).
   */
  zoomOutToFit(calm) {
    this.zoomStart = 0;
    // Fingers already on the board (a drag or pinch when the loop closed) no longer move it until they lift, so the
    // zoom out always happens and the whole win is in view (Michael, 2026-12-09). board-input.js reads this.
    this.heldFingers = new Set(this.pointers ? this.pointers.keys() : []);
    if (this.moving) this.stopMoving(); // the player's own move is over
    const g = this.game && this.game.grid;
    if (!g || !this.w) return 0;
    const fitted = this.scale <= this.fitScale * 1.001 && Math.abs(this.offX - this.fitOffX) < 0.5 && Math.abs(this.offY - this.fitOffY) < 0.5;
    if (fitted || calm) { this.resetZoom(); return 0; }
    this.snapForZoom(); // a slow board slides a picture of itself (board.js)
    // Remember the spot in the middle of the screen (in board units) and the zoom, and slide both to the fitted view.
    this.zoomFrom = { scale: this.scale, x: (this.w / 2 - this.offX) / this.scale, y: (this.h / 2 - this.offY) / this.scale };
    this.zoomStart = this.now(); this.zoomMs = pause(ZOOM_OUT_MS); // (quicker in fast tests)
    this.invalidate();
    return this.zoomMs;
  }

  /** One frame of the zoom out (called by draw). True while it is still moving. */
  stepZoomOut() {
    const g = this.game && this.game.grid;
    if (!this.zoomStart || !g) { this.zoomStart = 0; return false; }
    const t = Math.max(0, Math.min(1, (this.now() - this.zoomStart) / this.zoomMs));
    if (t >= 1) { this.resetZoom(); return false; }
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // ease in and out
    const f = this.zoomFrom;
    this.zoomEase = e;
    const s = f.scale * Math.pow(this.fitScale / f.scale, e); // even steps in zoom, so it doesn't rush at the start
    const x = f.x + ((g.minX + g.maxX) / 2 - f.x) * e, y = f.y + ((g.minY + g.maxY) / 2 - f.y) * e;
    this.scale = s; this.offX = this.w / 2 - x * s; this.offY = this.h / 2 - y * s;
    return true;
  }

  /** The solved loop's vertices in order round the loop, or null. */
  orderLoop(gm) {
    const g = gm && gm.grid;
    if (!g) return null;
    let start = -1;
    for (let e = 0; e < g.edgeCount && start < 0; e++) if (gm.marks[e] === Edge.LINE) start = g.edgeVertices[2 * e];
    if (start < 0) return null;
    // Start from the top-left-most dot on the loop, so it reads like a pencil starting a drawing.
    for (let v = 0; v < g.vertexCount; v++) {
      if (!g.vertexEdges[v].some(e => gm.marks[e] === Edge.LINE)) continue;
      if (g.vy[v] + g.vx[v] * 0.5 < g.vy[start] + g.vx[start] * 0.5) start = v;
    }
    const path = [start];
    let prevE = -1, v = start;
    for (let guard = 0; guard <= g.edgeCount; guard++) {
      const next = g.vertexEdges[v].find(e => e !== prevE && gm.marks[e] === Edge.LINE);
      if (next === undefined) return null;
      v = g.otherEnd(next, v); prevE = next;
      if (v === start) return path;
      path.push(v);
    }
    return null;
  }

  /**
   * The part of the win's Fill that keeps moving on the finished board (winfx-fill.js fillLive: twinkling stars,
   * goldfish), cell by cell, over everything else in the cells. Returns true while something moves.
   */
  drawLiveFill(ctx, st, view) {
    const fill = (this.winLook || PLAIN_WIN).fill;
    if (!st.hatch || st.fxClock == null || !fillMoves(fill)) return false;
    const { g, gm } = st, inside = this.insideCells(gm), limit = g.minY + (g.maxY - g.minY) * this.solvedReveal;
    // A Fill that moves has every cell from the start, each part waiting for its own cell (winfx-shop-fill.js liveShown).
    const moving = this.fillMovesNow(fill), since = this.revealStart ? this.now() - this.revealStart : Infinity;
    for (let c = 0; c < g.cellCount; c++) {
      if (inside[c] && (moving || g.cellCenterY[c] <= limit + 0.5) && view.cellSeen(c)) fillLive(ctx, fill, this.cx(g, c), this.cy(g, c), st.inr, st.fxClock, c * 131, this.night, since);
    }
    return true;
  }

  /**
   * Cells inside the drawn loop: everything not reachable from the border without crossing fence. Worked out once
   * for the fences as they are (a win asks every frame), and again only when a fence changed.
   */
  insideCells(gm) {
    const g = gm.grid, m = gm.marks, C = this.insideCache;
    let h = m.length | 0;
    for (let e = 0; e < m.length; e++) if (m[e] === Edge.LINE) h = Math.imul(h ^ e, 0x9E3779B1) + 0x7F4A7C15 | 0;
    if (C && C.gm === gm && C.h === h) return C.cells;
    this.insideRuns = (this.insideRuns || 0) + 1; // for the tests
    const outside = new Uint8Array(g.cellCount);
    const stack = [];
    for (let e = 0; e < g.edgeCount; e++) {
      if (g.edgeCells[e].length === 1 && gm.marks[e] !== Edge.LINE) {
        const c = g.edgeCells[e][0];
        if (!outside[c]) { outside[c] = 1; stack.push(c); }
      }
    }
    while (stack.length) {
      const c = stack.pop();
      for (const e of g.cellEdges[c]) {
        if (gm.marks[e] === Edge.LINE) continue;
        for (const n of g.edgeCells[e]) if (!outside[n]) { outside[n] = 1; stack.push(n); }
      }
    }
    const cells = Array.from(outside, o => !o);
    this.insideCache = { gm, h, cells };
    return cells;
  }
}
