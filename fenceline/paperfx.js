// Legendary papers come alive: glowing fireflies blinking in and out, koi swimming by, petals on the breeze, snow
// falling, sky lanterns rising, candles burning along the bottom of the page. All drawn in code in the colored-pencil look, on one canvas behind everything, so the
// board's own drawing never waits on it. Everything is worked out from the clock alone (no state from frame to frame),
// so the replay and its video can draw any moment the same way.
// Readability: over the board the creatures fade right down, so fences and numbers stay easy to read.
// Smooth: a new picture on every frame of the screen, up to 60 a second (a 120 Hz screen shows each one twice), the
// same on a low battery (Michael 2026-12-01: 30, and 15 on a low battery, looked choppy). Only a phone too slow to draw
// it that often (a picture costing over SLOW_MS) gets one every other frame, about 30 a second, evenly spaced, so the
// board never waits on the paper. Nothing while the app is hidden, and a still picture for players who ask for less motion.
import { EV_LIVE } from './event-packs.js';
import { drawGlyph } from './event-canvas.js';
import { answerFor, paintAnswer, answerStale, showPaperAnswer } from './paper-answer.js';
import { pileFx } from './pile-draw.js';
import { watchDown } from './tilt.js';
import { winIsBusy } from './win-pace.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;
const mod = (v, m) => ((v % m) + m) % m;
/** A number from 0 to 1 that only depends on (a, b): where a firefly lands on its [b]th blink, and so on. */
export function hash(a, b) {
  let h = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA77);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 12), 0x297A2D39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// ---- little pictures, made once per look and reused every frame ----

const sprites = {};
function canvasOf(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
/** A [size] x [size] CSS-pixel picture drawn twice as sharp (enough for any phone once it is on screen). */
function sprite(key, size, draw) {
  if (sprites[key]) return sprites[key];
  const c = canvasOf(size * 2, size * 2), ctx = c.getContext('2d');
  ctx.scale(2, 2); ctx.translate(size / 2, size / 2);
  draw(ctx, size);
  return (sprites[key] = c);
}
/** A soft round light: [color] in the middle fading to nothing at the edge. */
const glow = (key, size, color, core = 0.18) => sprite(key, size, ctx => {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size / 2);
  g.addColorStop(0, color); g.addColorStop(core, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, TAU); ctx.fill();
});
/**
 * Stamps a glow [size] CSS pixels across at (x, y), pixel for pixel: the picture is made once at the very size it is
 * shown (sizes go in steps of STEP screen pixels, so a handful of pictures cover them all) and put down without being
 * stretched, which costs a slow phone much less than stretching one big picture every time (2026-12-02: Fireflies and
 * Lanterns took over SLOW_MS a picture on slow phones).
 */
const STEP = 16;
function stamp(ctx, key, size, color, core, x, y) {
  const k = ctx._k || 1, px = Math.max(STEP, Math.round(size * k / STEP) * STEP);
  const img = sprites[key + px] || (sprites[key + px] = (() => {
    const c = canvasOf(px, px), g2 = c.getContext('2d'), g = g2.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
    g.addColorStop(0, color); g.addColorStop(core, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g2.fillStyle = g; g2.fillRect(0, 0, px, px);
    return c;
  })());
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(img, Math.round(x * k - px / 2), Math.round(y * k - px / 2)); ctx.setTransform(k, 0, 0, k, 0, 0);
}
/** Colored pencil: the path stroked once, then again a hair over and lighter. */
function pencil(ctx, path, color, width = 1.2, a = 0.85) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha *= a; ctx.stroke(path);
  ctx.translate(0.45, 0.35); ctx.globalAlpha *= 0.45; ctx.stroke(path); ctx.restore();
}

// ---- each legendary paper: [make] scatters its creatures over w x h, [draw] draws them at time t (seconds) ----

/** Colours per paper, day and night. */
const LOOK = {
  fireflies: { day: { halo: 'rgba(255,200,40,.8)', core: 'rgba(255,248,190,1)', body: '#6E6420' },
    night: { halo: 'rgba(222,240,110,.7)', core: 'rgba(255,255,215,1)', body: '#3E4418' } },
  koi: { day: { ink: '#7A4A30', fish: ['#E8804A', '#F2A65A', '#E06850'], spot: '#FFF6EA', shadow: 'rgba(40,80,90,.13)', ring: '#4E8C96', pad: '#7FAF6A' },
    night: { ink: '#2A1A12', fish: ['#F09A6A', '#F6BC7A', '#EE8A72'], spot: '#FFF2E2', shadow: 'rgba(0,0,0,.25)', ring: '#9CCAD0', pad: '#5E8E52' } },
  petals: { day: { fill: '#F6B8C8', edge: '#C86E88', vein: '#E592AA' }, night: { fill: '#E9A3B8', edge: '#FFD2DE', vein: '#C77A92' } },
  snowfall: { day: { fill: '#FFFFFF', edge: '#6F8FBA', dot: 'rgba(126,156,194,.75)', halo: '' },
    night: { fill: '#FFFFFF', edge: '#DDE7F6', dot: 'rgba(240,246,255,.95)', halo: 'rgba(220,232,255,.35)' } },
  candles: { day: { halo: 'rgba(255,170,60,.6)', wax: '#FBF1DC', ink: '#9A6A3A', flame: '#F5A03A', core: '#FFE9A8' },
    night: { halo: 'rgba(255,180,90,.7)', wax: '#8A6A48', ink: '#3A2614', flame: '#FFB85A', core: '#FFF3C8' } },
  space: { star: '#EDEFFF', planet: ['#C98A6A', '#7FA6D8'], ring: '#E8D9A8', ink: '#0C0E20', ship: '#E6E8F4', fin: '#D9605A', flame: '#FFB85A' },
  lanterns: { day: { halo: 'rgba(255,160,60,.7)', paper: '#F2A04E', light: '#FFE3A0', ink: '#8A4A24' },
    night: { halo: 'rgba(255,170,90,.75)', paper: '#F5A55A', light: '#FFF0C0', ink: '#5A2E14' } },
};

