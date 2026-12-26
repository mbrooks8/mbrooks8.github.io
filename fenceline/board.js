// The playing board for any tiling, drawn on a canvas. (Ported from the 1.x Android app.)
// Tap a gap to draw or clear a fence, long-press for X (Pen: X swaps them). Pinch (or wheel) to zoom,
// drag to move the board, pinch out to see it all (a double tap is just two taps). With Pen: Draw, a one-finger drag
// from dot to dot draws (two fingers still move the board).
import { BoardDraw } from './board-draw.js';
import { BoardInput } from './board-input.js';
import { BoardCelebrate } from './board-celebrate.js';
import { BoardLayers } from './board-layers.js';
import { BoardOverview } from './board-overview.js';
import { BoardFriends } from './board-friends.js';
import { BoardGuide } from './board-guide.js';
import { BoardCritters } from './board-critters.js';
import { BoardWin } from './board-win.js';
import { winBusy } from './win-pace.js';
import { PingLimiter } from './pings.js';

/** A board whose frames take this long (ms) slides a picture while it moves; REST_MS without a move draws it for real. */
const SLOW_DRAW_MS = 8;
// A board that keeps drawing slowly on a very sharp screen (above 2 dots a pixel) is drawn at 2 from then on: a fifth
// fewer dots to fill each frame, and hardly a change to see (Michael, 2026-12-14, s2: the game lagged on a Samsung A19).
// Papers are drawn at 2 already. Fast phones keep the full sharpness.
const SLOW_DPR = 2, SLOW_DPR_FRAMES = 3;
const REST_MS = 120;
/**
 * A picture is stretched at most this much before the board is drawn for real again, and shrunk less (shrinking
 * leaves bare paper round it where the board should be).
 */
const SNAP_SHRINK = 0.8;

