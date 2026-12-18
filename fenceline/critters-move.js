// Board creatures that travel (critters.js has the Swarm they live in): perch (fliers land on pieces, hop along them
// now and then, take short flights to pieces close by, and fly off in an arc to another piece when one is put down
// close or theirs is taken away; birds bound, bees weave, butterflies bob, dragonflies dart, bats flit) and walk
// (walkers follow joined pieces, turn corners smoothly and turn round at an open end; they hop to the nearest piece
// when theirs goes). Light things that drift (rise, fall, kites) are in critters-fly.js.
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

/** A dragonfly's flight: a quick dash most of the way, a moment still in the air, then a dash onto its seat. */
const dash = k => (k < 0.4 ? 0.7 * smooth(k / 0.4) : k < 0.6 ? 0.7 : 0.7 + 0.3 * smooth((k - 0.6) / 0.4));
const smooth = x => { const u = clamp01(x); return u * u * (3 - 2 * u); };
function flyTo(sw, f, e, t) {
  const u = 0.3 + sw.rng() * 0.4, [tx, ty] = seat(sw, e, u), d = Math.hypot(tx - f.x, ty - f.y) / sw.g.edgeLength;
  const how = sw.spec.fly || 'flap', quick = how === 'dart' ? 0.7 : how === 'flutter' ? 1.35 : 1;
  f.fly = { x0: f.x, y0: f.y, x1: tx, y1: ty, t0: t, d: (0.55 + d * 0.16) * 1000 * quick, arc: Math.min(1.4, 0.3 + d * 0.22) * sw.g.edgeLength * (how === 'dart' ? 0.35 : 1) };
  f.face = tx >= f.x ? 1 : -1; f.e = e; f.u = u; f.st = 'fly';
}
/** A piece a short flight away (0.8 to 3.2 edge lengths), not one another flier has; -1 when there is none. */
function nearPiece(sw, f) {
  const taken = new Set(sw.fl.filter(o => o !== f && o.st !== 'gone').map(o => o.e)), U = sw.g.edgeLength;
  const list = sw.near(f.x, f.y, 3.2).filter(e => !taken.has(e) && e !== f.e && Math.hypot(sw.mid(e)[0] - f.x, sw.mid(e)[1] - f.y) > 0.8 * U);
  return list.length ? sw.pick(list) : -1;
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

// ---- bats and their caves ----
/**
 * A 0 fenced round is a cave (board-critters.js cavesOf hands their middles in as sw.caves): now and then while you
 * draw a bat comes out of one, flits along a few of your pieces close by, and goes into another cave (the same one
 * when there is only one), growing as it comes out and shrinking as it goes in.
 */
const OUT_MS = [2500, 3500], MAX_OUT = 2;
function tour(sw, t) {
  const C = sw.caves, U = sw.g.edgeLength;
  const from = sw.pick(C), others = C.filter(c => c !== from), to = others.length ? sw.pick(others) : from, route = [];
  let [x, y] = from;
  for (let i = 0, n = 2 + Math.floor(sw.rng() * 2); i < n; i++) {
    const near = sw.near(x, y, 2.6);
    if (!near.length) break;
    const [px, py] = sw.at(sw.pick(near), 0.2 + sw.rng() * 0.6);
    route.push([px, py - 0.25 * U]); [x, y] = route[route.length - 1];
  }
  route.push(to);
  const f = { e: -1, u: 0.5, x: from[0], y: from[1], st: 'tour', route, face: 1, hop: -Infinity, nextHop: Infinity, ph: sw.rng() * 6.283, out: true };
  leg(sw, f, t);
  sw.fl.push(f);
}
/** The next stretch of bat [f]'s tour. */
function leg(sw, f, t) {
  const [tx, ty] = f.route.shift(), d = Math.hypot(tx - f.x, ty - f.y) / sw.g.edgeLength;
  f.fly = { x0: f.x, y0: f.y, x1: tx, y1: ty, t0: t, d: (0.45 + d * 0.22) * 1000, arc: Math.min(0.5, 0.12 + d * 0.1) * sw.g.edgeLength };
  if (Math.abs(tx - f.x) > 1e-6) f.face = tx >= f.x ? 1 : -1;
  f.last = !f.route.length;
}
const touring = sw => sw.fl.filter(f => f.st === 'tour').length;
function caveTime(sw, t) {
  const key = sw.caves ? sw.caves.map(c => c.join()).join(';') : '', more = sw.caves && sw.caves.length > (sw.caveN || 0);
  if (key !== sw.caveKey) { sw.caveKey = key; if (more) sw.nextOut = t + 300; sw.caveN = sw.caves ? sw.caves.length : 0; } // a new cave: one comes out soon
  if (!sw.caves || !sw.caves.length || !sw.lively(t) || t < (sw.nextOut || 0) || touring(sw) >= MAX_OUT) return;
  sw.nextOut = t + OUT_MS[0] + sw.rng() * OUT_MS[1];
  tour(sw, t);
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
    if (sw.fl.length - touring(sw) < fliersWanted(sw)) newFlier(sw, t, quiet);
  },
  remove(sw, e, t) {
    for (const f of sw.fl) if (f.e === e && f.st === 'sit') takeOff(sw, f, t, e);
    // (one on its way there finds it gone when it lands, and flies on)
  },
  step(sw, t) {
    if (sw.spec.caves) caveTime(sw, t);
    for (const f of sw.fl) {
      if (f.fly) {
        const F = f.fly, k = clamp01((t - F.t0) / F.d);
        const kx = sw.spec.fly === 'dart' ? dash(k) : ease(k), ky = sw.spec.fly === 'dart' ? kx : k;
        f.x = F.x0 + (F.x1 - F.x0) * kx; f.y = F.y0 + (F.y1 - F.y0) * ky - bump(k) * F.arc;
        if (k >= 1) {
          if (f.st !== 'tour') finishFlight(sw, f, t);
          else { f.x = F.x1; f.y = F.y1; f.fly = null; f.out = false; if (f.route.length) leg(sw, f, t); else f.st = 'gone'; } // into the cave
        }
      } else if (f.st === 'sit' && sw.lively(t) && t >= f.nextHop) {
        // Now and then a short flight to a piece close by (insects visit, bats flit; birds less often), or a hop
        // along its piece (and now and then a turn round). An owl only looks round.
        const S = sw.spec, how = S.fly || 'flap', roams = S.under ? 1 : how === 'hover' || how === 'flutter' || how === 'dart' ? 0.4 : S.calm ? 0 : 0.15;
        f.nextHop = t + 2500 + sw.rng() * 4000;
        const to = sw.rng() < roams ? nearPiece(sw, f) : -1;
        if (to >= 0) { flyTo(sw, f, to, t); continue; }
        if (S.calm || S.under) { f.face = -f.face; continue; }
        f.hop = t; f.hx = f.x; f.hy = f.y;
        if (how === 'flutter') continue; // a butterfly fans its wings where it is
        if (sw.rng() < 0.6) { f.u = Math.min(0.8, Math.max(0.2, f.u + (sw.rng() - 0.5) * 0.4)); if (sw.rng() < 0.5) f.face = -f.face; }
        [f.x, f.y] = seat(sw, f.e, f.u);
      }
    }
    if (sw.fl.some(f => f.st === 'gone')) sw.fl = sw.fl.filter(f => f.st !== 'gone');
  },
  settle(sw, t) {
    for (const f of sw.fl) if (f.st === 'tour') { f.fly = null; f.st = 'gone'; }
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
    if (sw.spec.caves && sw.caves && sw.caves.length && sw.lively(t)) w = Math.max(1, (sw.nextOut || 0) - t);
    for (const f of sw.fl) {
      if (f.fly || t - f.hop < 950) return FAST;
      if (f.st === 'sit' && sw.lively(t)) w = Math.min(w, f.nextHop - t);
    }
    return w;
  },
  draw(sw, P) {
    const s = sizeOf(sw) / sw.g.edgeLength, how = sw.spec.fly || 'flap', U = sw.g.edgeLength;
    for (const f of sw.fl) {
      if (f.fly) {
        const F = f.fly, ms = P.t - F.t0, beat = ms / 1000, k = clamp01(ms / F.d), dx = F.x1 - F.x0, dy = F.y1 - F.y0, L = Math.hypot(dx, dy) || 1;
        // Across the flight line (unit), for paths that weave.
        const nx = -dy / L, ny = dx / L, fade = bump(k);
        if (how === 'glide') P.paint(sw.spec.g, f.x, f.y, s, Math.atan2(dy, Math.abs(dx) + 1e-6) * 0.5 * f.face, 1, f.face < 0);
        else if (how === 'hover') { // a bee: a wobbly, weaving line, wings a blur
          const w = Math.sin(k * Math.PI * 3 + f.ph) * 0.22 * U * fade;
          P.paint(sw.spec.g, f.x + nx * w, f.y + ny * w + Math.sin(beat * 18 + f.ph) * 0.03 * U, s, Math.sin(beat * 9) * 0.15, 1, f.face < 0);
        } else if (how === 'flutter') { // a butterfly: bobbing up and down, never straight, wings opening and closing
          const bob = (Math.sin(beat * 7 + f.ph) * 0.6 + Math.sin(beat * 11.3 + f.ph * 2) * 0.4) * 0.22 * U * fade;
          P.paint(sw.spec.g, f.x, f.y + bob, s, Math.sin(beat * 3 + f.ph) * 0.2, 1, f.face < 0, 1, 0.25 + 0.75 * Math.abs(Math.cos(beat * 13 + f.ph)));
        } else if (how === 'dart') { // a dragonfly: still in the air, then a quick dash (the flight's own easing does the dash)
          P.paint(sw.spec.g, f.x, f.y + Math.sin(beat * 30 + f.ph) * 0.012 * U, s, Math.atan2(dy, Math.abs(dx) + 1e-6) * 0.3 * f.face, 1, f.face < 0);
        } else if (how === 'flit') { // a bat: a jinking, fluttery line
          const w = (Math.sin(k * Math.PI * 4 + f.ph) * 0.6 + Math.sin(k * Math.PI * 7) * 0.4) * 0.3 * U * fade;
          // Out of a cave it grows from nothing; into one it shrinks away.
          const cave = f.st === 'tour' ? Math.min(f.out ? clamp01(k / 0.35) : 1, f.last ? clamp01((1 - k) / 0.35) : 1) : 1;
          P.paint(sw.spec.g, f.x + nx * w, f.y + ny * w, s * 1.05 * cave, 0, cave, f.face < 0, 0.45 + 0.55 * Math.abs(Math.cos(beat * 16 + f.ph)));
        } else {
          // A small bird bounds: a burst of beats, wings folded for a moment (it dips), then beats again. Calm ones
          // (owls) beat slowly and glide.
          const cyc = sw.spec.calm ? 0.9 : 0.42, q = (beat / cyc + f.ph) % 1, beating = q < 0.6;
          const sy = beating ? 0.55 + 0.45 * Math.abs(Math.cos(q / 0.6 * Math.PI * (sw.spec.calm ? 2 : 3))) : 0.8;
          const dip = (beating ? -Math.sin(q / 0.6 * Math.PI) : Math.sin((q - 0.6) / 0.4 * Math.PI)) * 0.04 * U * fade;
          P.paint(sw.spec.g, f.x, f.y + dip, s * 1.05, Math.atan2(dy, Math.abs(dx) + 1e-6) * 0.25 * f.face, 1, f.face < 0, sy);
        }
      } else {
        // A hop slides it along its piece in a little arc; a butterfly at rest opens and closes its wings now and then.
        const fan = how === 'flutter', hk = (P.t - f.hop) / 250, hop = fan ? 0 : bump(hk) * 0.12 * U;
        let x = f.x, y = f.y;
        if (hk < 1 && f.hx != null && !fan) { const e2 = ease(hk); x = f.hx + (f.x - f.hx) * e2; y = f.hy + (f.y - f.hy) * e2; }
        const fk = (P.t - f.hop) / 900, wings = fan && fk >= 0 && fk < 1 ? 0.3 + 0.7 * Math.abs(Math.cos(fk * Math.PI * 2)) : 1;
        P.paint(sw.spec.g, x, y - (sw.spec.under ? 0 : hop), s, 0, 1, f.face < 0, 1, wings);
      }
    }
  },
};

