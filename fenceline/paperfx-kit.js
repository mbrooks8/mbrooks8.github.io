// The living papers' small tools (paperfx.js, paperfx-drift.js): a number from two numbers, little pictures made once,
// soft lights stamped pixel for pixel, the pencil stroke, how quiet a creature goes over the board, and the cheer's bump.

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
export const lerp = (a, b, u) => a + (b - a) * u;
export const mod = (v, m) => ((v % m) + m) % m;
/** A number from 0 to 1 that only depends on (a, b): where a firefly lands on its [b]th blink, and so on. */
export function hash(a, b) {
  let h = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA77);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 12), 0x297A2D39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export const count = (w, h, per, lo, hi) => clamp(Math.round((w * h) / per), lo, hi);

// ---- little pictures, made once per look and reused every frame ----

const sprites = {};
export function canvasOf(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
/** A [size] x [size] CSS-pixel picture drawn twice as sharp (enough for any phone once it is on screen). */
export function sprite(key, size, draw) {
  if (sprites[key]) return sprites[key];
  const c = canvasOf(size * 2, size * 2), ctx = c.getContext('2d');
  ctx.scale(2, 2); ctx.translate(size / 2, size / 2);
  draw(ctx, size);
  return (sprites[key] = c);
}
/** A soft round light: [color] in the middle fading to nothing at the edge. */
export const glow = (key, size, color, core = 0.18) => sprite(key, size, ctx => {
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
export const STEP = 16;
export function stamp(ctx, key, size, color, core, x, y) {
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
export function pencil(ctx, path, color, width = 1.2, a = 0.85) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha *= a; ctx.stroke(path);
  ctx.translate(0.45, 0.35); ctx.globalAlpha *= 0.45; ctx.stroke(path); ctx.restore();
}

export const LOW = 0.14;
/** Small round bits (a firefly's bright middle, snow dots) could pass for the board's dots, so over the board they go. */
export const solid = q => Math.max(0, (q - LOW) / (1 - LOW));

/** How much a creature at (x, y), [r] across, still shows: right down over the board ([rect], CSS px), full away from it. */
export function quietness(rect, fade = 28, low = LOW) {
  if (!rect || rect.width < 4) return () => 1;
  return (x, y, r = 0) => {
    const d = Math.max(rect.left - x, x - rect.right, rect.top - y, y - rect.bottom) - r;
    return d >= fade ? 1 : d <= 0 ? low : low + (1 - low) * (d / fade);
  };
}

/**
 * The cheer's bump: 0, quickly up to 1 ([up] seconds), then gently back to 0 by [len] seconds after the loop closed.
 * [c] = seconds since then (Infinity when no win is on): a paper joins the win for a moment and is itself again.
 */
export const bump = (c, up = 0.25, len = 1.8) => (c <= 0 || c >= len ? 0 : c < up ? smooth(0, up, c) : 1 - smooth(up, len, c));
