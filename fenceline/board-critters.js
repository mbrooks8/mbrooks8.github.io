// The board's creatures (critters.js): one Swarm per event look on the board that has them (event-critters.js), fed
// each real frame with the fence pieces drawn in that look, moved on and drawn on the layer over the board (drawOver,
// board-layers.js) or with the rest of a full frame. They are never sent: each phone runs its own from the board's
// moves, so nothing new goes over the network. critNext says when they next need a frame (afterFrame, board-draw.js):
// 0 while something flies, falls or swings, a steady pace while walkers walk, later for an idle hop, never at rest.
import { Edge } from './core.js';
import { Swarm, hashText, cavesOf } from './critters.js';
import { painter } from './critters-draw.js';
import { critterSpec, critterFill } from './event-critters.js';
import { blend } from './sketch.js';
import { watchTilt, tiltNow } from './tilt.js';

/** The board's own seed for its creatures: from its numbers, so a replay of the same board gives the same picture. */
const seeds = new WeakMap();
function boardSeed(gm) {
  let s = seeds.get(gm);
  if (s == null) {
    s = gm.grid.edgeCount;
    const c = gm.puzzle && gm.puzzle.clues;
    if (c) for (let i = 0; i < c.length; i++) s = (Math.imul(s, 31) + c[i] + 2) | 0;
    seeds.set(gm, s);
  }
  return s;
}

/** Methods of BoardView (mixed in by board.js). */
export class BoardCritters {
  /** The looks on the board with creatures: your own pencil's and, in co-op, every seat's. */
  critterLooks() {
    const out = new Set();
    for (const fx of [this.pencilFx, ...(this.ownerColors && this.ownerFx ? this.ownerFx : [])]) if (critterSpec(fx)) out.add(fx);
    return out;
  }

  /**
   * Brings the creatures up to date with the board's fences (on a real frame). Returns true when there are any to
   * draw. The pieces of a hint (amber) and guesses aren't in a look, so creatures never sit on them.
   */
  syncCritters(st) {
    const { g, gm } = st, looks = this.critterLooks();
    if (!looks.size) { this.swarms = null; this.critNext = Infinity; return false; }
    if (this.critGame !== gm || !this.swarms) { this.critGame = gm; this.swarms = new Map(); }
    const lists = new Map([...looks].map(fx => [fx, []]));
    for (let e = 0; e < g.edgeCount; e++) {
      if (gm.marks[e] !== Edge.LINE || gm.hinted[e] || this.sketchAt(st, e)) continue;
      const l = lists.get(this.fxAt(gm, e));
      if (l) l.push(e);
    }
    for (const fx of this.swarms.keys()) if (!looks.has(fx)) this.swarms.delete(fx);
    // Fliers share 8 a board between the looks that have them.
    const fliers = [...looks].filter(fx => critterSpec(fx).eng === 'perch').length, cap = Math.max(1, Math.floor(8 / Math.max(1, fliers)));
    const t = this.now(), still = st.fxClock == null;
    for (const [fx, edges] of lists) {
      let sw = this.swarms.get(fx);
      if (!sw) { sw = new Swarm(critterSpec(fx), g, (hashText(fx) ^ boardSeed(gm)) >>> 0, { cap }); this.swarms.set(fx, sw); }
      sw.cap = cap;
      // A yo-yo hangs the way the phone is tipped: a tip asks for a frame, and the swarm gets the tilt each one.
      if (sw.spec.gyro) { if (!this.stopTilt) this.stopTilt = watchTilt(() => { if (this.swarms) this.invalidate(); }); sw.tilt = tiltNow(); }
      // Bats (caves) come out of 0s you have fenced round, and go into another one.
      if (sw.spec.caves) sw.caves = cavesOf(g, gm.puzzle && gm.puzzle.clues, gm.marks, Edge.LINE);
      sw.sync(edges, t, still);
    }
    return true;
  }

  /** The look's colours: the pencil's (in co-op, the first seat that wears it) and its stamps' fill and edge. */
  critterColours(fx) {
    let col = this.pencilColor, accent = this.pencilAccent;
    if (fx !== this.pencilFx && this.ownerFx) {
      const i = this.ownerFx.indexOf(fx);
      if (i >= 0) { col = (this.ownerColors && this.ownerColors[i]) || col; accent = (this.ownerAccents && this.ownerAccents[i]) || accent; }
    }
    accent = accent || '#FFFFFF';
    const C = critterSpec(fx);
    return { fill: critterFill(C, col, accent), edge: blend(col, this.night ? '#FFFFFF' : '#000000', 0.18), accent };
  }

  /** Moves the creatures on to now and draws them on [ctx] (the layer over the board, or the board in a full frame). */
  drawCritters(ctx, st, view) {
    if (!this.swarms) { this.critNext = Infinity; return; }
    const t = this.now(), still = st.fxClock == null;
    let next = Infinity;
    for (const [fx, sw] of this.swarms) {
      sw.step(t, still);
      const P = painter(ctx, { ox: this.offX, oy: this.offY, k: this.scale, U: st.g.edgeLength, dpr: this.dpr, t, lw: st.lineW, seen: view.edgeSeen, ...this.critterColours(fx) });
      sw.draw(P);
      P.end();
      if (!still) next = Math.min(next, sw.next(t));
    }
    this.critNext = next;
  }

  /** How long (ms) until the creatures need a frame (Infinity: at rest, or none). */
  critterWait() { return this.swarms ? (this.critNext == null ? Infinity : this.critNext) : Infinity; }
}
