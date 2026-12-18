// The win, drawn over the board's saved picture (audit 5, 2026-12-10). Until then every picture of a win drew the
// whole board again (every fence, number and dot, and the shading cell by cell), though only the Trace, the Fill's
// edge or the Show moved. Now the board stays a saved picture (board-layers.js) and the win plays on the see-through
// layer over it, wiped and put together again each frame from a few pictures that are each drawn only when they change:
//   the board's canvas   paper, guide lines, the Fill's shading, fences and X marks (tiles; the Fill sweeping down
//                        only paints the rows it reached)
//   the layer, in order  a Fill that moves, cell by cell, with the fences' picture over it (only while it moves: 2 s)
//                        moving pencils (their own picture, stepped about 18 times a second, as while playing)
//                        the Trace
//                        dots and numbers (a picture, drawn once: they sit over the Trace)
//                        creatures and a Fill's twinkling part (a picture, drawn again only when they move)
//                        pings, friends' marks, the Show
// A video, a replay and a board with a hint or lesson glow still draw it all (draw() in board-draw.js), with the same
// drawWinTrace / drawFill / drawWinShow, so both ways give the same picture.
// When the win card takes the board's room mid-Show, the board keeps its picture and shows it smaller until the win
// is over (holdWin), instead of drawing itself again at the new size under the Show.
import { PLAIN_WIN } from './wins.js';
import { drawTrace, traceEase, GLOW_FADE_MS } from './winfx-trace.js';
import { fillCell, fillMoves, fillLive, fillHasMotion, fillFrame } from './winfx-fill.js';
import { SHOP_FILL_MOTIONS } from './winfx-shop-fill.js';
import { drawShow } from './winfx-show.js';
import { FX_STEP_MS, CRITTER_STEP_MS } from './board-draw.js';
import { winBusy } from './win-pace.js';

/**
 * A frame this much later than the one before (ms), and STALL_X times the usual gap, is a stall (the loop closing pays
 * and counts the win; the card arriving builds itself; a slow phone painting a big board): the win waits for it
 * instead of jumping ahead. A phone that is simply slow has long frames all the time, and its win keeps its length.
 */
const STALL_MS = 70, STALL_X = 3;

/** How long a frame of the zoom out may spend painting the board as it will be after it (ms; prepaintWin). */
const PREP_MS = 8;
const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/** How long until a picture that moves is drawn again: its usual step, longer when it is slow to draw (at most 40% of the time). */
const pace = (step, cost) => Math.min(110, Math.max(step, cost * 2.5));

/** Methods of BoardView (mixed in by board.js). */
export class BoardWin {
  /** Is a win playing on this board right now: the zoom out, the Trace, the Fill coming in, the Show? */
  winPlaying() { return !!(this.zoomStart || (this.traceStart && this.loopPath) || this.revealStart || this.showStart); }

  /**
   * Before each frame of a win on the page's clock (board.js): after a stall, every part of the win starts that much
   * later, so it goes on from where the last frame left it. The win's sound starts on its second frame (the first
   * paints the win's pictures) as the Trace starts, not when the loop closed.
   */
  winClock() {
    if (!this.winPlaying() || this.clock != null || this.manual) {
      this.winSince = 0;
      if (this.winSound) { const go = this.winSound; this.winSound = null; go(); }
      return;
    }
    const t = performance.now(), gap = t - this.winLast, usual = this.winGap || 1000 / 60, top = Math.max(STALL_MS, usual * STALL_X);
    if (gap > top) this.shiftWin(gap - Math.min(usual, 33));
    this.winGap = usual * 0.8 + Math.min(gap, top) * 0.2; // (a phone whose every frame is slow soon counts them as usual)
    this.winLast = t;
    this.winSeen++;
    if (this.winSound && this.winSeen >= 2 && this.now() >= (this.traceStart || 0) - 20) { const go = this.winSound; this.winSound = null; go(); }
  }

  /** Every part of the win starts [ms] later (a stall); win-wait.js waits that much longer for the card too (takeWinShift). */
  shiftWin(ms) {
    for (const k of ['zoomStart', 'traceStart', 'revealStart', 'showStart', 'showEnd']) if (this[k]) this[k] += ms;
    this.winHeldBack += ms;
    this.winStalls = (this.winStalls || 0) + 1; // for the tests
  }

