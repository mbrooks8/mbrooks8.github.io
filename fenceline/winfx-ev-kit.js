// The parts the event Trace motions share (winfx-ev-trace.js, winfx-ev-trace2.js): an event drawing made once into a
// sprite and stamped, a soft light, the loop's shape (its middle, its bottom edges), and the trace's own clock.
// Everything here is worked out from the board and the clock alone: no Math.random, nothing kept between frames but
// the sprites and the last loop's shape (both only ever the same for the same board).
import { rgba, blend } from './sketch.js';
import { drawGlyph } from './event-canvas.js';

export const TAU = Math.PI * 2;
export const c01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Eases out: quick at first, settling in. */
export const eo = x => 1 - (1 - c01(x)) * (1 - c01(x));
/** Up and back down over 0..1. */
export const bump = x => (x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI));
/** How big a thing is that popped up: quickly up, a little too big, then its own size. */
export const pop = age => (age >= 1 ? 1 : age <= 0 ? 0 : age * (1 + 0.35 * Math.sin(age * Math.PI)));
/** A number 0..1 that is always the same for the same [i] and [k]. */
export const hash = (i, k = 0) => {
  let h = Math.imul((i | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((k | 0) + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
export const dot = (ctx, x, y, r, style) => { if (r <= 0) return; ctx.fillStyle = style; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };

function canvasOf(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  if (typeof document !== 'undefined' && document.createElement) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return null;
}
/** Sprites: an event drawing in one fill and edge, made once at SP px and stamped at any size (a phone draws it fast). */
const SP = 96, IN = 0.86, sprites = new Map();
function spriteOf(g, fill, edge) {
  const key = g + '|' + fill + '|' + edge;
  if (sprites.has(key)) return sprites.get(key);
  const c = canvasOf(SP, SP), x = c && c.getContext('2d');
  if (x) { x.translate(SP / 2, SP / 2); drawGlyph(x, g, SP * IN, fill, edge, 1.6); }
  sprites.set(key, x ? c : null);
  return x ? c : null;
}
/** Event drawing [g], [size] px across, centred on 0, 0 of the paper as it is now. */
export function glyph(ctx, g, size, fill, edge) {
  if (!(size > 0.3)) return;
  const img = spriteOf(g, fill, edge), s = size / IN;
  if (img) ctx.drawImage(img, -s / 2, -s / 2, s, s);
  else drawGlyph(ctx, g, size, fill, edge, 1.6);
}
/** The same, at (x, y), turned [rot], squashed [sx] x [sy], [a] see-through. */
export function stamp(ctx, g, x, y, size, fill, edge, a = 1, rot = 0, sx = 1, sy = 1) {
  if (!(a > 0.01) || !(size > 0.3)) return;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  ctx.globalAlpha *= a; glyph(ctx, g, size, fill, edge); ctx.restore();
}
/** The fill and edge of thing [k] of an event trace (its colours in turn). */
export const colOf = (S, k) => { const c = S.cols[((k % S.cols.length) + S.cols.length) % S.cols.length]; return [c, blend(c, '#000000', 0.45)]; };

/** A soft round light in [color], [r] px out from (x, y). */
const halos = new Map();
export function halo(ctx, x, y, r, color, a = 1) {
  if (!(r > 0.5) || !(a > 0.01)) return;
  let img = halos.get(color);
  if (img === undefined) {
    const c = canvasOf(64, 64), g2 = c && c.getContext('2d');
    if (g2) { const g = g2.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, rgba(color, 0.85)); g.addColorStop(0.3, rgba(color, 0.45)); g.addColorStop(1, rgba(color, 0)); g2.fillStyle = g; g2.fillRect(0, 0, 64, 64); }
    img = g2 ? c : null; halos.set(color, img);
  }
  const was = ctx.globalAlpha; ctx.globalAlpha = was * a;
  if (img) ctx.drawImage(img, x - r, y - r, r * 2, r * 2); else dot(ctx, x, y, r * 0.6, rgba(color, 0.4));
  ctx.globalAlpha = was;
}

/** Which way the loop runs at [u]: a step of length 1 along it. */
export const dirAt = (pt, u) => {
  const i = Math.floor(u), [ax, ay] = pt(i), [bx, by] = pt(i + 1), d = Math.hypot(bx - ax, by - ay) || 1;
  return [(bx - ax) / d, (by - ay) / d];
};

/** The loop's shape: its dots, middle, box, how far apart two dots are, which side is out, and its bottom edges. */
let shapeKey = '', shape = null;
export function shapeOf(pt, n) {
  const key = n + ':' + pt(0) + ':' + pt(1) + ':' + pt(n >> 1) + ':' + pt(n - 1);
  if (key === shapeKey) return shape;
  const ps = []; let cx = 0, cy = 0, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, gap = 0;
  for (let i = 0; i < n; i++) {
    const [x, y] = pt(i); ps.push([x, y]); cx += x; cy += y;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    const [x1, y1] = pt(i + 1); gap += Math.hypot(x1 - x, y1 - y);
  }
  gap = gap / Math.max(1, n) || 1;
  const inside = (x, y) => { let c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const [xi, yi] = ps[i], [xj, yj] = ps[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  // Each piece's outward side, and the pieces that face down (water drips off them).
  const out = [], bottom = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = ps[i], [bx, by] = ps[(i + 1) % n], d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d;
    const mx = (ax + bx) / 2, my = (ay + by) / 2, s = inside(mx + nx * gap * 0.2, my + ny * gap * 0.2) ? -1 : 1;
    out.push([nx * s, ny * s]);
    if (ny * s > 0.6) bottom.push(i);
  }
  const step = Math.max(1, Math.ceil(bottom.length / 14)); // a handful of drips is enough on a big board
  shape = { ps, cx: cx / n, cy: cy / n, minX, minY, maxX, maxY, gap, out, bottom: bottom.filter((_, k) => k % step === 0) };
  shapeKey = key;
  return shape;
}

/**
 * Everything a motion needs for one frame, from winfx-trace.js's [env] and [upto] dots round:
 * U (the size small things are drawn at), size (a thing), h (0..1 of the time after the loop closed; 0 before),
 * A (how see-through all of it is: whole until the very end), sec (seconds since the trace began, near enough),
 * ago(i) (seconds since the front passed dot i), col (the event's line colour), geo (shapeOf).
 */
export function frameOf(env, upto, S) {
  const { n, f, fade, lineW, night } = env, U = Math.min(Math.max(lineW, 5), 7); // small and cozy on a 3x3 too (Michael, 2026-12-08)
  const ms = (env.traceMs || Math.max(1200, Math.min(2800, 500 + n * 40))) / 1000;
  const h = f >= 1 ? c01(1 - fade) : 0, sec = env.ms != null ? env.ms / 1000 : (upto / n) * ms + h * 1.4, spd = ms / n;
  // seconds since the tip passed dot i, from the real clock.
  const agoS = env.ago ? (i => env.ago(i) * 0.05) : (i => sec - i * spd);
  // A thing's size: half again the line's on a roomy board, never smaller than it was, and never crowding the dots.
  const geo = shapeOf(env.pt, n), base = U * (S.size || 2.3), size = Math.min(base * 1.4, Math.max(base, geo.gap * 0.4));
  return { ...env, upto, U, size, h, A: Math.min(1, fade * 2.5), sec, ago: agoS, col: S.line[night ? 1 : 0], geo };
}
/** The dots that get a thing: every [step] from 0, as far as the front has reached ([all]: every one). */
export function spots(E, step, all = false) {
  const out = [], last = all ? E.n - 1 : Math.min(E.n - 1, Math.floor(E.upto));
  // one thing per ~28 px of loop, and at most ~60 (Gather 40) on the whole board.
  if (E.geo) step = Math.max(step, Math.ceil(28 / E.geo.gap), Math.ceil(((E.N || E.n) / (E.capAll || 60)) / 1));
  for (let i = 0, k = 0; i <= last; i += step, k++) out.push([i, k]);
  return out;
}