// ---- walk ----
const walkersWanted = sw => (sw.on.size ? Math.min(sw.spec.n || 3, 6, sw.on.size) : 0);
/** Can a walker go along piece [e]? Snowballs (flat) only roll on pieces that lie flat, never up a fence. */
const walkable = (sw, e) => !sw.spec.flat || sw.flat(e);
const walkOn = sw => sw.pieces().filter(e => walkable(sw, e));
/** A snowball (grows) gets bigger the further it rolls, from [GROW[0]] to [GROW[1]] of its size over GROW[2] edge lengths; past GROW[3] it crumbles and starts small again. */
const GROW = [0.55, 1.5, 6, 9];
const growth = w => GROW[0] + (GROW[1] - GROW[0]) * Math.min(1, (w.rolled || 0) / GROW[2]);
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
      const [a, b] = sw.ends(w.e), fwd = (sw.g.vx[b] - sw.g.vx[a]) * w.dir >= 0 ? 1 : -1, [x, y] = sw.at(w.e, w.u), s = sizeOf(sw);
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
  start(sw, t) { const l = walkOn(sw); while (l.length && sw.wk.length < walkersWanted(sw)) newWalker(sw, sw.pick(l), -Infinity); for (const w of sw.wk) w.born = t - 1000; },
  add(sw, e, t, quiet) {
    if (!walkable(sw, e)) return;
    for (const w of sw.wk) if (w.e < 0) { const [x, y] = sw.mid(e); w.jump = { x0: x, y0: y - sw.g.edgeLength, t0: t }; w.e = e; w.u = 0.5; }
    if (sw.wk.length < walkersWanted(sw)) newWalker(sw, quiet ? sw.pick(walkOn(sw)) : e, quiet ? -Infinity : t);
  },
  remove(sw, e, t) {
    for (const w of sw.wk) {
      if (w.e !== e) continue;
      const [x, y] = sw.at(e, w.u), n = sw.nearest(x, y, sw.spec.flat ? new Set(sw.pieces().filter(f => !walkable(sw, f))) : null);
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
        const [a, b] = sw.ends(w.e), v = w.u > 1 ? b : a, next = sw.joined(w.e, v).filter(f => walkable(sw, f));
        if (next.length) {
          const n = sw.pick(next), [na] = sw.ends(n), atA = na === v;
          w.e = n; w.u = atA ? 0 : 1; w.dir = atA ? 1 : -1;
        } else { w.dir = -w.dir; w.u = clamp01(w.u); }
      }
      if (sw.spec.roll) {
        // A roller turns by how far it went over its own radius, the way it goes across the screen, so it never
        // spins back the other way when it turns round.
        const [a, b] = sw.ends(w.e), across = Math.sign((sw.g.vx[b] - sw.g.vx[a]) * w.dir) || 1, r = sizeOf(sw) * 0.5 * (sw.spec.grows ? growth(w) : 1);
        w.rot = (w.rot || 0) + across * d / r;
      }
      if (sw.spec.grows) {
        w.rolled = (w.rolled || 0) + d / sw.g.edgeLength;
        if (w.rolled > GROW[3]) { // too big: it crumbles into bits and a small one rolls on
          const [x, y] = sw.at(w.e, w.u), s = sizeOf(sw) / sw.g.edgeLength * GROW[1];
          for (let i = 0; i < 4; i++) sw.drop(sw.spec.g, x + (i - 1.5) * s * 0.25 * sw.g.edgeLength, y - s * 0.4 * sw.g.edgeLength, s * 0.35, t);
          w.rolled = 0;
        }
      }
      if (sw.spec.turn) {
        // Ants and the like turn round a corner over a moment, not in one jump.
        // (The same angle draw() used to take at once: along the piece, never upside down.)
        const [a, b] = sw.ends(w.e), dx = (sw.g.vx[b] - sw.g.vx[a]) * w.dir, dy = (sw.g.vy[b] - sw.g.vy[a]) * w.dir;
        const want = Math.atan2(dy, dx) + (dx < -1e-6 || (Math.abs(dx) < 1e-6 && dy > 0) ? Math.PI : 0);
        if (w.ang == null) w.ang = want;
        const d = Math.atan2(Math.sin(want - w.ang), Math.cos(want - w.ang)), max = 9 * dt;
        w.ang += Math.max(-max, Math.min(max, d));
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
      // A boat (sail) rides the line like a little wave: it bobs and rocks slowly, by the clock, not by its steps. A
      // planet (float) hangs a little above the line and bobs slower still; wheels, sleds, trains and snails (roll,
      // glide) run smooth with no step at all; a duck (waddle) rocks side to side with each step.
      const t = P.t, ph = w.sp * 7;
      const rock = S.sail ? Math.sin(t / 650 + w.went * 0.7 + w.sp * 9) * 0.13 : S.float ? Math.sin(t / 1300 + ph) * 0.08 : S.waddle ? Math.sin(w.went * 30) * 0.14 : 0;
      const gait = S.sail ? (Math.sin(t / 480 + ph) + 1) * 0.025 * U : S.float ? (Math.sin(t / 900 + ph) + 1) * 0.05 * U : S.hop ? Math.abs(Math.sin(w.went * 7)) * 0.14 * U
        : S.roll || S.glide ? 0 : S.waddle ? Math.abs(Math.sin(w.went * 30)) * 0.03 * U : Math.abs(Math.sin(w.went * 22)) * 0.02 * U;
      const big = S.grows ? growth(w) : 1, lift = S.turn ? 0 : s * big * U * (S.sail ? 0.3 : S.float ? 0.7 : 0.42);
      const turn = S.roll ? (w.rot != null ? w.rot : 0) : S.turn ? (w.ang != null ? w.ang : Math.atan2(dy, dx) + (flip ? Math.PI : 0)) : 0;
      const tx = x, ty = y - lift - gait;
      if (S.follow) for (let i = 1; i <= (S.followers || 3); i++) {
        const p = w.trail[Math.min(w.trail.length - 1, i * 5 + (i === (S.followers || 3) ? 2 : 0))];
        if (p) P.paint(S.follow, p[0], p[1] - s * U * 0.3 - Math.abs(Math.sin(w.went * 36 + i)) * 0.03 * U, s * 0.62 * grow, S.waddle ? Math.sin(w.went * 36 + i * 1.7) * 0.16 : 0, 1, flip);
      }
      // A teapot tips forward while it pours.
      const tip = S.pour && w.pour != null ? bump(clamp01((P.t - w.pour) / POUR_MS)) ** 0.6 * 0.5 * (flip ? -1 : 1) : 0;
      P.paint(S.g2 && Math.sin(w.went * 22) > 0 ? S.g2 : S.g, tx, ty, s * grow * big, turn + rock + tip, 1, flip && !S.turn); // g2: legs that step
      if (S.carry) P.paint(S.carry, tx + (flip ? -1 : 1) * s * U * 0.25, ty - s * U * 0.45, s * 0.45 * grow, 0, 1, false);
    }
  },
};

export const MOVE = { perch, walk };
