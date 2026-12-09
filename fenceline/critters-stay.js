// Board creatures that stay on their piece (critters.js has the Swarm they live in). They are the line's own stamps,
// drawn by the engine instead of stamped still (linefx-events.js leaves them out on the board):
// hang (they hang under pieces and swing as damped pendulums, kicked by a new piece close by; or sway over the line,
// wobble on it; raindrops swell and drip, a yo-yo drops and winds back, a spider lets itself down and climbs back), grow (each piece's stamps grow through three stages with the
// piece's age, and fall when a grown piece is taken away) and spark (a new piece sends a wave along every joined
// piece in turn, and the stamps brighten as it passes; the line keeps its still stamps, only the bright ones are drawn).
// Pure: no DOM. Positions in board units; [spec] fields are in event-critters.js.
import { stampsPer, stampSize, pop, clamp01 } from './critters.js';

const FAST = 0;
/** Pendulums: stiffness and damping (per second), and the small steps they move in (s), so any frame rate agrees. */
const K = 30, DAMP = 1.8, H = 1 / 60;
/** How far a new piece reaches (edge lengths) to shake hangers, and how hard. */
const KICK_R = 1.8, KICK = 6;

/** Where stamp [i] of [n] on piece [e] sits, and how it is turned, for a line whose stamps go on [side]. */
function spot(sw, e, i, n, side, size, w = 0.12 * sw.g.edgeLength) {
  const U = sw.g.edgeLength, [a, b] = sw.ends(e), g = sw.g;
  const L = sw.len(e), ux = (g.vx[b] - g.vx[a]) / L, uy = (g.vy[b] - g.vy[a]) / L;
  let [x, y] = sw.at(e, (i + 0.5) / n), turn = 0;
  if (side === 'hang') y += size * U * 0.52;
  else if (side === 'top') y -= size * U * 0.52;
  else {
    const s = side === 'alt' ? (i % 2 ? 1 : -1) : 0, o = s * w * 0.95;
    x += -uy * o; y += ux * o; turn = Math.atan2(uy, ux) + (s > 0 ? Math.PI : 0);
  }
  return [x, y, turn];
}

// ---- hang ----
function hangersOf(sw, e) {
  let h = sw.hg.get(e);
  if (!h) {
    const n = stampsPer(sw.spec.line);
    h = { a: new Float64Array(n), v: new Float64Array(n), act: new Float64Array(n).fill(-Infinity), fell: new Uint8Array(n), born: -Infinity, kicked: -Infinity };
    sw.hg.set(e, h);
  }
  return h;
}
/**
 * Hangers that do something of their own (ms): a raindrop (drip) swells, falls and a new one grows; a yo-yo drops on
 * its string and winds back up; a spider lets itself down, waits, and climbs back. A piece put down right beside one
 * starts it (a shake), and so does the board's idle time now and then.
 */
const ACT = { drip: 1500, yoyo: 1250, spider: 5400 };
const SWELL = 900;
/** How far below its usual place hanger [i] has gone on its thread (edge lengths), [age] ms into its act. */
function reach(mode, age) {
  if (!(age >= 0 && age < ACT[mode])) return 0;
  // (Not far: a number sits half a gap under its line, and they must never hide one for long.)
  if (mode === 'yoyo') return age < 450 ? 0.32 * (1 - (1 - age / 450) ** 2) : age < 600 ? 0.32 : 0.32 * (1 - smooth((age - 600) / 650));
  return age < 1200 ? 0.2 * (1 - (1 - age / 1200) ** 3) : age < 2800 ? 0.2 : 0.2 * (1 - smooth((age - 2800) / 2600));
}
const smooth = x => { const u = clamp01(x); return u * u * (3 - 2 * u); };
/** Starts hanger [i]'s act at [t] (not while one is going on). */
function act(sw, h, i, t, from = 0) {
  const m = sw.spec.mode;
  if (!ACT[m] || t - h.act[i] < ACT[m]) return;
  h.act[i] = t - from; h.fell[i] = 0; sw.actEnd = Math.max(sw.actEnd, h.act[i] + ACT[m]);
}
/**
 * Hangers hang on about one piece in six (one in nine on a big board; Michael, 2026-12-08: about a third of what there
 * were), picked by a hash of the piece so they spread over the board instead of lining up.
 */
