// Board creatures that travel (critters.js has the Swarm they live in): perch (fliers land on pieces, hop now and then,
// and fly off in an arc to another piece when one is put down close or theirs is taken away), walk (walkers follow
// joined pieces and turn round at an open end; they hop to the nearest piece when theirs goes) and drift (light things
// rest on pieces, lift off now and then, are blown away from a new piece close by, and settle on another).
// Pure: no DOM. Positions in board units; [spec] fields are in event-critters.js.
import { NEAR, ease, bump, clamp01 } from './critters.js';

const FAST = 0;
/** Walkers move on at about the pace of today's moving pencils (ms). */
const STEADY = 50;

/** A glyph's drawing fills about this much of its box, so a creature's box is a little bigger than its size. */
export const BOX = 1.25;
/** A creature's size (its box) in board units. */
const sizeOf = sw => (sw.spec.size || 0.5) * BOX * sw.g.edgeLength;

// ---- perch ----
/** Where a flier sits on piece [e] at [u]: on top of the line (or hanging under it, bats). */
function seat(sw, e, u) {
  const [x, y] = sw.at(e, u), s = sizeOf(sw);
  return [x, sw.spec.under ? y + s * 0.5 : y - s * 0.42];
}
const fliersWanted = sw => (sw.on.size ? Math.min(sw.cap, sw.spec.n || 3, 8, Math.max(1, Math.ceil(sw.on.size / 4))) : 0);

/** A piece for flier [f] to land on: not one another flier has, not [not], and not right beside where it was disturbed. */
function landingFor(sw, f, not, fromX, fromY) {
  const taken = new Set(sw.fl.filter(o => o !== f && o.st !== 'gone').map(o => o.e));
  const list = sw.pieces(), u = sw.g.edgeLength;
  let best = -1;
  for (let k = 0; k < 12 && list.length; k++) {
    const e = sw.pick(list);
    if (e === not || taken.has(e)) continue;
    best = e;
    const [mx, my] = sw.mid(e);
    if (fromX == null || Math.hypot(mx - fromX, my - fromY) > NEAR * 1.6 * u) break; // a calm spot: take it
  }
  if (best < 0) for (const e of list) if (e !== not) { best = e; break; }
  return best;
}

function flyTo(sw, f, e, t) {
  const u = 0.3 + sw.rng() * 0.4, [tx, ty] = seat(sw, e, u), d = Math.hypot(tx - f.x, ty - f.y) / sw.g.edgeLength;
  f.fly = { x0: f.x, y0: f.y, x1: tx, y1: ty, t0: t, d: (0.55 + d * 0.16) * 1000, arc: Math.min(1.4, 0.3 + d * 0.22) * sw.g.edgeLength };
  f.face = tx >= f.x ? 1 : -1; f.e = e; f.u = u; f.st = 'fly';
}
/** Flier [f] takes off from where it is, for another piece (or off the board when there is none). */
function takeOff(sw, f, t, not = -1, fx = null, fy = null) {
  const e = landingFor(sw, f, not, fx, fy);
  if (e >= 0) { flyTo(sw, f, e, t); return; }
  const [ox, oy] = sw.offBoard(f.x);
  f.fly = { x0: f.x, y0: f.y, x1: ox, y1: oy, t0: t, d: 1400, arc: sw.g.edgeLength * 0.8 };
  f.face = ox >= f.x ? 1 : -1; f.e = -1; f.st = 'leave';
}
function newFlier(sw, t, sitting) {
  const f = { e: -1, u: 0.5, x: 0, y: 0, st: 'sit', fly: null, face: sw.rng() < 0.5 ? 1 : -1, hop: -Infinity, nextHop: t + 1500 + sw.rng() * 4000, ph: sw.rng() * 6.283 };
  if (sitting) {
    const e = landingFor(sw, f, -1);
    if (e < 0) return null;
    f.e = e; f.u = 0.3 + sw.rng() * 0.4; [f.x, f.y] = seat(sw, e, f.u);
  } else {
    [f.x, f.y] = sw.offBoard((sw.g.minX + sw.g.maxX) / 2);
    const e = landingFor(sw, f, -1);
    if (e < 0) return null;
    flyTo(sw, f, e, t);
  }
  sw.fl.push(f);
  return f;
}
function finishFlight(sw, f, t) {
  const F = f.fly;
  f.x = F.x1; f.y = F.y1; f.fly = null;
  if (f.st === 'leave') { f.st = 'gone'; return; }
  if (sw.on.has(f.e)) { f.st = 'sit'; f.nextHop = t + 2000 + sw.rng() * 4000; } else takeOff(sw, f, t, f.e);
}

