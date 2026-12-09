// Board creatures (docs/event-packs.md, Board creatures): the small things an event pencil puts on the board, which
// live on its fence pieces and answer two moves only: a piece put down close by, and the piece they are on taken away.
// One Swarm per event look on the board (key: the pencil's fx); a co-op board has one per player's look.
// Pure: no DOM, no clock of its own and no Math.random. The board hands it the pieces drawn in its look and the time
// each frame (sync), it sees what was added and taken away and moves its creatures; the same moves at the same times
// give the same picture (replays), from the board's own seed. Everything is in board units (an edge is g.edgeLength),
// so pan and zoom never touch it. How each kind moves is an engine: critters-move.js (perch, walk), critters-fly.js (roam, rise, fall, kite) and
// critters-stay.js (hang, grow, spark); how they are drawn: critters-draw.js; which pencil has which: event-critters.js.
import { MOVE } from './critters-move.js';
import { STAY } from './critters-stay.js';
import { FLY } from './critters-fly.js';

/** After this long (ms) with no piece put down or taken away, creatures stop their idle moves and the board rests. */
export const IDLE_MS = 12000;
/** A piece put down this close (in edge lengths, to a creature) disturbs it. */
export const NEAR = 1.2;
/** More pieces than this changed at once (a co-op sync, an undo of many, a saved game) are taken quietly. */
export const QUIET_OVER = 8;
/** A falling bit (a petal, a dropped teabag) lasts this long (ms). */
export const FALL_MS = 1300;

export const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
export const ease = x => 1 - (1 - clamp01(x)) ** 3;
export const bump = x => Math.sin(Math.PI * clamp01(x));
/** Grows to a touch over full size and back, so things pop into place. */
export const pop = x => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2);