  /** How long the win was held back by stalls since the last ask (win-wait.js). */
  takeWinShift() { const ms = this.winHeldBack || 0; this.winHeldBack = 0; return ms; }

  /** The Trace running round the loop (winfx-trace.js), then fading. True while it still has frames to come. */
  drawWinTrace(ctx, st) {
    if (!this.traceStart || !this.loopPath) return false;
    const now = this.now();
    if (now < this.traceStart) return true; // still zooming out
    const { g, pal, lineW } = st;
    const t = (now - this.traceStart) / this.traceMs;
    const path = this.loopPath, n = path.length;
    const fade = t <= 1 ? 1 : Math.max(0, 1 - (now - this.traceStart - this.traceMs) / GLOW_FADE_MS);
    if (fade <= 0) { this.traceStart = 0; return false; }
    drawTrace(ctx, (this.winLook || PLAIN_WIN).trace, {
      pt: i => { const v = path[i % n]; return [this.sx(g, v), this.sy(g, v)]; },
      n, f: traceEase(t), fade, lineW, hint: pal.hint, night: this.night, seed: n, ms: now - this.traceStart, traceMs: this.traceMs,
    });
    return true;
  }

  /** The Show, over everything (winfx-show.js). It is drawn from the clock alone. True while it still has frames to come. */
  drawWinShow(ctx, st) {
    if (!this.showStart) return false;
    const { g, unit } = st;
    const e = this.now() - this.showStart, left = this.showEnd ? this.showEnd - this.now() : Infinity;
    if (left <= 0) { this.showStart = 0; this.showCache = null; }
    else if (e >= 0) {
      const going = drawShow(ctx, (this.winLook || PLAIN_WIN).show, e, {
        w: this.w, h: this.h, seed: this.showSeed, night: this.night, still: this.showStill, light: this.lightShow, cache: this.showCache, fade: Math.min(1, left / 500),
        colors: this.confettiColors || [this.pencilColor, this.palette.hint, this.palette.done],
        // An event Show's scene follows the solved loop on screen (event-scenes-kit.js).
        unit, loop: this.loopPath ? { pts: this.loopPath.map(v => [this.sx(g, v), this.sy(g, v)]) } : null,
      });
      if (!going) { this.showStart = 0; this.showCache = null; }
    }
    return !!this.showStart;
  }

  /** Does Fill [id] move as it comes in on this win (not a Shop Fill on a board slow to draw: board-celebrate.js fillWipe)? */
  fillMovesNow(id) { return fillHasMotion(id) && !(this.fillWipe && SHOP_FILL_MOTIONS[id]); }