const perch = {
  init(sw) { sw.fl = []; },
  start(sw, t) { for (let i = 0; i < 8 && sw.fl.length < fliersWanted(sw); i++) newFlier(sw, t, true); },
  add(sw, e, t, quiet) {
    const u = sw.g.edgeLength, [mx, my] = sw.mid(e);
    if (!quiet) for (const f of sw.fl) {
      if (f.st !== 'sit') continue;
      const [sx, sy] = sw.at(f.e, f.u);
      if (Math.hypot(sx - mx, sy - my) < NEAR * u) takeOff(sw, f, t, e, mx, my);
    }
    // Come in from off the board while there are fewer than the pieces want.
    sw.fl = sw.fl.filter(f => f.st !== 'gone');
    if (sw.fl.length < fliersWanted(sw)) newFlier(sw, t, quiet);
  },
  remove(sw, e, t) {
    for (const f of sw.fl) if (f.e === e && f.st === 'sit') takeOff(sw, f, t, e);
    // (one on its way there finds it gone when it lands, and flies on)
  },
  step(sw, t) {
    for (const f of sw.fl) {
      if (f.fly) {
        const F = f.fly, k = clamp01((t - F.t0) / F.d);
        f.x = F.x0 + (F.x1 - F.x0) * ease(k); f.y = F.y0 + (F.y1 - F.y0) * k - bump(k) * F.arc;
        if (k >= 1) finishFlight(sw, f, t);
      } else if (f.st === 'sit' && sw.lively(t) && t >= f.nextHop) {
        // A hop along its piece (and now and then a turn round), or a peck.
        f.nextHop = t + 2500 + sw.rng() * 4000; f.hop = t;
        if (sw.rng() < 0.6) { f.u = Math.min(0.8, Math.max(0.2, f.u + (sw.rng() - 0.5) * 0.4)); if (sw.rng() < 0.5) f.face = -f.face; }
        [f.x, f.y] = seat(sw, f.e, f.u);
      }
    }
    if (sw.fl.some(f => f.st === 'gone')) sw.fl = sw.fl.filter(f => f.st !== 'gone');
  },
  settle(sw, t) {
    for (const f of sw.fl) {
      let n = 0;
      while (f.fly && n++ < 4) finishFlight(sw, f, t);
      if (f.fly) { f.fly = null; f.st = 'gone'; }
      f.hop = -Infinity;
    }
    sw.fl = sw.fl.filter(f => f.st !== 'gone');
  },
  next(sw, t) {
    let w = Infinity;
    for (const f of sw.fl) {
      if (f.fly || t - f.hop < 300) return FAST;
      if (f.st === 'sit' && sw.lively(t)) w = Math.min(w, f.nextHop - t);
    }
    return w;
  },
  draw(sw, P) {
    const s = sizeOf(sw) / sw.g.edgeLength, how = sw.spec.fly || 'flap';
    for (const f of sw.fl) {
      if (f.fly) {
        const F = f.fly, beat = (P.t - F.t0) / 1000;
        if (how === 'glide') P.paint(sw.spec.g, f.x, f.y, s, Math.atan2(F.y1 - F.y0, Math.abs(F.x1 - F.x0) + 1e-6) * 0.5 * f.face, 1, f.face < 0);
        else if (how === 'hover') P.paint(sw.spec.g, f.x, f.y + Math.sin(beat * 18 + f.ph) * 0.03 * sw.g.edgeLength, s, Math.sin(beat * 9) * 0.15, 1, f.face < 0);
        else P.paint(sw.spec.g, f.x, f.y, s * 1.05, 0, 1, f.face < 0, 0.55 + 0.45 * Math.abs(Math.cos(beat * 14 + f.ph)));
      } else {
        const hop = bump((P.t - f.hop) / 250) * 0.12 * sw.g.edgeLength;
        P.paint(sw.spec.g, f.x, f.y - (sw.spec.under ? -hop * 0.3 : hop), s, 0, 1, f.face < 0);
      }
    }
  },
};