const count = (w, h, per, lo, hi) => clamp(Math.round((w * h) / per), lo, hi);

const fireflies = {
  make(w, h) {
    return Array.from({ length: count(w, h, 14000, 16, 48) }, (_, i) => ({
      id: i * 7 + 1, P: 5 + 5 * hash(i, 1), off: hash(i, 2), ax: 12 + 22 * hash(i, 3), ay: 8 + 16 * hash(i, 4),
      w1: 0.5 + 0.7 * hash(i, 5), w2: 0.4 + 0.6 * hash(i, 6), ph: TAU * hash(i, 7), big: 0.7 + 0.7 * hash(i, 8),
    }));
  },
  draw(ctx, list, w, h, t, night, quiet) {
    const L = LOOK.fireflies[night ? 'night' : 'day'], k = night ? 'n' : 'd';
    const core = glow('ffc' + k, 14, L.core, 0.4);
    for (const f of list) {
      const c = t / f.P + f.off, n = Math.floor(c), u = c - n;
      // Each blink: fade in, glow with a little flicker, fade out, then a dark rest before it lights somewhere new.
      const lit = smooth(0, 0.2, u) * (1 - smooth(0.6, 0.85, u));
      if (lit < 0.01) continue;
      const x = hash(f.id, n) * w + f.ax * Math.sin(f.w1 * t + f.ph);
      const y = hash(f.id + 3, n) * h + f.ay * Math.sin(f.w2 * t + f.ph * 1.3) - 24 * u;
      const s = f.big * (0.85 + 0.15 * lit);
      const q = quiet(x, y, 34 * s), a = lit * (0.82 + 0.18 * Math.sin(t * 11 + f.ph));
      // The halo keeps one size for each firefly (its light fades, its size doesn't), so it can be stamped.
      ctx.globalAlpha = a * q; stamp(ctx, 'ffh' + k, 88 * f.big, L.halo, 0.06, x, y);
      const b = a * solid(quiet(x, y, 7 * s));
      if (b < 0.01) continue;
      ctx.globalAlpha = b * 0.9; ctx.fillStyle = L.body; ctx.beginPath(); ctx.ellipse(x - 1.5, y - 2, 1.6, 2.6, -0.5, 0, TAU); ctx.fill();
      ctx.globalAlpha = b; ctx.drawImage(core, x - 7 * s, y - 7 * s, 14 * s, 14 * s);
    }
  },
};