  /**
   * The finished Fill as one picture of the screen, made once a win (a Shop Fill's motion shows parts of it each
   * frame, winfx-shop-fill.js, instead of drawing every pattern again): { c, d }, the canvas and its device pixels.
   */
  finishedFill(st, view, inside, fill) {
    const { g, unit } = st, d = this.dpr, W = this.canvas.width, H = this.canvas.height;
    const key = [fill, W, H, d, this.scale, this.offX, this.offY, this.pencilColor, this.night, st.gm].join('|');
    const F = this.fillPic;
    if (F && F.key === key && F.gm === st.gm) return F;
    const c = (F && F.c) || document.createElement('canvas');
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.setTransform(d, 0, 0, d, 0, 0);
    for (let k = 0; k < g.cellCount; k++) {
      if (!inside[k] || !view.cellSeen(k)) continue;
      const vs = g.cellVertices[k];
      x.save(); x.beginPath();
      vs.forEach((v, i) => i === 0 ? x.moveTo(this.sx(g, v), this.sy(g, v)) : x.lineTo(this.sx(g, v), this.sy(g, v)));
      x.closePath(); x.clip();
      let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
      for (const v of vs) { const px = this.sx(g, v), py = this.sy(g, v); l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py); }
      fillCell(x, fill, { l, t, r, b }, this.pencilColor, unit / 6, k * 131, this.night);
      x.restore();
    }
    this.fillPaints = (this.fillPaints || 0) + 1; // for the tests
    return (this.fillPic = { key, gm: st.gm, c, d });
  }

  /** Solved: fills the inside of the loop (winfx-fill.js; pencil shading unless the player picked another), as far down as it has come. */
  drawFill(ctx, st, view) {
    const { g, gm, unit } = st;
    const inside = this.insideCells(gm);
    const limit = g.minY + (g.maxY - g.minY) * this.solvedReveal;
    const fill = (this.winLook || PLAIN_WIN).fill;
    // A Fill that moves (an event's) draws every cell from the start, each by its own time (winfx-fill.js fillFrame).
    const at = this.revealStart && st.fxClock != null && this.fillMovesNow(fill) ? fillFrame(g, inside, this.now() - this.revealStart, c => this.cx(g, c), c => this.cy(g, c), st.inr, this.lastPieceAt(gm)) : null;
    const pic = at && SHOP_FILL_MOTIONS[fill] ? this.finishedFill(st, view, inside, fill) : null;
    if (!at) this.fillPic = null;
    for (let c = 0; c < g.cellCount; c++) {
      if (!inside[c] || (!at && g.cellCenterY[c] > limit + 0.5) || !view.cellSeen(c)) continue;
      const vs = g.cellVertices[c];
      ctx.save();
      ctx.beginPath();
      vs.forEach((v, i) => i === 0 ? ctx.moveTo(this.sx(g, v), this.sy(g, v)) : ctx.lineTo(this.sx(g, v), this.sy(g, v)));
      ctx.closePath();
      ctx.clip();
      let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
      for (const v of vs) { const x = this.sx(g, v), y = this.sy(g, v); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
      fillCell(ctx, fill, { l, t, r, b }, this.pencilColor, unit / 6, c * 131, this.night, at && at(c), pic);
      // Nothing moves (reduced motion, the small overview): a fill's moving part is simply drawn once, here.
      if (st.fxClock == null && fillMoves(fill)) fillLive(ctx, fill, this.cx(g, c), this.cy(g, c), st.inr, 0, c * 131, this.night);
      ctx.restore();
    }
  }

  /**
   * One frame of the win from the saved picture. False when it can't be (the board is easing out, or has no layer
   * over it because it isn't on the page): draw() then draws it all, as before.
   */
  drawWinLayered(ctx, st) {
    if (this.zoomStart || !this.topCanvas()) return false;
    // A Fill that moves: for its two seconds the fences come off the saved picture, so the cells can move under them.
    const motion = st.hatch && !!this.revealStart && st.fxClock != null && this.fillMovesNow((this.winLook || PLAIN_WIN).fill);
    let held = this.winHeld;
    if (held && (held.game !== st.gm || held.dpr !== this.dpr || motion || this.moving || this.scale !== this.fitScale)) held = this.winHeld = null;
    const wst = { ...st, win: true, cut: motion ? 2 : 1, noFill: motion, held: !!held };
    this.lastLayered = true;
    this.drawLayered(ctx, wst);
    if (held) this.drawHeld(ctx, held);
    this.drawWinOver(wst, held);
    this.winFrames = (this.winFrames || 0) + 1; // for the tests
    winBusy();
    this.invalidate(); // the next frame: the win moves on, or (once it is over) the board goes back to its usual picture
    return true;
  }

  /** The win's pictures for the board as it is now (made again when the board moved or changed), as drawWinOver keeps them. */
  winPicsFor(st, held) {
    const gm = st.gm;
    let h = gm.marks.length | 0;
    for (let e = 0; e < gm.marks.length; e++) h = Math.imul(h ^ (gm.marks[e] + (gm.hinted[e] ? 4 : 0)), 0x9E3779B1) + e | 0;
    const key = [this.layerKey({ ...st, hatch: false, cut: 0 }), this.offX, this.offY, h, held ? 1 : 0, st.guess ? [...st.guess].join(',') : ''].join('|');
    let P = this.winPics;
    if (!P || P.key !== key || P.game !== gm) P = this.winPics = { key, game: gm, still: null, marks: null, over: null, overOwn: P && P.overOwn, low: P && P.low, live: P && P.live, lowDue: 0, liveDue: 0, lowMs: 0, liveMs: 0 };
    return P;
  }

  /** A see-through canvas the size of the board's ([old] again if there is one), wiped, and its context in css pixels. */
  winPic(old) {
    const W = this.canvas.width, H = this.canvas.height, d = this.dpr;
    const p = old || document.createElement('canvas');
    if (p.width !== W || p.height !== H) { p.width = W; p.height = H; }
    const x = p.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.setTransform(d, 0, 0, d, 0, 0);
    this.winPaints = (this.winPaints || 0) + 1; // for the tests
    return [p, x];
  }

  /** The dots and numbers, which sit over the Trace, as one picture (drawn once a win). */
  winStill(P, st, view) {
    const [p, x] = this.winPic(null);
    this.drawDots(x, st, view, null); this.drawClues(x, st, view);
    P.still = p; P.over = null;
  }

  /**
   * One frame of a slow board's zoom out before its win (board.js): the board's saved picture as it will be once the
   * whole board is in view, a few tiles at a time (about PREP_MS a frame), then the dots and numbers over the Trace.
   * Painted ahead like this, the first frame of the Trace finds them done instead of drawing the whole board at once
   * (audit 2026-12-14: up to 0.7 s on a big board with the phone's speed). The same as drawWinLayered would make.
   */
  prepaintWin() {
    const gm = this.game, pal = this.palette;
    if (!gm || !pal || this.layers === false || this.manual || this.clock != null || !this.topCanvas()) return;
    const t0 = performance.now();
    this.atFit(() => {
      const g = gm.grid, unit = g.edgeLength * this.scale;
      // As draw() will have it then: the Fill not started yet (it comes 70% into the Trace), no glow.
      const st = { g, gm, pal, unit, lineW: Math.max(3, unit * 0.12), fxClock: this.clock == null && reducedMotion() ? null : this.now(), hatch: false,
        inr: g.cellInnerRadius * this.scale, guess: this.guess && this.guess.size ? this.guess : null, tint: this.tintNow(gm) };
      const wst = { ...st, win: true, cut: 1, noFill: false, held: false };
      if (!this.drawLayered(null, wst, t0 + PREP_MS)) return;
      const P = this.winPicsFor(wst, null);
      if (!P.still && performance.now() - t0 < PREP_MS / 2) this.winStill(P, wst, this.inBox(g));
    });
    this.prepMs = (this.prepMs || 0) + performance.now() - t0; // for the tests
  }

  /** The layer over the board for this frame of the win (see the top of this file for what goes where). */
  drawWinOver(st, held) {
    const O = this.overNow, top = O.top, c = top.getContext('2d'), d = this.dpr, W = top.width, H = top.height, { g, gm } = st;
    const P = this.winPicsFor(st, held), pic = old => this.winPic(old);
    const now = performance.now();
    if (!held && !P.still) this.winStill(P, st, O.view);
    if (st.cut !== 2) P.marks = null;
    else if (!P.marks) {
      const [p, x] = pic(null);
      this.drawMarks(x, { ...st, lineOnly: O.lineOnly }, O.view, O.skipE);
      P.marks = p;
    }
    if (!O.edges.length) P.low = null;
    else if (!P.low || now >= P.lowDue) {
      const [p, x] = pic(P.low);
      for (const e of O.edges) this.drawMark(x, g, gm, st.pal, e, gm.marks[e], st.unit, st.lineW, st.fxClock, false, O.lineOnly[e] ? 'over' : null);
      const ms = performance.now() - now;
      P.low = p; P.lowMs = P.lowMs ? P.lowMs * 0.8 + ms * 0.2 : ms; P.lowDue = now + pace(FX_STEP_MS, P.lowMs);
    }
    if (!O.crit) this.critNext = Infinity;
    if (!O.crit && !O.liveFill) P.live = null;
    else if (!P.live || now >= P.liveDue) {
      const t0 = performance.now(), [p, x] = pic(P.live);
      if (O.crit) this.drawCritters(x, st, O.view);
      if (O.liveFill) this.drawLiveFill(x, st, O.view);
      const ms = performance.now() - t0, crit = this.critterWait();
      P.live = p; P.liveMs = P.liveMs ? P.liveMs * 0.8 + ms * 0.2 : ms;
      // Creatures at their own pace (in flight about 30 a second, at rest not at all); a Fill's twinkles at the moving pencils' pace.
      let wait = O.liveFill ? pace(FX_STEP_MS, P.liveMs) : Infinity;
      if (crit < Infinity) wait = Math.min(wait, crit === 0 ? pace(CRITTER_STEP_MS, P.liveMs) : Math.max(crit, CRITTER_STEP_MS, P.liveMs * 2.5));
      P.liveDue = t0 + wait; P.over = null;
      this.winLivePaints = (this.winLivePaints || 0) + 1; // for the tests
    }
    // What sits over the Trace, as one picture (one copy a frame): the dots and numbers, with the creatures over them.
    const still = held ? held.still : P.still;
    if (!P.live && !held) P.over = still;
    else if (!P.over || P.over === still) {
      const [p, x] = pic(P.overOwn);
      if (held) {
        const k = this.scale / held.at.scale;
        x.setTransform(k, 0, 0, k, d * (this.offX - held.at.offX * k), d * (this.offY - held.at.offY * k));
      } else { x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; }
      x.drawImage(still, 0, 0);
      x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false;
      if (P.live) x.drawImage(P.live, 0, 0);
      x.imageSmoothingEnabled = true;
      P.over = P.overOwn = p;
    }

    const own = () => c.setTransform(d, 0, 0, d, 0, 0);
    // A picture is copied pixel for pixel; one that holds only the board's own parts, only where the board is.
    const m = st.unit, bx = Math.max(0, Math.floor((this.offX + g.minX * this.scale - m) * d)), by = Math.max(0, Math.floor((this.offY + g.minY * this.scale - m) * d));
    const bw = Math.min(W, Math.ceil((this.offX + g.maxX * this.scale + m) * d)) - bx, bh = Math.min(H, Math.ceil((this.offY + g.maxY * this.scale + m) * d)) - by;
    const put = (p, board) => {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.imageSmoothingEnabled = false;
      if (!board) c.drawImage(p, 0, 0); else if (bw > 0 && bh > 0) c.drawImage(p, bx, by, bw, bh, bx, by, bw, bh);
      c.imageSmoothingEnabled = true;
    };
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    this.topUsed = true;
    own();
    if (st.cut === 2) { this.drawFill(c, st, O.view); put(P.marks, true); }
    if (P.low) put(P.low, true); // (moving pencils sit on the fences)
    own();
    this.drawWinTrace(c, st);
    put(P.over, P.over === P.still); // (creatures may fly past the board's edge)
    own();
    this.drawPings(c, st);
    this.drawFriends(c, g, st.unit, st.lineW);
    this.drawWinShow(c, st);
  }

  /**
   * resize() asks this before it changes the canvas. While the Show plays on a fitted board (the Fill is in), the
   * board is not drawn again at the new size: a copy of its picture is kept and shown at the new size and place until
   * the win is over (the win card making room for itself, game.js makeRoom, was a stutter in the middle of the Show).
   */
  holdWin() {
    if (this.winHeld) { this.winHeld.shown = ''; return; } // the canvas is about to be wiped again
    const O = this.overNow, P = this.winPics;
    const fitted = this.scale === this.fitScale && this.offX === this.fitOffX && this.offY === this.fitOffY;
    if (!this.winPlaying() || this.zoomStart || this.revealStart || !fitted || this.manual || this.clock != null || this.moving) return;
    if (!this.lastLayered || !this.shownLayer || !O || !O.st.win || O.st.gm !== this.game || !P || !P.still || !this.canvas.width) return;
    const base = document.createElement('canvas');
    base.width = this.canvas.width; base.height = this.canvas.height;
    base.getContext('2d').drawImage(this.canvas, 0, 0);
    this.winHeld = { game: this.game, base, still: P.still, at: { offX: this.offX, offY: this.offY, scale: this.scale }, dpr: this.dpr, shown: '' };
  }

  /** The kept picture of the board, where the board is now (only when the canvas doesn't show it there already). */
  drawHeld(ctx, held) {
    const d = this.dpr, k = this.scale / held.at.scale;
    const at = [this.canvas.width, this.canvas.height, this.offX, this.offY, this.scale].join('|');
    if (held.shown === at) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.setTransform(k, 0, 0, k, d * (this.offX - held.at.offX * k), d * (this.offY - held.at.offY * k));
    ctx.drawImage(held.base, 0, 0);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    held.shown = at; this.shownLayer = false;
  }

  /** The win is over (or the board draws it all): its pictures go, and the board is drawn at its real size again. */
  endWinLayer() { if (this.winPics || this.winHeld) this.winPics = this.winHeld = null; }
}
