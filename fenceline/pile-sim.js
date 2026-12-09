// Papers whose things pile up and tip with the phone (Michael, 2026-12-07: "leaves that fall and pile up against the
// bottom and if you move the screen the leaves fall over in the pile"; his picks 2026-12-09 from the Tilt papers page:
// leaves, snow and sprinkles, each a new paper of its own: Fallen leaves, Snowdrift, Sprinkle jar). Things fall one at a time, land on the pile against whichever edge of the screen
// is down, slide over when the phone tilts and jump on a hard shake; a phone lying flat holds them still.
// This is the sim alone (pure, no DOM, seeded, CSS px): pile-draw.js draws it, tilt.js says which way is down.
// Cheap on a phone: round bodies pushed apart on a grid (no pair is checked twice), a thing at rest goes to sleep and
// costs nothing until a tilt, a shake or a neighbour wakes it, at most `cap` things (the oldest on the pile fades away to
// make room), and never more than a twentieth of a second of sim per frame, so coming back to the app never jumps.
// Falling, a leaf swings like a pendulum (side to side, dropping fastest mid-swing, leaning into each swing; Michael,
// 2026-12-09: "the spinning behavior isn't that good"); on the pile a thing only turns a little as the pile slides.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** A number from 0 to 1 that only depends on (a, b). */
export function rnd(a, b) {
  let h = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA77);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 12), 0x297A2D39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/**
 * How each kind of thing moves. r: its round body (px; drawn bigger, so things overlap like a real pile); per: how many
 * per px of the screen's short edge (between lo and hi); every: seconds between arrivals; burst: how many arrive at once;
 * fall: px/s falling; swing: rad/s of the pendulum; sway: px/s sideways at the middle of a swing; lean: how far it tips
 * into a swing (0: no pendulum, it turns at [turn] rad/s instead); grip: how much a touch slows it; roll: how much
 * sliding turns it.
 */
export const KINDS = {
  leaves: { r: 7, per: 0.45, lo: 60, hi: 260, every: [0.9, 1.6], burst: 1, fall: 68, swing: 1.9, sway: 70, lean: 0.55, grip: 0.9, roll: 0.004 },
  sprinkles: { r: 3.6, per: 1.1, lo: 160, hi: 600, every: [0.25, 0.5], burst: 3, fall: 370, swing: 1.2, sway: 6, turn: 0.8, grip: 0.97, roll: 0.01 },
  snow: { r: 3.8, per: 1.2, lo: 160, hi: 600, every: [0.2, 0.4], burst: 2, fall: 42, swing: 1.1, sway: 22, turn: 0.4, grip: 0.8, roll: 0 },
};
/** How many things a w x h screen holds. */
export const capOf = (kind, w, h) => clamp(Math.round(Math.min(w, h) * KINDS[kind].per), KINDS[kind].lo, KINDS[kind].hi);
/** Pull on a resting thing at full tilt (px/s²); below REST_V px/s for SLEEP_S it sleeps; a turn of TURN rad or a change
 *  of pull over PULL wakes the pile; a shake under SHAKE_MIN m/s² does nothing. */
const G = 1400, REST_V = 7, SLEEP_S = 0.45, TURN = 0.07, PULL = 0.08, FADE_IN = 0.5, FADE_OUT = 1.4;
export const SHAKE_MIN = 9;
export const AIR = 1, PILE = 2;
const GONE = -2e3;

const FIELDS = ['x', 'y', 'vx', 'vy', 'px', 'py', 'a', 'a0', 'va', 'rest', 'fade', 'born', 'ph', 'size', 'state', 'look', 'asleep', 'cover'];

/** The sim: [kind] things over [w] x [h] CSS px, in [looks] looks, started from [pile] (stillPile) or from an older sim
 *  [from] (the screen turned or changed size). [tilt] = { on, x, y, shake() } (tilt.js watchDown) or null. */
export class PileSim {
  constructor(kind, w, h, pile, looks = 1, tilt = null, from = null) {
    this.kind = kind; this.K = KINDS[kind]; this.w = w; this.h = h; this.looks = looks; this.tilt = tilt; this.cap = capOf(kind, w, h);
    const n = this.cap + 8;
    for (const k of FIELDS) this[k] = k === 'state' || k === 'look' || k === 'asleep' || k === 'cover' ? new Uint8Array(n) : new Float32Array(n);
    // changed: goes up whenever what sleeps changes (pile-draw.js keeps the sleeping things as one picture until then).
    this.n = 0; this.t = 0; this.seq = 0; this.last = null; this.next = 0.4; this.changed = 0;
    this.gx = 0; this.gy = 1; this.dx = 0; this.dy = 1; this.sx = 0; this.sy = 1;
    const src = from ? from.things() : pile;
    for (const p of src.slice(0, this.cap)) this.add(clamp(p.x, this.K.r, w - this.K.r), clamp(p.y, this.K.r, h - this.K.r), PILE, p.look % looks, p.a, -1e3, p.size);
    if (from) for (const k of ['gx', 'gy', 'dx', 'dy', 'sx', 'sy']) this[k] = from[k];
  }

