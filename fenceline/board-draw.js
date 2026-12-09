// Drawing the board: paper, dots, clues, fences, X marks, highlights, pings. Called once per frame.
import { PLAIN_WIN } from './wins.js';
import { drawTrace, traceEase, GLOW_FADE_MS } from './winfx-trace.js';
import { fillCell, fillMoves, fillLive, fillHasMotion, fillFrame } from './winfx-fill.js';
import { drawShow } from './winfx-show.js';
import { Edge } from './core.js';
import { pingGlyph, pingSize, EMOJI_FILL } from './pings.js';
import { hasPingArt, pingImage } from './ping-art.js';
import { rgba, blend, pencilLine, pencilCircle } from './sketch.js';
import { drawFx, isAnimated, drawsIn, hasCritters, DRAW_IN_MS } from './linefx.js';
import { tintSides, INSIDE } from './tint.js';

const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);


const PING_MS = 2500;
/** Moving pencils move on to their next moment this often (ms): about 18 a second. */
export const FX_STEP_MS = 55;
/** Board creatures that fly, fall or swing move on this often (ms): about 30 a second (board-critters.js). */
export const CRITTER_STEP_MS = 33;
/** More new fence pieces than this in one frame (a sync, a saved game) don't draw in. */
const MAX_FRESH = 8;

/**
 * Whether a finished number gets its tick. A 0 is finished before anything is drawn, and a tick through it then reads
 * as a different sign (Ø), so a 0 only gets one once a gap around it has a fence or an X.
 */
export function tickClue(gm, cell) {
  if (gm.puzzle.clues[cell] !== 0) return true;
  for (const e of gm.grid.cellEdges[cell]) if (gm.marks[e] !== Edge.UNKNOWN) return true;
  return false;
}

/** The longest side on a board (Cairo's sides differ), worked out once per board. */
const sides = new WeakMap();
function longestSide(g) {
  let m = sides.get(g);
  if (m == null) {
    m = 0;
    for (let e = 0; e < g.edgeCount; e++) {
      const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
      m = Math.max(m, Math.hypot(g.vx[b] - g.vx[a], g.vy[b] - g.vy[a]));
    }
    sides.set(g, m);
  }
  return m;
}

/** Methods of BoardView (mixed in by board.js). */
export class BoardDraw {
  sx(g, v) { return this.offX + g.vx[v] * this.scale; }
  sy(g, v) { return this.offY + g.vy[v] * this.scale; }
  cx(g, c) { return this.offX + g.cellCenterX[c] * this.scale; }
  cy(g, c) { return this.offY + g.cellCenterY[c] * this.scale; }
  edgeMid(g, e) {
    const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
    return [(this.sx(g, a) + this.sx(g, b)) / 2, (this.sy(g, a) + this.sy(g, b)) / 2];
  }
  /** Where the hint and the circled mistakes are drawn, as [x, y] on the canvas, with the ring's reach [r]: a note keeps clear of them (note-place.js). */
  highlightSpots() {
    const gm = this.game; if (!gm) return { spots: [], r: 0 };
    const g = gm.grid, spots = [];
    if (this.hintOn) {
      if (this.hintEdge >= 0) spots.push(this.edgeMid(g, this.hintEdge));
      if (this.hintCell >= 0) spots.push([this.cx(g, this.hintCell), this.cy(g, this.hintCell)]);
      if (this.hintVertex >= 0) spots.push([this.sx(g, this.hintVertex), this.sy(g, this.hintVertex)]);
    }
    if (this.flashOn) for (const e of this.flashEdges) spots.push(this.edgeMid(g, e));
    return { spots, r: g.edgeLength * this.scale * 0.7 };
  }

  /**
   * What to draw for the part of the board inside the css-pixel box [x0, y0, x1, y1] (default: the screen):
   * {seen, edgeSeen, cellSeen}. [seen] is a Uint8Array by dot, null when the whole board is inside.
   * A piece is at most one side long, so a dot within a side (and a pencil's width) of the box catches
   * every piece that reaches into it. [cull] false draws everything (the tests compare both ways).
   */
  inBox(g, x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) {
    const all = { seen: null, edgeSeen: () => true, cellSeen: () => true };
    if (this.cull === false || !this.w) return all;
    const m = longestSide(g) * 1.05 + Math.max(3, g.edgeLength * this.scale * 0.12) * 2 / this.scale;
    const bx0 = (x0 - this.offX) / this.scale - m, bx1 = (x1 - this.offX) / this.scale + m;
    const by0 = (y0 - this.offY) / this.scale - m, by1 = (y1 - this.offY) / this.scale + m;
    if (g.minX >= bx0 && g.maxX <= bx1 && g.minY >= by0 && g.maxY <= by1) return all;
    const seen = new Uint8Array(g.vertexCount);
    for (let v = 0; v < g.vertexCount; v++) seen[v] = g.vx[v] >= bx0 && g.vx[v] <= bx1 && g.vy[v] >= by0 && g.vy[v] <= by1 ? 1 : 0;
    const r = longestSide(g) * 1.5; // a cell reaches no further than this from its middle
    return {
      seen,
      edgeSeen: e => seen[g.edgeVertices[2 * e]] === 1 || seen[g.edgeVertices[2 * e + 1]] === 1,
      cellSeen: c => {
        const x = g.cellCenterX[c], y = g.cellCenterY[c];
        return x >= bx0 - r && x <= bx1 + r && y >= by0 - r && y <= by1 + r;
      },
    };
  }