/** One koi pointing right, [L] long, tail swung by [wag] (radians). */
function koiPath(L, wag) {
  const p = new Path2D(), r = L * 0.18;
  p.moveTo(L * 0.5, 0);
  p.bezierCurveTo(L * 0.45, -r * 1.1, L * 0.05, -r * 1.25, -L * 0.3, -r * 0.35);
  const tx = -L * 0.3 - Math.cos(wag) * L * 0.22, ty = Math.sin(wag) * L * 0.22;
  p.quadraticCurveTo(tx - L * 0.02, ty - r * 1.3, tx - L * 0.05, ty - r * 1.1);
  p.quadraticCurveTo(tx + L * 0.06, ty, tx - L * 0.05, ty + r * 1.1);
  p.quadraticCurveTo(tx - L * 0.02, ty + r * 1.3, -L * 0.3, r * 0.35);
  p.bezierCurveTo(L * 0.05, r * 1.25, L * 0.45, r * 1.1, L * 0.5, 0);
  return p;
}
const koi = {
  make(w, h) {
    const fish = Array.from({ length: count(w, h, 60000, 4, 9) }, (_, i) => ({
      id: i * 11 + 5, P: 18 + 12 * hash(i, 1), off: hash(i, 2), L: 56 + 30 * hash(i, 3), ph: TAU * hash(i, 4), c: i % 3,
    }));
    const rings = Array.from({ length: count(w, h, 120000, 2, 5) }, (_, i) => ({ id: i * 13 + 9, P: 4 + 3 * hash(i, 9), off: hash(i, 10) }));
    const pads = Array.from({ length: count(w, h, 160000, 2, 4) }, (_, i) => ({
      x: hash(i, 20), y: hash(i, 21), r: 13 + 9 * hash(i, 22), turn: TAU * hash(i, 23), spin: (hash(i, 24) - 0.5) * 0.06,
    }));
    return { fish, rings, pads };
  },
  draw(ctx, { fish, rings, pads }, w, h, t, night, quiet) {
    const L = LOOK.koi[night ? 'night' : 'day'];
    for (const p of pads) {
      const x = p.x * w + 10 * Math.sin(t * 0.05 + p.turn), y = p.y * h + 8 * Math.cos(t * 0.04 + p.turn);
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.turn + p.spin * t); ctx.globalAlpha = 0.55 * quiet(x, y, p.r);
      const pad = new Path2D(); pad.moveTo(0, 0); pad.arc(0, 0, p.r, 0.35, TAU - 0.05); pad.closePath();
      ctx.fillStyle = L.pad; ctx.globalAlpha *= 0.55; ctx.fill(pad); ctx.globalAlpha /= 0.55; pencil(ctx, pad, L.pad, 1.1, 0.9);
      ctx.restore();
    }
    for (const r of rings) {
      const c = t / r.P + r.off, n = Math.floor(c), u = c - n;
      const x = hash(r.id, n) * w, y = hash(r.id + 1, n) * h, q = quiet(x, y, 38);
      ctx.strokeStyle = L.ring; ctx.lineWidth = 1.1;
      for (const lag of [0, 0.22]) {
        const v = u - lag; if (v <= 0) continue;
        ctx.globalAlpha = 0.5 * (1 - v) * q; ctx.beginPath(); ctx.ellipse(x, y, 4 + 34 * v, (4 + 34 * v) * 0.55, 0, 0, TAU); ctx.stroke();
      }
    }
    for (const f of fish) {
      // Each trip: a gentle S across the pond on a new lane, then back the other way.
      const c = t / f.P + f.off, n = Math.floor(c), u = c - n;
      const dir = hash(f.id, n) < 0.5 ? 1 : -1, lane = (0.08 + 0.84 * hash(f.id + 1, n)) * h;
      const amp = 24 + 50 * hash(f.id + 2, n), waves = 0.8 + 1.4 * hash(f.id + 3, n), span = w + 2 * f.L + 40;
      const x = dir > 0 ? lerp(-f.L - 20, w + f.L + 20, u) : lerp(w + f.L + 20, -f.L - 20, u);
      const y = lane + amp * Math.sin(TAU * waves * u + f.ph);
      const ang = Math.atan2(amp * TAU * waves * Math.cos(TAU * waves * u + f.ph) / f.P, dir * span / f.P);
      // Over the board a koi sinks deeper (fainter still), as if swimming under the paper.
      const wag = 0.32 * Math.sin(t * 5.5 + f.ph), body = koiPath(f.L, wag), q = quiet(x, y, f.L * 0.5) ** 1.4;
      ctx.save(); ctx.translate(x + 5, y + 7); ctx.rotate(ang); ctx.globalAlpha = q; ctx.fillStyle = L.shadow; ctx.fill(body); ctx.restore();
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = 0.92 * q;
      ctx.fillStyle = L.fish[f.c]; ctx.fill(body);
      ctx.fillStyle = L.spot; ctx.beginPath(); ctx.ellipse(f.L * 0.08, -f.L * 0.04, f.L * 0.13, f.L * 0.08, 0.3, 0, TAU);
      ctx.ellipse(-f.L * 0.18, f.L * 0.03, f.L * 0.07, f.L * 0.05, -0.2, 0, TAU); ctx.fill();
      pencil(ctx, body, L.ink, 1.2, 0.8);
      ctx.fillStyle = L.ink; ctx.beginPath(); ctx.arc(f.L * 0.36, -f.L * 0.07, 1.4, 0, TAU); ctx.arc(f.L * 0.36, f.L * 0.07, 1.4, 0, TAU); ctx.fill();
      ctx.restore();
    }
  },
};

const petal = (key, L) => sprite('pt' + key, 28, (ctx) => {
  const p = new Path2D();
  p.moveTo(0, 10); p.quadraticCurveTo(-9, 2, -4, -9); p.lineTo(0, -6.5); p.lineTo(4, -9); p.quadraticCurveTo(9, 2, 0, 10); p.closePath();
  const g = ctx.createLinearGradient(0, -9, 0, 10); g.addColorStop(0, L.fill); g.addColorStop(1, L.vein);
  ctx.fillStyle = g; ctx.fill(p); pencil(ctx, p, L.edge, 1.1, 0.9);
  const v = new Path2D(); v.moveTo(0, 8); v.lineTo(0, -2); pencil(ctx, v, L.edge, 0.8, 0.5);
});
const petals = {
  make(w, h) {
    return Array.from({ length: count(w, h, 9000, 22, 60) }, (_, i) => ({
      x: hash(i, 1), y: hash(i, 2), vy: 26 + 30 * hash(i, 3), vx: 14 + 22 * hash(i, 4), A: 18 + 30 * hash(i, 5),
      sw: 0.5 + 0.9 * hash(i, 6), ph: TAU * hash(i, 7), spin: (hash(i, 8) - 0.5) * 2.4, flip: 0.8 + 2 * hash(i, 9), s: 0.6 + 0.6 * hash(i, 10),
    }));
  },
  draw(ctx, list, w, h, t, night, quiet) {
    const img = petal(night ? 'n' : 'd', LOOK.petals[night ? 'night' : 'day']);
    const gust = 60 * Math.sin(t * 0.13) + 25 * Math.sin(t * 0.31 + 1);
    for (const p of list) {
      const y = mod(p.y * (h + 60) + p.vy * t, h + 60) - 30;
      const x = mod(p.x * (w + 60) + p.vx * t + p.A * Math.sin(p.sw * t + p.ph) + gust * p.s, w + 60) - 30;
      const f = Math.cos(p.flip * t + p.ph), s = 17 * p.s;
      ctx.globalAlpha = 0.9 * quiet(x, y, s);
      ctx.setTransform(ctx._k, 0, 0, ctx._k, x * ctx._k, y * ctx._k); ctx.rotate(p.spin * t + p.ph); ctx.scale(1, 0.25 + 0.75 * Math.abs(f));
      ctx.drawImage(img, -s, -s, 2 * s, 2 * s);
    }
    ctx.setTransform(ctx._k, 0, 0, ctx._k, 0, 0);
  },
};