  add(x, y, state, look, a, born, size) {
    const i = this.n++, s = this.seq++;
    this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y; this.vx[i] = this.vy[i] = 0;
    this.a[i] = this.a0[i] = a; this.va[i] = 0; this.rest[i] = 0; this.fade[i] = born >= 0 ? 0 : 1; this.born[i] = born;
    this.ph[i] = TAU * rnd(s, 7); this.size[i] = size || 0.82 + 0.4 * rnd(s, 8);
    this.state[i] = state; this.look[i] = look; this.asleep[i] = 0; this.cover[i] = 0;
    return i;
  }
  remove(i) {
    const j = --this.n;
    if (i !== j) for (const k of FIELDS) this[k][i] = this[k][j];
  }
  /** Every thing now, as plain objects (to carry over, and for tests). */
  things() {
    const out = [];
    for (let i = 0; i < this.n; i++) out.push({ x: this.x[i], y: this.y[i], a: this.a[i], look: this.look[i], size: this.size[i], air: this.state[i] === AIR, asleep: !!this.asleep[i] });
    return out;
  }
  /** How many things are awake (moving and costing sim time). */
  awake() { let k = 0; for (let i = 0; i < this.n; i++) k += this.asleep[i] ? 0 : 1; return k; }
  wake(i) { if (this.asleep[i]) this.changed++; this.asleep[i] = 0; this.rest[i] = 0; }
  wakeAll() { for (let i = 0; i < this.n; i++) this.wake(i); }
  wakeNear(x, y, d) { for (let i = 0; i < this.n; i++) if (Math.abs(this.x[i] - x) < d && Math.abs(this.y[i] - y) < d) this.wake(i); }

  /** Moves the sim on to [t] seconds (the clock; a first call only starts it). */
  step(t) {
    if (this.last == null || t < this.last) { this.last = t; return; }
    const dt = Math.min(0.05, t - this.last);
    this.last = t;
    if (dt <= 0) return;
    this.read();
    const sub = dt > 0.021 ? 2 : 1;
    for (let s = 0; s < sub; s++) this.tick(dt / sub);
  }
  /** Runs [seconds] with no new things arriving: a pile laid down by hand settles before anyone sees it. */
  settle(seconds) {
    const next = this.next; this.next = Infinity;
    for (let i = 0; i < seconds * 60; i++) this.tick(1 / 60);
    this.next = next; this.t = 0;
  }

  /** The phone's tilt and shake: a clear change of down wakes the pile, a hard shake throws it. */
  read() {
    const tl = this.tilt;
    if (!tl) return;
    const shake = tl.shake ? tl.shake() : 0;
    if (shake > SHAKE_MIN) this.throw(Math.min(520, (shake - SHAKE_MIN) * 45 + 160));
    if (!tl.on) return;
    const gx = tl.x, gy = tl.y, m = Math.hypot(gx, gy);
    this.gx = gx; this.gy = gy;
    if (m > 0.25) { this.dx = gx / m; this.dy = gy / m; }
    const m0 = Math.hypot(this.sx, this.sy);
    const turn = m > 0.05 && m0 > 0.05 ? Math.abs(Math.atan2(this.sx * gy - this.sy * gx, this.sx * gx + this.sy * gy)) : 0;
    if (turn > TURN || Math.abs(m - m0) > PULL) { this.wakeAll(); this.sx = gx; this.sy = gy; }
  }

  /** A shake: everything on the pile jumps up away from it, a little to the side, at about [v] px a second, with a
   *  small wobble (never a whirl). */
  throw(v) {
    this.wakeAll();
    for (let i = 0; i < this.n; i++) {
      if (this.state[i] !== PILE) continue;
      const s = this.seq + i, u = 0.45 + 0.55 * rnd(s, 3), side = (rnd(s, 4) - 0.5) * 0.9;
      this.vx[i] += (-this.dx - this.dy * side) * v * u; this.vy[i] += (-this.dy + this.dx * side) * v * u;
      this.va[i] += (rnd(s, 5) - 0.5) * 4;
    }
    this.seq += this.n;
  }

