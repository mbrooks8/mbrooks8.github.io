// Board creatures that fly round the fence instead of sitting on it (critters.js has the Swarm they live in):
// roam (paper planes and gliding birds: they fly forward in sweeping arcs from one point of the fence to the next, roll
// or lean into their turns, swerve from a piece put down close by, and come in low to land on a piece when the board
// goes quiet) and rise (steam, hearts: they lift off the fence and fade as they rise, a few at a
// time, and stop coming when the board goes quiet), fall (leaves fall like leaves, raindrops straight) and kite (kites
// fly up on their strings when a piece is put down close by). A spec picks one with roam: true (a perch spec) or dir: 'rise'
// (a drift spec), so still pictures, colours and the fliers' share of the board treat them as before.
// Pure: no DOM. Positions in board units; [spec] fields are in event-critters.js.
import { NEAR, clamp01 } from './critters.js';

const FAST = 0;
/**
 * How a flier flies: always forward at about [SPEED] edge lengths a second, turning at most [TURN] radians a second, so
 * it sweeps round in arcs (never turns on the spot); it heads for a point on the fence a little way ahead and picks
 * the next one when it gets close.
 */
const SPEED = 2.1, TURN = 1.9, CLOSE = 0.7;
/** How far ahead (edge lengths) the next point on the fence is looked for. */
const NEXT_MIN = 1.3, NEXT_MAX = 4;
/** Wing beats (front and side views): a few beats, then a glide (ms). */
const BEAT_MS = 170, FLAP_MS = 700, GLIDE_MS = 1300;
/** A landing's last glide in (ms). */
const TOUCH_MS = 800;

const sizeOf = sw => (sw.spec.size || 0.5) * 1.25 * sw.g.edgeLength;
const wanted = sw => (sw.on.size ? Math.min(sw.cap, sw.spec.n || 2, 8, Math.max(1, Math.ceil(sw.on.size / 4))) : 0);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Where a flier sits on piece [e] at [u] (on top of the line, as a perched flier). */
function seat(sw, e, u) { const [x, y] = sw.at(e, u); return [x, y - sizeOf(sw) * 0.42]; }

/** The next point on the fence for flier [p]: a drawn piece a little way off, ahead of it when there is one. */
function nextPoint(sw, p) {
  const l = sw.pieces(), U = sw.g.edgeLength, hx = Math.cos(p.h), hy = Math.sin(p.h);
  let best = null, score = -Infinity;
  for (let k = 0; k < 12 && l.length; k++) {
    const e = sw.pick(l), u = 0.2 + sw.rng() * 0.6, [x, y] = sw.at(e, u), dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) / U;
    const ahead = d > 0 ? (dx * hx + dy * hy) / (d * U) : 0;
    const sc = ahead + (d >= NEXT_MIN && d <= NEXT_MAX ? 1 : 0) + sw.rng() * 0.3;
    if (sc > score) { score = sc; best = [x, y - 0.15 * U * (sw.rng() + 0.5), e, u]; }
  }
  if (best) { [p.tx, p.ty, p.e, p.u] = best; }
}

function newPlane(sw, t, sitting) {
  const l = sw.pieces();
  if (!l.length) return;
  const e = sw.pick(l), p = { e, u: 0.2 + sw.rng() * 0.6, x: 0, y: 0, h: 0, v: 0, turn: 0, st: 'fly', t0: t, ph: sw.rng() * 6.283, tx: 0, ty: 0, face: sw.rng() < 0.5 ? 1 : -1, sp: 0.85 + sw.rng() * 0.3 };
  if (sitting) { [p.x, p.y] = seat(sw, e, p.u); p.st = 'sit'; p.h = p.face > 0 ? 0 : Math.PI; } else {
    [p.x, p.y] = sw.offBoard((sw.g.minX + sw.g.maxX) / 2);
    nextPoint(sw, p); p.h = Math.atan2(p.ty - p.y, p.tx - p.x); p.v = 1;
  }
  sw.fl.push(p);
}
function takeOff(sw, p, t) {
  if (p.st !== 'sit' && p.st !== 'land' && p.st !== 'touch') return;
  if (p.st === 'sit') { p.v = 0; p.h = p.face > 0 ? -0.5 : Math.PI + 0.5; } // nose up and away
  p.st = 'fly'; p.t0 = t; nextPoint(sw, p);
}

