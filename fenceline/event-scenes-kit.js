// The kit every event Show scene is drawn with (docs/event-packs.md, Show scenes): it builds the scene's [s] (the
// time, the drawing area, the loop, the event's colours and drawings, a seeded random number), keeps each small drawing
// as a cached sprite, and fades the whole scene out at the end the way every Show ends (a scene never fades itself).
// Also the building blocks the 2027 scenes share: pencil strokes, a sagging line, an arc, a bounce, liquid, steam.
// Everything is worked out from the time alone, so a replay video and a still picture show the same thing.
import { blend } from './sketch.js';
import { drawGlyph } from './event-canvas.js';

export const clamp = k => (k <= 0 ? 0 : k >= 1 ? 1 : k);
export const lerp = (a, b, k) => a + (b - a) * k;
/** 0 to 1 while [f] goes from [a] to [b]. */
export const seg = (f, a, b) => clamp((f - a) / (b - a));
export const ease = k => 1 - Math.pow(1 - clamp(k), 3);
/** Up and back down: 0, 1 in the middle, 0. */
export const bump = k => (k <= 0 || k >= 1 ? 0 : Math.sin(k * Math.PI));
/** Popping in: 0 to 1, a little too big on the way. */
export const pop = k => (k >= 1 ? 1 : k <= 0 ? 0 : k * (1 + 0.4 * Math.sin(k * Math.PI)));
/** Height of a ball dropped at k = 0 that bounces [n] times, each lower, still by k = 1 (1 = the top). */
export const bounce = (k, n = 3) => {
  if (k >= 1) return 0;
  const p = clamp(k) * n, i = Math.floor(p);
  return Math.pow(0.45, i) * Math.abs(Math.sin((p - i) * Math.PI));
};

/** A small hash: a number from 0 to 1 for the integers [a] and [b]. */
export function hash(a, b = 0) {
  let h = Math.imul((a | 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((b | 0) + 0x632BE5AB, 0xC2B2AE35);
  h = Math.imul(h ^ (h >>> 16), 0x7FEB352D); h = Math.imul(h ^ (h >>> 15), 0x846CA68B);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- sprites: each drawing, colour and size is cut out once and stamped after that ----
const sprites = new Map();
const newCanvas = n => (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(n, n) : typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: n, height: n }) : null);
/** Glyph [key] in [fill] and [stroke] as a picture about [size] px across, or null where there is no canvas. */
function spriteOf(key, size, fill, stroke) {
  const px = Math.min(240, Math.max(8, Math.ceil(size / 6) * 6)), id = `${key}|${px}|${fill}|${stroke}`;
  if (sprites.has(id)) return sprites.get(id);
  const n = Math.ceil(px * 1.25 * 2), c = newCanvas(n), x = c && c.getContext('2d');
  if (x) { x.translate(n / 2, n / 2); x.scale(2, 2); drawGlyph(x, key, px, fill, stroke, Math.max(1.3, 28 / px)); }
  sprites.set(id, x ? c : null);
  return x ? c : null;
}

/**
 * A context that multiplies every globalAlpha by the scene's fade, and keeps save() / restore() of it right, so a
 * scene can set its own alphas and still fade out with the Show.
 */
function fading(ctx, fade) {
  let a = 1; const stack = [], fns = new Map();
  return new Proxy(ctx, {
    get(t, k) {
      if (k === 'globalAlpha') return a;
      if (k === 'save') return () => { stack.push(a); t.save(); };
      if (k === 'restore') return () => { a = stack.length ? stack.pop() : 1; t.restore(); };
      const v = t[k];
      if (typeof v !== 'function') return v;
      if (!fns.has(k)) fns.set(k, v.bind(t));
      return fns.get(k);
    },
    set(t, k, v) { if (k === 'globalAlpha') { a = v; t.globalAlpha = v * fade; } else t[k] = v; return true; },
  });
}

/** A closed loop of dots round [box], one about every [step] px: the loop to use when the caller gave none. */
function boxLoop({ l, t, r, b }, step) {
  const pts = [], side = (x0, y0, x1, y1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step)); for (let i = 0; i < n; i++) pts.push([lerp(x0, x1, i / n), lerp(y0, y1, i / n)]); };
  side(l, t, r, t); side(r, t, r, b); side(r, b, l, b); side(l, b, l, t);
  return pts;
}