const every = sw => (sw.on.size > 60 ? 9 : 6);
export const hung = (sw, e) => { let x = Math.imul(e + 1, 0x9E3779B1); x ^= x >>> 15; x = Math.imul(x, 0x85EBCA6B); x ^= x >>> 13; return (x >>> 0) % every(sw) === 0; };
const hang = {
  init(sw) { sw.hg = new Map(); sw.moving = new Set(); sw.wisps = []; sw.popTill = -Infinity; sw.acc = 0; sw.actEnd = -Infinity; sw.nextAct = -Infinity; },
  start(sw, t) { for (const e of sw.on) hangersOf(sw, e); sw.nextAct = t + 2000 + sw.rng() * 2000; },
  add(sw, e, t, quiet) {
    const h = hangersOf(sw, e);
    if (quiet) return;
    h.born = t; sw.popTill = Math.max(sw.popTill, t + 350);
    const U = sw.g.edgeLength, [mx, my] = sw.mid(e), n = h.a.length;
    for (const f of sw.near(mx, my, KICK_R + 0.5)) {
      const q = hangersOf(sw, f);
      for (let i = 0; i < n && i < q.a.length; i++) {
        const [px, py] = sw.at(f, (i + 0.5) / n), d = Math.hypot(px - mx, py - my) / U;
        if (d >= KICK_R) continue;
        const dir = f === e ? (i % 2 ? 1 : -1) * 0.4 : Math.sign(px - mx) || (i % 2 ? 1 : -1);
        q.v[i] += dir * KICK * (1 - d / KICK_R);
        sw.moving.add(f);
        if (d < 0.8 && f !== e && hung(sw, f)) act(sw, q, i, t, sw.spec.mode === 'drip' ? SWELL * 0.6 : 0); // shaken: it drips, drops or lets go
        if (sw.spec.extra === 'steam' && f !== e && d < 1 && t - q.kicked > 1500 && sw.wisps.length < 6) { q.kicked = t; sw.wisps.push({ x: px, y: py, t0: t }); }
      }
    }
  },
  remove(sw, e, t) {
    const h = sw.hg.get(e);
    if (!h) return;
    const n = h.a.length, s = stampSize(sw.spec.line) * (sw.spec.scale || 1);
    for (let i = 0; i < n; i++) { const [x, y] = pos(sw, e, i, n, h, s); sw.drop(sw.spec.g, x, y, s, t, h.a[i]); }
    sw.hg.delete(e); sw.moving.delete(e);
  },
  step(sw, t, dt) {
    // A yo-yo (gyro) hangs the way the phone is tipped: true down, as the board's own tilt (sw.tilt, radians) says.
    const down = sw.spec.gyro ? sw.tilt || 0 : 0;
    if (sw.spec.gyro && Math.abs(down - (sw.lastTilt || 0)) > 0.002) { sw.lastTilt = down; for (const e of sw.on) if (hung(sw, e)) sw.moving.add(e); }
    sw.acc = Math.min(0.25, sw.acc + dt);
    while (sw.acc >= H) {
      sw.acc -= H;
      for (const e of sw.moving) {
        const h = sw.hg.get(e);
        if (!h) { sw.moving.delete(e); continue; }
        let still = true;
        for (let i = 0; i < h.a.length; i++) {
          h.v[i] += (-(h.a[i] - down) * K - h.v[i] * DAMP) * H; h.a[i] = Math.max(down - 1, Math.min(down + 1, h.a[i] + h.v[i] * H));
          if (Math.abs(h.a[i] - down) > 0.004 || Math.abs(h.v[i]) > 0.02) still = false;
        }
        if (still) { h.a.fill(down); h.v.fill(0); sw.moving.delete(e); }
      }
    }
    if (sw.wisps.length) sw.wisps = sw.wisps.filter(w => t - w.t0 < 2000);
    const m = sw.spec.mode;
    if (!ACT[m]) return;
    if (sw.lively(t) && t >= sw.nextAct) { // now and then one of them, on its own
      sw.nextAct = t + 2200 + sw.rng() * 2800;
      const list = sw.pieces().filter(e => hung(sw, e)), e = list.length ? sw.pick(list) : -1;
      if (e >= 0) { const h = hangersOf(sw, e); act(sw, h, Math.floor(sw.rng() * h.a.length), t); }
    }
    if (m === 'drip' && t < sw.actEnd) for (const [e, h] of sw.hg) for (let i = 0; i < h.a.length; i++) {
      if (h.fell[i] || !(t - h.act[i] >= SWELL)) continue;
      h.fell[i] = 1; // the swollen drop lets go and falls; a new one grows in its place
      if (!hung(sw, e)) continue;
      const s = stampSize(sw.spec.line) * (sw.spec.scale || 1), [x, y] = pos(sw, e, i, h.a.length, h, s);
      sw.drop(sw.spec.g, x, y + s * sw.g.edgeLength * 0.15, s, t, 0);
    }
  },
  settle(sw) {
    for (const e of sw.moving) { const h = sw.hg.get(e); if (h) { h.a.fill(0); h.v.fill(0); } }
    for (const h of sw.hg.values()) h.act.fill(-Infinity);
    sw.moving.clear(); sw.wisps = []; sw.popTill = -Infinity; sw.acc = 0; sw.actEnd = -Infinity;
  },
  next(sw, t) {
    if (sw.moving.size || sw.wisps.length || t < sw.popTill || t < sw.actEnd) return FAST;
    return ACT[sw.spec.mode] && sw.lively(t) ? Math.max(1, sw.nextAct - t) : Infinity;
  },
  draw(sw, P) {
    const s = stampSize(sw.spec.line) * (sw.spec.scale || 1), U = sw.g.edgeLength;
    const m = sw.spec.mode, thread = m === 'yoyo' || m === 'spider';
    for (const e of sw.on) {
      if (!P.seen(e) || !hung(sw, e)) continue;
      const h = sw.hg.get(e);
      if (!h) continue;
      const n = h.a.length, g = h.born > -Infinity ? pop((P.t - h.born) / 300) : 1;
      if (g <= 0) continue;
      for (let i = 0; i < n; i++) {
        const [x, y, rot] = pos(sw, e, i, n, h, s), age = P.t - h.act[i];
        if (thread) { const [px, py] = sw.at(e, (i + 0.5) / n); P.line(px, py, x, y - s * U * 0.4); }
        if (m === 'drip' && age >= 0 && age < ACT.drip) {
          // It swells and stretches as it gets heavy; once it has gone, a new one grows from nothing.
          const k = age < SWELL ? smooth(age / SWELL) : 0, grown = age < SWELL ? 1 : pop((age - SWELL) / (ACT.drip - SWELL));
          P.paint(sw.spec.g, x, y + k * s * U * 0.12, s * g * (1 + 0.18 * k) * grown, rot, 1, false, 1 + 0.3 * k);
          continue;
        }
        // A yo-yo spins as its string runs out and back.
        P.paint(sw.spec.g, x, y, s * g, rot + (m === 'yoyo' ? reach(m, age) * 20 : 0));
      }
    }
    for (const w of sw.wisps) P.wisp(w.x, w.y - s * U * 0.3, (P.t - w.t0) / 2000, U);
  },
};
/** Where hanger [i] of piece [e] is drawn now, and how it is turned. */
function pos(sw, e, i, n, h, s) {
  const U = sw.g.edgeLength, [px, py] = sw.at(e, (i + 0.5) / n), a = h.a[i], mode = sw.spec.mode || 'swing';
  if (mode === 'wobble') { const [x, y, turn] = spot(sw, e, i, n, sw.spec.line.side, s); return [x, y, turn + a * 1.6]; }
  if (mode === 'sway') { const r = s * U * 0.55; return [px + Math.sin(a) * r, py - Math.cos(a) * r, a]; }
  const r = s * U * (mode === 'yoyo' || mode === 'spider' ? 0.88 : 0.55) + reach(mode, sw.t - h.act[i]) * U;
  return [px - Math.sin(a) * r, py + Math.cos(a) * r, a];
}