const roam = {
  init(sw) { sw.fl = []; },
  start(sw, t) { while (sw.fl.length < wanted(sw)) { const n = sw.fl.length; newPlane(sw, t, true); if (sw.fl.length === n) break; } },
  add(sw, e, t, quiet) {
    const U = sw.g.edgeLength, [mx, my] = sw.mid(e);
    for (const p of sw.fl) {
      if (p.st === 'gone' || quiet) continue; // (a saved game or a co-op catch-up: they stay where they are)
      takeOff(sw, p, t);
      if (Math.hypot(p.x - mx, p.y - my) < NEAR * U) { p.h += (Math.sin(p.h) * (mx - p.x) - Math.cos(p.h) * (my - p.y) > 0 ? 1 : -1) * 0.6; p.v = Math.max(p.v, 1.25); } // a swerve away
    }
    if (sw.fl.filter(p => p.st !== 'gone').length < wanted(sw)) newPlane(sw, t, quiet);
  },
  remove(sw, e, t, quiet) {
    for (const p of sw.fl) {
      if (p.e !== e) continue;
      if (!sw.on.size) { p.e = -1; p.st = 'leave'; p.v = Math.max(p.v, 0.5); continue; }
      if (p.st === 'sit' || p.st === 'land' || p.st === 'touch') takeOff(sw, p, t); else nextPoint(sw, p);
    }
    if (!quiet) for (const p of sw.fl) if (p.st === 'sit') takeOff(sw, p, t);
  },
  step(sw, t, dt) {
    const U = sw.g.edgeLength, live = sw.lively(t);
    for (const p of sw.fl) {
      if (p.st === 'sit' || p.st === 'gone') continue;
      if (p.st === 'fly' && !live) {
        p.st = 'land';
        if (sw.spec.flock) { const n = sw.nearest(p.x, p.y); if (n >= 0) { p.e = n; p.u = 0.3 + sw.rng() * 0.4; } } // each goose finds its own piece
        p.face = sw.at(p.e, p.u)[0] >= p.x ? 1 : -1;
      }
      if (p.st === 'fly' && sw.spec.flock) {
        // Geese fly in a V: the first one leads, the others keep their places behind it, either side in turn.
        const lead = sw.fl.find(q => q.st === 'fly'), i = sw.fl.filter(q => q.st === 'fly').indexOf(p);
        if (lead && lead !== p) {
          const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, fx = Math.cos(lead.h), fy = Math.sin(lead.h);
          const sx = lead.x - fx * row * 0.55 * U - fy * side * row * 0.45 * U, sy = lead.y - fy * row * 0.55 * U + fx * side * row * 0.45 * U;
          const k = Math.min(1, dt * 2.5), ox = p.x, oy = p.y;
          p.x += (sx - p.x) * k; p.y += (sy - p.y) * k; p.e = lead.e; p.u = lead.u;
          if (Math.hypot(p.x - ox, p.y - oy) > 0.002 * U) p.h = wrap(p.h + wrap(Math.atan2(p.y - oy, p.x - ox) - p.h) * Math.min(1, dt * 6));
          p.v = lead.v; p.turn = lead.turn;
          continue;
        }
      }
      if (p.st === 'land' && !sw.on.has(p.e)) { const n = sw.nearest(p.x, p.y); if (n < 0) { p.st = 'leave'; } else { p.e = n; p.u = 0.5; } }
      let tx = p.tx, ty = p.ty, want = 1;
      if (p.st === 'leave') { if (!p.out) p.out = sw.offBoard(p.x); [tx, ty] = p.out; if (Math.hypot(tx - p.x, ty - p.y) < 0.5 * U) { p.st = 'gone'; continue; } }
      else if (p.st === 'land') {
        // Come in low along the piece and slow to a stop on it.
        [tx, ty] = seat(sw, p.e, clamp01(p.u));
        const d = Math.hypot(tx - p.x, ty - p.y) / U;
        want = Math.min(1, 0.35 + d * 0.4);
        if (d < 0.9) { p.st = 'touch'; p.fx = p.x; p.fy = p.y; p.tt = t; }
      }
      if (p.st === 'touch') {
        // The last bit: it glides straight in and stops, the way it came (no circling round the spot).
        if (!sw.on.has(p.e)) { p.st = 'land'; continue; }
        const [sx, sy] = seat(sw, p.e, clamp01(p.u)), k = clamp01((t - p.tt) / TOUCH_MS), e = 1 - (1 - k) ** 2;
        p.x = p.fx + (sx - p.fx) * e; p.y = p.fy + (sy - p.fy) * e; p.v = 1 - k; p.turn *= 1 - Math.min(1, dt * 4);
        if (k >= 1) { p.v = 0; p.turn = 0; p.st = 'sit'; p.face = Math.cos(p.h) >= 0 ? 1 : -1; }
        continue;
      } else if (p.circ > 0) {
        // A gull rides the air round in a slow circle or so before it heads for the next point.
        const turn = p.cdir * TURN * 0.7 * dt;
        p.circ -= Math.abs(turn); p.h = wrap(p.h + turn); p.turn += (p.cdir * 0.7 - p.turn) * Math.min(1, dt * 4);
        const sp = SPEED * p.sp * 0.8 * U * Math.max(0.15, p.v);
        p.x += Math.cos(p.h) * sp * dt; p.y += Math.sin(p.h) * sp * dt;
        continue;
      } else if (Math.hypot(tx - p.x, ty - p.y) < CLOSE * U) {
        nextPoint(sw, p); tx = p.tx; ty = p.ty;
        if (sw.spec.soar && p.st === 'fly' && sw.rng() < 0.6) { p.circ = 6.283 * (0.8 + sw.rng() * 0.5); p.cdir = sw.rng() < 0.5 ? 1 : -1; }
      }
      // Speed eases toward what it wants (it picks up speed after a take-off and slows to land).
      p.v += (want - p.v) * Math.min(1, dt * 1.6);
      const sp = SPEED * p.sp * (sw.spec.soar ? 0.8 : 1) * (0.92 + 0.08 * Math.sin(t / 900 + p.ph)) * U * Math.max(0.15, p.v);
      // Turn toward the point, no faster than a flier can (faster when slow: a landing can line up).
      const goal = Math.atan2(ty - p.y, tx - p.x), d = wrap(goal - p.h), most = TURN * (p.st === 'land' ? 1.8 : 1) * dt;
      const turn = Math.max(-most, Math.min(most, d));
      p.h = wrap(p.h + turn);
      p.turn += (turn / Math.max(dt, 1e-3) / TURN - p.turn) * Math.min(1, dt * 5); // how hard it is turning, -1 to 1, smoothed
      p.x += Math.cos(p.h) * sp * dt; p.y += Math.sin(p.h) * sp * dt;
    }
    if (sw.fl.some(p => p.st === 'gone')) sw.fl = sw.fl.filter(p => p.st !== 'gone');
  },
  settle(sw) {
    for (const p of sw.fl) {
      if (p.st === 'leave' || p.e < 0 || !sw.on.has(p.e)) { const n = sw.nearest(p.x, p.y); if (n < 0) { p.st = 'gone'; continue; } p.e = n; }
      [p.x, p.y] = seat(sw, p.e, clamp01(p.u)); p.v = 0; p.turn = 0; p.st = 'sit'; p.h = Math.cos(p.h) >= 0 ? 0 : Math.PI;
    }
    sw.fl = sw.fl.filter(p => p.st !== 'gone');
  },
  next(sw) { return sw.fl.some(p => p.st !== 'sit') ? FAST : Infinity; },
  draw(sw, P) {
    const U = sw.g.edgeLength, s = sizeOf(sw) / U, nose = sw.spec.nose || 0, view = sw.spec.view || 'side';
    for (const p of sw.fl) {
      const up = p.st !== 'sit', bob = up ? Math.sin(P.t / 520 + p.ph) * 0.025 * U : 0, left = Math.cos(p.h) < 0;
      // Wings: a few beats, then a glide with them out; a paper plane never beats.
      const glide = sw.spec.soar ? GLIDE_MS * 2.5 : GLIDE_MS, cyc = (P.t - p.t0 + p.ph * 300) % (FLAP_MS + glide), flap = up && (cyc < FLAP_MS || p.v < 0.7) ? Math.abs(Math.cos((P.t - p.t0) / BEAT_MS * Math.PI)) : 1;
      if (view === 'top') {
        // Seen from above: it points the way it flies, and rolls a little into a turn (drawn a touch narrower).
        P.paint(sw.spec.g, p.x, p.y + bob, s, p.h - nose, 1, false, 1 - 0.28 * Math.abs(p.turn));
      } else if (view === 'front') {
        // Seen from the front (a gull, a crane): upright, leaning into its turns.
        P.paint(sw.spec.g, p.x, p.y + bob, s, up ? p.turn * 0.35 : 0, 1, false, up ? 0.55 + 0.45 * flap : 1);
      } else {
        // Seen from the side (a goose): faces the way it flies, nose a little up or down with the climb.
        const tilt = up ? Math.max(-0.35, Math.min(0.35, Math.atan2(Math.sin(p.h), Math.abs(Math.cos(p.h))) * 0.6)) : 0;
        P.paint(sw.spec.g, p.x, p.y + bob, s, (left ? -tilt : tilt) - (left ? -nose : nose), 1, left, up ? 0.75 + 0.25 * flap : 1);
      }
    }
  },
};