const flake = (key, L) => sprite('sf' + key, 28, (ctx) => {
  if (L.halo) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 13); g.addColorStop(0, L.halo); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(-14, -14, 28, 28); }
  const p = new Path2D();
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6, c = Math.cos(a), s = Math.sin(a);
    p.moveTo(0, 0); p.lineTo(9 * c, 9 * s);
    const bx = 5.5 * c, by = 5.5 * s;
    p.moveTo(bx, by); p.lineTo(bx + 2.6 * Math.cos(a + 0.8), by + 2.6 * Math.sin(a + 0.8));
    p.moveTo(bx, by); p.lineTo(bx + 2.6 * Math.cos(a - 0.8), by + 2.6 * Math.sin(a - 0.8));
  }
  ctx.save(); ctx.strokeStyle = L.fill; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke(p); ctx.restore();
  pencil(ctx, p, L.edge, 1.2, 0.95);
});
const snowfall = {
  make(w, h) {
    const layer = (per, lo, hi, v, r, seed) => Array.from({ length: count(w, h, per, lo, hi) }, (_, i) => ({
      x: hash(i, seed), y: hash(i, seed + 1), v: v[0] + (v[1] - v[0]) * hash(i, seed + 2), r: r[0] + (r[1] - r[0]) * hash(i, seed + 3),
      A: 8 + 22 * hash(i, seed + 4), sw: 0.3 + 0.7 * hash(i, seed + 5), ph: TAU * hash(i, seed + 6), spin: (hash(i, seed + 7) - 0.5) * 1.2,
    }));
    return { far: layer(4000, 50, 220, [16, 26], [1.4, 2.3], 1), mid: layer(11000, 20, 80, [32, 48], [2.8, 4], 20), near: layer(30000, 8, 26, [52, 72], [0.8, 1.25], 40) };
  },
  draw(ctx, { far, mid, near }, w, h, t, night, quiet) {
    const L = LOOK.snowfall[night ? 'night' : 'day'], img = flake(night ? 'n' : 'd', L);
    const wind = 18 * Math.sin(t * 0.17);
    const at = (f, depth) => [mod(f.x * (w + 40) + f.A * Math.sin(f.sw * t + f.ph) + wind * depth, w + 40) - 20, mod(f.y * (h + 40) + f.v * t, h + 40) - 20];
    for (const [list, depth, a] of [[far, 0.4, 0.7], [mid, 0.8, 0.95]]) {
      for (const f of list) {
        const [x, y] = at(f, depth), q = solid(quiet(x, y, f.r));
        if (q < 0.01) continue;
        if (!night) { ctx.globalAlpha = a * q; ctx.fillStyle = L.edge; ctx.beginPath(); ctx.arc(x, y, f.r + 0.7, 0, TAU); ctx.fill(); }
        ctx.globalAlpha = a * q; ctx.fillStyle = night ? L.dot : L.fill; ctx.beginPath(); ctx.arc(x, y, f.r, 0, TAU); ctx.fill();
      }
    }
    for (const f of near) {
      const [x, y] = at(f, 1.3), s = 26 * f.r;
      ctx.globalAlpha = 0.95 * quiet(x, y, s / 2);
      ctx.setTransform(ctx._k, 0, 0, ctx._k, x * ctx._k, y * ctx._k); ctx.rotate(f.spin * t + f.ph);
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
    }
    ctx.setTransform(ctx._k, 0, 0, ctx._k, 0, 0);
  },
};

const lanternBody = (key, L) => sprite('lb' + key, 40, (ctx) => {
  const p = new Path2D();
  p.moveTo(-9, -13); p.quadraticCurveTo(0, -17, 9, -13); p.quadraticCurveTo(13, 0, 7, 13); p.lineTo(-7, 13); p.quadraticCurveTo(-13, 0, -9, -13); p.closePath();
  const g = ctx.createLinearGradient(0, -15, 0, 13); g.addColorStop(0, L.paper); g.addColorStop(1, L.light);
  ctx.fillStyle = g; ctx.fill(p); pencil(ctx, p, L.ink, 1.2, 0.8);
  const ribs = new Path2D(); ribs.moveTo(-3, -15); ribs.quadraticCurveTo(-5, 0, -2.5, 13); ribs.moveTo(3, -15); ribs.quadraticCurveTo(5, 0, 2.5, 13);
  pencil(ctx, ribs, L.ink, 0.8, 0.45);
  ctx.fillStyle = L.light; ctx.beginPath(); ctx.ellipse(0, 13, 6, 2, 0, 0, TAU); ctx.fill();
});
const lanterns = {
  make(w, h) {
    return Array.from({ length: count(w, h, 40000, 7, 16) }, (_, i) => ({
      id: i * 17 + 3, P: 22 + 16 * hash(i, 1), off: hash(i, 2), ph: TAU * hash(i, 3), s: 0.9 + 0.8 * hash(i, 4),
    }));
  },
  draw(ctx, list, w, h, t, night, quiet) {
    const L = LOOK.lanterns[night ? 'night' : 'day'], k = night ? 'n' : 'd';
    const body = lanternBody(k, L);
    for (const l of list) {
      const c = t / l.P + l.off, n = Math.floor(c), u = c - n;
      const x = (0.06 + 0.88 * hash(l.id, n)) * w + 22 * Math.sin(t * 0.45 + l.ph) + 30 * u * (hash(l.id + 1, n) - 0.5);
      const y = lerp(h + 50, -60, u), s = l.s * (1 - 0.4 * u);
      // Over the board the lantern itself goes fainter than its glow, so its outline never sits on a clue.
      const q = quiet(x, y, 40 * s), a = smooth(0, 0.06, u) * (1 - smooth(0.7, 1, u)) * q;
      if (a < 0.01) continue;
      const flicker = 0.75 + 0.15 * Math.sin(t * 7.3 + l.ph) + 0.1 * Math.sin(t * 12.1 + l.ph * 2);
      ctx.globalAlpha = a * flicker; stamp(ctx, 'lh' + k, 110 * s, L.halo, 0.1, x, y + 4 * s);
      ctx.globalAlpha = a * q ** 0.6; ctx.drawImage(body, x - 20 * s, y - 20 * s, 40 * s, 40 * s);
    }
  },
};