  /** The screen's dots (tests). */
  visibleDots(g) { return this.inBox(g).seen; }

  /**
   * One fence piece or X mark. [sketch]: a guess (Sketch: Guess) lies on this gap: a light dashed line over whatever is
   * there (on a fence, pale dashes down its middle, and the fence keeps still in plain pencil).
   * Returns true when it is a moving pencil (linefx) that needs more frames.
   * [part]: 'line' or 'over' for a pencil whose bits move on top of a still line (linefx movesOnTop).
   */
  drawMark(ctx, g, gm, pal, e, m, unit, lineW, fxClock, sketch = false, part = null) {
    let moving = false;
    const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
    const x0 = this.sx(g, a), y0 = this.sy(g, a), x1 = this.sx(g, b), y1 = this.sy(g, b);
    if (m === Edge.CROSS) {
      const cxm = (x0 + x1) / 2, cym = (y0 + y1) / 2, s = unit * 0.09;
      const col = gm.hinted[e] ? pal.hint : pal.inkSoft;
      pencilLine(ctx, cxm - s, cym - s, cxm + s, cym + s, col, lineW * 0.55, e * 31, 2);
      pencilLine(ctx, cxm - s, cym + s, cxm + s, cym - s, col, lineW * 0.55, e * 37, 2);
    } else if (m === Edge.LINE) {
      const len = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
      const ix = (x1 - x0) / len * unit * 0.04, iy = (y1 - y0) / len * unit * 0.04;
      const who = this.ownerColors && gm.owner ? gm.owner[e] : -1;
      const base = (who >= 0 && this.ownerColors[who]) || this.pencilColor;
      const col = gm.hinted[e] ? blend(base, pal.hint, 0.45) : base;
      const style = (who >= 0 && this.ownerStyles && this.ownerStyles[who]) || 'solid';
      const ax = x0 + ix, ay = y0 + iy, bx = x1 - ix, by = y1 - iy;
      const fx = gm.hinted[e] || sketch ? '' : ((who >= 0 ? this.ownerFx && this.ownerFx[who] : this.pencilFx) || ''); // a hinted piece stays amber
      if (fx) {
        const age = this.pieceAge(e);
        // A look with creatures draws a calm line here; the creatures are the board's own (board-critters.js).
        drawFx(ctx, fx, ax, ay, bx, by, col, lineW, e * 7919 + 3, fxClock, (who >= 0 && this.ownerAccents && this.ownerAccents[who]) || this.pencilAccent || '#FFFFFF', this.night, age, hasCritters(fx) && part !== 'over' ? 'calm' : part);
        const settling = drawsIn(fx) && age < DRAW_IN_MS && fxClock != null;
        if (settling) this.settling = true;
        moving = (isAnimated(fx) || settling) && fxClock != null;
      } else if (style === 'solid') pencilLine(ctx, ax, ay, bx, by, col, lineW, e * 7919 + 3);
      else if (style === 'zigzag') {
        // A zigzag across the gap: four little strokes to and fro.
        const nx = -(by - ay) / Math.max(1, Math.hypot(bx - ax, by - ay)) * unit * 0.07, ny = (bx - ax) / Math.max(1, Math.hypot(bx - ax, by - ay)) * unit * 0.07;
        const pts = [[0, 0], [0.2, 1], [0.4, -1], [0.6, 1], [0.8, -1], [1, 0]].map(([t, s]) => [ax + (bx - ax) * t + nx * s, ay + (by - ay) * t + ny * s]);
        for (let k = 0; k + 1 < pts.length; k++) pencilLine(ctx, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], col, lineW * 0.8, e * 7919 + 3 + k, 2);
      } else if (style === 'double' || style === 'ticks') {
        // Two thin lines side by side, or one thin line with two little ticks across it (players 7 and 8 on one pencil).
        const len = Math.max(1, Math.hypot(bx - ax, by - ay)), nx = -(by - ay) / len * unit, ny = (bx - ax) / len * unit;
        if (style === 'double') for (const k of [-1, 1]) pencilLine(ctx, ax + nx * 0.045 * k, ay + ny * 0.045 * k, bx + nx * 0.045 * k, by + ny * 0.045 * k, col, lineW * 0.5, e * 7919 + 4 + k, 2);
        else {
          pencilLine(ctx, ax, ay, bx, by, col, lineW * 0.55, e * 7919 + 3, 2);
          [0.33, 0.67].forEach((t, k) => { const x = ax + (bx - ax) * t, y = ay + (by - ay) * t; pencilLine(ctx, x - nx * 0.08, y - ny * 0.08, x + nx * 0.08, y + ny * 0.08, col, lineW * 0.55, e * 7919 + 5 + k, 2); });
        }
      } else {
        // Dashed, dotted, a long dash or dash-dot, so players who share a colour still look different.
        const parts = style === 'dashed' ? [[0, 0.38], [0.62, 1]] : style === 'longdash' ? [[0.14, 0.86]] : style === 'dashdot' ? [[0, 0.3], [0.48, 0.52], [0.7, 1]]
          : [[0.17, 0.21], [0.48, 0.52], [0.79, 0.83]];
        parts.forEach(([p, q], k) => pencilLine(ctx, ax + (bx - ax) * p, ay + (by - ay) * p, ax + (bx - ax) * q, ay + (by - ay) * q, col, lineW, e * 7919 + 3 + k));
      }
    }
    if (sketch) {
      // Three light dashes from dot to dot: readable without colour, and never mistaken for a real piece.
      const on = m === Edge.LINE;
      const col = on ? pal.paper : blend(this.pencilColor, pal.paper, 0.35);
      const parts = m === Edge.CROSS ? [[0.1, 0.34], [0.66, 0.9]] : [[0.1, 0.3], [0.4, 0.6], [0.7, 0.9]]; // an X keeps its middle
      parts.forEach(([p, q], k) => pencilLine(ctx, x0 + (x1 - x0) * p, y0 + (y1 - y0) * p, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, col, lineW * (on ? 0.3 : 0.55), e * 4513 + 11 + k, 2));
    }
    return moving;
  }

  /**
   * Notes when each fence piece was put down, for pencils that draw in (linefx.js). A new board, or many pieces at
   * once (a co-op sync, opening a saved game), counts as long ago: only pieces drawn one or a few at a time draw in.
   */
  notePieces(gm) {
    const n = gm.marks.length, seen = this.seenMarks;
    if (this.seenGame !== gm || !seen || seen.length !== n) {
      this.seenGame = gm; this.seenMarks = gm.marks.slice(); this.bornAt = new Float64Array(n).fill(-Infinity);
      return;
    }
    const fresh = [];
    for (let e = 0; e < n; e++) {
      const m = gm.marks[e];
      if (m === seen[e]) continue;
      seen[e] = m;
      if (m === Edge.LINE) fresh.push(e); else this.bornAt[e] = -Infinity;
    }
    if (fresh.length && fresh.length <= MAX_FRESH) { const now = this.now(); for (const e of fresh) this.bornAt[e] = now; }
  }

  /** Ms since fence piece [e] was put down (Infinity: long ago, or never seen arriving). */
  pieceAge(e) { return this.bornAt && this.bornAt[e] > -Infinity ? this.now() - this.bornAt[e] : Infinity; }

  draw() {
    const ctx = this.ctx, gm = this.game, pal = this.palette;
    const d = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!gm || !pal) { ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); this.shownLayer = false; this.clearTop(); this.swarms = null; return; }
    this.notePieces(gm);
    this.settling = false; // a piece in a draw-in pencil still drawing in (set by drawMark): smooth frames until it settles
    const g = gm.grid;
    let animate = this.stepZoomOut(), fxMoving = false; // a win on a zoomed-in board: easing out first
    const unit = g.edgeLength * this.scale;
    const lineW = Math.max(3, unit * 0.12);
    const fxClock = this.clock == null && reducedMotion() ? null : this.now(); // a video (clock set) always moves
    // Solved: the inside of the loop is shaded in, sweeping down the board at first.
    let hatch = this.solvedReveal > 0;
    if (hatch && this.revealStart) {
      const t = Math.max(0, Math.min(1, (this.now() - this.revealStart) / 2000));
      this.solvedReveal = t < 1 ? Math.max(0.0001, 1 - Math.pow(1 - t, 2)) : 1;
      if (t < 1) animate = true; else this.revealStart = 0;
    }
    if (hatch && this.revealStart && this.now() < this.revealStart) { animate = true; hatch = false; }
    const st = { g, gm, pal, unit, lineW, fxClock, hatch, inr: g.cellInnerRadius * this.scale, guess: this.guess && this.guess.size ? this.guess : null, tint: this.tintNow(gm) };

    // Nothing passing under the board's pieces (hints, glows, the win show)? Then the still parts come from a
    // saved picture that only redraws what changed (board-layers.js), and only moving pencils are drawn each frame.
    const passing = animate || this.hintOn || this.flashOn || this.guideEdges.size || this.guideCell >= 0 || this.guideVertex >= 0 ||
      (this.traceStart && this.loopPath) || this.showStart;
    if (!passing && this.layers !== false && !this.manual && this.clock == null) {
      this.lastLayered = true;
      fxMoving = this.drawLayered(ctx, st);
      const pinging = this.drawOver(); // moving pencils, pings and friends' marks, on the layer over the board
      this.afterFrame(pinging, fxMoving);
      return;
    }
    this.frameWasFull = true; this.shownLayer = false; this.lastLayered = false;
    this.clearTop(); // moving pencils are drawn here with the rest
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    // Zoomed in on a big board, most of it is off screen: skip what can't be seen.
    const view = this.inBox(g);
    this.drawBack(ctx, st, view);
    const inr = st.inr;

    const glow = (color, alpha, width, edges) => {
      ctx.save();
      ctx.strokeStyle = rgba(color, alpha); ctx.lineWidth = width; ctx.lineCap = 'round';
      ctx.beginPath();
      for (const e of edges) {
        const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
        ctx.moveTo(this.sx(g, a), this.sy(g, a)); ctx.lineTo(this.sx(g, b), this.sy(g, b));
      }
      ctx.stroke();
      ctx.restore();
    };
    if (this.hintOn) {
      if (this.hintEdge >= 0) {
        glow(pal.hint, 110 / 255, lineW * 3.2, [this.hintEdge]);
        const [mx, my] = this.edgeMid(g, this.hintEdge);
        pencilCircle(ctx, mx, my, unit * 0.62, pal.hint, lineW * 0.7, this.hintEdge);
      }
      if (this.hintCell >= 0) pencilCircle(ctx, this.cx(g, this.hintCell), this.cy(g, this.hintCell), inr * 0.85, pal.hint, lineW * 0.8, 7);
      if (this.hintVertex >= 0) pencilCircle(ctx, this.sx(g, this.hintVertex), this.sy(g, this.hintVertex), unit * 0.28, pal.hint, lineW * 0.8, 9);
      // The gaps the hint's reason calls shut: a faint X in the hint's colour (gone once the player marks the gap).
      for (const e of this.hintShut) {
        if (gm.marks[e] !== Edge.UNKNOWN) continue;
        const [mx, my] = this.edgeMid(g, e), k = unit * 0.09;
        ctx.save(); ctx.globalAlpha = 0.75;
        pencilLine(ctx, mx - k, my - k, mx + k, my + k, pal.hint, lineW * 0.6, e * 31, 2);
        pencilLine(ctx, mx - k, my + k, mx + k, my - k, pal.hint, lineW * 0.6, e * 37, 2);
        ctx.restore();
      }
    }
    // A lesson's subject: a ring on the number or the dot it is about.
    if (this.guideCell >= 0) pencilCircle(ctx, this.cx(g, this.guideCell), this.cy(g, this.guideCell), inr * 0.85, pal.hint, lineW * 0.9, 7);
    if (this.guideVertex >= 0) pencilCircle(ctx, this.sx(g, this.guideVertex), this.sy(g, this.guideVertex), unit * 0.28, pal.hint, lineW * 0.9, 9);
    if (this.guideEdges.size) {
      // A slow pulse, so the eye finds it.
      const t = (this.now() % 1400) / 1400;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI);
      glow(pal.hint, (70 + 110 * pulse) / 255, lineW * 3.4, this.guideEdges);
      if (this.guideEdges.size <= 2 && this.guideCell < 0 && this.guideVertex < 0) for (const e of this.guideEdges) {
        const [mx, my] = this.edgeMid(g, e);
        pencilCircle(ctx, mx, my, unit * (0.36 + 0.06 * pulse), pal.hint, lineW * 0.7, e);
      }
      // A lesson asking for an X: a faint X in each glowing gap, so the glow itself says what goes there.
      if (this.guideCross) for (const e of this.guideEdges) {
        const [mx, my] = this.edgeMid(g, e), k = unit * 0.09;
        ctx.save(); ctx.globalAlpha = 0.35 + 0.35 * pulse;
        pencilLine(ctx, mx - k, my - k, mx + k, my + k, pal.ink, lineW * 0.55, e * 31, 2);
        pencilLine(ctx, mx - k, my + k, mx + k, my - k, pal.ink, lineW * 0.55, e * 37, 2);
        ctx.restore();
      }
      animate = true;
    }
    if (this.flashOn) {
      glow(pal.error, 120 / 255, lineW * 3, this.flashEdges);
      for (const e of this.flashEdges) {
        const [mx, my] = this.edgeMid(g, e);
        pencilCircle(ctx, mx, my, unit * 0.42, pal.error, lineW * 0.7, e);
      }
    }

    // Crosses and fences.
    fxMoving = this.drawMarks(ctx, st, view, null);

    // Win: the Trace runs round the loop (winfx-trace.js), then fades.
    if (this.traceStart && this.loopPath && this.now() < this.traceStart) animate = true; // still zooming out
    else if (this.traceStart && this.loopPath) {
      const now = this.now();
      const t = (now - this.traceStart) / this.traceMs;
      const path = this.loopPath, n = path.length;
      const fade = t <= 1 ? 1 : Math.max(0, 1 - (now - this.traceStart - this.traceMs) / GLOW_FADE_MS);
      if (fade <= 0) { this.traceStart = 0; }
      else {
        drawTrace(ctx, (this.winLook || PLAIN_WIN).trace, {
          pt: i => { const v = path[i % n]; return [this.sx(g, v), this.sy(g, v)]; },
          n, f: traceEase(t), fade, lineW, hint: pal.hint, night: this.night, seed: n, ms: now - this.traceStart, traceMs: this.traceMs,
        });
        animate = true;
      }
    }

    this.drawDots(ctx, st, view, null);
    if (this.syncCritters(st)) this.drawCritters(ctx, st, view); // under the numbers here
    this.drawClues(ctx, st, view);
    if (this.drawLiveFill(ctx, st, view)) fxMoving = true;
    if (this.drawPings(ctx, st)) animate = true;

    // Co-op: where friends last drew, and arrows to pings off the screen (board-friends.js).
    this.drawFriends(ctx, g, unit, lineW);

    // Win: the Show, over everything (winfx-show.js). It is drawn from the clock alone.
    if (this.showStart) {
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
      if (this.showStart) animate = true;
    }
    this.afterFrame(animate, fxMoving);
  }

  /**
   * Pings ("look here"): three rings growing out from the spot, over everything on the board so they catch the eye.
   * Returns true while one is still going.
   */
  drawPings(ctx, st) {
    const { pal, unit, lineW } = st;
    if (this.pings.length) {
      const now = this.now();
      this.pings = this.pings.filter(p => now - p.start <= PING_MS);
      for (const pm of this.pings) {
        const t = (now - pm.start) / PING_MS;
        for (let k = 0; k <= 2; k++) {
          const r = (t * 3 + k / 3) % 1;
          ctx.save();
          ctx.strokeStyle = pm.color;
          ctx.globalAlpha = Math.max(0, Math.min(1, (1 - r) * (230 / 255) * (1 - t * 0.5)));
          ctx.lineWidth = lineW * 0.6;
          ctx.beginPath(); ctx.arc(this.offX + pm.x * this.scale, this.offY + pm.y * this.scale, Math.max(unit * (0.15 + r * 0.6), 5 + r * 18), 0, 6.2832); ctx.stroke(); // rings never smaller than about 14 px, on big boards too
          ctx.restore();
        }
      }
      // A feeling ping also floats up from the spot: an emoji, or a pencil drawing in that player's colour and line
      // style. Never smaller than a fingertip, however far out the board is zoomed (pingSize).
      for (const pm of this.pings) {
        if (!pingGlyph(pm.kind) && !hasPingArt(pm.pack, pm.kind)) continue;
        const t = (now - pm.start) / PING_MS;
        const size = pingSize(unit);
        const px = this.offX + pm.x * this.scale, py = this.offY + pm.y * this.scale - (unit * 0.25 + size * 0.85) * (0.6 + 0.4 * Math.min(1, t * 3));
        ctx.save();
        ctx.globalAlpha = t > 0.7 ? Math.max(0, (1 - t) / 0.3) : 1;
        this.drawFeeling(ctx, pm, px, py, size, pal);
        ctx.restore();
      }
      return this.pings.length > 0;
    }
    return false;
  }

  /**
   * One feeling at [px, py], [size] * 1.7 px across: the emoji, or the drawing in the sender's pencil and line style.
   * No disc or ring around it (Michael, 2026-12-04: the feeling is as big as its circle was, and the circle is gone);
   * only a soft patch of paper behind, fading out, so it reads over the numbers.
   */
  drawFeeling(ctx, pm, px, py, size, pal) {
    const r = size * 0.85;
    const glow = ctx.createRadialGradient(px, py, r * 0.5, px, py, r * 1.12);
    glow.addColorStop(0, rgba(pal.paper, 0.88)); glow.addColorStop(1, rgba(pal.paper, 0));
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py, r * 1.12, 0, 6.2832); ctx.fill();
    if (hasPingArt(pm.pack, pm.kind)) {
      const img = pingImage(pm.pack, pm.kind, pm.color, pm.style, pal.paper), s = r * 2;
      if (img) ctx.drawImage(img, px - s / 2, py - s / 2, s, s);
    } else {
      ctx.fillStyle = '#000';
      ctx.font = `${r * 2 * EMOJI_FILL}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(pingGlyph(pm.kind), px, py + r * 0.08);
    }
  }

  /**
   * Asks for the next frame: at once while something animates, about 18 a second for moving pencils (fewer on a slow board).
   * After a frame from the saved picture, the next one only draws the layer over the board (fxTick).
   */
  afterFrame(animate, fxMoving) {
    if (this.manual) return; // a video draws each frame itself
    const light = this.lastLayered && this.overNow && this.overNow.top;
    const crit = this.critterWait(); // ms until the board's creatures move again (Infinity: at rest)
    if (animate || this.settling) {
      if (!light) this.invalidate();
      else if (!this.tickFrame) this.tickFrame = requestAnimationFrame(() => { this.tickFrame = 0; this.fxTick(); });
    } else if ((fxMoving || crit < Infinity) && document.hidden) {
      // Nothing to see while the app is in the background: moving pencils and creatures wait until it is back.
      if (!this.onShown) {
        this.onShown = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', this.onShown); this.onShown = null; this.invalidate(); };
        document.addEventListener('visibilitychange', this.onShown);
      }
    } else if (fxMoving || crit < Infinity) {
      // About 18 a second; fewer on a board whose moments are slow to draw, so they never take more than about 40% of the time.
      // Creatures in flight get up to about 30; resting ones none, or one frame when an idle hop is due.
      const cost = ((light ? this.tickMs : this.frameMs) || 0) * 2.5;
      let wait = fxMoving ? Math.min(110, Math.max(FX_STEP_MS, cost)) : Infinity;
      if (crit < Infinity) wait = Math.min(wait, crit === 0 ? Math.min(110, Math.max(CRITTER_STEP_MS, cost)) : Math.max(crit, CRITTER_STEP_MS, cost));
      wait = Math.round(wait);
      const due = performance.now() + wait;
      // Without creatures a pending step is never moved (the old pace); creatures may pull it sooner.
      if (this.fxTimer) { if (crit === Infinity || this.fxDue <= due + 1) return; clearTimeout(this.fxTimer); }
      this.fxDue = due;
      this.fxTimer = setTimeout(() => { this.fxTimer = 0; if (light) this.fxTick(); else this.invalidate(); }, wait);
    }
  }

  /** The paper's part of the board: an outline's wash and edge, the faint guide lines, the shading of a solved loop. */
  drawBack(ctx, st, view) {
    const { g, gm, pal, lineW, unit } = st;
    const { edgeSeen, cellSeen } = view;
    // Outline boards (heart, star...): a light wash over the cells and a soft edge, so the picture shows before any fence.
    if (g.shape.outline) {
      ctx.save();
      ctx.fillStyle = rgba(pal.inkSoft, 20 / 255);
      ctx.beginPath();
      for (let c = 0; c < g.cellCount; c++) { // all cells, even off screen: one fill, and leaving some out moves its soft edges
        const vs = g.cellVertices[c];
        ctx.moveTo(this.sx(g, vs[0]), this.sy(g, vs[0]));
        for (let i = 1; i < vs.length; i++) ctx.lineTo(this.sx(g, vs[i]), this.sy(g, vs[i]));
        ctx.closePath();
      }
      ctx.fill('nonzero');
      ctx.strokeStyle = rgba(pal.inkSoft, 110 / 255);
      ctx.lineWidth = Math.max(1, lineW * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let e = 0; e < g.edgeCount; e++) {
        if (g.edgeCells[e].length !== 1 || gm.marks[e] === Edge.LINE || !edgeSeen(e)) continue;
        const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
        ctx.moveTo(this.sx(g, a), this.sy(g, a)); ctx.lineTo(this.sx(g, b), this.sy(g, b));
      }
      ctx.stroke();
      ctx.restore();
    }

    // Faint guide lines for non-square boards, where the cell outline isn't obvious from dots.
    if (g.shape.code !== '') {
      ctx.save();
      ctx.strokeStyle = rgba(pal.inkSoft, 45 / 255);
      ctx.lineWidth = Math.max(1, lineW * 0.18);
      ctx.beginPath();
      for (let e = 0; e < g.edgeCount; e++) {
        if (gm.marks[e] !== Edge.UNKNOWN) continue; // all of them, even off screen: one faint stroke, and leaving some out shifts its soft edges
        const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
        ctx.moveTo(this.sx(g, a), this.sy(g, a)); ctx.lineTo(this.sx(g, b), this.sy(g, b));
      }
      ctx.stroke();
      ctx.restore();
    }

    if (st.tint && !st.hatch) this.drawTints(ctx, st, view);

    // Solved: fill the inside of the loop (winfx-fill.js; pencil shading unless the player picked another).
    if (st.hatch) {
      const inside = this.insideCells(gm);
      const limit = g.minY + (g.maxY - g.minY) * this.solvedReveal;
      const fill = (this.winLook || PLAIN_WIN).fill;
      // A Fill that moves (an event's) draws every cell from the start, each by its own time (winfx-fill.js fillFrame).
      const at = this.revealStart && st.fxClock != null && fillHasMotion(fill) ? fillFrame(g, inside, this.now() - this.revealStart, c => this.cx(g, c), c => this.cy(g, c), st.inr, this.lastPieceAt(gm)) : null;
      for (let c = 0; c < g.cellCount; c++) {
        if (!inside[c] || (!at && g.cellCenterY[c] > limit + 0.5) || !cellSeen(c)) continue;
        const vs = g.cellVertices[c];
        ctx.save();
        ctx.beginPath();
        vs.forEach((v, i) => i === 0 ? ctx.moveTo(this.sx(g, v), this.sy(g, v)) : ctx.lineTo(this.sx(g, v), this.sy(g, v)));
        ctx.closePath();
        ctx.clip();
        let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
        for (const v of vs) { const x = this.sx(g, v), y = this.sy(g, v); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
        fillCell(ctx, fill, { l, t, r, b }, this.pencilColor, unit / 6, c * 131, this.night, at && at(c));
        // Nothing moves (reduced motion, the small overview): a fill's moving part is simply drawn once, here.
        if (st.fxClock == null && fillMoves(fill)) fillLive(ctx, fill, this.cx(g, c), this.cy(g, c), st.inr, 0, c * 131, this.night);
        ctx.restore();
      }
    }
  }

  /** The middle of the last fence piece put down, on screen ([x, y]), or null when it isn't known. */
  lastPieceAt(gm) {
    let last = -1;
    if (this.bornAt) for (let e = 0; e < gm.grid.edgeCount; e++) if (gm.marks[e] === Edge.LINE && this.bornAt[e] > -Infinity && (last < 0 || this.bornAt[e] > this.bornAt[last])) last = e;
    if (last < 0) return null;
    const g = gm.grid, a = g.edgeVertices[2 * last], b = g.edgeVertices[2 * last + 1];
    return [(this.sx(g, a) + this.sx(g, b)) / 2, (this.sy(g, a) + this.sy(g, b)) / 2];
  }

  /** The shade of each square from Sketch: Tint (tint.js), or null when nothing is tinted. */
  tintNow(gm) { return this.tint && this.tint.size ? tintSides(gm.grid, gm.marks, this.tint) : null; }

  /**
   * Sketch: Tint, under the fences: inside is a light wash of the player's pencil with pencil stripes (like the shading
   * of a solved loop), outside a plain cool wash. Stripes or none, so the two never rely on colour alone.
   */
  drawTints(ctx, st, view) {
    const { g, unit } = st, cool = this.night ? '#78AAE1' : '#4880BA';
    for (let c = 0; c < g.cellCount; c++) {
      const side = st.tint[c];
      if (!side || !view.cellSeen(c)) continue;
      const vs = g.cellVertices[c];
      ctx.save();
      ctx.beginPath();
      vs.forEach((v, i) => (i === 0 ? ctx.moveTo(this.sx(g, v), this.sy(g, v)) : ctx.lineTo(this.sx(g, v), this.sy(g, v))));
      ctx.closePath();
      ctx.clip();
      if (side === INSIDE) {
        ctx.fillStyle = rgba(this.pencilColor, 0.13); ctx.fill();
        ctx.strokeStyle = rgba(this.pencilColor, 0.34); ctx.lineWidth = Math.max(1, unit * 0.035); ctx.lineCap = 'round';
        const x = this.cx(g, c), y = this.cy(g, c), r = unit * 1.2, step = unit / 4.5;
        ctx.beginPath();
        for (let k = -6; k <= 6; k++) { const j = (((c * 7 + k * 3 + 60) % 5) - 2) * 0.4; ctx.moveTo(x - r + k * step + j, y + r); ctx.lineTo(x + r + k * step - j, y - r); }
        ctx.stroke();
      } else { ctx.fillStyle = rgba(cool, 0.2); ctx.fill(); }
      ctx.restore();
    }
  }

  /** A guess (Sketch: Guess) lies on gap [e]: a light dashed sketch over the board, not a piece of it. */
  sketchAt(st, e) { return !!st.guess && st.guess.has(e); }

  /** Crosses and fences, leaving out the pieces in [skip] (by gap). Returns true when one is a moving pencil. */
  drawMarks(ctx, st, view, skip) {
    const { g, gm, pal, unit, lineW, fxClock } = st;
    let fxMoving = false;
    for (let e = 0; e < g.edgeCount; e++) {
      const m = gm.marks[e], sketch = this.sketchAt(st, e);
      if ((m === Edge.UNKNOWN && !sketch) || !view.edgeSeen(e) || (skip && skip[e])) continue;
      const part = st.lineOnly && st.lineOnly[e] ? 'line' : null; // the saved picture: only the still line
      if (this.drawMark(ctx, g, gm, pal, e, m, unit, lineW, fxClock, sketch, part)) fxMoving = true;
    }
    return fxMoving;
  }

  /** The dots, leaving out those in [skip] (by dot). */
  drawDots(ctx, st, view, skip) {
    const dotR = Math.max(2.5, st.unit * 0.055);
    for (let v = 0; v < st.g.vertexCount; v++) {
      if ((view.seen && !view.seen[v]) || (skip && skip[v])) continue;
      this.drawDot(ctx, st, v, dotR);
    }
  }

  drawDot(ctx, st, v, dotR = Math.max(2.5, st.unit * 0.055)) {
    const { g, gm, pal, lineW } = st;
    const bad = this.showErrors && gm.vertexError(v);
    ctx.fillStyle = bad ? pal.error : pal.ink;
    const j = (((v * 7) % 5) - 2) * 0.15;
    ctx.beginPath(); ctx.arc(this.sx(g, v) + j, this.sy(g, v) - j, dotR, 0, 6.2832); ctx.fill();
    // A ring too, so a wrong dot doesn't rely on colour alone.
    if (bad) pencilCircle(ctx, this.sx(g, v), this.sy(g, v), dotR * 2.6, pal.error, lineW * 0.5, v * 13 + 5);
  }

  drawClues(ctx, st, view) {
    const { g, gm, pal, unit, inr } = st;
    const size = Math.min(inr * 1.12, unit * 0.62);
    ctx.font = `${size}px "Coming Soon", "Chalkboard SE", "Bradley Hand", "Comic Sans MS", cursive`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let cell = 0; cell < g.cellCount; cell++) {
      const k = gm.puzzle.clues[cell];
      if (k < 0 || !view.cellSeen(cell)) continue;
      const status = gm.clueStatus(cell);
      // Not colour alone (red/green is hard for many): a done number fades and gets a tick through it,
      // and a number with too many fences gets circled.
      const over = status === 'OVER' && this.showErrors;
      const done = !over && status === 'DONE' && !this.plainNumbers;
      const col = over ? pal.error : done ? pal.inkSoft : pal.ink;
      ctx.fillStyle = col;
      // Draw twice, a hair apart, for a pencil-bold look.
      const x = this.cx(g, cell), y = this.cy(g, cell) + size * 0.06;
      ctx.fillText(String(k), x, y);
      ctx.fillText(String(k), x + size * 0.025, y);
      if (done && tickClue(gm, cell)) pencilLine(ctx, x - size * 0.3, y + size * 0.08, x + size * 0.32, y - size * 0.14, col, Math.max(1.5, size * 0.07), cell * 17 + 1, 2);
      if (over) pencilCircle(ctx, x, y - size * 0.04, size * 0.52, pal.error, Math.max(1.5, size * 0.08), cell * 29 + 3);
    }
  }
}