  /** One step of [h] seconds: arrivals, the pull, pushing apart, the edges, sleep. */
  tick(h) {
    const K = this.K, r = K.r;
    this.t += h;
    if (this.t >= this.next) this.spawn();
    let moved = 0;
    // A phone lying flat holds the pile still (Michael's pick, 2026-12-09): the less it pulls, the more a slide drags.
    const drag = 0.6 + 8 * Math.max(0, 1 - Math.hypot(this.gx, this.gy) / 0.35);
    for (let i = 0; i < this.n; i++) {
      if (this.born[i] >= 0 && this.fade[i] < 1) this.fade[i] = Math.min(1, this.fade[i] + h / FADE_IN);
      if (this.born[i] <= GONE) {
        this.fade[i] -= h / FADE_OUT;
        if (this.fade[i] <= 0) { const x = this.x[i], y = this.y[i]; this.remove(i--); this.wakeNear(x, y, 5 * r); continue; }
      }
      if (this.asleep[i]) continue;
      moved++;
      this.px[i] = this.x[i]; this.py[i] = this.y[i];
      if (this.state[i] === AIR) {
        // A pendulum: side to side, dropping fastest mid-swing and leaning into it; or straight down, turning slowly.
        const w = this.t * K.swing + this.ph[i], c = Math.cos(w), down = K.fall * (K.lean ? 0.35 + 0.65 * Math.abs(c) : 1), side = K.sway * c;
        const ease = 1 - Math.exp(-6 * h);
        this.vx[i] += (this.dx * down - this.dy * side - this.vx[i]) * ease; this.vy[i] += (this.dy * down + this.dx * side - this.vy[i]) * ease;
        this.a[i] = K.lean ? this.a0[i] + K.lean * Math.sin(w) : this.a[i] + K.turn * h;
      } else {
        this.vx[i] += this.gx * G * h; this.vy[i] += this.gy * G * h;
        const d = Math.exp(-drag * h); this.vx[i] *= d; this.vy[i] *= d;
        this.a[i] += this.va[i] * h; this.va[i] *= Math.exp(-7 * h);
      }
      this.x[i] += this.vx[i] * h; this.y[i] += this.vy[i] * h;
    }
    if (!moved) return;
    const touch = this.push();
    this.edges(touch);
    for (let i = 0; i < this.n; i++) {
      if (this.asleep[i]) continue;
      let vx = (this.x[i] - this.px[i]) / h, vy = (this.y[i] - this.py[i]) / h;
      if (this.state[i] === PILE && touch[i]) {
        this.va[i] = clamp(this.va[i] + (-vx * this.dy + vy * this.dx) * K.roll, -2.5, 2.5);
        vx *= K.grip; vy *= K.grip;
      }
      this.vx[i] = vx; this.vy[i] = vy;
      if (this.state[i] === PILE && Math.hypot(vx, vy) < REST_V) {
        if ((this.rest[i] += h) > SLEEP_S && this.born[i] > GONE) { this.asleep[i] = 1; this.vx[i] = this.vy[i] = this.va[i] = 0; this.changed++; }
      } else this.rest[i] = 0;
    }
  }