/** Candlelight: candles stand along the bottom of the page, their flames flicker and lean, and a few sparks float up. */
const candles = {
  make(w, h) {
    const n = clamp(Math.round(w / 64), 4, 22);
    const stand = Array.from({ length: n }, (_, i) => ({ x: (i + 0.25 + 0.5 * hash(i, 1)) / n, hgt: 24 + 34 * hash(i, 2), wd: 9 + 5 * hash(i, 3), ph: TAU * hash(i, 4), sp: 5 + 4 * hash(i, 5) }));
    const sparks = Array.from({ length: count(w, h, 50000, 4, 12) }, (_, i) => ({ id: i * 19 + 2, P: 7 + 6 * hash(i, 6), off: hash(i, 7), ph: TAU * hash(i, 8) }));
    return { stand, sparks };
  },
  draw(ctx, { stand, sparks }, w, h, t, night, quiet) {
    const L = LOOK.candles[night ? 'night' : 'day'], k = night ? 'n' : 'd';
    for (const c of stand) {
      const x = c.x * w, top = h - c.hgt, q = quiet(x, top - 8, 26);
      const fl = 0.8 + 0.12 * Math.sin(t * c.sp + c.ph) + 0.08 * Math.sin(t * c.sp * 2.3 + c.ph * 2), lean = 1.8 * Math.sin(t * 1.3 + c.ph);
      ctx.globalAlpha = 0.85 * fl * q; stamp(ctx, 'ch' + k, 84, L.halo, 0.08, x, top - 9);
      const body = new Path2D(); body.rect(x - c.wd / 2, top, c.wd, c.hgt + 2);
      body.moveTo(x - c.wd * 0.2, top + 3); body.quadraticCurveTo(x - c.wd * 0.12, top + 9, x - c.wd * 0.2, top + 12); // a drip of wax
      body.moveTo(x, top); body.lineTo(x, top - 3); // the wick
      ctx.globalAlpha = 0.9 * q; ctx.fillStyle = L.wax; ctx.fillRect(x - c.wd / 2, top, c.wd, c.hgt + 2); pencil(ctx, body, L.ink, 1.1, 0.75);
      const tip = top - 5 - 13 * fl, flame = new Path2D();
      flame.moveTo(x, top - 3); flame.quadraticCurveTo(x - 4.6, top - 8, x + lean, tip); flame.quadraticCurveTo(x + 4.6, top - 8, x, top - 3);
      ctx.globalAlpha = 0.95 * q; ctx.fillStyle = L.flame; ctx.fill(flame);
      ctx.fillStyle = L.core; ctx.beginPath(); ctx.ellipse(x + lean * 0.2, top - 6.5, 1.6, 3.2 * fl, 0, 0, TAU); ctx.fill();
    }
    for (const s of sparks) { // a spark leaves one of the flames, floats up swaying, and goes out
      const c0 = t / s.P + s.off, n = Math.floor(c0), u = c0 - n, from = stand[Math.floor(hash(s.id, n) * stand.length)];
      const x = from.x * w + 14 * Math.sin(t * 0.9 + s.ph) * u, y = h - from.hgt - 16 - u * h * 0.45, q = solid(quiet(x, y, 3));
      const a = smooth(0, 0.1, u) * (1 - smooth(0.5, 1, u)) * q;
      if (a < 0.02) continue;
      ctx.globalAlpha = a; ctx.fillStyle = L.flame; ctx.beginPath(); ctx.arc(x, y, 1.5 - 0.7 * u, 0, TAU); ctx.fill();
    }
  },
};