/**
 * The size a scene draws its things by, in CSS px: the board's edge length ([env.unit]), but never more than a ninth
 * of the screen's short side (60 px at most), so a 3x3 board's huge cells don't make its dragonflies cover the numbers
 * (Michael, 2026-12-08). Without a board (the Shop's try-on) and on a small picture (a shelf) it is as before.
 */
export const SCENE_UNIT_MAX = 60;
export function sceneUnit(env) {
  const m = Math.min(env.w, env.h);
  if (!env.unit) return env.small ? Math.max(4, m / 6) : Math.max(16, Math.min(48, m / 9));
  return env.small ? env.unit : Math.min(env.unit, Math.max(16, Math.min(SCENE_UNIT_MAX, m / 9)));
}

/**
 * Plays [scene] (scene(ctx, s)) at [t] ms of a Show [ms] long. [env]: as winfx-show.js drawShow's, and optionally
 * loop ({ box, pts } in CSS px) and unit (the board's edge length): without them the loop is a square in the middle.
 * [S]: the Show's EV_WINFX entry. [fade]: 0..1, from drawShow (the end of the Show, or a video fading it early).
 */
export function playScene(ctx, scene, t, ms, env, S, fade) {
  const { w, h } = env, m = Math.min(w, h);
  const unit = sceneUnit(env);
  let loop = env.loop;
  if (!loop || !loop.pts || loop.pts.length < 3) {
    // (On a shelf's small picture the square sits low, so what happens above the loop shows too.)
    const side = env.small ? m * 0.5 : m * 0.7, cy = env.small ? h * 0.64 : h / 2, box = { l: (w - side) / 2, t: cy - side / 2, r: (w + side) / 2, b: cy + side / 2 };
    loop = { box, pts: boxLoop(box, unit) };
  } else if (!loop.box) {
    const xs = loop.pts.map(p => p[0]), ys = loop.pts.map(p => p[1]);
    loop = { pts: loop.pts, box: { l: Math.min(...xs), t: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) } };
  }
  const seed = env.seed | 0, c = fading(ctx, fade);
  const g = (key, x, y, size, fill, stroke, turn = 0, alpha = 1) => {
    if (!(size > 0.5) || !(alpha > 0)) return;
    const st = stroke === undefined || stroke === null ? blend(fill || '#7A6A56', '#000000', 0.42) : stroke, img = spriteOf(key, size, fill, st);
    c.save(); c.translate(x, y); if (turn) c.rotate(turn); c.globalAlpha = alpha;
    if (img) { const d = size * 1.25; c.drawImage(img, -d / 2, -d / 2, d, d); } else drawGlyph(c, key, size, fill, st, Math.max(1.3, 28 / size));
    c.restore();
  };
  const s = {
    t, ms, f: clamp(t / ms), w, h, night: !!env.night, cols: S.cols, gs: S.gs, unit, loop, small: !!env.small, seed,
    g, rnd: i => hash(seed, i), ease, bump, pop,
  };
  c.save(); c.globalAlpha = 1;
  scene(c, s);
  c.restore();
}

// ---- building blocks for the scenes ----
/** The colour of a pencil drawn prop (a string, a line, a stick) on this paper. */
export const ink = s => (s.night ? '#D8CDBD' : '#7A6A56');
export const water = s => (s.night ? '#9CC8E8' : '#5E9BC8');
/** A darker or lighter shade of [c] for an edge on this paper. */
export const edgeOf = c => blend(c, '#000000', 0.42);