// ---- rise ----
/** How long one lasts (ms) and how far it rises (edge lengths), for steam and for everything else (hearts). */
const RISE = { steam: [2600, 1.1, 650], other: [3600, 1.5, 1300] };
const riseOf = sw => RISE[sw.spec.puff || 'other'];
function puff(sw, e, t) {
  const u = 0.2 + sw.rng() * 0.6, [x, y] = sw.at(e, u);
  sw.dr.push({ x, y, t0: t, ph: sw.rng() * 6.283, side: sw.rng() < 0.5 ? 1 : -1 });
}
const rise = {
  init(sw) { sw.dr = []; sw.nextPuff = -Infinity; },
  start(sw, t) { sw.nextPuff = t + 400; },
  add(sw, e, t, quiet) { if (!quiet && sw.dr.length < (sw.spec.n || 5)) puff(sw, e, t); },
  remove() {},
  step(sw, t) {
    const [life, , every] = riseOf(sw);
    if (sw.dr.length && t - sw.dr[0].t0 >= life) sw.dr = sw.dr.filter(w => t - w.t0 < life);
    if (sw.lively(t) && t >= sw.nextPuff && sw.on.size) {
      sw.nextPuff = t + every * (0.7 + sw.rng() * 0.6);
      if (sw.dr.length < (sw.spec.n || 5)) puff(sw, sw.pick(sw.pieces()), t);
    }
  },
  settle(sw) { sw.dr = []; },
  next(sw, t) { return sw.dr.length ? FAST : sw.lively(t) && sw.on.size ? Math.max(0, sw.nextPuff - t) : Infinity; },
  draw(sw, P) {
    const steam = sw.spec.puff === 'steam', U = sw.g.edgeLength, [life, up] = riseOf(sw), s = Math.min(sizeOf(sw) / U, steam ? 0.42 : 0.3);
    for (const w of sw.dr) {
      const k = clamp01((P.t - w.t0) / life), a = Math.min(1, k / 0.2) * (k > 0.5 ? 1 - (k - 0.5) / 0.5 : 1) ** 1.5;
      if (steam) {
        // Steam: quick off the fence and slowing as it rises, curling wider and spreading as it goes.
        const rise = 1 - (1 - k) ** 1.7, sway = Math.sin(k * 7 + w.ph) * (0.04 + 0.16 * k) * U * w.side;
        P.paint(sw.spec.g, w.x + sway, w.y - s * U * 0.3 - rise * up * U, s * (0.6 + 0.8 * k), Math.cos(k * 7 + w.ph) * 0.25 * k * w.side, a * 0.8, false, 1 + 0.3 * k);
      } else {
        // A heart: lifts gently like a little balloon, swaying side to side and leaning the way it swings.
        const rise = k * k * (3 - 2 * k) * 0.35 + k * 0.65, ph = k * 6 + w.ph;
        P.paint(sw.spec.g, w.x + Math.sin(ph) * 0.13 * U * w.side, w.y - s * U * 0.3 - rise * up * U, s * (0.85 + 0.15 * k), Math.cos(ph) * 0.22 * w.side, a);
      }
    }
  },
};