/** Deep space: far stars that twinkle, two planets drifting by, a shooting star now and then, a little rocket crossing. */
const space = {
  make(w, h) {
    const stars = Array.from({ length: count(w, h, 5200, 40, 200) }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2), r: 0.7 + 1.1 * hash(i, 3), sp: 0.6 + 1.6 * hash(i, 4), ph: TAU * hash(i, 5), big: hash(i, 6) < 0.12 }));
    const planets = [0, 1].map(i => ({ id: i * 23 + 4, P: 80 + 40 * hash(i, 7), off: hash(i, 8) + i * 0.45, r: 15 + 13 * hash(i, 9), ring: i === 0, c: i }));
    const shots = [0, 1].map(i => ({ id: i * 29 + 6, P: 5 + 4 * hash(i, 10), off: hash(i, 11) }));
    return { stars, planets, shots, ships: [{ id: 41, P: 34, off: 0.2 }] };
  },
  draw(ctx, { stars, planets, shots, ships }, w, h, t, night, quiet) {
    const L = LOOK.space;
    ctx.fillStyle = L.star; ctx.strokeStyle = L.star; ctx.lineCap = 'round';
    for (const s of stars) {
      const x = s.x * w, y = s.y * h, tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph), q = solid(quiet(x, y, s.r + 2));
      if (q < 0.01) continue;
      ctx.globalAlpha = (0.3 + 0.7 * tw) * q;
      if (s.big) { const k = s.r * (2 + 1.6 * tw); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - k, y); ctx.lineTo(x + k, y); ctx.moveTo(x, y - k); ctx.lineTo(x, y + k); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, TAU); ctx.fill();
    }
    for (const p of planets) { // each drifts across on a new line every trip, turning a little
      const c0 = t / p.P + p.off, n = Math.floor(c0), u = c0 - n, x = lerp(-p.r * 3, w + p.r * 3, u), y = (0.1 + 0.8 * hash(p.id, n)) * h, q = quiet(x, y, p.r) ** 1.4;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35 + 0.1 * Math.sin(t * 0.2 + p.id));
      const ball = new Path2D(); ball.arc(0, 0, p.r, 0, TAU);
      ctx.globalAlpha = 0.85 * q; ctx.fillStyle = L.planet[p.c]; ctx.fill(ball);
      const bands = new Path2D(); bands.moveTo(-p.r * 0.8, -p.r * 0.3); bands.quadraticCurveTo(0, -p.r * 0.05, p.r * 0.85, -p.r * 0.4); bands.moveTo(-p.r * 0.7, p.r * 0.35); bands.quadraticCurveTo(0, p.r * 0.6, p.r * 0.8, p.r * 0.25);
      pencil(ctx, bands, L.ink, 1, 0.35); pencil(ctx, ball, L.ink, 1.2, 0.6);
      if (p.ring) { const ring = new Path2D(); ring.ellipse(0, 0, p.r * 1.75, p.r * 0.42, 0, -0.5, Math.PI + 0.5); ctx.globalAlpha = 0.9 * q; pencil(ctx, ring, L.ring, 2, 0.9); }
      ctx.restore();
    }
    for (const s of shots) { // a shooting star: a quick streak, then a wait
      const c0 = t / s.P + s.off, n = Math.floor(c0), u = (c0 - n) / 0.16;
      if (u >= 1) continue;
      const x0 = hash(s.id, n) * w, y0 = hash(s.id + 1, n) * h * 0.6, x = x0 + 150 * u, y = y0 + 80 * u, q = quiet(x, y, 20);
      const g = ctx.createLinearGradient(x - 56, y - 30, x, y); g.addColorStop(0, 'rgba(237,239,255,0)'); g.addColorStop(1, L.star);
      ctx.globalAlpha = Math.sin(u * Math.PI) * q; ctx.strokeStyle = g; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x - 56, y - 30); ctx.lineTo(x, y); ctx.stroke();
    }
    for (const r of ships) { // the rocket: slowly up and across, its flame flickering
      const c0 = t / r.P + r.off, n = Math.floor(c0), u = c0 - n, x = lerp(-40, w + 40, u), y = (0.9 - 0.5 * hash(r.id, n)) * h - u * h * 0.3 + 6 * Math.sin(t * 1.1), q = quiet(x, y, 16) ** 1.4;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(-h * 0.3, w + 80)); ctx.globalAlpha = 0.95 * q;
      ctx.fillStyle = L.flame; ctx.beginPath(); ctx.moveTo(-11, -3.4); ctx.lineTo(-17 - 5 * Math.abs(Math.sin(t * 17)), 0); ctx.lineTo(-11, 3.4); ctx.fill();
      ctx.fillStyle = L.fin; ctx.beginPath(); ctx.moveTo(-11, -8.5); ctx.lineTo(-3, -4.5); ctx.lineTo(-11, -3.5); ctx.moveTo(-11, 8.5); ctx.lineTo(-3, 4.5); ctx.lineTo(-11, 3.5); ctx.fill();
      const hull = new Path2D(); hull.moveTo(-11, -5); hull.lineTo(4, -5); hull.quadraticCurveTo(15, 0, 4, 5); hull.lineTo(-11, 5); hull.closePath();
      ctx.fillStyle = L.ship; ctx.fill(hull); pencil(ctx, hull, L.ink, 1, 0.7);
      ctx.fillStyle = L.planet[1]; ctx.beginPath(); ctx.arc(1, 0, 2.3, 0, TAU); ctx.fill();
      ctx.restore();
    }
  },
};

/** The legendary papers that come alive, by motif (stationery.js MOTIFS). */
/**
 * An event's living paper (event-packs.js EV_LIVE): layers of the event's own little drawings drifting over the page.
 * A layer: { g (the drawing), n (one per this many square px), size, vx, vy (px a second), sway, spin, flip (wing beats
 * or tumbling; flipX: across, a butterfly seen from above), bob (px: rises and dips, butterflies), inch (pulls a second: an inchworm), flock (that many in a V; file: in single file, ants),
 * a (how strong), cols: { day: [fill, edge], night } }.
 */