// ---- walk ----
const walkersWanted = sw => (sw.on.size ? Math.min(sw.spec.n || 3, 6, sw.on.size) : 0);
function newWalker(sw, e, t) {
  const w = { e, u: 0.2 + sw.rng() * 0.6, dir: sw.rng() < 0.5 ? 1 : -1, sp: (sw.spec.speed || 0.5) * (0.85 + sw.rng() * 0.3), jump: null, born: t, went: sw.rng() * 10, trail: [] };
  sw.wk.push(w);
}
/** A teapot (pour) stops now and then, tips forward and pours a few drops (ms). */
const POUR_MS = 1700;
/** Is walker [w] pouring now (it stands still)? Starts a pour while the board is lively, and lets the drops go. */
function pours(sw, w, t) {
  if (w.pour != null && t - w.pour < POUR_MS) {
    const k = Math.floor((t - w.pour - 500) / 260);
    if (k >= (w.dropped || 0) && k < 4) {
      w.dropped = k + 1;
      const U = sw.g.edgeLength, [a, b] = sw.ends(w.e), fwd = (sw.g.vx[b] - sw.g.vx[a]) * w.dir >= 0 ? 1 : -1, [x, y] = sw.at(w.e, w.u), s = sizeOf(sw);
      sw.drop(sw.spec.pour, x + fwd * s * 0.5, y - s * 0.3, 0.1, t);
    }
    return true;
  }
  w.pour = null;
  if (w.nextPour == null) w.nextPour = t + 2500 + sw.rng() * 3000;
  if (sw.lively(t) && t >= w.nextPour) { w.pour = t; w.dropped = 0; w.nextPour = t + POUR_MS + 5000 + sw.rng() * 5000; return true; }
  return false;
}
const walk = {
  init(sw) { sw.wk = []; },
  start(sw, t) { const l = sw.pieces(); while (sw.wk.length < walkersWanted(sw)) newWalker(sw, sw.pick(l), -Infinity); for (const w of sw.wk) w.born = t - 1000; },
  add(sw, e, t, quiet) {
    for (const w of sw.wk) if (w.e < 0) { const [x, y] = sw.mid(e); w.jump = { x0: x, y0: y - sw.g.edgeLength, t0: t }; w.e = e; w.u = 0.5; }
    if (sw.wk.length < walkersWanted(sw)) newWalker(sw, quiet ? sw.pick(sw.pieces()) : e, quiet ? -Infinity : t);
  },
  remove(sw, e, t) {
    for (const w of sw.wk) {
      if (w.e !== e) continue;
      const [x, y] = sw.at(e, w.u), n = sw.nearest(x, y);
      if (n < 0) { w.e = -1; w.jump = null; continue; } // waits off the board for a piece
      w.jump = { x0: x, y0: y, t0: t }; w.e = n; w.u = 0.5; w.trail = [];
    }
  },
  step(sw, t, dt) {
    for (const w of sw.wk) {
      if (w.e < 0) continue;
      if (w.jump) { if (t - w.jump.t0 >= 500) w.jump = null; else continue; }
      if (sw.spec.pour && pours(sw, w, t)) continue;
      const L = sw.len(w.e), d = w.sp * dt * sw.g.edgeLength;
      w.went += d / sw.g.edgeLength;
      w.u += w.dir * d / L;
      if (w.u > 1 || w.u < 0) {
        const [a, b] = sw.ends(w.e), v = w.u > 1 ? b : a, next = sw.joined(w.e, v);
        if (next.length) {
          const n = sw.pick(next), [na] = sw.ends(n), atA = na === v;
          w.e = n; w.u = atA ? 0 : 1; w.dir = atA ? 1 : -1;
        } else { w.dir = -w.dir; w.u = clamp01(w.u); }
      }
      if (sw.spec.follow) {
        // Where the leader has been, for the little ones behind it.
        const [x, y] = sw.at(w.e, w.u), last = w.trail[0];
        if (!last || Math.hypot(x - last[0], y - last[1]) > 0.05 * sw.g.edgeLength) { w.trail.unshift([x, y]); if (w.trail.length > 40) w.trail.pop(); }
      }
    }
  },
  settle(sw) { for (const w of sw.wk) w.jump = null; },
  next(sw, t) {
    let n = Infinity;
    for (const w of sw.wk) { if (w.e < 0) continue; if (w.jump || t - w.born < 300 || w.pour != null) return FAST; n = STEADY; }
    return n;
  },
  draw(sw, P) {
    const S = sw.spec, s = sizeOf(sw) / sw.g.edgeLength, U = sw.g.edgeLength;
    for (const w of sw.wk) {
      if (w.e < 0) continue;
      const [a, b] = sw.ends(w.e), dx = (sw.g.vx[b] - sw.g.vx[a]) * w.dir, dy = (sw.g.vy[b] - sw.g.vy[a]) * w.dir;
      let [x, y] = sw.at(w.e, w.u);
      const grow = clamp01((P.t - w.born) / 300);
      if (w.jump) { const k = clamp01((P.t - w.jump.t0) / 500); x = w.jump.x0 + (x - w.jump.x0) * k; y = w.jump.y0 + (y - w.jump.y0) * k - bump(k) * 0.5 * U; }
      const flip = dx < -1e-6 || (Math.abs(dx) < 1e-6 && dy > 0);
      // A boat (sail) rides the line like a little wave: it bobs and rocks slowly, by the clock, not by its steps.
      const rock = S.sail ? Math.sin(P.t / 650 + w.went * 0.7 + w.sp * 9) * 0.13 : 0;
      const gait = S.sail ? (Math.sin(P.t / 480 + w.sp * 7) + 1) * 0.025 * U : S.hop ? Math.abs(Math.sin(w.went * 7)) * 0.14 * U : Math.abs(Math.sin(w.went * 22)) * 0.02 * U;
      const lift = S.turn ? 0 : s * U * (S.sail ? 0.3 : 0.42);
      const turn = S.roll ? w.went / (s * 0.5) * (flip ? -1 : 1) : S.turn ? Math.atan2(dy, dx) + (flip ? Math.PI : 0) : 0;
      const tx = x, ty = y - lift - gait;
      if (S.follow) for (let i = 1; i <= (S.followers || 3); i++) {
        const p = w.trail[Math.min(w.trail.length - 1, i * 5 + (i === (S.followers || 3) ? 2 : 0))];
        if (p) P.paint(S.follow, p[0], p[1] - s * U * 0.3 - Math.abs(Math.sin(w.went * 9 + i)) * 0.04 * U, s * 0.62 * grow, 0, 1, flip);
      }
      // A teapot tips forward while it pours.
      const tip = S.pour && w.pour != null ? bump(clamp01((P.t - w.pour) / POUR_MS)) ** 0.6 * 0.5 * (flip ? -1 : 1) : 0;
      P.paint(S.g, tx, ty, s * grow, turn + rock + tip, 1, flip && !S.turn);
      if (S.carry) P.paint(S.carry, tx + (flip ? -1 : 1) * s * U * 0.25, ty - s * U * 0.45, s * 0.45 * grow, 0, 1, false);
    }
  },
};