// ---- fall ----
/** A falling leaf: how fast it drops (edge lengths a second, at the middle of a swing), and its swing (ms a radian). */
const DROP = 0.65, SWING = 420;
/** A raindrop (spec rain) falls straight at this speed (edge lengths a second), and splashes onto a piece (ms). */
const RAIN = 2.6, SPLASH_MS = 260;
const fallersWanted = sw => (sw.on.size ? Math.min(sw.spec.n || 5, 8, Math.max(1, Math.ceil(sw.on.size / 3))) : 0);
/** Pieces a leaf can rest on: the ones lying flat (all of them when none does). */
const restOn = sw => { const l = sw.pieces().filter(e => sw.flat(e)); return l.length ? l : sw.pieces(); };
const leafY = (sw, e, u) => sw.at(e, u)[1] - sizeOf(sw) * 0.35;
function rest(sw, h, e, u, t) { h.st = 'sit'; h.e = e; h.u = u; [h.x] = sw.at(e, u); h.y = leafY(sw, e, u); h.nx = t + 4000 + sw.rng() * 7000; h.tg = -1; h.hit = t; }
/** A piece below leaf [h] to come down on: close under it, not straight off to the side. */
function below(sw, h) {
  const U = sw.g.edgeLength;
  let best = -1, bd = Infinity;
  for (const e of restOn(sw)) {
    const [mx, my] = sw.mid(e), dy = my - h.y;
    if (dy < 0.3 * U) continue;
    const d = Math.abs(mx - h.x) * 1.6 + dy * 0.6 + sw.rng() * 0.6 * U;
    if (d < bd) { bd = d; best = e; }
  }
  h.tg = best; h.tu = 0.2 + sw.rng() * 0.6;
}
function letGo(sw, h, t, push = 0) { h.st = 'fall'; h.t0 = t; h.vx = (push + (sw.rng() - 0.5) * 0.3) * sw.g.edgeLength; below(sw, h); }
const fall = {
  init(sw) { sw.dr = []; },
  start(sw, t) { const l = restOn(sw); while (sw.dr.length < fallersWanted(sw)) { const h = { ph: sw.rng() * 6.283, turn: (sw.rng() - 0.5) * 0.8 }; rest(sw, h, sw.pick(l), 0.2 + sw.rng() * 0.6, t); sw.dr.push(h); } },
  add(sw, e, t, quiet) {
    const U = sw.g.edgeLength, [mx, my] = sw.mid(e);
    if (!quiet) for (const h of sw.dr) if (h.st === 'sit' && Math.hypot(h.x - mx, h.y - my) < NEAR * U) letGo(sw, h, t, (h.x >= mx ? 1 : -1) * 0.8); // a puff of air
    if (sw.dr.length < fallersWanted(sw)) {
      const h = { ph: sw.rng() * 6.283, turn: (sw.rng() - 0.5) * 0.8 };
      if (quiet) rest(sw, h, sw.pick(restOn(sw)), 0.2 + sw.rng() * 0.6, t); else { h.x = mx + (sw.rng() - 0.5) * U; h.y = my - 1.6 * U; letGo(sw, h, t); }
      sw.dr.push(h);
    }
  },
  remove(sw, e, t) { for (const h of sw.dr) if (h.st === 'sit' && h.e === e) letGo(sw, h, t); },
  step(sw, t, dt) {
    const U = sw.g.edgeLength;
    for (const h of sw.dr) {
      if (h.st === 'sit') { if (sw.lively(t) && t >= h.nx) letGo(sw, h, t); continue; }
      if (h.tg >= 0 && !sw.on.has(h.tg)) below(sw, h);
      const [gx] = h.tg >= 0 ? sw.at(h.tg, h.tu) : [h.x], gy = h.tg >= 0 ? leafY(sw, h.tg, h.tu) : Infinity;
      // Close to where it lands the swing calms, so it settles down onto the fence instead of hitting it.
      const calm = Math.max(0.25, Math.min(1, (gy - h.y) / (0.8 * U))), w = t / SWING + h.ph;
      h.vx *= 1 - Math.min(1, dt * 1.2);
      if (sw.spec.rain) { // a raindrop: straight down, fast, a little slant from the wind
        h.x += (h.vx * 0.3 + 0.12 * U + Math.max(-0.3, Math.min(0.3, (gx - h.x) / U)) * 0.5 * U) * dt;
        h.y += RAIN * U * dt;
      } else {
        h.x += (h.vx + Math.cos(w) * 0.42 * U * calm + Math.max(-0.5, Math.min(0.5, (gx - h.x) / U)) * 0.7 * U) * dt;
        h.y += DROP * U * (0.25 + 0.95 * Math.abs(Math.cos(w))) * (0.45 + 0.55 * calm) * dt;
      }
      if (h.y >= gy) {
        if (Math.abs(h.x - gx) < 0.45 * U) { const [a, b] = sw.ends(h.tg), ax = sw.g.vx[a], bx = sw.g.vx[b]; rest(sw, h, h.tg, bx !== ax ? clamp01((h.x - ax) / (bx - ax)) : h.tu, t); continue; }
        below(sw, h); // it drifted past: on down to the next one
      }
      if (h.tg < 0 && h.y > sw.g.maxY + 1.2 * U) {
        // Off the bottom of the board: another one comes down from the top, as from a tree above.
        h.x = sw.g.minX + sw.rng() * (sw.g.maxX - sw.g.minX); h.y = sw.g.minY - 1.2 * U; below(sw, h);
      }
    }
  },
  settle(sw, t) {
    for (const h of sw.dr) if (h.st !== 'sit') { const l = restOn(sw); if (!l.length) h.st = 'gone'; else rest(sw, h, h.tg >= 0 && sw.on.has(h.tg) ? h.tg : sw.nearest(h.x, h.y), h.tu || 0.5, t); }
    sw.dr = sw.dr.filter(h => h.st !== 'gone' && h.e >= 0);
  },
  next(sw, t) {
    let w = Infinity;
    for (const h of sw.dr) { if (h.st !== 'sit' || t - h.hit < SPLASH_MS) return FAST; if (sw.lively(t)) w = Math.min(w, h.nx - t); }
    return Math.max(0, w);
  },
  draw(sw, P) {
    const U = sw.g.edgeLength, s = Math.min(sizeOf(sw) / U, 0.3);
    for (const h of sw.dr) {
      if (sw.spec.rain) { // falling it is drawn long and straight; landing, it flattens for a moment and beads up
        if (h.st !== 'sit') { P.paint(sw.spec.g, h.x, h.y, s, -0.05, 0.9, false, 1.35, 0.85); continue; }
        const k = (P.t - h.hit) / SPLASH_MS, sq = k >= 0 && k < 1 ? Math.sin(Math.PI * k) : 0;
        P.paint(sw.spec.g, h.x, h.y + sq * s * U * 0.15, s, 0, 1, false, 1 - 0.4 * sq, 1 + 0.35 * sq);
        continue;
      }
      if (h.st === 'sit') { P.paint(sw.spec.g, h.x, h.y, s, h.turn, 1); continue; }
      // It leans into each swing, the way a leaf tips as it slides through the air.
      const gy = h.tg >= 0 ? leafY(sw, h.tg, h.tu) : Infinity, calm = Math.max(0.25, Math.min(1, (gy - h.y) / (0.8 * U)));
      P.paint(sw.spec.g, h.x, h.y, s * 1.05, h.turn * (1 - calm) + Math.sin(P.t / SWING + h.ph) * 0.6 * calm, 0.95);
    }
  },
};