function drift(motif, layers) {
  return {
    make(w, h) {
      return Object.fromEntries(layers.map((l, k) => [k, Array.from({ length: count(w, h, l.n, 2, 70) }, (_, i) => ({ x: hash(i, k * 16 + 1), y: hash(i, k * 16 + 2), v: 0.7 + 0.6 * hash(i, k * 16 + 3),
        ph: TAU * hash(i, k * 16 + 4), s: 0.75 + 0.5 * hash(i, k * 16 + 5), spin: hash(i, k * 16 + 6) - 0.5 }))]));
    },
    draw(ctx, lists, w, h, t, night, quiet) {
      layers.forEach((l, k) => {
        const [fill, edge] = l.cols[night ? 'night' : 'day'], M = l.size * 2 + 24;
        const img = sprite(`ev${motif}${k}${night ? 'n' : 'd'}`, 48, c => drawGlyph(c, l.g, 42, fill, edge, 1.5));
        const n = l.flock || 1, head = Math.atan2(l.vy || 0, l.vx || 1), hx = Math.cos(head), hy = Math.sin(head);
        for (const p of lists[k]) {
          // An inchworm (inch, steps a second) goes in pulls: still, then a stretch forward; its x is the pulls added up.
          const th = l.inch ? TAU * l.inch * p.v * t + p.ph : 0, go = l.inch ? p.v * t - Math.sin(th) / (TAU * l.inch) : p.v * t;
          const x0 = mod(p.x * (w + M) + (l.vx || 0) * go + (l.sway || 0) * Math.sin(0.6 * p.v * t + p.ph), w + M) - M / 2;
          // A butterfly (bob) never flies straight: it rises and dips on two slow waves at once.
          const bob = l.bob ? l.bob * (Math.sin(1.1 * p.v * t + p.ph * 1.7) + 0.5 * Math.sin(2.9 * p.v * t + p.ph)) : 0;
          const y0 = mod(p.y * (h + M) + (l.vy || 0) * p.v * t, h + M) - M / 2 + bob, s = l.size * p.s;
          for (let i = 0; i < n; i++) {
            // A flock flies in a V behind its leader: each row a little further back and out to either side.
            const row = l.file ? i : Math.ceil(i / 2), side = i % 2 ? 1 : -1, back = row * s * 2.2, out = l.file ? 0 : row * s * 1.7 * side;
            const x = x0 - hx * back - hy * out, y = y0 - hy * back + hx * out;
            ctx.globalAlpha = (l.a || 0.9) * quiet(x, y, s);
            ctx.setTransform(ctx._k, 0, 0, ctx._k, x * ctx._k, y * ctx._k);
            if (l.spin) ctx.rotate(l.spin * p.spin * t + p.ph); else if (l.sway) ctx.rotate(0.25 * Math.sin(0.6 * p.v * t + p.ph));
            if (l.flip) { const f = 0.3 + 0.7 * Math.abs(Math.cos(l.flip * t + p.ph + i * 0.7)); if (l.flipX) ctx.scale(f, 1); else ctx.scale(1, f); }
            if (l.inch) ctx.scale(0.85 + 0.15 * (1 - Math.cos(th)), 1);
            ctx.drawImage(img, -s, -s, 2 * s, 2 * s);
          }
        }
      });
      ctx.setTransform(ctx._k, 0, 0, ctx._k, 0, 0);
    },
  };
}

export const FX = { fireflies, koi, petals, snowfall, lanterns, candles, space, leafpile: pileFx('leaves'), snowdrift: pileFx('snow'), sprinklejar: pileFx('sprinkles'), ...Object.fromEntries(Object.entries(EV_LIVE).map(([motif, layers]) => [motif, drift(motif, layers)])) };
export const FX_MOTIFS = Object.keys(FX);

const LOW = 0.14;
/** Small round bits (a firefly's bright middle, snow dots) could pass for the board's dots, so over the board they go. */
const solid = q => Math.max(0, (q - LOW) / (1 - LOW));

/** How much a creature at (x, y), [r] across, still shows: right down over the board ([rect], CSS px), full away from it. */
export function quietness(rect, fade = 28, low = LOW) {
  if (!rect || rect.width < 4) return () => 1;
  return (x, y, r = 0) => {
    const d = Math.max(rect.left - x, x - rect.right, rect.top - y, y - rect.bottom) - r;
    return d >= fade ? 1 : d <= 0 ? low : low + (1 - low) * (d / fade);
  };
}

/** Scatters [motif]'s creatures over [w] x [h] CSS pixels (null if the paper doesn't come alive). */
export function fxScene(motif, w, h) {
  const f = FX[motif];
  return f ? { motif, w, h, list: f.make(w, h) } : null;
}

/** Draws [scene] at [t] seconds on [ctx], where one CSS pixel is [k] canvas pixels. [rect] = the board, to keep quiet over. */
export function drawFx(ctx, scene, t, { night = false, k = 1, rect = null } = {}) {
  if (!scene) return;
  ctx.save();
  ctx._k = k; ctx.setTransform(k, 0, 0, k, 0, 0);
  if (night) ctx.globalCompositeOperation = 'lighter';
  if (scene.motif === 'koi' || scene.motif === 'petals' || scene.motif === 'space' || EV_LIVE[scene.motif] || FX[scene.motif].over) ctx.globalCompositeOperation = 'source-over';
  FX[scene.motif].draw(ctx, scene.list, scene.w, scene.h, t, night, quietness(rect), rect);
  ctx.restore();
}

// ---- the live layer behind the app ----

let live = null;
/** Shortest time between two pictures: every frame on a 60 Hz screen, every other one at 120 Hz (a little under 16.7 ms,
 *  so a frame that comes a hair early still paints and the pictures stay evenly spaced). A slow phone: every other frame. */
const GAP_MS = 15, SLOW_GAP_MS = 31;
/** A picture that takes longer than this (smoothed, ms) leaves too little of a 60 Hz frame for the game: go to every
 *  other frame; back to every frame once pictures take under FAST_MS. */
const SLOW_MS = 6, FAST_MS = 4;
/** The moment shown, held still, to players who ask for less motion (seconds). */
const STILL_AT = 8;
const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
/** Where the board is right now (the creatures keep quiet there), checked twice a second. */
function boardRect() {
  const b = document.querySelector('canvas.board');
  const r = b && (b._view && b._view.contentRect ? b._view.contentRect() : b.getBoundingClientRect());
  return r && r.width > 4 && r.height > 4 ? r : null;
}

