// The still parts of the board (paper wash, guide lines, fences, X marks, dots, numbers) kept as a saved picture,
// in squares (tiles) of the board. It reaches MARGIN past each side of the screen: a drag only shows other tiles,
// and the ones coming into reach are painted a couple a frame, nearest first, so the edges are already drawn.
// A tap repaints only a small patch around the gap that changed (its dots and the numbers beside it). Pieces drawn
// in a moving pencil (rainbow, ember...) and pings are left out and drawn over it each frame. Where only a pencil's
// bits move (comet, sparkles, lanterns...), its line stays in the picture and only the bits are drawn each frame.
// Moving pieces, pings and friends' marks are drawn on a see-through canvas over the board's, so a moment where only they
// move (fxTick, about 18 a second for moving pencils) draws just that canvas again: no tiles, no draw(), the board's canvas untouched.
// A piece in a draw-in pencil (vine, hearts...) counts as moving while it draws in, then joins the picture.
// Used by draw() unless a hint or glow is on (those sit under the pieces, so they draw it all). The win plays over it
// too (board-win.js): the Trace, a moving Fill and the Show go on the layer over the board.
// tests/board-layers.test.mjs compares it with a full draw pixel by pixel (tiles are shifted by whole pixels, so
// only the odd pixel where a stroke crosses a tile's or the screen's edge is smoothed a hair differently).
import { Edge } from './core.js';
import { PLAIN_WIN } from './wins.js';
import { fillMoves } from './winfx-fill.js';
import { isAnimated, drawsIn, movesOnTop, glides, DRAW_IN_MS } from './linefx.js';

/** More changed gaps than this at once (an undo of many, a co-op sync): draw the picture again instead. */
const MAX_PATCHES = 24;
/** How far (css px) the picture reaches past each side of the screen. */
const MARGIN = 128;
/** The picture is kept in squares this big (device px); a drag paints at most TILES_AHEAD new ones past the screen a frame. */
const TILE = 256;
const TILES_AHEAD = 2;

/** Methods of BoardView (mixed in by board.js). */
export class BoardLayers {
  /** Everything else the picture depends on: any change draws it all again. */
  layerKey(st) {
    const list = a => (a ? Array.from(a).join(',') : '-');
    return [this.canvas.width, this.canvas.height, this.dpr, this.w, this.h, this.scale,
      JSON.stringify(st.pal), this.pencilColor, this.pencilFx, this.pencilAccent, this.night, this.showErrors, this.plainNumbers,
      list(this.ownerColors), list(this.ownerStyles), list(this.ownerFx), list(this.ownerAccents),
      // (The Fill coming in paints only its new rows, L.swept; only a tint, which the Fill replaces, makes it all be drawn again.)
      st.tint && st.hatch ? 1 : 0, this.winLook ? this.winLook.fill : '', st.cut || 0, st.fxClock == null ? 'still' : 'moving', this.cull,
      document.fonts ? document.fonts.status : '', st.tint ? st.tint.join('') : ''].join('|'); // a tint can change far from the gap that changed
  }

  /**
   * Is the fence in gap [e] drawn in a moving pencil? 0 no, 1 only its bits move (its line stays in the picture),
   * 2 it all moves (kept out of the picture).
   */
  movingAt(st, e, sketch) {
    const gm = st.gm;
    if (st.fxClock == null || gm.marks[e] !== Edge.LINE || gm.hinted[e] || sketch) return 0;
    const fx = this.fxAt(gm, e);
    if (movesOnTop(fx)) return 1;
    return isAnimated(fx) || (drawsIn(fx) && this.pieceAge(e) < DRAW_IN_MS) ? 2 : 0;
  }

  /** The pencil look of the fence in gap [e] (whose pencil it is, in co-op). */
  fxAt(gm, e) {
    const who = this.ownerColors && gm.owner ? gm.owner[e] : -1;
    return (who >= 0 ? this.ownerFx && this.ownerFx[who] : this.pencilFx) || '';
  }

  /** How gap [e] looks, as one number: its mark, hinted, a guess, a moving pencil, whose pencil. */
  lookAt(st, e) {
    const gm = st.gm, m = gm.marks[e];
    const faint = this.sketchAt(st, e);
    if (m === Edge.UNKNOWN) return faint ? 8 : 0;
    const who = gm.owner ? gm.owner[e] : -1;
    const mv = this.movingAt(st, e, faint);
    return m | (gm.hinted[e] ? 4 : 0) | (faint ? 8 : 0) | (mv === 2 ? 16 : 0) | (mv === 1 ? 32 : 0) | ((who + 1) << 6);
  }