  /** Pushes overlapping things apart on a grid of 2r cells; a sleeping one doesn't move (a fast one wakes it). A falling
   *  thing that meets the pile has landed. Marks what lies under another (drawn a shade darker). Returns who touched. */
  push() {
    const n = this.n, c = 2 * this.K.r, cols = Math.max(1, Math.ceil(this.w / c)), rows = Math.max(1, Math.ceil(this.h / c));
    if (!this._head || this._head.length < cols * rows) this._head = new Int32Array(cols * rows);
    if (!this._link || this._link.length < this.x.length) { this._link = new Int32Array(this.x.length); this._touch = new Uint8Array(this.x.length); }
    const head = this._head, link = this._link, touch = this._touch, { x, y, dx, dy } = this;
    touch.fill(0);
    for (let pass = 0; pass < 2; pass++) {
      head.fill(-1, 0, cols * rows);
      for (let i = 0; i < n; i++) { const k = clamp(Math.floor(y[i] / c), 0, rows - 1) * cols + clamp(Math.floor(x[i] / c), 0, cols - 1); link[i] = head[k]; head[k] = i; }
      for (let i = 0; i < n; i++) {
        const cx = clamp(Math.floor(x[i] / c), 0, cols - 1), cy = clamp(Math.floor(y[i] / c), 0, rows - 1);
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const qx = cx + ox, qy = cy + oy;
          if (qx < 0 || qy < 0 || qx >= cols || qy >= rows) continue;
          for (let j = head[qy * cols + qx]; j >= 0; j = link[j]) {
            if (j <= i) continue;
            const ex = x[j] - x[i], ey = y[j] - y[i], d2 = ex * ex + ey * ey;
            if (d2 >= c * c) continue;
            const si = this.state[i], sj = this.state[j];
            if (si === AIR && sj === AIR) continue; // two falling things pass each other
            const d = Math.sqrt(d2) || 0.01, nx = d2 ? ex / d : 1, ny = d2 ? ey / d : 0;
            if (pass === 0 && si === PILE && sj === PILE) {
              const up = nx * dx + ny * dy, k = up < -0.35 ? i : up > 0.35 ? j : -1;
              if (k >= 0 && !this.cover[k]) { this.cover[k] = 1; if (this.asleep[k]) this.changed++; }
            }
            let wi = this.asleep[i] ? 0 : 1, wj = this.asleep[j] ? 0 : 1;
            if (!wi && !wj) continue;
            if (!wi && Math.hypot(this.vx[j], this.vy[j]) > 60) { this.wake(i); wi = 1; }
            if (!wj && Math.hypot(this.vx[i], this.vy[i]) > 60) { this.wake(j); wj = 1; }
            const o = (c - d) / (wi + wj);
            x[i] -= nx * o * wi; y[i] -= ny * o * wi; x[j] += nx * o * wj; y[j] += ny * o * wj;
            touch[i] = touch[j] = 1;
            if (si === AIR) this.state[i] = PILE;
            if (sj === AIR) this.state[j] = PILE;
          }
        }
      }
    }
    // Whether something lies on a thing is only known while it is awake: one that slid out from under keeps none.
    for (let i = 0; i < n; i++) if (!this.asleep[i] && !touch[i]) this.cover[i] = 0;
    return touch;
  }

  /** The screen's edges hold everything in (a falling thing that reaches the low edge has landed). */
  edges(touch) {
    const r = this.K.r;
    for (let i = 0; i < this.n; i++) {
      if (this.asleep[i]) continue;
      const x = clamp(this.x[i], r, this.w - r), y = clamp(this.y[i], r, this.h - r);
      if (x !== this.x[i] || y !== this.y[i]) {
        const low = (x - this.x[i]) * this.dx + (y - this.y[i]) * this.dy < 0;
        this.x[i] = x; this.y[i] = y; touch[i] = 1;
        if (this.state[i] === AIR && low) this.state[i] = PILE;
      }
    }
  }

  /** New things come in at the high edge, anywhere along it. When the page holds as many as it may, the oldest on the
   *  pile fades away first. */
  spawn() {
    const K = this.K, s = this.seq;
    this.next = this.t + K.every[0] + (K.every[1] - K.every[0]) * rnd(s, 1);
    for (let b = 0; b < K.burst; b++) {
      const q = this.seq;
      if (this.n >= this.cap) {
        let old = -1;
        for (let i = 0; i < this.n; i++) if (this.state[i] === PILE && this.born[i] > GONE && (old < 0 || this.born[i] < this.born[old])) old = i;
        if (old >= 0) { this.born[old] = GONE - this.t; this.wake(old); }
        if (this.n >= this.cap + 6) return;
      }
      const { w, h, dx, dy } = this, r2 = 2 * K.r, along = (rnd(q, 2) - 0.5) * (Math.abs(dy) >= Math.abs(dx) ? w : h) * 0.9;
      let x = w / 2 - dy * along, y = h / 2 + dx * along;
      const tx = dx > 0 ? (x - r2) / dx : dx < 0 ? (x - (w - r2)) / dx : Infinity;
      const ty = dy > 0 ? (y - r2) / dy : dy < 0 ? (y - (h - r2)) / dy : Infinity;
      const back = Math.max(0, Math.min(tx, ty));
      x = clamp(x - dx * back, K.r, w - K.r); y = clamp(y - dy * back, K.r, h - K.r);
      const i = this.add(x, y, AIR, Math.floor(rnd(q, 3) * this.looks), TAU * rnd(q, 4), this.t);
      this.vx[i] = this.dx * 40; this.vy[i] = this.dy * 40;
    }
  }
}

/** A pile laid along the bottom of [w] x [h]: [kind]'s cap x 0.62 things at random, in [looks] looks (settled by the sim
 *  before it is shown live; a still picture draws it as it is). */
export function stillPile(kind, w, h, looks = 1) {
  const K = KINDS[kind], n = Math.round(capOf(kind, w, h) * 0.62), depth = n * (2 * K.r) ** 2 * 0.95 / w;
  return Array.from({ length: n }, (_, i) => {
    const u = rnd(i, 2);
    return { x: K.r + rnd(i, 1) * (w - 2 * K.r), y: h - K.r - u * u * depth * 1.4, a: TAU * rnd(i, 3), look: Math.floor(rnd(i, 4) * looks), size: 0.82 + 0.4 * rnd(i, 5) };
  });
}
