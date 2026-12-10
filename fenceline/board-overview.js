// A saved picture of the whole board, as it looks fully zoomed out. While fingers pinch out, the picture of the
// last frame shrinks and leaves bare paper round it: this fills that in, so a pinch never stops to draw it all.
// Kept up to date like the board's own saved picture (board-layers.js): drawn whole once, then a small patch for
// each gap that changes, a moment after the changes stop (at most about once a second while they don't) and never
// while the board moves.

/** More changed gaps than this at once: draw the whole-board picture again. */
const MAX_PATCHES = 60;
/** Wait this long (ms) after a change before bringing the picture up to date. */
const LATER_MS = 250;
/** While changes keep coming (friends drawing on a big board), bring it up to date at most this often (ms). */
const MOST_MS = 1000;

/** Methods of BoardView (mixed in by board.js). */
export class BoardOverview {
  /** The frame state for the fully zoomed-out board (no moving pencils: they are drawn still). */
  overviewState() {
    const gm = this.game, pal = this.palette;
    if (!gm || !pal || !this.w || !this.canvas.width) return null;
    const g = gm.grid, unit = g.edgeLength * this.scale;
    return {
      g, gm, pal, unit, lineW: Math.max(3, unit * 0.12), fxClock: null, hatch: this.solvedReveal > 0 && !this.revealStart,
      inr: g.cellInnerRadius * this.scale, guess: this.guess && this.guess.size ? this.guess : null, tint: this.tintNow(gm),
    };
  }

  /** Runs [f] with the board fully zoomed out (put back after). */
  atFit(f) {
    const keep = [this.offX, this.offY, this.scale];
    this.offX = this.fitOffX; this.offY = this.fitOffY; this.scale = this.fitScale;
    try { return f(); } finally { [this.offX, this.offY, this.scale] = keep; }
  }

  /** Brings the whole-board picture up to date: all of it if the look changed, else a patch per changed gap. */
  updateOverview() {
    clearTimeout(this.overviewTimer); this.overviewTimer = 0;
    if (!this.game || this.manual || this.clock != null) return;
    this.atFit(() => {
      const st = this.overviewState();
      if (!st) return;
      const { g, gm } = st, d = this.dpr, W = this.canvas.width, H = this.canvas.height;
      const O = this.overview || (this.overview = { canvas: document.createElement('canvas'), key: '', game: null, look: null });
      const c = O.canvas;
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; O.key = ''; }
      const look = new Int32Array(g.edgeCount);
      for (let e = 0; e < g.edgeCount; e++) look[e] = this.lookAt(st, e);
      const key = this.layerKey(st) + '|' + (st.hatch ? 1 : 0) + '|' + this.fitOffX + '|' + this.fitOffY;
      let full = O.key !== key || O.game !== gm || !O.look || O.look.length !== look.length;
      const changed = [];
      if (!full) {
        for (let e = 0; e < g.edgeCount; e++) if (look[e] !== O.look[e]) changed.push(e);
        if (changed.length > MAX_PATCHES || (changed.length && st.hatch)) full = true;
      }
      const none = new Uint8Array(Math.max(g.edgeCount, g.vertexCount));
      const lc = c.getContext('2d');
      if (full) {
        lc.setTransform(1, 0, 0, 1, 0, 0);
        lc.clearRect(0, 0, W, H);
        lc.setTransform(d, 0, 0, d, 0, 0);
        this.paintParts(lc, st, this.inBox(g), none, none);
      } else {
        // Each patch on a small canvas of its own, shifted by whole pixels, then copied in (as board-layers.js does).
        const pc = O.patch || (O.patch = document.createElement('canvas'));
        for (const e of changed) {
          const b = this.patchBox(st, e);
          const x0 = Math.max(0, Math.floor(b[0] * d)), y0 = Math.max(0, Math.floor(b[1] * d));
          const x1 = Math.min(W, Math.ceil(b[2] * d)), y1 = Math.min(H, Math.ceil(b[3] * d));
          if (x1 <= x0 || y1 <= y0) continue;
          if (pc.width < x1 - x0 || pc.height < y1 - y0) { pc.width = Math.max(pc.width, x1 - x0); pc.height = Math.max(pc.height, y1 - y0); }
          const p = pc.getContext('2d');
          p.setTransform(1, 0, 0, 1, 0, 0);
          p.clearRect(0, 0, x1 - x0, y1 - y0);
          p.setTransform(d, 0, 0, d, -x0, -y0);
          this.paintParts(p, st, this.inBox(g, x0 / d, y0 / d, x1 / d, y1 / d), none, none);
          lc.setTransform(1, 0, 0, 1, 0, 0);
          lc.clearRect(x0, y0, x1 - x0, y1 - y0);
          lc.imageSmoothingEnabled = false;
          lc.drawImage(pc, 0, 0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
          lc.imageSmoothingEnabled = true;
        }
      }
      O.key = key; O.game = gm; O.look = look;
      O.at = { offX: this.offX, offY: this.offY, scale: this.scale };
      this.overviewPatches = full ? -1 : changed.length; // for the tests
    });
  }