// ---- drift ----
const driftersWanted = sw => (sw.on.size ? Math.min(sw.spec.n || 5, 8, Math.max(1, Math.ceil(sw.on.size / 3))) : 0);
function sitOn(sw, h, e) { h.e = e; h.u = 0.25 + sw.rng() * 0.5; const [x, y] = sw.at(e, h.u); h.x = x; h.y = y - sizeOf(sw) * 0.4; }
function lift(sw, h, t, push = 0) {
  const U = sw.g.edgeLength, rise = sw.spec.dir === 'down' ? 0.25 : sw.spec.dir === 'roll' ? -0.2 : -0.55;
  h.st = 'float'; h.t0 = t; h.vx = (push + (sw.rng() - 0.5) * 0.4) * U; h.vy = rise * (0.8 + sw.rng() * 0.4) * U;
}
function settleOn(sw, h, t) {
  const e = sw.nearest(h.x + (sw.rng() - 0.5) * 3 * sw.g.edgeLength, h.y + (sw.rng() - 0.5) * 3 * sw.g.edgeLength);
  if (e < 0) { h.st = 'gone'; return; }
  h.st = 'land'; h.fx = h.x; h.fy = h.y; h.t0 = t; h.e = e; h.u = 0.25 + sw.rng() * 0.5;
}
const drift = {
  init(sw) { sw.dr = []; },
  start(sw, t) {
    const l = sw.pieces();
    while (sw.dr.length < driftersWanted(sw)) { const h = { st: 'sit', nx: t + 2000 + sw.rng() * 6000, ph: sw.rng() * 6.283, turn: (sw.rng() - 0.5) * 0.6 }; sitOn(sw, h, sw.pick(l)); sw.dr.push(h); }
  },
  add(sw, e, t, quiet) {
    const U = sw.g.edgeLength, [mx, my] = sw.mid(e);
    if (!quiet) for (const h of sw.dr) if (h.st === 'sit' && Math.hypot(h.x - mx, h.y - my) < NEAR * 1.1 * U) lift(sw, h, t, (h.x >= mx ? 1 : -1) * 1.6);
    sw.dr = sw.dr.filter(h => h.st !== 'gone');
    if (sw.dr.length < driftersWanted(sw)) {
      const h = { st: 'sit', nx: t + 3000 + sw.rng() * 5000, ph: sw.rng() * 6.283, turn: (sw.rng() - 0.5) * 0.6 };
      if (quiet) sitOn(sw, h, sw.pick(sw.pieces())); else { [h.x, h.y] = [mx + (sw.rng() - 0.5) * U, my - 1.6 * U]; settleOn(sw, h, t); }
      sw.dr.push(h);
    }
  },
  remove(sw, e, t) { for (const h of sw.dr) if (h.st === 'sit' && h.e === e) lift(sw, h, t); },
  step(sw, t, dt) {
    const U = sw.g.edgeLength;
    for (const h of sw.dr) {
      if (h.st === 'sit') { if (sw.lively(t) && t >= h.nx) lift(sw, h, t); continue; }
      if (h.st === 'float') {
        h.vx *= 1 - Math.min(1, dt * 0.9);
        h.x += (h.vx + Math.sin(t / 330 + h.ph) * 0.25 * U) * dt; h.y += h.vy * dt;
        if (t - h.t0 > 1100) settleOn(sw, h, t); // shorter drift
      } else if (h.st === 'land') {
        const [x, y] = sw.at(h.e, h.u), k = ease((t - h.t0) / 1100);
        h.x = h.fx + (x - h.fx) * k; h.y = h.fy + (y - sizeOf(sw) * 0.4 - h.fy) * k - bump(k) * 0.25 * U;
        if (k >= 1) { if (sw.on.has(h.e)) { h.st = 'sit'; h.nx = t + 3000 + sw.rng() * 6000; } else lift(sw, h, t); }
      }
    }
    if (sw.dr.some(h => h.st === 'gone')) sw.dr = sw.dr.filter(h => h.st !== 'gone');
  },
  settle(sw) {
    for (const h of sw.dr) if (h.st !== 'sit') {
      const e = h.st === 'land' && sw.on.has(h.e) ? h.e : sw.nearest(h.x, h.y);
      if (e < 0) h.st = 'gone'; else { sitOn(sw, h, e); h.st = 'sit'; }
    }
    sw.dr = sw.dr.filter(h => h.st !== 'gone');
  },
  next(sw, t) {
    let w = Infinity;
    for (const h of sw.dr) { if (h.st !== 'sit') return FAST; if (sw.lively(t)) w = Math.min(w, h.nx - t); }
    return w;
  },
  draw(sw, P) {
    const s = Math.min(sizeOf(sw) / sw.g.edgeLength, 0.3); // never bigger than a third of a side
    for (const h of sw.dr) {
      const up = h.st !== 'sit';
      P.paint(sw.spec.g, h.x, h.y, s * (up ? 1.1 : 1), h.turn + (up ? Math.sin(P.t / 250 + h.ph) * 0.35 : 0), up ? 0.92 : 1);
    }
  },
};

export const MOVE = { perch, walk, drift };
