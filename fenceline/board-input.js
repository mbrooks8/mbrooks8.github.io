// Touch, mouse and wheel input on the board: taps, long-presses, the three pens, pan and pinch zoom.
import { vibrate } from './native.js';
import { Edge } from './core.js';
import { play } from './sound.js';
import { tapTint } from './tint.js';


/** Methods of BoardView (mixed in by board.js). */
export class BoardInput {

  /** Nearest gap to a point (css px in the canvas), or -1 if none is close. */
  edgeAt(x, y) {
    const g = this.game && this.game.grid;
    if (!g) return -1;
    const bx = (x - this.offX) / this.scale, by = (y - this.offY) / this.scale;
    let best = -1, bestD = g.edgeLength * 0.45;
    for (let e = 0; e < g.edgeCount; e++) {
      const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
      const dx = g.vx[b] - g.vx[a], dy = g.vy[b] - g.vy[a];
      const len2 = dx * dx + dy * dy;
      const t = Math.max(0, Math.min(1, ((bx - g.vx[a]) * dx + (by - g.vy[a]) * dy) / len2));
      const dd = Math.hypot(bx - (g.vx[a] + t * dx), by - (g.vy[a] + t * dy));
      if (dd < bestD) { bestD = dd; best = e; }
    }
    return best;
  }