/**
 * A coloured-pencil stroke through [pts]: a firm pass and a softer, slightly shifted one ([seed] keeps the shift the
 * same every frame). [upto] (0..1) draws only the first part, for a line that is being drawn.
 */
export function stroke(ctx, pts, color, lw, seed = 1, upto = 1) {
  if (pts.length < 2 || upto <= 0) return;
  const n = (pts.length - 1) * clamp(upto), last = Math.floor(n);
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = color;
  for (let pass = 0; pass < 2; pass++) {
    const dx = pass ? (hash(seed, 1) - 0.5) * lw * 0.7 : 0, dy = pass ? (hash(seed, 2) - 0.5) * lw * 0.7 : 0;
    ctx.globalAlpha = pass ? 0.45 : 0.9; ctx.lineWidth = lw * (pass ? 0.55 : 0.85);
    ctx.beginPath(); ctx.moveTo(pts[0][0] + dx, pts[0][1] + dy);
    for (let i = 1; i <= last; i++) ctx.lineTo(pts[i][0] + dx, pts[i][1] + dy);
    if (last < pts.length - 1 && n > last) { const a = pts[last], b = pts[last + 1], k = n - last; ctx.lineTo(lerp(a[0], b[0], k) + dx, lerp(a[1], b[1], k) + dy); }
    ctx.stroke();
  }
  ctx.restore();
}
/** Points along a line from [x0, y0] to [x1, y1] that hangs [dip] px in the middle. */
export function sag(x0, y0, x1, y1, dip, n = 16) {
  const out = [];
  for (let i = 0; i <= n; i++) { const k = i / n; out.push([lerp(x0, x1, k), lerp(y0, y1, k) + dip * 4 * k * (1 - k)]); }
  return out;
}
/** Where a thing thrown from [a] to [b] is at [k] (0..1), [high] px above the higher end at the top. */
export function arc(a, b, high, k) {
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k) - 4 * k * (1 - k) * (high + Math.abs(a[1] - b[1]) / 2)];
}
/** A point [k] of the way round a closed list of points (and the direction the loop runs there, in radians). */
export function along(pts, k) {
  const n = pts.length, p = ((k % 1) + 1) % 1 * n, i = Math.floor(p), a = pts[i % n], b = pts[(i + 1) % n], q = p - i;
  return [lerp(a[0], b[0], q), lerp(a[1], b[1], q), Math.atan2(b[1] - a[1], b[0] - a[0])];
}
/** The loop's points [from] to [to] of the way round (0..1), for a line drawn along it. */
export function loopPart(pts, from, to, step = 0.01) {
  const out = [];
  for (let k = from; k < to; k += step) out.push(along(pts, k));
  out.push(along(pts, to));
  return out;
}
/** A filled disc. */
export function disc(ctx, x, y, r, color, alpha = 1) {
  if (r <= 0) return;
  ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
}
/** A wavy liquid top from [l] to [r] at height [y], filled down to [b]; [t] moves the waves. */
export function liquid(ctx, l, r, y, b, color, t, wave = 2, alpha = 0.75) {
  if (y >= b) return;
  ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(l, b);
  const n = Math.max(4, Math.ceil((r - l) / 8));
  for (let i = 0; i <= n; i++) { const x = lerp(l, r, i / n); ctx.lineTo(x, y + Math.sin(x * 0.09 + t / 260) * wave); }
  ctx.lineTo(r, b); ctx.closePath(); ctx.fill();
}
/** A wisp of steam rising from [x, y], [len] px tall, moving with [t]. */
export function wisp(ctx, x, y, len, t, color, lw, alpha) {
  const pts = [];
  for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([x + Math.sin(k * 5 - t / 300) * len * 0.12 * k, y - len * k]); }
  ctx.save(); ctx.globalAlpha = alpha; stroke(ctx, pts, color, lw, Math.round(x)); ctx.restore();
}