// ---- kite ----
/**
 * A kite on a string tied to a point of a piece: it lies on the line, and when a piece is put down close by (or now and
 * then while the board is busy) the wind takes it up about [KITE_UP] edge lengths over its piece, where it swoops slowly
 * to and fro for [KITE_MS], then settles back down. A spring pulls it to where the wind wants it ([PULL] per second
 * squared, damped by [KDAMP]; harder when it comes down, so it settles without a bounce).
 */
const KITE_UP = 1.5, KITE_MS = 6500, PULL = 7, KDAMP = 3.2, KDAMP_DOWN = 5.4;
const kitesWanted = sw => (sw.on.size ? Math.min(sw.spec.n || 2, 4, Math.max(1, Math.ceil(sw.on.size / 4))) : 0);
function tie(sw, k, e) { k.e = e; k.u = 0.3 + sw.rng() * 0.4; }
/** Where kite [k] wants to be at [t]: lying on its piece, or up in the wind over it. */
function kiteAim(sw, k, t) {
  const U = sw.g.edgeLength, [ax, ay] = sw.at(k.e, k.u);
  if (t >= k.until) return [ax, ay - sizeOf(sw) * 0.42];
  const w = t / 1000 + k.ph, gust = Math.sin(w * 0.9) * 0.6 + Math.sin(w * 2.3 + 1) * 0.25; // slow swoops
  return [ax + (0.35 + gust * 0.55) * U * k.side, ay - (KITE_UP + 0.25 * Math.sin(w * 1.3)) * U];
}
function newKite(sw, e, t) {
  const k = { e: -1, u: 0.5, x: 0, y: 0, vx: 0, vy: 0, until: -Infinity, ph: sw.rng() * 6.283, side: sw.rng() < 0.5 ? -1 : 1, still: true };
  tie(sw, k, e); [k.x, k.y] = kiteAim(sw, k, t);
  sw.kt.push(k);
  return k;
}
const lift = (k, t) => { k.until = t + KITE_MS; k.still = false; };
const kite = {
  init(sw) { sw.kt = []; sw.nextLift = -Infinity; },
  start(sw, t) { const l = sw.pieces(); while (sw.kt.length < kitesWanted(sw) && l.length) newKite(sw, sw.pick(l), t); sw.nextLift = t + 1500; },
  add(sw, e, t, quiet) {
    const U = sw.g.edgeLength, [mx, my] = sw.mid(e);
    if (sw.kt.length < kitesWanted(sw)) newKite(sw, quiet ? sw.pick(sw.pieces()) : e, t);
    if (!quiet) for (const k of sw.kt) { const [ax, ay] = sw.at(k.e, k.u); if (Math.hypot(ax - mx, ay - my) < NEAR * 1.6 * U) lift(k, t); } // a gust
  },
  remove(sw, e, t) {
    for (const k of sw.kt) {
      if (k.e !== e) continue;
      const n = sw.nearest(k.x, k.y);
      if (n < 0) k.e = -1; else { tie(sw, k, n); k.still = false; if (t < k.until) k.until = Math.max(k.until, t + 2000); }
    }
    sw.kt = sw.kt.filter(k => k.e >= 0);
  },
  step(sw, t, dt) {
    if (sw.lively(t) && t >= sw.nextLift && sw.kt.length) {
      sw.nextLift = t + 5000 + sw.rng() * 4000;
      const down = sw.kt.filter(k => t >= k.until);
      if (down.length) lift(sw.pick(down), t);
    }
    const U = sw.g.edgeLength;
    for (const k of sw.kt) {
      if (k.still) continue;
      const up = t < k.until, damp = up ? KDAMP : KDAMP_DOWN;
      for (let left = dt; left > 1e-6; left -= 1 / 60) { // small steps, so any frame rate agrees
        const h = Math.min(1 / 60, left), [gx, gy] = kiteAim(sw, k, t);
        k.vx += ((gx - k.x) * PULL - k.vx * damp) * h; k.vy += ((gy - k.y) * PULL - k.vy * damp) * h;
        k.x += k.vx * h; k.y += k.vy * h;
      }
      if (!up) { const [gx, gy] = kiteAim(sw, k, t); if (Math.hypot(gx - k.x, gy - k.y) < 0.01 * U && Math.hypot(k.vx, k.vy) < 0.05 * U) { k.x = gx; k.y = gy; k.vx = k.vy = 0; k.still = true; } }
    }
  },
  settle(sw, t) { for (const k of sw.kt) { k.until = -Infinity; [k.x, k.y] = kiteAim(sw, k, t); k.vx = k.vy = 0; k.still = true; } },
  next(sw, t) {
    if (sw.kt.some(k => !k.still)) return FAST;
    return sw.lively(t) && sw.kt.length ? Math.max(1, sw.nextLift - t) : Infinity;
  },
  draw(sw, P) {
    const U = sw.g.edgeLength, s = sizeOf(sw) / U;
    for (const k of sw.kt) {
      const [ax, ay] = sw.at(k.e, k.u), high = ay - k.y > 0.3 * s * U;
      // The string from its piece to the kite's bottom; the kite leans the way the wind is taking it.
      if (high) P.line(ax, ay, k.x, k.y + s * U * 0.3);
      P.paint(sw.spec.g, k.x, k.y, s, high ? Math.max(-0.5, Math.min(0.5, k.vx / U * 0.35 + (k.x - ax) / U * 0.2)) : 0, 1);
    }
  },
};

export const FLY = { roam, rise, fall, kite };