  /**
   * Draws the frame from the saved picture (bringing it up to date first). Returns true if a pencil moves.
   * [prep] (a performance.now() time; board-win.js prepaintWin): only paints the picture, the tiles on screen still
   * missing, until that time, and draws nothing on screen. Returns true once every tile on screen is painted.
   */
  drawLayered(ctx, st, prep = 0) {
    const { g, gm } = st;
    const d = this.dpr, W = this.canvas.width, H = this.canvas.height;
    const L = this.layer || (this.layer = { tiles: new Map(), pool: [], key: '', game: null, look: null, offX: 0, offY: 0, shown: null });
    const look = new Int32Array(g.edgeCount);
    for (let e = 0; e < g.edgeCount; e++) look[e] = this.lookAt(st, e);
    // Moving pencils (or only their moving bits), and the dots at their ends (dots sit on top of fences), stay out of the picture.
    const skipE = new Uint8Array(g.edgeCount), lineOnly = new Uint8Array(g.edgeCount), skipV = new Uint8Array(g.vertexCount);
    let moving = false;
    for (let e = 0; e < g.edgeCount; e++) if (look[e] & 48) {
      if (look[e] & 16) skipE[e] = 1; else lineOnly[e] = 1;
      moving = true;
      skipV[g.edgeVertices[2 * e]] = 1; skipV[g.edgeVertices[2 * e + 1]] = 1;
    }
    const liveFill = st.hatch && st.fxClock != null && fillMoves((this.winLook || PLAIN_WIN).fill); // a Fill with a moving part
    if (liveFill) moving = true;
    const pst = { ...st, lineOnly };
    // The board keeps a picture of itself from before a win card took its room (board-win.js): no tiles until the win is over.
    if (st.held) { this.frameWasFull = false; this.layerPatches = 0; this.setOver(st, skipE, lineOnly, moving, liveFill); return moving; }
    const key = this.layerKey(st);
    let full = L.key !== key || L.game !== gm || !L.look || L.look.length !== look.length;
    // How far the board moved since the picture was started, in whole device pixels (panBy keeps it whole).
    const fx = (this.offX - L.offX) * d, fy = (this.offY - L.offY) * d;
    let ox = Math.round(fx), oy = Math.round(fy);
    if (!full && (Math.abs(ox - fx) > 1e-3 || Math.abs(oy - fy) > 1e-3)) full = true;
    const changed = [];
    if (!full) {
      for (let e = 0; e < g.edgeCount; e++) if (look[e] !== L.look[e]) changed.push(e);
      // A solved board's shading follows the whole loop: any change there draws it all.
      if (changed.length > MAX_PATCHES || (changed.length && st.hatch)) full = true;
    }
    // The Fill sweeping down the board (board-win.js): only the cells it reached since the last frame are painted.
    const swept = st.hatch && !st.noFill ? this.solvedReveal : 0;
    if (!full && swept < (L.swept || 0)) full = true;
    const sweptFrom = !full && swept > L.swept ? L.swept : -1;
    L.swept = swept;
    if (full) {
      for (const t of L.tiles.values()) L.pool.push(t.c);
      L.tiles.clear();
      L.offX = this.offX; L.offY = this.offY; ox = oy = 0;
    }
    // "World" pixels: device pixels of the board as it sat when the picture was started (screen x = world x + ox).
    const sx0 = -ox, sy0 = -oy, sx1 = sx0 + W, sy1 = sy0 + H, M = Math.round(MARGIN * d);
    const range = (x0, y0, x1, y1) => [Math.floor(x0 / TILE), Math.floor(y0 / TILE), Math.floor((x1 - 1) / TILE), Math.floor((y1 - 1) / TILE)];
    const keepX = this.offX, keepY = this.offY;
    const fresh = new Set();
    let added = 0, pending = false;
    try {
      this.offX = L.offX; this.offY = L.offY; // paint as the board sat when the picture was started
      // Tiles a change touches are painted again (only those held).
      for (const e of changed) {
        const b = this.patchBox(st, e);
        const r0 = [Math.floor(b[0] * d), Math.floor(b[1] * d), Math.ceil(b[2] * d), Math.ceil(b[3] * d)];
        const [tx0, ty0, tx1, ty1] = range(...r0);
        for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
          const k = tx + ',' + ty, t = L.tiles.get(k);
          if (t) { this.paintTile(t, pst, skipE, skipV, r0); fresh.add(k); }
        }
      }
      const band = sweptFrom >= 0 ? this.sweptBox(st, sweptFrom, swept) : null;
      if (band) for (const k of this.paintBand(L, pst, skipE, skipV, [Math.floor(band[0] * d), Math.floor(band[1] * d), Math.ceil(band[2] * d), Math.ceil(band[3] * d)])) fresh.add(k);
      // Every tile on screen now; the ones just past it a few per frame, nearest first, so a drag never waits for them.
      const [vx0, vy0, vx1, vy1] = range(sx0, sy0, sx1, sy1);
      for (let ty = vy0; ty <= vy1 && !pending; ty++) for (let tx = vx0; tx <= vx1; tx++) {
        const k = tx + ',' + ty;
        if (L.tiles.has(k)) continue;
        if (prep && performance.now() > prep) { pending = true; break; }
        this.paintTile(this.newTile(L, k, tx, ty), pst, skipE, skipV); fresh.add(k); if (!full) added++;
      }
      if (!prep) { // (painting ahead only for a picture on screen)
        const [mx0, my0, mx1, my1] = range(sx0 - M, sy0 - M, sx1 + M, sy1 + M);
        const todo = [];
        for (let ty = my0; ty <= my1; ty++) for (let tx = mx0; tx <= mx1; tx++) {
          if (L.tiles.has(tx + ',' + ty)) continue;
          const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
          todo.push([Math.max(0, sx0 - cx, cx - sx1) + Math.max(0, sy0 - cy, cy - sy1), tx, ty]);
        }
        todo.sort((p, q) => p[0] - q[0]);
        for (let i = 0; i < todo.length && i < TILES_AHEAD; i++) {
          const [, tx, ty] = todo[i], k = tx + ',' + ty;
          this.paintTile(this.newTile(L, k, tx, ty), pst, skipE, skipV); fresh.add(k);
        }
        pending = todo.length > TILES_AHEAD;
        // Tiles well out of reach go back to the pool.
        const [kx0, ky0, kx1, ky1] = range(sx0 - 3 * M, sy0 - 3 * M, sx1 + 3 * M, sy1 + 3 * M);
        for (const [k, t] of L.tiles) if (t.tx < kx0 || t.tx > kx1 || t.ty < ky0 || t.ty > ky1) { L.tiles.delete(k); L.pool.push(t.c); }
      }
    } finally {
      this.offX = keepX; this.offY = keepY;
      if (prep) { L.key = key; L.game = gm; L.look = look; L.scale = this.scale; L.shown = null; } // (the screen shows none of it yet)
    }
    if (prep) return !pending;
    L.key = key; L.game = gm; L.look = look; L.scale = this.scale;
    this.frameWasFull = full;
    this.layerPatches = full ? -1 : changed.length; // for the tests
    this.layerSlid = added > 0 || (!full && !!L.shown && (L.shown[0] !== ox || L.shown[1] !== oy));
    this.layerPending = pending;
    if (pending) this.invalidate();