/** A small seeded random number generator (mulberry32): 0 <= r() < 1. */
export function seeded(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number from a string (the look's name, for the seed). */
export function hashText(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * How many of a line's stamps sit on one piece, as linefx-events.js stamps them on a board at an ordinary zoom
 * (a line there is 0.12 edge lengths wide). Engines that draw the stamps themselves keep this many per piece.
 */
export const stampsPer = line => Math.max(1, Math.round(1 / (0.12 * ((line && line.every) || 4))));
/** How big a line's stamp is, in edge lengths (linefx-events.js: w * size * 1.7). */
export const stampSize = line => 0.12 * ((line && line.size) || 1.5) * 1.7;

/** A spec's engine: its own, or a flier that roams (roam), a kite (kite), a drifter that only rises (dir 'rise') or one that falls like a leaf or a raindrop (flutter), critters-fly.js. */
const engineOf = S => (S.roam ? FLY.roam : S.kite ? FLY.kite : S.dir === 'rise' ? FLY.rise : S.flutter ? FLY.fall : MOVE[S.eng] || STAY[S.eng]);

/**
 * The 0s that are fenced round, for bats (critters-move.js caves): every corner dot of the 0 has a fence piece at it
 * ([marks][e] === [LINE]), none of them on the 0's own sides, so the 0 sits in a ring of fences like a cave mouth.
 * Their middles, in board units.
 */
export function cavesOf(g, clues, marks, LINE) {
  const out = [];
  if (!clues) return out;
  for (let c = 0; c < g.cellCount; c++) {
    if (clues[c] !== 0) continue;
    const own = new Set(g.cellEdges[c]);
    if ([...own].some(e => marks[e] === LINE)) continue;
    if (g.cellVertices[c].every(v => g.vertexEdges[v].some(e => !own.has(e) && marks[e] === LINE))) out.push([g.cellCenterX[c], g.cellCenterY[c]]);
  }
  return out;
}

export class Swarm {
  /**
   * [spec]: the look's creature spec (event-critters.js), [g]: the board's grid (vx, vy, edgeVertices, edgeLength and
   * its bounds), [seed]: the board's seed for this look, [cap]: the most fliers it may have (the board shares 8 out).
   */
  constructor(spec, g, seed, { cap = 8 } = {}) {
    this.spec = spec; this.g = g; this.seed = seed; this.cap = cap;
    this.eng = engineOf(spec);
    if (!this.eng) throw new Error('no creature engine ' + spec.eng);
    this.reset();
  }

  /** Back to nothing seen (a new board, or a video that starts over). */
  reset() {
    this.rng = seeded(this.seed);
    this.on = new Set(); this.list = null; this.byV = new Map(); this.born = new Map();
    this.t = null; this.lastChange = -Infinity; this.bits = [];
    this.eng.init(this);
  }

  // ---- the board's pieces ----
  ends(e) { return [this.g.edgeVertices[2 * e], this.g.edgeVertices[2 * e + 1]]; }
  /** The point [u] of the way along piece [e] (from its first dot), in board units. */
  at(e, u) {
    const g = this.g, a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
    return [g.vx[a] + (g.vx[b] - g.vx[a]) * u, g.vy[a] + (g.vy[b] - g.vy[a]) * u];
  }
  mid(e) { return this.at(e, 0.5); }
  len(e) { const [a, b] = this.ends(e); return Math.hypot(this.g.vx[b] - this.g.vx[a], this.g.vy[b] - this.g.vy[a]) || 1; }
  /** Is piece [e] closer to lying flat than standing up? */
  flat(e) { const [a, b] = this.ends(e); return Math.abs(this.g.vx[b] - this.g.vx[a]) >= Math.abs(this.g.vy[b] - this.g.vy[a]); }
  /** The pieces drawn now that meet piece [e] at dot [v]. */
  joined(e, v) { const l = this.byV.get(v); return l ? l.filter(f => f !== e) : []; }
  /** The pieces drawn now, in the order they came (the same every time for the same moves). */
  pieces() { return this.list || (this.list = [...this.on]); }
  pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; }
  /** The piece drawn now whose middle is nearest (x, y), leaving out [not] (a Set or a piece). */
  nearest(x, y, not = null) {
    let best = -1, bd = Infinity;
    for (const e of this.on) {
      if (not != null && (not === e || (not instanceof Set && not.has(e)))) continue;
      const [mx, my] = this.mid(e), d = (mx - x) ** 2 + (my - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  /** The pieces whose middle is within [r] edge lengths of (x, y). */
  near(x, y, r) {
    const out = [], R = (r * this.g.edgeLength) ** 2;
    for (const e of this.on) { const [mx, my] = this.mid(e); if ((mx - x) ** 2 + (my - y) ** 2 <= R) out.push(e); }
    return out;
  }
  /** Still doing its idle moves (a hop, a lift off, an idle wave): for a while after the last change. */
  lively(t) { return t - this.lastChange < IDLE_MS; }
  /** Somewhere just off the board, for a creature coming in or going away. */
  offBoard(x) {
    const g = this.g, u = g.edgeLength, w = (g.maxX - g.minX) || u;
    return [Math.max(g.minX - u, Math.min(g.maxX + u, x + (this.rng() - 0.5) * w * 0.5)), g.minY - 2.5 * u];
  }

  /** A bit that falls from (x, y) and fades: a petal, a dropped hanger. [size] in edge lengths. */
  drop(gl, x, y, size, t, turn = 0) {
    if (this.bits.length > 40) this.bits.shift();
    this.bits.push({ g: gl, x, y, size, t0: t, turn, vx: (this.rng() - 0.5) * 0.8, spin: (this.rng() - 0.5) * 6 });
  }

  /**
   * The pieces drawn in this look now ([edges]: gap numbers) at time [t] (ms). Works out what was put down and taken
   * away since last time and tells the engine, then moves everything on to [t]. [still]: nothing moves (reduced
   * motion): everything goes straight to where it ends up.
   */
  sync(edges, t, still = false) {
    if (this.t != null && t < this.t - 1) this.reset(); // the clock went back: a video starting over
    const first = this.t == null;
    if (first) this.t = t;
    const now = new Set(edges), added = [], removed = [];
    for (const e of edges) if (!this.on.has(e)) added.push(e);
    for (const e of this.on) if (!now.has(e)) removed.push(e);
    if (added.length || removed.length) {
      const quiet = first || added.length + removed.length > QUIET_OVER;
      for (const e of removed) {
        this.on.delete(e); this.born.delete(e);
        for (const v of this.ends(e)) { const l = this.byV.get(v); if (l) { const i = l.indexOf(e); if (i >= 0) l.splice(i, 1); } }
      }
      for (const e of added) {
        this.on.add(e); this.born.set(e, quiet ? -Infinity : t);
        for (const v of this.ends(e)) { const l = this.byV.get(v); if (l) l.push(e); else this.byV.set(v, [e]); }
      }
      this.list = null;
      for (const e of removed) this.eng.remove(this, e, t, quiet);
      for (const e of added) this.eng.add(this, e, t, quiet);
      if (!first) this.lastChange = t;
    }
    if (first) { this.lastChange = t; this.eng.start(this, t); }
    this.step(t, still);
  }

  /** Moves everything on to time [t] (ms). */
  step(t, still = false) {
    if (this.t == null) return;
    const dt = Math.max(0, Math.min(250, t - this.t)) / 1000;
    this.t = t;
    if (dt > 0) this.eng.step(this, t, dt);
    if (this.bits.length) this.bits = this.bits.filter(b => t - b.t0 < FALL_MS);
    if (still) { this.eng.settle(this, t); this.bits = []; }
  }

  /**
   * How long (ms) until something moves: 0 = now (smooth frames, up to ~30 a second), a few tens = walkers' steady
   * pace, more = a wait with nothing to draw, Infinity = at rest until a piece changes.
   */
  next(t) { return this.bits.length ? 0 : Math.max(0, this.eng.next(this, t)); }

  /** Draws the creatures with [P] (critters-draw.js makes it: the board's transform, the look's colours, sprites). */
  draw(P) {
    this.eng.draw(this, P);
    const u = this.g.edgeLength;
    for (const b of this.bits) {
      const k = clamp01((P.t - b.t0) / FALL_MS);
      P.paint(b.g, b.x + b.vx * k * u, b.y + 2.2 * k * k * u, b.size * (1 - 0.3 * k), b.turn + b.spin * k, 1 - k * k);
    }
  }
}
