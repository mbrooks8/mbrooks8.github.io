// Papers that answer your fences (docs/event-packs.md): the four engines, as plain objects that are told where the
// fences are (board.js fenceSegments), stepped by the clock and drawn on the paper's layer (paper-answer.js runs them).
// - settle: things fall and rest on top of the fences, a few piled up; taking a piece away makes them slide and fall
//   off (onto a fence lower down, if one is in the way). 'rain': drops run along a fence and drip off its end.
// - visit: a few creatures come to rest on the fences and scatter when a fence lands close (they speed up and slow
//   down; fliers beat their wings, glide in and tip along their arc).
// - glow: the newest piece glows for a few seconds and the page's lights gather to it, then drift apart; on a living
//   paper shooting stars burst into sparks where they meet a fence.
// - ground: each new piece gets one answer for about two seconds (a ring, a pop of drawings, honey cells); then nothing.
// [live]: a legendary paper, already drawn on every frame (its things keep coming); otherwise the engine only wants
// frames while something moves (busy()). Everything sits on or right beside the fence lines, never as far as a
// number (a bit's top stays within a quarter of a gap from its line), and over the board's open space it is faint.
// Not drawn from the clock alone: this is the live page only (the replay draws the paper without it).

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const c01 = v => clamp(v, 0, 1);
/** A small seeded random source, so a test sees the same page every time. */
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Caps (Michael's plan: at most 40 bits resting on a board, 8 visitors). */
export const MAX_SETTLED = 40, MAX_VISITORS = 8;
/** How long a ground answer lasts, and a glow (s). */
export const GROUND_S = 2, GLOW_S = 4.5;
/** More pieces than this at once (a saved game opening, Clear mistakes, a new board) change things quietly. */
const BULK = 4;

const at = (s, u) => [s[0] + (s[2] - s[0]) * u, s[1] + (s[3] - s[1]) * u];
const segLen = s => Math.hypot(s[2] - s[0], s[3] - s[1]);
/** Where a falling thing at x crosses segment [s] (its height there), or null past its ends or on an upright piece. */
function lineY(s, x) {
  const dx = s[2] - s[0];
  if (Math.abs(dx) < 1) return null;
  const u = (x - s[0]) / dx;
  return u < 0.06 || u > 0.94 ? null : { u, y: s[1] + (s[3] - s[1]) * u };
}
const flat = s => Math.abs(s[3] - s[1]) < 0.6 * Math.abs(s[2] - s[0]);

/** The parts every engine shares: the fences now, what came and went, the page size. */
function base(spec, live, seed) {
  return { spec, live, rnd: rng(seed), segs: new Map(), len: 40, v: -1, game: null, on: false, w: 400, h: 800, last: 0 };
}
/** Tells engine [E] where the fences are now: [fs] from fenceSegments() (null: no board on screen), at [t] s. */
function update(E, fs, t, w, h) {
  E.w = w; E.h = h;
  if (!fs) { if (E.on) { E.on = false; E.segs = new Map(); E.v = -1; E.game = null; E.reset(true); } return; }
  if (fs.v === E.v && fs.game === E.game) return;
  const next = new Map(fs.segs.map(s => [s[4], s])), prev = E.segs, fresh = !E.on || fs.game !== E.game;
  const added = [...next.keys()].filter(e => !prev.has(e)), removed = [...prev.keys()].filter(e => !next.has(e));
  E.segs = next; E.len = fs.len; E.v = fs.v; E.game = fs.game; E.on = true;
  if (fresh || added.length > BULK || removed.length > BULK) { E.reset(fresh, prev); return; }
  for (const e of removed) E.remove(e, prev.get(e), t);
  for (const e of added) E.add(e, next.get(e), t);
}
/** The shared outside of an engine. */
function wrap(E) {
  return {
    E,
    update: (fs, t, w = E.w, h = E.h) => update(E, fs, t, w, h),
    step(t) { const dt = E.last ? clamp(t - E.last, 0, 0.05) : 0; E.last = t; if (E.on) E.step(t, dt); },
    draw(ctx, t, look, quiet = () => 1) { if (E.on) E.draw(ctx, t, look, quiet); },
    busy: t => !!(E.on && E.busy(t)),
    still(fs, w, h) { E.w = w; E.h = h; E.reset(true); E.on = !!fs; E.segs = fs ? new Map(fs.segs.map(s => [s[4], s])) : new Map(); E.len = fs ? fs.len : 40; E.v = fs ? fs.v : -1; E.game = fs && fs.game; if (fs) E.still(); },
  };
}
/** Draws picture [img] [size] across at (x, y), turned [rot], at strength [a]; [flip] mirrors it. */
function put(ctx, img, x, y, size, a, rot = 0, flip = 1, sy = 1) {
  if (!img || a < 0.01) return;
  ctx.globalAlpha = a;
  const k = ctx._k || 1;
  ctx.setTransform(k * flip, 0, 0, k * sy, x * k, y * k);
  if (rot) ctx.rotate(rot * flip);
  ctx.drawImage(img, -size / 2, -size / 2, size, size);
  ctx.setTransform(k, 0, 0, k, 0, 0);
}

// ---- settle ----

function settle(spec, live, seed) {
  const E = base(spec, live, seed), rain = spec.style === 'rain', G = Math.max(1, spec.glyphs.length);
  E.fall = []; E.rest = []; E.runs = []; E.spawnAt = 0;
  const r = () => clamp(0.1 * E.len, 3, 8);
  const levels = () => Math.max(1, Math.floor((0.22 * E.len - 0.7 * r()) / (1.1 * r())) + 1);
  const catches = s => (rain ? Math.abs(s[2] - s[0]) > 0.25 * segLen(s) : flat(s));
  const drop = (x, y, o = {}) => E.fall.push({ x, y, vx: (E.rnd() - 0.5) * 10, vy: 42 + 26 * E.rnd(), g: Math.floor(E.rnd() * G), rot: (E.rnd() - 0.5) * 1.2, ph: TAU * E.rnd(), age: 0, ...o });
  /** A few fall onto a new piece from just above it. */
  const aim = (s, n) => { for (let i = 0; i < n; i++) { const [x, y] = at(s, 0.2 + 0.6 * E.rnd()); drop(x, y - 50 - 70 * E.rnd(), { vy: 70 + 20 * E.rnd(), aim: 1, fade: 1, life: 3 }); } };
  E.reset = (fresh, prev) => { E.rest = fresh ? [] : E.rest.filter(b => E.segs.has(b.e)); E.runs = fresh ? [] : E.runs.filter(b => E.segs.has(b.e)); if (fresh) E.fall = []; void prev; };
  E.add = (e, s) => { if (catches(s)) aim(s, live ? 2 : 3); };
  E.remove = (e, s) => {
    const dir = Math.sign(s[2] - s[0]) || 1;
    for (const b of E.rest.filter(q => q.e === e)) { const [x, y] = at(s, b.u); drop(x, y - 0.7 * r() - b.lvl * 1.1 * r(), { g: b.g, rot: b.rot, vx: dir * (E.rnd() < 0.5 ? -1 : 1) * (12 + 18 * E.rnd()), vy: 8, free: 0.3, life: 1.8 }); }
    for (const b of E.runs.filter(q => q.e === e)) { const [x, y] = at(s, b.u); drop(x, y, { g: b.g, vy: 30, free: 9, life: 1 }); }
    E.rest = E.rest.filter(q => q.e !== e); E.runs = E.runs.filter(q => q.e !== e);
  };
  E.land = (f, s, hit) => {
    if (rain) { if (E.runs.length < 16) { const lo = Math.abs(s[3] - s[1]) < 2 ? (E.rnd() < 0.5 ? -1 : 1) : s[3] > s[1] ? 1 : -1; E.runs.push({ e: s[4], u: hit.u, dir: lo, sp: 26 + 20 * E.rnd(), g: f.g }); } return true; }
    if (E.rest.length >= MAX_SETTLED) return false;
    const L = segLen(s), near = E.rest.filter(b => b.e === s[4] && Math.abs(b.u - hit.u) * L < 1.6 * r());
    if (near.length >= levels() || E.rest.filter(b => b.e === s[4]).length >= Math.min(10, Math.floor(L * 0.8 / (1.8 * r())) * levels())) return false;
    E.rest.push({ e: s[4], u: hit.u, lvl: near.length, g: f.g, rot: f.rot });
    return true;
  };
  E.step = (t, dt) => {
    if (live && t > E.spawnAt && E.fall.length < 26) { // a living paper keeps them coming: most over a fence, some anywhere
      E.spawnAt = t + 0.35 + 0.3 * E.rnd();
      const list = [...E.segs.values()].filter(catches), s = list.length && E.rnd() < 0.6 ? list[Math.floor(E.rnd() * list.length)] : null;
      drop(s ? at(s, 0.1 + 0.8 * E.rnd())[0] : E.rnd() * E.w, -12);
    }
    for (let i = E.fall.length - 1; i >= 0; i--) {
      const f = E.fall[i], y0 = f.y, rr = r();
      f.age += dt; f.x += (f.vx + Math.sin(t * 1.3 + f.ph) * 8) * dt; f.y += f.vy * dt;
      if (f.free != null) { f.free -= dt; f.vy = Math.min(90, f.vy + 140 * dt); } // knocked off: it tips and falls
      if (f.life != null) { f.life -= dt; if (f.life <= 0) { E.fall.splice(i, 1); continue; } }
      let landed = false;
      if (!(f.free > 0)) for (const s of E.segs.values()) {
        if (!catches(s)) continue;
        const hit = lineY(s, f.x);
        if (hit && y0 <= hit.y - 0.7 * rr && f.y >= hit.y - 0.7 * rr && E.land(f, s, hit)) { landed = true; break; }
      }
      if (landed || f.y > E.h + 20) E.fall.splice(i, 1);
    }
    for (let i = E.runs.length - 1; i >= 0; i--) { // a drop runs down its fence and drips off the end
      const b = E.runs[i], s = E.segs.get(b.e);
      b.u += b.dir * b.sp * dt / Math.max(8, segLen(s));
      if (b.u > 1 || b.u < 0) { const [x, y] = at(s, b.u > 1 ? 1 : 0); drop(x, y + 2, { g: b.g, vx: 0, vy: 20, free: 9, life: 1.1 }); E.runs.splice(i, 1); }
    }
  };
  E.busy = () => live || E.fall.length > 0 || E.runs.length > 0;
  E.draw = (ctx, t, look, quiet) => {
    const rr = r(), size = 2.7 * rr;
    for (const f of E.fall) {
      // Falling over the board it is faint; just above the fence it is about to land on, it shows.
      const near = f.aim ? c01(1 - f.age * f.vy / 120 + 0.6) : 0, a = Math.max(quiet(f.x, f.y, rr), 0.9 * near) * (f.fade ? c01(f.age / 0.25) : 1) * (f.life != null ? c01(f.life) : 1);
      put(ctx, look.img(f.g), f.x, f.y, size, 0.9 * a, f.rot + 0.3 * Math.sin(t + f.ph));
    }
    for (const b of E.rest) { const s = E.segs.get(b.e); if (!s) continue; const [x, y] = at(s, b.u); put(ctx, look.img(b.g), x, y - 0.7 * rr - b.lvl * 1.1 * rr, size, 0.92, b.rot); }
    for (const b of E.runs) { const s = E.segs.get(b.e); if (!s) continue; const [x, y] = at(s, b.u); put(ctx, look.img(b.g), x, y - 0.4 * rr, size, 0.92); }
  };
  E.still = () => { // a few resting on the first flat fences (rain: a drop at each one's end)
    const list = [...E.segs.values()].filter(catches).slice(0, 12);
    list.forEach((s, i) => { if (rain) E.runs.push({ e: s[4], u: 0.92, dir: 1, sp: 0, g: i % G }); else for (const u of [0.3, 0.55, 0.78]) if (E.rest.length < MAX_SETTLED) E.rest.push({ e: s[4], u, lvl: 0, g: (i + Math.round(u * 4)) % G, rot: 0 }); });
  };
  return wrap(E);
}

// ---- visit ----

function visit(spec, live, seed) {
  const E = base(spec, live, seed), fly = spec.style === 'fly', G = Math.max(1, spec.glyphs.length);
  const n = Math.min(MAX_VISITORS, live ? 5 : 3);
  E.cr = Array.from({ length: n }, (_, i) => ({ mode: 'out', x: 0, y: 0, g: i % G, e: -1, u: 0.5, wait: 0, sp: 0, from: null, face: 1, ph: TAU * E.rnd() }));
  const size = () => clamp(0.5 * E.len, 12, 26);
  const spot = c => { const s = E.segs.get(c.e); return s ? at(s, c.u) : null; };
  const edgeOf = (x, y) => { const d = [x, E.w - x, y, E.h - y], k = d.indexOf(Math.min(...d)); return k === 0 ? [-30, y] : k === 1 ? [E.w + 30, y] : k === 2 ? [x, -30] : [x, E.h + 30]; };
  /** Off to a fence (away from [far] when given), or off the page if there is none to go to. */
  const go = (c, far, sp) => {
    const taken = new Set(E.cr.filter(o => o !== c && o.mode !== 'out').map(o => o.e));
    let list = [...E.segs.values()].filter(s => !taken.has(s[4]) && segLen(s) > 10);
    if (far) list = list.filter(s => Math.hypot((s[0] + s[2]) / 2 - far[0], (s[1] + s[3]) / 2 - far[1]) > Math.max(110, 2.6 * E.len));
    if (c.mode === 'out' && !list.length) return;
    if (c.mode === 'out') { const s = list[Math.floor(E.rnd() * list.length)]; [c.x, c.y] = edgeOf(...at(s, 0.5)); }
    c.from = [c.x, c.y]; c.sp = sp || (fly ? 90 : 50); c.k = 0;
    if (list.length) { const s = list[Math.floor(E.rnd() * list.length)]; c.e = s[4]; c.u = E.rnd() < 0.5 ? 0.2 : 0.8; c.mode = 'walk'; c.off = null; }
    else { c.e = -1; c.off = edgeOf(c.x, c.y); c.mode = 'walk'; }
  };
  E.reset = fresh => { for (const c of E.cr) if (fresh || !E.segs.has(c.e)) { if (fresh) c.mode = 'out'; else if (c.mode !== 'out') go(c); } };
  E.add = (e, s, t) => {
    const [mx, my] = at(s, 0.5), R = Math.max(70, 1.8 * E.len);
    for (const c of E.cr) if (c.mode !== 'out' && Math.hypot(c.x - mx, c.y - my) < R) go(c, [mx, my], fly ? 200 : 150);
    for (const c of E.cr) if (c.mode === 'out' && (live || E.rnd() < 0.7)) { go(c); c.wait = t; }
  };
  E.remove = e => { for (const c of E.cr) if (c.e === e && c.mode !== 'out') go(c, null, fly ? 120 : 80); };
  E.step = (t, dt) => {
    for (const c of E.cr) {
      if (c.mode === 'out') { if (live && E.segs.size && t > c.wait) { go(c); c.wait = t + 2 + 4 * E.rnd(); } continue; }
      if (c.mode === 'rest') { if (live && t > c.wait) go(c); else { const p = spot(c); if (p) [c.x, c.y] = p; else go(c); } continue; }
      const p = c.off || spot(c);
      if (!p) { go(c); continue; }
      // It speeds up as it sets off and slows down to land (or to stop), instead of going at one speed and stopping dead.
      const all = Math.hypot(p[0] - c.from[0], p[1] - c.from[1]);
      if (Math.abs(p[0] - c.from[0]) > 1) c.face = p[0] < c.from[0] ? -1 : 1;
      c.k = Math.min(1, c.k + c.sp * dt / Math.max(8, all));
      const q = c.k * c.k * (3 - 2 * c.k);
      c.x = c.from[0] + (p[0] - c.from[0]) * q; c.y = c.from[1] + (p[1] - c.from[1]) * q;
      if (c.k >= 1) { if (c.off) { c.mode = 'out'; c.off = null; c.wait = t + 3; } else { c.mode = 'rest'; c.wait = t + 4 + 5 * E.rnd(); } }
    }
  };
  E.busy = () => live || E.cr.some(c => c.mode === 'walk');
  E.draw = (ctx, t, look, quiet) => {
    const S = size();
    for (const c of E.cr) {
      if (c.mode === 'out') continue;
      const p = c.off || spot(c) || [c.x, c.y], left = Math.hypot(p[0] - c.x, p[1] - c.y), all = c.from ? Math.hypot(p[0] - c.from[0], p[1] - c.from[1]) || 1 : 1;
      const prog = c.mode === 'rest' ? 1 : c01(c.k), flying = fly && c.mode === 'walk', lift = flying ? Math.sin(Math.PI * prog) * Math.min(50, all * 0.3) : 0;
      const bob = c.mode === 'walk' ? (fly ? 0 : Math.abs(Math.sin(t * 9 + c.ph)) * 2) : live ? Math.sin(t * 2 + c.ph) * 0.8 : 0;
      // A flier beats its wings climbing away, glides in the last stretch, and tips its nose up, then down, along its arc.
      const x = c.x, y = c.y - lift - bob - 0.15 * S, flap = flying ? (prog < 0.75 ? 0.55 + 0.45 * Math.abs(Math.cos(t * 12 + c.ph)) : 0.85) : 1;
      const tilt = flying && all > 20 ? -Math.cos(Math.PI * prog) * 0.3 * c.face : 0;
      // Resting on its fence it shows; walking over the open board it is faint.
      const a = Math.max(quiet(x, y, S / 2), 0.95 * c01(1 - (left - 6) / 24) * (lift > 8 ? 0 : 1));
      put(ctx, look.img(c.g), x, y, S, a, tilt, c.face, flap);
    }
  };
  E.still = () => { const list = [...E.segs.values()].filter(s => segLen(s) > 10); E.cr.forEach((c, i) => { const s = list[Math.floor(i * list.length / E.cr.length)]; if (!s) return; c.e = s[4]; c.u = 0.2 + 0.6 * (i % 2); c.mode = 'rest'; [c.x, c.y] = at(s, c.u); }); };
  return wrap(E);
}

// ---- glow ----

function glow(spec, live, seed) {
  const E = base(spec, live, seed), shoot = spec.style === 'shoot', G = spec.glyphs.length;
  E.lit = null; E.ff = []; E.star = null; E.sparks = []; E.starAt = 3;
  const wander = () => ({ x: E.rnd() * E.w, y: E.rnd() * E.h, vx: 0, vy: 0, ph: TAU * E.rnd(), g: G ? Math.floor(E.rnd() * G) : -1, born: -9, i: E.ff.length });
  E.reset = fresh => { if (fresh) { E.lit = null; E.sparks = []; E.star = null; if (!live) E.ff = []; } else if (E.lit && !E.segs.has(E.lit.e)) E.lit = null; };
  E.add = (e, s, t) => {
    E.lit = { e, t0: t };
    if (live) return;
    // A plainer paper's lights come in from round the new piece just for the glow, and go again.
    const [mx, my] = at(s, 0.5);
    E.ff = Array.from({ length: 6 }, (_, i) => { const a = TAU * E.rnd(), d = 80 + 80 * E.rnd(); return { x: mx + Math.cos(a) * d, y: my + Math.sin(a) * d, vx: 0, vy: 0, ph: TAU * E.rnd(), g: G ? i % G : -1, born: t, i }; });
  };
  E.remove = e => { if (E.lit && E.lit.e === e) E.lit = null; };
  const glowing = t => E.lit && t - E.lit.t0 < GLOW_S;
  E.step = (t, dt) => {
    if (live) while (E.ff.length < 10) E.ff.push(wander());
    const s = E.lit && E.segs.get(E.lit.e), pull = s && t - E.lit.t0 < GLOW_S - 1.2;
    for (const f of E.ff) {
      if (pull) { // each to its own place along the piece, just off the line
        const [px, py] = at(s, 0.12 + 0.76 * ((f.i % 6) + 0.5) / 6), L = segLen(s) || 1, side = f.i % 2 ? 1 : -1;
        const tx = px - (s[3] - s[1]) / L * side * 0.12 * E.len, ty = py + (s[2] - s[0]) / L * side * 0.12 * E.len;
        f.vx += (tx - f.x) * 3 * dt; f.vy += (ty - f.y) * 3 * dt; f.vx *= 1 - 2.4 * dt; f.vy *= 1 - 2.4 * dt;
      } else if (!live && E.lit) { const [mx, my] = s ? at(s, 0.5) : [f.x, f.y]; const d = Math.hypot(f.x - mx, f.y - my) || 1; f.vx += (f.x - mx) / d * 30 * dt; f.vy += (f.y - my) / d * 30 * dt; }
      f.vx += Math.sin(t * 1.3 + f.ph) * 14 * dt; f.vy += Math.cos(t * 1.1 + f.ph * 2) * 14 * dt;
      f.vx *= 1 - 0.8 * dt; f.vy *= 1 - 0.8 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (live) { f.x = (f.x + E.w) % E.w; f.y = clamp(f.y, 4, E.h - 4); }
    }
    if (!live && E.lit && !glowing(t)) { E.lit = null; E.ff = []; }
    if (live && shoot) { // a shooting star now and then: sparks where it meets a fence
      if (!E.star && t > E.starAt) E.star = { x: E.rnd() * E.w * 0.8, y: E.rnd() * E.h * 0.45, t0: t };
      if (E.star) {
        const st = E.star, x0 = st.x, y0 = st.y; st.x += 380 * dt; st.y += 210 * dt;
        let hit = null;
        for (const q of E.segs.values()) { const h = cross([x0, y0, st.x, st.y], q); if (h) { hit = h; break; } }
        if (hit || t - st.t0 > 1.2) {
          if (hit) for (let i = 0; i < 10; i++) { const a = TAU * i / 10 + E.rnd() * 0.5, v = 40 + 50 * E.rnd(); E.sparks.push({ x: hit[0], y: hit[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: t }); }
          E.star = null; E.starAt = t + 3.5 + 3 * E.rnd();
        }
      }
    }
    E.sparks = E.sparks.filter(p => t - p.t0 < 0.9);
    for (const p of E.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; }
  };
  E.busy = t => live || !!E.lit || E.ff.length > 0 || E.sparks.length > 0 || glowing(t);
  E.draw = (ctx, t, look, quiet) => {
    const s = E.lit && E.segs.get(E.lit.e), k = s ? c01((t - E.lit.t0) / 0.3) * c01((GLOW_S - (t - E.lit.t0)) / 1.5) : 0;
    if (k > 0) { // the piece itself glows like a lantern
      const pulse = 0.85 + 0.15 * Math.sin(t * 3);
      for (const u of [0.2, 0.5, 0.8]) { const [x, y] = at(s, u); put(ctx, look.light, x, y, Math.max(18, 0.45 * E.len), 0.28 * k * pulse); } // half the size, dimmer
    }
    const S = clamp(0.32 * E.len, 9, 16);
    for (const f of E.ff) {
      const fade = live ? 1 : c01((t - f.born) / 0.5) * c01((f.born + GLOW_S - t) / 1);
      const near = s ? c01(1 - (Math.hypot(f.x - (s[0] + s[2]) / 2, f.y - (s[1] + s[3]) / 2) - 0.6 * E.len) / 30) : 0;
      const tw = 0.6 + 0.4 * Math.sin(t * 3 + f.ph), a = Math.max(quiet(f.x, f.y, 4), 0.95 * near * k) * fade;
      put(ctx, look.light, f.x, f.y, 22, 0.6 * a * tw);
      if (f.g >= 0) put(ctx, look.img(f.g), f.x, f.y, S, a, 0.3 * Math.sin(t + f.ph)); else put(ctx, look.dot, f.x, f.y, 5, a * (0.5 + 0.5 * tw));
    }
    if (E.star) { const st = E.star; for (let i = 0; i < 6; i++) put(ctx, look.dot, st.x - i * 9, st.y - i * 5, 5 - 0.6 * i, quiet(st.x, st.y, 10) * (1 - i / 6)); }
    for (const p of E.sparks) put(ctx, G ? look.img(0) : look.dot, p.x, p.y, G ? 9 : 4, 0.95 * c01(1 - (t - p.t0) / 0.9));
  };
  E.still = () => { const list = [...E.segs.values()].slice(0, 5); E.ff = list.map((s, i) => { const [x, y] = at(s, 0.5); return { x, y, vx: 0, vy: 0, ph: i, g: G ? i % G : -1, born: -9, i }; }); };
  return wrap(E);
}
/** Where path [p] crosses fence [q] (both [ax, ay, bx, by]), or null. */
export function cross(p, q) {
  const r0 = p[2] - p[0], r1 = p[3] - p[1], s0 = q[2] - q[0], s1 = q[3] - q[1], d = r0 * s1 - r1 * s0;
  if (Math.abs(d) < 1e-9) return null;
  const u = ((q[0] - p[0]) * s1 - (q[1] - p[1]) * s0) / d, v = ((q[0] - p[0]) * r1 - (q[1] - p[1]) * r0) / d;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [p[0] + r0 * u, p[1] + r1 * u] : null;
}

// ---- ground ----

function ground(spec, live, seed) {
  const E = base(spec, live, seed), style = spec.style || 'pop', G = Math.max(1, spec.glyphs.length);
  E.ans = [];
  E.reset = fresh => { if (fresh) E.ans = []; };
  E.add = (e, s, t) => { E.ans.push({ e, s: s.slice(), t0: t, g: Math.floor(E.rnd() * G) }); if (E.ans.length > 6) E.ans.shift(); };
  E.remove = () => {};
  E.step = t => { E.ans = E.ans.filter(a => t - a.t0 < GROUND_S); };
  E.busy = t => E.ans.some(a => t - a.t0 < GROUND_S);
  E.draw = (ctx, t, look) => {
    for (const a of E.ans) {
      const s = E.segs.get(a.e) || a.s, k = c01((t - a.t0) / GROUND_S), end = c01((1 - k) / 0.3), [mx, my] = at(s, 0.5), L = E.len;
      if (style === 'ring') { // rings spread in the puddle
        ctx.strokeStyle = look.ink; ctx.lineWidth = 1.4;
        for (const [lag, m] of [[0, 1], [0.18, 0.7]]) { const q = k - lag; if (q <= 0) continue; ctx.globalAlpha = 0.5 * (1 - q) * m; ctx.beginPath(); ctx.ellipse(mx, my, 0.1 * L + 1.3 * L * q, (0.1 * L + 1.3 * L * q) * 0.55, 0, 0, TAU); ctx.stroke(); }
        put(ctx, look.img(a.g), mx, my - 0.15 * L * Math.sin(Math.PI * c01(k * 2)), clamp(0.4 * L, 10, 20), 0.9 * end);
      } else if (style === 'cells') { // honey fills the cells beside the piece
        const Lp = segLen(s) || 1, nx = -(s[3] - s[1]) / Lp, ny = (s[2] - s[0]) / Lp, R = clamp(0.11 * L, 3.5, 8);
        [0.25, 0.75].forEach((u, i) => [-1, 1].forEach((side, j) => {
          const [px, py] = at(s, u), x = px + nx * side * 0.2 * L, y = py + ny * side * 0.2 * L, f = c01((k - 0.08 * (i * 2 + j)) * 3);
          ctx.beginPath(); for (let h = 0; h < 6; h++) ctx.lineTo(x + R * Math.cos(h * TAU / 6), y + R * Math.sin(h * TAU / 6)); ctx.closePath();
          ctx.globalAlpha = 0.75 * f * end; ctx.fillStyle = look.honey; ctx.fill(); ctx.strokeStyle = look.ink; ctx.lineWidth = 1; ctx.stroke();
        }));
        put(ctx, look.img(a.g), mx, my, clamp(0.36 * L, 9, 18), 0.95 * end, 0.2 * Math.sin(t * 8));
      } else { // a drawing pops up at each end of the piece and fades
        for (const [i, u] of [[0, 0.25], [1, 0.75]]) {
          const [x, y] = at(s, u), q = c01((k - 0.06 * i) * 5), pop = q < 1 ? Math.sin(q * Math.PI * 0.75) / Math.sin(Math.PI * 0.75) : 1;
          put(ctx, look.img((a.g + i) % G), x, y - 0.06 * L * pop, clamp(0.4 * L, 10, 20) * pop, 0.95 * end, (i ? 0.25 : -0.25) * (1 - q));
        }
      }
    }
    ctx.globalAlpha = 1;
  };
  E.still = () => {};
  return wrap(E);
}

const ENGINES = { settle, visit, glow, ground };
/** An engine for paper spec [spec] (event-paper-engines.js paperEngine), or null. */
export function makeAnswer(spec, { live = false, seed = 7 } = {}) {
  const f = spec && ENGINES[spec.engine];
  return f ? f(spec, live, seed) : null;
}