// A card that wears the paper (the Shop and Me cards) covers the layer, so the same picture is copied onto a canvas
// on the card: the part of the screen the card sits on, as if the card were see-through (Michael, 2026-12-02: trying
// Deep space on in the Shop changed the paper but nothing moved). One copy per picture; no second scene is drawn.
// The copy is faint, as over the board: the creatures are behind the page, seen through it, and its words stay easy
// to read (Michael, 2026-12-04: koi at full strength looked like they swam over the Shop's words).
let cardCanvas = null, cardRect = null, cardRectAt = 0;
function copyToCard(from, dpr, now) {
  const m = cardCanvas;
  if (!m) return;
  if (!m.isConnected) { if (m._seen) cardCanvas = null; return; }
  m._seen = true;
  if (!cardRect || now - cardRectAt > 250) { cardRect = m.getBoundingClientRect(); cardRectAt = now; }
  const r = cardRect, w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
  if (w < 2 || h < 2) return;
  if (m.width !== w || m.height !== h) { m.width = w; m.height = h; }
  const x = m.getContext('2d');
  x.clearRect(0, 0, w, h);
  x.globalAlpha = LOW;
  x.drawImage(from, Math.round(r.left * dpr), Math.round(r.top * dpr), w, h, 0, 0, w, h);
  m.dataset.paints = (+m.dataset.paints || 0) + 1;
}
/** A see-through canvas to lay over a card that wears the paper: a living paper's creatures show faintly on it while it is on screen. */
export function paperFxOnCard() {
  const m = document.createElement('canvas');
  m.className = 'paperlive-card'; m.setAttribute('aria-hidden', 'true');
  cardCanvas = m; cardRect = null;
  if (live) live.repaint(); // a still picture (less motion) shows at once, once the card is on screen
  return m;
}
function clearCard() {
  const m = cardCanvas;
  if (m && m.width) { m.getContext('2d').clearRect(0, 0, m.width, m.height); m.dataset.paints = 0; }
}

/** Shows [motif]'s living layer (or takes it away when the paper doesn't come alive). Called by ui.js applyTheme. */
export function showPaperFx(motif, night) {
  if (live && live.motif === motif && live.night === night) return;
  if (live) live.stop();
  live = null;
  clearCard();
  // An event paper that answers your fences: a living one draws it with its creatures, any other on a quiet layer of its own.
  showPaperAnswer(FX[motif] ? null : motif, night);
  if (!FX[motif] || typeof document === 'undefined') return;
  const answer = answerFor(motif, true);
  const c = document.createElement('canvas');
  c.id = 'paperlive'; c.className = 'paperlive'; c.setAttribute('aria-hidden', 'true');
  document.body.prepend(c);
  const ctx = c.getContext('2d');
  let scene = null, dpr = 1, rect = null, rectAt = 0, last = 0, raf = 0, stopped = false, cost = 0, slow = false;
  // A paper whose things pile up (pile-draw.js) keeps a sim, carried over when the screen turns, and puts the buttons at
  // the screen's edges on a disc of the card's colour (Michael's pick, 2026-12-09), so the pile goes behind them.
  const tilt = FX[motif].live ? watchDown() : null;
  document.body.classList.toggle('pilepaper', !!FX[motif].pile);
  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const old = scene;
    scene = fxScene(motif, w, h);
    if (tilt) { scene.list = FX[motif].live(scene.list, w, h, tilt, old && old.list); c._scene = scene; }
  };
  const paint = now => {
    if (now - rectAt > 500) { rect = boardRect(); rectAt = now; c.dataset.board = rect ? 'yes' : 'no'; }
    c.dataset.paints = (+c.dataset.paints || 0) + 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
    drawFx(ctx, scene, reduced() ? STILL_AT : now / 1000, { night, k: dpr, rect });
    if (answer) paintAnswer(answer, ctx, now, { night, k: dpr, rect, w: scene.w, h: scene.h, still: reduced() });
    copyToCard(c, dpr, now);
  };
  const frame = now => {
    raf = 0;
    if (stopped) return;
    const win = winIsBusy(); // a win is playing on the board: every other frame, so the win gets the time (win-pace.js)
    if (now - last >= (slow || win ? SLOW_GAP_MS : GAP_MS)) {
      last = now;
      const t0 = performance.now(); paint(now);
      cost = cost ? cost * 0.9 + (performance.now() - t0) * 0.1 : performance.now() - t0;
      if (slow ? cost < FAST_MS : cost > SLOW_MS) slow = !slow;
      c.dataset.rate = slow || win ? '30' : '60';
    }
    if (!reduced()) raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf && !stopped) raf = requestAnimationFrame(frame); };
  const onResize = () => { size(); rectAt = 0; paint(performance.now()); start(); };
  const onMotion = () => { rectAt = 0; paint(performance.now()); start(); };
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  window.addEventListener('resize', onResize);
  if (mq && mq.addEventListener) mq.addEventListener('change', onMotion);
  // A still picture with less motion; when it moves, the board's place is picked up again when screens change.
  const still = setInterval(() => { if (reduced() && !stopped) { const r = boardRect(); if (String(r && r.top) !== String(rect && rect.top) || (answer && answerStale(answer))) paint(performance.now()); } }, 1000);
  size(); paint(performance.now()); start();
  live = {
    motif, night,
    repaint() { requestAnimationFrame(() => { if (!stopped) { cardRect = null; paint(performance.now()); } }); },
    stop() {
      stopped = true; if (raf) cancelAnimationFrame(raf); clearInterval(still); if (tilt) tilt.stop(); document.body.classList.remove('pilepaper');
      window.removeEventListener('resize', onResize);
      if (mq && mq.removeEventListener) mq.removeEventListener('change', onMotion);
      c.remove();
    },
  };
}