    const top = this.setOver(st, skipE, lineOnly, moving, liveFill);
    const over = !!this.overNow.over;
    // The screen: each held tile where it falls. Nothing moved and nothing drawn on it? Then only the fresh tiles.
    const onBoard = over && !top; // no layer (the board isn't on the page): drawn on the board, wiped by copying it all again
    const same = !full && L.shown && L.shown[0] === ox && L.shown[1] === oy && this.shownLayer && !onBoard;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false; // straight copies, pixel for pixel
    if (!same) ctx.clearRect(0, 0, W, H);
    const [vx0, vy0, vx1, vy1] = range(sx0, sy0, sx1, sy1);
    for (let ty = vy0; ty <= vy1; ty++) for (let tx = vx0; tx <= vx1; tx++) {
      const k = tx + ',' + ty;
      if (same && !fresh.has(k)) continue;
      const t = L.tiles.get(k);
      const x0 = Math.max(sx0, tx * TILE), y0 = Math.max(sy0, ty * TILE), x1 = Math.min(sx1, (tx + 1) * TILE), y1 = Math.min(sy1, (ty + 1) * TILE);
      if (same) ctx.clearRect(x0 + ox, y0 + oy, x1 - x0, y1 - y0);
      ctx.drawImage(t.c, x0 - tx * TILE, y0 - ty * TILE, x1 - x0, y1 - y0, x0 + ox, y0 + oy, x1 - x0, y1 - y0);
    }
    ctx.imageSmoothingEnabled = true;
    L.shown = [ox, oy];
    this.shownLayer = !onBoard;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return this.overNow.edges.length > 0 || liveFill;
  }

  /**
   * Moving pencils, pings and friends' marks go on a see-through canvas over the board (topCanvas), so a moment where
   * only they move leaves the board's own canvas alone: just that layer is wiped and drawn again (drawOver, fxTick).
   * Notes what goes there this frame (overNow) and returns the canvas (null: nothing to draw on it, or no canvas).
   */
  setOver(st, skipE, lineOnly, moving, liveFill) {
    const { g, gm } = st;
    const view = this.inBox(g);
    const edges = [], ends = new Uint8Array(g.vertexCount);
    let settleBy = Infinity; // when the first piece drawing in (kept out of the picture) settles and joins it
    let glide = false; // a fast mover on screen (a comet): the layer steps on every frame
    if (moving) for (let e = 0; e < g.edgeCount; e++) {
      if (!(skipE[e] || lineOnly[e])) continue;
      if (skipE[e] && !isAnimated(this.fxAt(gm, e))) settleBy = Math.min(settleBy, this.bornAt[e] + DRAW_IN_MS);
      if (!view.edgeSeen(e)) continue;
      edges.push(e); ends[g.edgeVertices[2 * e]] = 1; ends[g.edgeVertices[2 * e + 1]] = 1;
      if (!glide && glides(this.fxAt(gm, e))) glide = true;
    }
    const dots = [];
    for (let v = 0; v < g.vertexCount; v++) if (ends[v]) dots.push(v);
    const crit = this.syncCritters(st); // event pencils' creatures (board-critters.js) live on the layer too
    const over = moving || crit || this.pings.length > 0 || !!(this.friends && this.friends.size) || !!st.win; // the win plays there
    const top = over ? this.topCanvas() : null;
    if (!top) this.clearTop();
    this.overNow = { st, view, edges, lineOnly, skipE, dots, liveFill, settleBy, top, crit, over, glide };
    return top;
  }

  /** The css-pixel box of the cells the Fill reached between [from] and [to] of its way down (null: none). */
  sweptBox(st, from, to) {
    const { g, gm } = st, inside = this.insideCells(gm), span = g.maxY - g.minY, lo = from > 0 ? g.minY + span * from + 0.5 : -Infinity, hi = g.minY + span * to + 0.5;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let c = 0; c < g.cellCount; c++) {
      if (!inside[c] || g.cellCenterY[c] > hi || g.cellCenterY[c] <= lo) continue;
      for (const v of g.cellVertices[c]) { const x = this.sx(g, v), y = this.sy(g, v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    return x1 < x0 ? null : [x0 - 1, y0 - 1, x1 + 1, y1 + 1];
  }

  /**
   * What sits over the saved picture: the moving pencils on screen (only their moving bits where the line stays in the
   * picture) and the dots at their ends, the event pencils' creatures, then pings and friends' marks. On the see-through layer when there is one
   * (wiped first), else on the board itself. Returns true while a ping is still going.
   */
  drawOver() {
    const O = this.overNow, st = O.st, { g, gm } = st, d = this.dpr;
    const c = O.top ? O.top.getContext('2d') : this.ctx;
    if (O.top) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, O.top.width, O.top.height); c.setTransform(d, 0, 0, d, 0, 0);
      this.topUsed = true;
    }
    if (O.liveFill) this.drawLiveFill(c, st, O.view);
    for (const e of O.edges) this.drawMark(c, g, gm, st.pal, e, gm.marks[e], st.unit, st.lineW, st.fxClock, false, O.lineOnly[e] ? 'over' : null);
    for (const v of O.dots) this.drawDot(c, st, v);
    if (O.crit) this.drawCritters(c, st, O.view); else this.critNext = Infinity;
    const pinging = this.drawPings(c, st);
    this.drawFriends(c, g, st.unit, st.lineW);
    return pinging;
  }

  /**
   * The next moment of moving pencils and pings. When the last frame came from the saved picture and nothing has asked
   * for a real frame since, only the layer over the board is drawn again (no tiles, no draw()). Otherwise, or once a
   * piece has finished drawing in (it joins the picture), a real frame.
   */
  fxTick() {
    if (!this.game || this.manual) return;
    const O = this.overNow;
    if (this.frame || this.moving || !this.lastLayered || !O || !O.top || O.st.win || O.st.gm !== this.game || this.now() >= O.settleBy) { this.invalidate(); return; }
    const t0 = performance.now();
    if (O.st.fxClock != null) O.st.fxClock = this.now();
    this.settling = false; // set again by drawMark while a piece still draws in
    this.ticks = (this.ticks || 0) + 1; // for the tests
    const pinging = this.drawOver();
    const ms = performance.now() - t0;
    this.tickMs = this.tickMs ? this.tickMs * 0.8 + ms * 0.2 : ms;
    this.afterFrame(pinging, O.edges.length > 0 || O.liveFill);
  }

  /**
   * The see-through canvas for moving pencils, just over the board's canvas (made the first time; none for a board
   * that isn't on the page). Kept the board's size and place each frame.
   */
  topCanvas() {
    const cv = this.canvas;
    // While a win plays, where the board sits is asked again only when its canvas changed size or a quarter second
    // went by: asking makes the browser lay out the page there and then, and the win card's numbers counting up
    // beside the board would have it do that every frame (audit 2026-12-14).
    const t0 = this.top, now = performance.now();
    if (t0 && this.winPlaying() && t0.width === cv.width && t0.height === cv.height && t0.parentNode === cv.parentNode && now - (this.topAsked || 0) < 250) return t0;
    if (!cv.parentNode || !cv.isConnected || !cv.offsetParent) return null;
    this.topAsked = now;
    let t = this.top;
    if (!t) {
      t = this.top = document.createElement('canvas');
      t.className = 'boardtop';
      t.setAttribute('aria-hidden', 'true');
      t.style.cssText = 'position:absolute;pointer-events:none;margin:0;padding:0;border:0;';
      this.topPlace = '';
    }
    if (t.parentNode !== cv.parentNode || t.previousSibling !== cv) cv.after(t);
    const place = `${cv.offsetLeft + cv.clientLeft}|${cv.offsetTop + cv.clientTop}|${cv.clientWidth}|${cv.clientHeight}`;
    if (place !== this.topPlace) {
      const [x, y, w, h] = place.split('|');
      Object.assign(t.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      this.topPlace = place;
    }
    if (t.width !== cv.width || t.height !== cv.height) { t.width = cv.width; t.height = cv.height; }
    t.style.display = '';
    return t;
  }

  /** Wipes the moving pencils' canvas (the board draws them itself this frame, or none move). */
  clearTop() {
    if (!this.top || !this.topUsed) return;
    const c = this.top.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.top.width, this.top.height);
    this.topUsed = false;
  }

  newTile(L, k, tx, ty) {
    const c = L.pool.pop() || document.createElement('canvas');
    if (c.width !== TILE || c.height !== TILE) { c.width = TILE; c.height = TILE; }
    const t = { c, tx, ty };
    L.tiles.set(k, t);
    return t;
  }

  /**
   * Paints tile [t] (world pixels from (tx, ty) x TILE), or only the part in world rect [r], shifted by whole pixels
   * so it rasterizes like a full draw. A part is drawn on a small spare canvas and copied in (a clip would soften its edges).
   */
  paintTile(t, st, skipE, skipV, r = null) {
    const d = this.dpr, tc = t.c.getContext('2d'), X = t.tx * TILE, Y = t.ty * TILE;
    const x0 = Math.max(X, r ? r[0] : X), y0 = Math.max(Y, r ? r[1] : Y);
    const x1 = Math.min(X + TILE, r ? r[2] : X + TILE), y1 = Math.min(Y + TILE, r ? r[3] : Y + TILE);
    if (x1 <= x0 || y1 <= y0) return;
    const whole = x1 - x0 === TILE && y1 - y0 === TILE;
    const L = this.layer, pc = whole ? t.c : (L.patch || (L.patch = document.createElement('canvas')));
    if (!whole && (pc.width !== TILE || pc.height !== TILE)) { pc.width = TILE; pc.height = TILE; }
    const p = pc.getContext('2d');
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.clearRect(0, 0, x1 - x0, y1 - y0);
    p.setTransform(d, 0, 0, d, -x0, -y0);
    this.paintParts(p, st, this.inBox(st.g, x0 / d, y0 / d, x1 / d, y1 / d), skipE, skipV);
    if (whole) return;
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.clearRect(x0 - X, y0 - Y, x1 - x0, y1 - y0);
    tc.imageSmoothingEnabled = false;
    tc.drawImage(pc, 0, 0, x1 - x0, y1 - y0, x0 - X, y0 - Y, x1 - x0, y1 - y0);
  }

  /**
   * Paints world rect [r] (the rows the Fill just reached) once, on a spare canvas shifted by whole pixels, and copies
   * it into every held tile it crosses. Returns those tiles' keys.
   */
  paintBand(L, st, skipE, skipV, r) {
    const d = this.dpr, hit = [];
    for (const [k, t] of L.tiles) if (t.tx * TILE < r[2] && (t.tx + 1) * TILE > r[0] && t.ty * TILE < r[3] && (t.ty + 1) * TILE > r[1]) hit.push([k, t]);
    if (!hit.length) return [];
    // Only as wide as the held tiles it crosses.
    const x0 = Math.max(r[0], Math.min(...hit.map(h => h[1].tx)) * TILE), x1 = Math.min(r[2], (Math.max(...hit.map(h => h[1].tx)) + 1) * TILE);
    const y0 = Math.max(r[1], Math.min(...hit.map(h => h[1].ty)) * TILE), y1 = Math.min(r[3], (Math.max(...hit.map(h => h[1].ty)) + 1) * TILE);
    const bc = L.band || (L.band = document.createElement('canvas'));
    if (bc.width < x1 - x0 || bc.height < y1 - y0) { bc.width = Math.max(bc.width, x1 - x0); bc.height = Math.max(bc.height, y1 - y0); }
    const p = bc.getContext('2d');
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.clearRect(0, 0, x1 - x0, y1 - y0);
    p.setTransform(d, 0, 0, d, -x0, -y0);
    this.paintParts(p, st, this.inBox(st.g, x0 / d, y0 / d, x1 / d, y1 / d), skipE, skipV);
    for (const [, t] of hit) {
      const X = t.tx * TILE, Y = t.ty * TILE, a0 = Math.max(x0, X), b0 = Math.max(y0, Y), a1 = Math.min(x1, X + TILE), b1 = Math.min(y1, Y + TILE);
      const tc = t.c.getContext('2d');
      tc.setTransform(1, 0, 0, 1, 0, 0);
      tc.clearRect(a0 - X, b0 - Y, a1 - a0, b1 - b0);
      tc.imageSmoothingEnabled = false;
      tc.drawImage(bc, a0 - x0, b0 - y0, a1 - a0, b1 - b0, a0 - X, b0 - Y, a1 - a0, b1 - b0);
    }
    return hit.map(h => h[0]);
  }

  /** The css-pixel box a change in gap [e] can touch: the gap, its two dots, and the cells (numbers) beside it. */
  patchBox(st, e) {
    const { g } = st;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = v => { const x = this.sx(g, v), y = this.sy(g, v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    add(g.edgeVertices[2 * e]); add(g.edgeVertices[2 * e + 1]);
    for (const cell of g.edgeCells[e]) for (const v of g.cellVertices[cell]) add(v);
    const pad = st.lineW * 2 + Math.max(2.5, st.unit * 0.055) * 3 + 2; // pencil wobble, a wrong dot's ring
    return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
  }

  paintParts(c, st, view, skipE, skipV) {
    // [st.cut] (the win, board-win.js): 1 leaves the dots and numbers out (they sit over the Trace), 2 the fences and X marks too.
    this.drawBack(c, st, view);
    if (!(st.cut > 1)) this.drawMarks(c, st, view, skipE);
    if (st.cut) return;
    this.drawDots(c, st, view, skipV);
    this.drawClues(c, st, view);
  }
}