// ---- grow ----
const STAGE_SCALE = [0.45, 0.75, 1], STAGE_ALPHA = [0.8, 0.9, 1], POP_MS = 350;
const stageAt = (sw, age) => { const at = sw.spec.at || [2500, 8000]; return age < at[0] ? 0 : age < at[1] ? 1 : 2; };
const grow = {
  init(sw) { sw.gb = new Map(); },
  start(sw) { for (const e of sw.on) sw.gb.set(e, -Infinity); },
  add(sw, e, t, quiet) { sw.gb.set(e, quiet ? -Infinity : t); },
  remove(sw, e, t) {
    const b = sw.gb.get(e);
    sw.gb.delete(e);
    if (b == null || stageAt(sw, t - b) < 1) return; // nothing grown yet: nothing to drop
    const n = stampsPer(sw.spec.line), s = stampSize(sw.spec.line) * (sw.spec.scale || 1), side = sw.spec.line.side;
    for (let i = 0; i < n; i++) { const [x, y, r] = spot(sw, e, i, n, side, s); sw.drop(sw.spec.drop || sw.spec.g, x, y, s * 0.7, t, r); }
  },
  step() {},
  settle() {},
  next(sw, t) {
    const at = sw.spec.at || [2500, 8000];
    let w = Infinity;
    for (const b of sw.gb.values()) {
      if (b === -Infinity) continue;
      const age = t - b;
      for (const a of at) { if (age >= a && age < a + POP_MS) return FAST; if (age < a) { w = Math.min(w, a - age); break; } }
      if (age < POP_MS) return FAST;
    }
    return w;
  },
  draw(sw, P) {
    const S = sw.spec, n = stampsPer(S.line), s = stampSize(S.line) * (S.scale || 1), at = S.at || [2500, 8000], side = S.line.side;
    for (const e of sw.on) {
      if (!P.seen(e)) continue;
      const b = sw.gb.has(e) ? sw.gb.get(e) : -Infinity, age = P.t - b, st = stageAt(sw, age);
      // A stage just reached pops from the last one's size to its own.
      const since = st ? age - at[st - 1] : age, from = st ? STAGE_SCALE[st - 1] : 0;
      const k = from + (STAGE_SCALE[st] - from) * (since < POP_MS ? pop(since / POP_MS) : 1);
      const gl = S.gs ? S.gs[st] : S.g;
      for (let i = 0; i < n; i++) {
        const [x, y, r] = spot(sw, e, i, n, side, s * k);
        P.paint(gl, x, y, s * k, r, STAGE_ALPHA[st]);
      }
    }
  },
};