  /** After a real frame: bring the whole-board picture up to date a moment later, when the board is still. */
  queueOverview() {
    if (this.manual || this.clock != null || !this.game) return;
    // Each new change waits again, so a stream of friends' moves is one update, not one each LATER_MS (liveux u8).
    if (this.overviewTimer) { if (performance.now() - this.overviewSince >= MOST_MS) return; clearTimeout(this.overviewTimer); } else this.overviewSince = performance.now();
    this.overviewTimer = setTimeout(() => {
      this.overviewTimer = 0;
      if (this.moving || this.winPlaying()) this.queueOverview(); else this.updateOverview(); // not in the middle of a win either
    }, LATER_MS);
  }

  /** Is there a whole-board picture for this board, at this size? */
  overviewReady() {
    const O = this.overview;
    return !!(O && O.game === this.game && O.at && O.at.scale === this.fitScale && O.at.offX === this.fitOffX && O.at.offY === this.fitOffY &&
      O.canvas.width === this.canvas.width && O.canvas.height === this.canvas.height);
  }

  /**
   * One frame of the win's zoom out on a slow board, from pictures: the last real frame (sharp, as the player saw it
   * zoomed in) shrinking into place and fading out, the whole-board picture fading in under it and filling in round
   * it. So the zoom starts as what was on screen and ends as the whole board, exactly as the real frame that follows.
   */
  drawZoomSnap() {
    const ctx = this.ctx, d = this.dpr, at = this.snapAt, k = this.scale / at.scale, e = Math.max(0, Math.min(1, this.zoomEase || 0));
    const W = this.canvas.width, H = this.canvas.height, x = d * (this.offX - at.offX * k), y = d * (this.offY - at.offY * k);
    this.shownLayer = false;
    this.clearTop();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    this.drawOverview(ctx, [x, y, W * k, H * k]); // round the shrinking frame
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, W * k, H * k); ctx.clip();
    ctx.globalAlpha = e;
    this.drawOverview(ctx, [0, 0, 0, 0]);
    ctx.restore();
    ctx.globalAlpha = 1 - e;
    ctx.setTransform(k, 0, 0, k, x, y);
    ctx.drawImage(this.snap, 0, 0);
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Draws the whole-board picture where the board is now, outside the device-pixel rect [keep] (the shrunk last frame). */
  drawOverview(ctx, keep) {
    const O = this.overview, d = this.dpr, k = this.scale / O.at.scale;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(0, 0, this.canvas.width, this.canvas.height);
    ctx.rect(keep[0], keep[1], keep[2], keep[3]);
    ctx.clip('evenodd');
    ctx.setTransform(k, 0, 0, k, d * (this.offX - O.at.offX * k), d * (this.offY - O.at.offY * k));
    ctx.drawImage(O.canvas, 0, 0);
    ctx.restore();
  }
}