export class BoardView {
  constructor(canvas) {
    this.canvas = canvas;
    canvas._view = this; // so a legendary paper's creatures can find the board and keep quiet over it (paperfx.js)
    this.ctx = canvas.getContext('2d');
    this.game = null;
    this.palette = null;
    this.pencilColor = '#B5533C';
    this.showErrors = true;
    this.haptics = true;
    this.plainNumbers = false;
    this.locked = false;
    this.onChanged = null;
    this.onError = null; // a frame that couldn't be drawn (game.js says so on screen)
    this.guideEdges = new Set();
    this.onlyGuided = false;
    this.onOffGuide = null;
    this.guideCross = false; this.guideCell = -1; this.guideVertex = -1;
    this.onGuideHold = null; // a lesson asked for an X and got a plain tap
    this.onGuideThing = null; // lessons only: a press on a dot or a number, which does nothing but say so (board-guide.js)
    this.holding = null; // a finger down on a gap that wants an X: { edge, start }
    /** Co-op: pencil colour per player id; fences are drawn in their owner's colour. */
    this.ownerColors = null;
    this.ownerStyles = null; // solid, dashed or dotted per seat (co-op)
    this.ownerFx = null; this.ownerAccents = null; // special pencil looks per seat (see linefx.js)
    this.pencilFx = ''; this.pencilAccent = '#FFFFFF'; this.night = false; // the same for your own pencil
    /** Co-op "look here": called with (nearest dot, x, y in edge lengths) by the Ping button or a long-press on a dot. */
    this.onPing = null;
    this.pings = [];
    this.friends = new Map(); // co-op: where each friend last drew (board-friends.js)
    this.scale = 1; this.fitScale = 1; this.offX = 0; this.offY = 0;
    this.w = 0; this.h = 0; this.dpr = 1;
    this.hintEdge = -1; this.hintCell = -1; this.hintVertex = -1; this.hintShut = []; this.hintOn = false;
    this.flashEdges = []; this.flashOn = false;
    this.solvedReveal = 0;
    this.revealStart = 0;
    // Win animation (board-celebrate.js): the Trace runs round the loop, the Fill shades the inside, the Show plays.
    this.loopPath = null; this.traceStart = 0; this.traceMs = 0;
    /** The win's look (wins.js): { trace, fill, show }. Null = the plain one. Set by whoever owns the board. */
    this.winLook = null;
    this.showStart = 0; this.showEnd = 0; this.showStill = false; this.showSeed = 0; this.showCache = null;
    this.lightShow = false; // half the bits (a low battery)
    this.confettiColors = null; // co-op: everyone's pencil colours for the Show's coloured bits
    this.zoomStart = 0; this.zoomMs = 0; this.zoomFrom = null; // easing out to the whole board before the win show
    this.sounds = false; // only the real playing board makes sounds
    this.frame = 0;
    /** A video sets [clock] (ms) to draw any moment, and [manual] so it calls draw() itself (no redraws of its own). */
    this.clock = null; this.manual = false;
    this.crossPen = false; // Pen: X, taps make X instead of fence
    this.drawPen = false; // Pen: Draw, drag from dot to dot to draw (two fingers move the board)
    this.guessPen = false; // Sketch: Guess, taps sketch over the board instead of drawing on it
    this.guess = new Set(); // gaps with a guess stroke: a sketch on top, never part of the game's marks (so no undo, no % right)
    this.guessMax = 10; // guess strokes at a time (those over a real fence are free)
    this.onGuessFull = null;
    this.tintPen = false; // Sketch: Tint, a tap shades a square's patch inside / outside (tint.js)
    this.tint = new Map(); // tapped squares -> [side, taps]; a shade under the board, never part of the game's marks
    this.pingLimit = new PingLimiter(); // too many pings in a row are held back
    this.onPingLimited = null;
    this.pingKind = ''; // which feeling the next ping carries ('' = plain rings)
    this.pingPack = ''; // the ping set it is drawn from ('' = Feelings emoji)
    this.pingArmed = false; // co-op Ping button: the next tap points everyone at that spot
    this.onPingDone = null;
    this.pointers = new Map();
    this.moving = false; this.snap = null; this.snapCanvas = null; this.snapAt = null; this.drawnAt = null;
    this.lastFullMs = 0; this.restTimer = 0; this.frameWasFull = false;
    this.slowFrames = 0; this.lowDpr = false; // drawn at SLOW_DPR once it has drawn slowly a few times (dropDpr)
    this.layer = null; // the saved picture of the still parts (board-layers.js); [layers] false always draws it all
    this.layers = true;
    /** false draws every piece, on screen or not (the tests compare). */
    this.cull = true;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.bindInput();
    // The clues are in the handwriting font: draw again once it has loaded (the menu no longer waits for it).
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => this.invalidate(), () => {});
  }

  setGame(g) {
    this.game = g;
    this.solvedReveal = g && g.isSolved() ? 1 : 0;
    this.revealStart = 0;
    this.clearCelebration();
    this.clearHighlights(false);
    this.resetZoom();
  }

  /** Forgets the win (Fill, Trace, Show), e.g. when the puzzle is started over. */
  clearCelebration() {
    this.solvedReveal = this.game && this.game.isSolved() ? 1 : 0;
    this.revealStart = 0;
    this.loopPath = null; this.traceStart = 0; this.showStart = 0; this.showEnd = 0; this.showCache = null; this.zoomStart = 0;
    this.winSince = 0; this.winSound = null; this.winHeldBack = 0;
    this.invalidate();
  }

  destroy() {
    if (this.top) this.top.remove();
    if (this.onShown) document.removeEventListener('visibilitychange', this.onShown);
    cancelAnimationFrame(this.tickFrame); clearTimeout(this.fxTimer); this.tickFrame = this.fxTimer = 0;
    this.top = this.onShown = this.overNow = this.winPics = this.winHeld = null; this.ro.disconnect(); clearTimeout(this.restTimer); clearTimeout(this.overviewTimer); this.game = null; this.snap = this.snapCanvas = null; this.layer = this.overview = null; }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    this.holdWin(); // mid-Show the board keeps its picture and shows it at the new size (board-win.js)
    this.dpr = Math.min(this.lowDpr ? SLOW_DPR : 3, window.devicePixelRatio || 1);
    const oldW = this.w, oldH = this.h;
    // Still showing the whole board? Then fit again. Zoomed or moved by the player? Keep their view
    // (same zoom, same spot in the middle) when the space changes: notes, the player list, the keyboard.
    const fitted = !oldW || !this.game || (this.scale === this.fitScale && this.offX === this.fitOffX && this.offY === this.fitOffY);
    this.w = r.width; this.h = r.height;
    this.snap = null; this.shownLayer = false; // the picture no longer fits the canvas (and resizing it cleared it)
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    if (fitted) { this.resetZoom(); return; }
    const bx = (oldW / 2 - this.offX) / this.scale, by = (oldH / 2 - this.offY) / this.scale;
    const keep = this.scale;
    this.resetZoom(); // recomputes fitScale for the new size
    this.scale = Math.max(keep, this.fitScale);
    this.offX = this.w / 2 - bx * this.scale;
    this.offY = this.h / 2 - by * this.scale;
    this.clampPan(); this.invalidate();
  }

  /** Where the puzzle itself is on screen (page CSS pixels, a little past the outer clues), clipped to the canvas. */
  contentRect() {
    const g = this.game && this.game.grid;
    if (!g || !this.w) return null;
    const r = this.canvas.getBoundingClientRect(), pad = 0.6 * g.edgeLength * this.scale;
    const left = Math.max(r.left, r.left + this.offX + g.minX * this.scale - pad), right = Math.min(r.right, r.left + this.offX + g.maxX * this.scale + pad);
    const top = Math.max(r.top, r.top + this.offY + g.minY * this.scale - pad), bottom = Math.min(r.bottom, r.top + this.offY + g.maxY * this.scale + pad);
    return right > left && bottom > top ? { left, top, right, bottom, width: right - left, height: bottom - top } : null;
  }

  /**
   * The fences on screen for a paper that answers them (paper-answer.js): { v, segs: [[ax, ay, bx, by, edge], ...] in
   * page CSS pixels, len: one gap's length on screen }. [v] changes whenever a fence comes or goes or the board moves,
   * so it is cheap to ask every frame (one pass over the marks; the list is only made again when something changed).
   */
  fenceSegments() {
    const g = this.game && this.game.grid, m = this.game && this.game.marks;
    if (!g || !m || !this.w) return null;
    let h = m.length | 0, n = 0;
    for (let e = 0; e < m.length; e++) if (m[e] === 1) { h = Math.imul(h ^ e, 0x9E3779B1) + 0x7F4A7C15 | 0; n++; } // 1 = Edge.LINE
    const r = this.canvas.getBoundingClientRect(), key = `${h},${n},${this.offX},${this.offY},${this.scale},${r.left},${r.top}`;
    const c = this.fenceCache;
    if (c && c.key === key && c.game === this.game) return c.out;
    const s = this.scale, x0 = r.left + this.offX, y0 = r.top + this.offY, segs = [];
    for (let e = 0; e < m.length; e++) {
      if (m[e] !== 1) continue;
      const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
      segs.push([x0 + g.vx[a] * s, y0 + g.vy[a] * s, x0 + g.vx[b] * s, y0 + g.vy[b] * s, e]);
    }
    const out = { v: (c ? c.out.v : 0) + 1, segs, len: g.edgeLength * s, game: this.game };
    this.fenceCache = { key, game: this.game, out };
    return out;
  }

  resetZoom() {
    this.zoomStart = 0;
    const g = this.game && this.game.grid;
    if (!g || !this.w) { this.invalidate(); return; }
    const pad = 0.6 * g.edgeLength;
    const bw = g.maxX - g.minX + 2 * pad, bh = g.maxY - g.minY + 2 * pad;
    this.fitScale = Math.min(this.w / bw, this.h / bh);
    this.scale = this.fitScale;
    this.offX = this.w / 2 - (g.minX + g.maxX) / 2 * this.scale;
    this.offY = this.h / 2 - (g.minY + g.maxY) / 2 * this.scale;
    this.fitOffX = this.offX; this.fitOffY = this.offY;
    this.invalidate();
  }

  /**
   * Flashes a few growing rings in [color] for a couple of seconds, at the spot [x], [y] (in edge
   * lengths, the same on every phone whatever its zoom), or at dot [vertex] when there's no spot.
   * A feeling [kind] floats up too, drawn from the sender's ping set [pack] in their pencil ([color], line [style]), or its emoji.
   */
  showPing(vertex, color, x, y, kind = '', style = 'solid', pack = '') {
    const g = this.game && this.game.grid;
    if (!g) return;
    const at = x != null && y != null && Number.isFinite(x) && Number.isFinite(y);
    if (!at && !(vertex >= 0 && vertex < g.vertexCount)) return;
    const px = at ? x * g.edgeLength : g.vx[vertex], py = at ? y * g.edgeLength : g.vy[vertex];
    // A new ping close to an old one replaces it (no pile of rings).
    this.pings = this.pings.filter(p => Math.hypot(p.x - px, p.y - py) > 0.25 * g.edgeLength);
    this.pings.push({ x: px, y: py, color, kind, style, pack, start: performance.now() });
    this.invalidate();
  }

  /** A hint's piece, the number or dot its reason is about, and the gaps the reason says are shut (a faint X each). */
  showHint(edge, cell, vertex, shut = []) { this.hintEdge = edge; this.hintCell = cell; this.hintVertex = vertex; this.hintShut = shut; this.hintOn = true; this.invalidate(); }
  flashMistakes(edges) { this.flashEdges = edges; this.flashOn = true; this.invalidate(); }
  clearHighlights(redraw = true) { this.hintOn = false; this.flashOn = false; if (redraw) this.invalidate(); }
  /**
   * The gaps a lesson wants pressed, drawn by board-guide.js: an empty slot in each and a hand on the first.
   * [cross]: it wants an X there (the hand presses and holds, and a plain tap doesn't draw a fence).
   * [cell] / [vertex]: the number or dot the lesson is talking about gets a shaded square or a soft glow.
   */
  setGuide(edges, only, cross = false, { cell = -1, vertex = -1 } = {}) {
    this.guideEdges = new Set(edges); this.onlyGuided = only; this.guideCross = cross; this.guideCell = cell; this.guideVertex = vertex;
    this.invalidate();
  }


  /** The time animations run on: the page clock, or the video's. */
  now() { return this.clock != null ? this.clock : performance.now(); }

  invalidate() {
    if (this.frame || this.manual) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      try {
        if (this.winSince) this.winClock(); // a stall in the win pauses it, never skips it (board-win.js)
        // A slow board easing out before its win: pictures slide and shrink into place (snapForZoom), and the board's
        // picture at the end of the zoom gets painted a little each frame meanwhile (prepaintWin), so it isn't all at once.
        if (this.zoomSnap) {
          if (this.snap && this.overviewReady() && this.stepZoomOut()) { this.drawZoomSnap(); this.prepaintWin(); winBusy(); this.invalidate(); return; }
          this.zoomSnap = false; this.snap = null; // there: one real frame
        }
        if (this.moving && this.snap && !this.snapTooFar()) this.drawSnap();
        else { this.drawTimed(); if (this.moving && this.snap) this.takeSnap(); }
      } catch (e) { console.error(e); if (this.onError) this.onError(e); }
    });
  }

  /** A real frame, timed (a slow board slides a picture while it moves), and where the board was for it. */
  drawTimed() {
    const t0 = performance.now();
    this.frameWasFull = false;
    this.draw();
    // How long frames take (smoothed): a board slow to draw moves its pencils a little less often (afterFrame).
    const ms = performance.now() - t0;
    this.frameMs = this.frameMs ? this.frameMs * 0.8 + ms * 0.2 : ms;
    // Only frames that drew the whole board count: a tap's patch is quick even on a board that is slow to move.
    if (this.frameWasFull) this.lastFullMs = performance.now() - t0;
    if (this.onDrawn) this.onDrawn(ms, this.frameWasFull); // the board_draw speed trace (stats.js drawMeter)
    this.drawnAt = { offX: this.offX, offY: this.offY, scale: this.scale };
    // A slow board keeps a picture of itself fully zoomed out, for pinching out (board-overview.js).
    if (!this.moving && this.lastFullMs >= SLOW_DRAW_MS) this.queueOverview();
    if (this.frameWasFull && this.lastFullMs >= SLOW_DRAW_MS) this.dropDpr();
  }

  /**
   * One more slow whole frame: after SLOW_DPR_FRAMES of them on a screen sharper than SLOW_DPR, the board is drawn at
   * SLOW_DPR for the rest of its life. Never while it moves or wins: it changes the next time it is still.
   */
  dropDpr() {
    if (this.lowDpr || this.dpr <= SLOW_DPR || this.manual || this.clock != null) return;
    if (++this.slowFrames < SLOW_DPR_FRAMES || this.moving || this.solvedReveal) return;
    this.lowDpr = true;
    requestAnimationFrame(() => { if (this.game) { this.resize(); this.invalidate(); } });
  }

  /**
   * Before the win's zoom out (board-celebrate.js): a board that is slow to draw eases out as pictures (the whole-board
   * picture, with the last frame fading out over it: drawZoomSnap, board-overview.js), and is drawn for real once it
   * is there. One real frame first, so the last piece is in the pictures.
   */
  snapForZoom() {
    this.zoomSnap = false;
    if (this.manual || this.clock != null || this.lastFullMs < SLOW_DRAW_MS || !this.canvas.width) return;
    if (this.frame) { cancelAnimationFrame(this.frame); this.frame = 0; }
    this.drawTimed(); this.takeSnap(); this.updateOverview();
    this.zoomSnap = !!this.snap && this.overviewReady();
  }

  // ---- moving the board ----
  // A drag is always drawn for real: the saved picture reaches past the screen (board-layers.js, panBy).
  // While fingers pinch (or the wheel zooms), or a hint or glow makes every frame draw it all, a board that takes
  // a while to draw slides and stretches a picture of its last frame instead, and draws for real as soon as it
  // stops (or the fingers rest for a moment). Quick boards just draw every frame.

  /** Called on every move of the board. */
  moved() {
    if (this.manual) return;
    clearTimeout(this.restTimer);
    this.restTimer = setTimeout(() => this.rest(), REST_MS);
    if (this.moving) return;
    this.moving = true;
    if (this.lastFullMs >= SLOW_DRAW_MS && this.drawnAt) {
      this.takeSnap();
      if (this.overviewTimer || !this.overviewReady()) this.updateOverview(); // usually a patch or two, or nothing
    }
  }

  /** The board stopped: the fingers are off (or the wheel stopped). */
  stopMoving() {
    clearTimeout(this.restTimer); this.restTimer = 0;
    if (!this.moving) return;
    this.moving = false; this.snap = null;
    this.invalidate();
  }

  /** No move for a moment: draw the real thing (the parts that slid into view), then slide that if it goes on. */
  rest() {
    this.restTimer = 0;
    if (!this.pointers.size) { this.stopMoving(); return; }
    if (!this.snap) return;
    if (this.frame) { cancelAnimationFrame(this.frame); this.frame = 0; }
    try { this.drawTimed(); } catch (e) { console.error(e); if (this.onError) this.onError(e); }
    this.takeSnap();
  }

  takeSnap() {
    const c = this.canvas;
    if (!c.width || !c.height) { this.snap = null; return; }
    const s = this.snapCanvas || (this.snapCanvas = document.createElement('canvas'));
    if (s.width !== c.width || s.height !== c.height) { s.width = c.width; s.height = c.height; }
    const sc = s.getContext('2d');
    sc.clearRect(0, 0, s.width, s.height);
    sc.drawImage(c, 0, 0);
    if (this.top && this.topUsed) sc.drawImage(this.top, 0, 0); // moving pencils, pings and friends' marks slide with it
    this.snap = s; this.snapAt = this.drawnAt;
  }

  /** Pinched out far with no whole-board picture yet (bare paper would show round the last frame): draw for real and take a new one. */
  snapTooFar() { return this.scale / this.snapAt.scale < SNAP_SHRINK && !this.overviewReady(); }

  /** The last real frame, moved and zoomed to where the board is now. */
  drawSnap() {
    const ctx = this.ctx, d = this.dpr, at = this.snapAt, k = this.scale / at.scale;
    this.shownLayer = false;
    this.clearTop(); // moving pencils stop while the picture slides
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const W = this.canvas.width, H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);
    // Shrunk smaller than the screen (pinching out): the whole-board picture fills in round it.
    const x = d * (this.offX - at.offX * k), y = d * (this.offY - at.offY * k);
    if ((x > 0 || y > 0 || x + W * k < W || y + H * k < H) && this.overviewReady()) this.drawOverview(ctx, [x, y, W * k, H * k]);
    ctx.setTransform(k, 0, 0, k, x, y);
    ctx.drawImage(this.snap, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

}

// The rest of BoardView lives in other files (and its creatures in board-critters.js), so drawing, input, the win animation and co-op marks can change separately.
for (const part of [BoardDraw, BoardLayers, BoardOverview, BoardInput, BoardCelebrate, BoardFriends, BoardGuide, BoardCritters, BoardWin]) {
  for (const k of Object.getOwnPropertyNames(part.prototype)) {
    if (k !== 'constructor') Object.defineProperty(BoardView.prototype, k, Object.getOwnPropertyDescriptor(part.prototype, k));
  }
}