// ---- spark ----
const STEP_MS = 90, GLOW_MS = 1000, MAX_WAVE = 600;
function wave(sw, e0, t) {
  const seen = new Map([[e0, 0]]), q = [e0];
  for (let h = 0; h < q.length && seen.size < MAX_WAVE; h++) {
    const e = q[h], d = seen.get(e);
    for (const v of sw.ends(e)) for (const f of sw.joined(e, v)) if (!seen.has(f)) { seen.set(f, d + 1); q.push(f); }
  }
  let last = 0;
  for (const [e, d] of seen) { const at = t + d * STEP_MS, was = sw.lit.get(e); if (was == null || was < t - 200 || at < was) sw.lit.set(e, at); last = Math.max(last, at); }
  sw.waveEnd = Math.max(sw.waveEnd, last + GLOW_MS);
}
const spark = {
  init(sw) { sw.lit = new Map(); sw.waveEnd = -Infinity; sw.nextIdle = Infinity; },
  start(sw, t) { sw.nextIdle = t + 2500; },
  add(sw, e, t, quiet) { if (!quiet) wave(sw, e, t); },
  remove(sw, e) { sw.lit.delete(e); },
  step(sw, t) {
    if (sw.lively(t) && t >= sw.nextIdle && sw.on.size) { wave(sw, sw.pick(sw.pieces()), t); sw.nextIdle = t + 5000 + sw.rng() * 2000; }
    if (sw.lit.size && t > sw.waveEnd) sw.lit.clear();
  },
  settle(sw) { sw.lit.clear(); sw.waveEnd = -Infinity; },
  next(sw, t) { return t < sw.waveEnd ? FAST : sw.lively(t) ? Math.max(1, sw.nextIdle - t) : Infinity; },
  draw(sw, P) {
    const S = sw.spec, L = S.line, U = sw.g.edgeLength, w = P.lw / P.k; // the line's width in board units, as drawn now
    for (const [e, t0] of sw.lit) {
      const k = (P.t - t0) / GLOW_MS;
      if (k < 0 || k > 1 || !P.seen(e)) continue;
      const g = k < 0.08 ? k / 0.08 : Math.exp(-(k - 0.08) * 3.4);
      if (g < 0.04) continue;
      const n = Math.max(1, Math.round(sw.len(e) / (w * (L.every || 4)))), gs = w * (L.size || 1.5) * 1.7;
      for (let i = 0; i < n; i++) {
        const [x, y, r] = spot(sw, e, i, n, L.side, gs / U, w);
        P.glow(x, y, gs * (0.3 + 0.35 * g), 0.4 * g); // small, so it never reaches a number
        P.paint(S.g, x, y, gs / U * (1 + 0.45 * g), L.side === 'hang' || L.side === 'top' ? 0 : r, clamp01(0.4 + g));
      }
    }
  },
};

export const STAY = { hang, grow, spark };