  vertexNear(x, y, radius) {
    const g = this.game && this.game.grid;
    if (!g) return -1;
    const bx = (x - this.offX) / this.scale, by = (y - this.offY) / this.scale;
    let best = -1, bestD = radius * g.edgeLength;
    for (let v = 0; v < g.vertexCount; v++) {
      const d = Math.hypot(bx - g.vx[v], by - g.vy[v]);
      if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  /** Co-op "look here" at the exact spot tapped (screen x, y), kept anywhere on the board. */
  pingAt(x, y) {
    const g = this.game && this.game.grid;
    if (!g) return;
    if (!this.pingLimit.allow(performance.now())) { if (this.onPingLimited) this.onPingLimited(); return; }
    const pad = 0.6 * g.edgeLength; // the paper around the board counts too
    const bx = Math.max(g.minX - pad, Math.min(g.maxX + pad, (x - this.offX) / this.scale));
    const by = Math.max(g.minY - pad, Math.min(g.maxY + pad, (y - this.offY) / this.scale));
    // The nearest dot goes along too: it is the message's first field, and the spot follows it.
    const v = this.vertexNear(this.offX + bx * this.scale, this.offY + by * this.scale, Infinity);
    this.onPing(v, bx / g.edgeLength, by / g.edgeLength, this.pingKind, this.pingKind ? this.pingPack : '');
    this.buzz(25);
    if (this.sounds) play('ping');
  }

  buzz(ms = 8) { if (this.haptics) vibrate(ms); }

  /**
   * Keeps the board in reach. Fully zoomed out it sits in the middle; zoomed in, any edge or corner can be
   * dragged as far as the middle of the screen, where a thumb reaches it (Michael, 2026-12-04). The extra room
   * grows with the first quarter of zoom, so pinching back out glides the board home instead of jumping.
   */
  clampPan() {
    const g = this.game && this.game.grid;
    if (!g) return;
    const bw = (g.maxX - g.minX) * this.scale, bh = (g.maxY - g.minY) * this.scale;
    const m = g.edgeLength * this.scale;
    const left = this.offX + g.minX * this.scale, top = this.offY + g.minY * this.scale;
    const t = Math.max(0, Math.min(1, (this.scale / this.fitScale - 1) / 0.25));
    const axis = (v, size, view) => {
      const fits = size + 2 * m <= view, mid = (view - size) / 2;
      const lo = fits ? mid : view - size - m, hi = fits ? mid : m; // the limits with no extra room
      const lo2 = Math.min(lo, view / 2 - size), hi2 = Math.max(hi, view / 2); // far edge / near edge at the middle
      return Math.max(lo + (lo2 - lo) * t, Math.min(hi + (hi2 - hi) * t, v));
    };
    const newLeft = axis(left, bw, this.w), newTop = axis(top, bh, this.h);
    this.offX += newLeft - left; this.offY += newTop - top;
  }

  /**
   * Drags the board. It moves by whole device pixels from the saved picture's spot, so each frame slides that
   * picture and paints only the strip that came into view (board-layers.js): the real board, at full speed.
   */
  panBy(dx, dy) {
    // A board drawn in full each frame (a hint or glow is showing) still slides a picture while it is slow.
    if (!this.lastLayered) this.moved();
    else this.snap = null; // a pinch's picture: draw for real from here on
    this.offX += dx; this.offY += dy;
    this.clampPan();
    const L = this.layer, d = this.dpr;
    if (L && L.scale === this.scale) {
      this.offX = L.offX + Math.round((this.offX - L.offX) * d) / d;
      this.offY = L.offY + Math.round((this.offY - L.offY) * d) / d;
    }
    this.invalidate();
  }

  /**
   * True while the board must not follow the fingers: the win's zoom out is running, or a finger that was already
   * on the board when the loop closed is still down (Michael, 2026-12-09: "we should zoom out even if I was scrolling").
   */
  viewHeld() {
    if (this.zoomStart) return true;
    const h = this.heldFingers;
    if (!h || !h.size) return false;
    for (const id of this.pointers.keys()) if (h.has(id)) return true;
    return false;
  }

  zoomAt(fx, fy, factor) {
    const ns = Math.max(this.fitScale, Math.min(this.fitScale * 4, this.scale * factor));
    const k = ns / this.scale;
    this.offX = fx - (fx - this.offX) * k;
    this.offY = fy - (fy - this.offY) * k;
    this.scale = ns;
    this.clampPan(); this.invalidate();
  }

  /** Guess strokes that count toward the limit: those not lying on a real fence. */
  guessCount() {
    let n = 0;
    for (const e of this.guess) if (this.game.marks[e] !== Edge.LINE) n++;
    return n;
  }

  /** Sketch: Guess on gap [edge]: sketch on or off. At most guessMax at a time; one over a real fence is free. */
  tapGuess(edge) {
    if (this.guess.has(edge)) this.guess.delete(edge);
    else if (this.game.marks[edge] !== Edge.LINE && this.guessCount() >= this.guessMax) { this.onGuessFull && this.onGuessFull(); return; }
    else this.guess.add(edge);
    if (this.sounds) play(this.guess.has(edge) ? 'fence' : 'erase');
    this.buzz(8);
    this.onChanged && this.onChanged();
  }

  /** The square a point (css px in the canvas) is in, or -1. */
  cellAt(x, y) {
    const g = this.game && this.game.grid;
    if (!g) return -1;
    const bx = (x - this.offX) / this.scale, by = (y - this.offY) / this.scale;
    for (let c = 0; c < g.cellCount; c++) {
      const vs = g.cellVertices[c];
      let inside = false;
      for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
        const xi = g.vx[vs[i]], yi = g.vy[vs[i]], xj = g.vx[vs[j]], yj = g.vy[vs[j]];
        if ((yi > by) !== (yj > by) && bx < (xj - xi) * (by - yi) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) return c;
    }
    return -1;
  }

  /** Sketch: Tint on square [cell]: its patch is shaded, then the shades swap, then it clears (tint.js). */
  tapTintAt(cell) {
    const did = tapTint(this.game.grid, this.game.marks, this.tint, cell);
    if (this.sounds) play(did === 'off' ? 'erase' : 'fence');
    this.buzz(8);
    this.onChanged && this.onChanged();
  }

  tapEdge(x, y, long) {
    const gm = this.game;
    if (gm && this.showStart && this.now() >= this.showStart) { this.showStart = 0; this.showCache = null; this.invalidate(); return; } // a tap ends the win's Show
    if (!gm || this.locked) return;
    if (this.pingArmed && this.onPing) {
      this.pingArmed = false;
      this.pingAt(x, y);
      if (this.onPingDone) this.onPingDone();
      return;
    }
    if (gm.isSolved()) return; // a finished board: nothing can be drawn, so no sound and no buzz either
    // Sketch: Tint: a tap anywhere in a square shades its patch and leaves the real board alone (a long-press still makes an X).
    if (this.tintPen && !long) { const c = this.cellAt(x, y); if (c >= 0) this.tapTintAt(c); return; }
    // A lesson: dots and numbers can't be pressed, so say so instead of marking whichever side is nearest (Michael, 2026-12-26).
    if (this.onGuideThing) { const thing = this.pressedThing(x, y); if (thing && this.onGuideThing(thing)) return; }
    const edge = this.edgeAt(x, y);
    if (edge < 0) return;
    if (this.onlyGuided && !this.guideEdges.has(edge)) { this.onOffGuide && this.onOffGuide(); return; }
    // A lesson that asks for an X: a quick tap would draw a fence on it, so say how instead.
    if (this.onlyGuided && this.guideCross && !long && !this.crossPen) { this.onGuideHold && this.onGuideHold(); return; }
    // Sketch: Guess: a tap sketches over the gap (or rubs the sketch out) and leaves the real board alone: no mark, no undo step.
    if (this.guessPen && !long) { this.tapGuess(edge); return; }
    // Tap draws a fence or clears the gap (with Pen: X, an X); long-press always makes an X (or clears it).
    const was = gm.marks[edge];
    gm.beginStroke();
    if (long || this.crossPen) gm.setMark(edge, was === Edge.CROSS ? Edge.UNKNOWN : Edge.CROSS);
    else gm.setMark(edge, was === Edge.UNKNOWN ? Edge.LINE : Edge.UNKNOWN);
    gm.endStroke();
    const now = gm.marks[edge];
    if (now !== was) { // a tap that drew nothing (a hint's piece stays put) is silent
      if (this.sounds) play(now === Edge.LINE ? 'fence' : now === Edge.CROSS ? 'cross' : 'erase');
      this.buzz(long ? 25 : 8);
    }
    this.clearHighlights();
    this.onChanged && this.onChanged();
  }

  bindInput() {
    const c = this.canvas;
    const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let downX = 0, downY = 0, lastX = 0, lastY = 0, moved = false, multi = false;
    let longTimer = 0, longFired = false, pinchDist = 0;
    // Pen: Draw stroke state: the dot we're at, and the edges drawn this stroke (to back up over).
    let drawing = false, atV = -1, trail = [], stroked = false;
    const endDraw = () => {
      const was = stroked;
      if (stroked && this.game) this.game.endStroke();
      drawing = false; atV = -1; trail = []; stroked = false; this.stroking = false;
      if (was && this.onChanged) this.onChanged(); // now the note can go (it would have moved the board mid-stroke)
    };
    const drawTo = (x, y) => {
      const gm = this.game, g = gm && gm.grid;
      if (!g || this.locked || gm.isSolved()) return;
      const v = this.vertexNear(x, y, 0.33);
      if (v < 0 || v === atV) return;
      let edge = -1;
      for (const e of g.vertexEdges[atV]) if (g.edgeVertices[2 * e] === v || g.edgeVertices[2 * e + 1] === v) { edge = e; break; }
      if (edge < 0) return; // not next door; keep going until we reach a neighbour
      if (this.onlyGuided && !this.guideEdges.has(edge)) { atV = v; return; }
      if (!stroked) { gm.beginStroke(); stroked = true; this.stroking = true; }
      if (trail.length && trail[trail.length - 1] === edge) {
        trail.pop();
        gm.setMark(edge, Edge.UNKNOWN); // backing up erases what this stroke just drew
        if (this.sounds) play('erase');
      } else if (gm.marks[edge] !== Edge.LINE) {
        gm.setMark(edge, Edge.LINE);
        if (gm.marks[edge] !== Edge.LINE) { atV = v; return; } // a hint's X stays: nothing drawn, no sound
        trail.push(edge);
        if (this.sounds) play('fence');
      }
      atV = v;
      this.buzz(6);
      this.clearHighlights();
      this.onChanged && this.onChanged();
    };
    const cancelLong = () => { this.holding = null; if (longTimer) { clearTimeout(longTimer); longTimer = 0; } };
    const mid = () => {
      const ps = [...this.pointers.values()];
      return [(ps[0][0] + ps[1][0]) / 2, (ps[0][1] + ps[1][1]) / 2, Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1])];
    };

    c.addEventListener('pointerdown', e => {
      if (!this.game) return;
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      const [x, y] = pos(e);
      this.pointers.set(e.pointerId, [x, y]);
      if (this.pointers.size === 1) {
        multi = false; moved = false; longFired = false;
        downX = lastX = x; downY = lastY = y;
        endDraw();
        if (this.drawPen && !this.pingArmed && !this.guessPen && !this.tintPen) { atV = this.vertexNear(x, y, 0.45); drawing = atV >= 0; }
        cancelLong();
        if (this.onlyGuided && this.guideCross) { const e = this.edgeAt(x, y); if (this.guideEdges.has(e)) this.holding = { edge: e, start: performance.now() }; this.invalidate(); }
        longTimer = setTimeout(() => {
          longTimer = 0; this.holding = null;
          if (!moved && !multi && !this.viewHeld()) { longFired = true; this.tapEdge(downX, downY, true); }
        }, 450);
      } else if (this.pointers.size === 2) {
        multi = true; cancelLong(); endDraw();
        [lastX, lastY, pinchDist] = mid();
      }
    });
    c.addEventListener('pointermove', e => {
      if (!this.pointers.has(e.pointerId)) return;
      const [x, y] = pos(e);
      this.pointers.set(e.pointerId, [x, y]);
      if (this.viewHeld()) { // the win's zoom out, or a finger that was down when the loop closed: the board stays put
        if (multi && this.pointers.size >= 2) [lastX, lastY, pinchDist] = mid(); else { lastX = x; lastY = y; }
        return;
      }
      if (multi && this.pointers.size >= 2) {
        const [mx, my, dist] = mid();
        this.offX += mx - lastX; this.offY += my - lastY;
        lastX = mx; lastY = my;
        this.moved();
        if (pinchDist > 0 && dist > 0) this.zoomAt(mx, my, dist / pinchDist);
        pinchDist = dist;
        this.clampPan(); this.invalidate();
      } else if (!multi) {
        if (!moved && Math.hypot(x - downX, y - downY) > 12) { moved = true; cancelLong(); }
        if (moved && drawing) {
          // Walk the finger's path in small steps so a quick swipe doesn't skip a dot.
          const g = this.game && this.game.grid;
          const step = g ? Math.max(4, g.edgeLength * this.scale * 0.2) : 8;
          const n = Math.max(1, Math.ceil(Math.hypot(x - lastX, y - lastY) / step));
          for (let i = 1; i <= n; i++) drawTo(lastX + (x - lastX) * i / n, lastY + (y - lastY) * i / n);
        } else if (moved) this.panBy(x - lastX, y - lastY);
        lastX = x; lastY = y;
      }
    });
    const up = e => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      const wasHeld = !!this.heldFingers && this.heldFingers.delete(e.pointerId); // down before the win: never a tap after it
      if (this.pointers.size > 0) {
        if (this.pointers.size === 1) { const p = [...this.pointers.values()][0]; lastX = p[0]; lastY = p[1]; }
        return;
      }
      cancelLong();
      this.stopMoving();
      const drew = drawing && moved;
      endDraw();
      if (e.type === 'pointercancel' || multi || moved || longFired || drew || wasHeld) return;
      // Every tap is just a tap: two quick taps toggle a gap twice and never change the zoom (Michael 2026-11-30).
      // Pinching out is how to see the whole board.
      const [x, y] = pos(e);
      this.tapEdge(x, y, false);
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('wheel', e => {
      e.preventDefault();
      if (this.zoomStart) return; // the win's zoom out runs to the end
      const [x, y] = pos(e);
      this.moved(); // stops by itself once the wheel is still
      if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) this.zoomAt(x, y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
      else this.panBy(-e.deltaX, 0);
    }, { passive: false });
  }
}
