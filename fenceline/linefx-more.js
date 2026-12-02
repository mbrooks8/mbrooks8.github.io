// More pencil looks for linefx.js (it passed 500 lines): one function draws one fence piece, like the cases there.
// Each gets (ctx, P): P = { ax, ay, bx, by, col, w, seed, t (ms or null for a still picture), clock, accent, night,
// age, part ('line' | 'over' | null for looks that move on top of a still line), fresh (drawing in), L (length),
// ux, uy, nx, ny (along and across), at(p, o) -> point p of the way along and o across, grow(i, n), wave(k) }.
// A look that moves is named in MORE_ANIMATED (and MORE_ON_TOP when its line itself stays still); one that draws in, in MORE_DRAWS_IN.
import { blend } from './sketch.js';
import { seg, dot, star } from './linefx.js';

export const MORE_ANIMATED = ['gilded'];
export const MORE_ON_TOP = ['gilded'];
export const MORE_DRAWS_IN = [];

export const MORE_FX = {
  /** Racing stripe (the gift for 25 race wins): a wide band with a pale stripe down the middle and a chequered start. */
  racing(ctx, { ax, ay, bx, by, col, w, L, at, night }) {
    seg(ctx, ax, ay, bx, by, col, w * 1.35, 0.95);
    seg(ctx, ...at(0.04), ...at(0.96), night ? '#2A2520' : '#FFF8EC', w * 0.34, 0.95, 'butt');
    // The chequers: two rows of little squares across the first bit of the piece.
    const q = w * 0.45, n = 3, dark = night ? '#2A2520' : '#3A3430', pale = night ? '#F4EEE6' : '#FFFFFF';
    ctx.save();
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
      const [x0, y0] = at((i * q) / L, (j - 1.5) * q), [x1, y1] = at(((i + 1) * q) / L, (j - 1.5) * q), [x2, y2] = at(((i + 1) * q) / L, (j - 0.5) * q), [x3, y3] = at((i * q) / L, (j - 0.5) * q);
      ctx.fillStyle = (i + j) % 2 ? dark : pale; ctx.globalAlpha = 0.95;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  },
  /** Golden loop (the gift for 1,000 puzzles): a gilded band, a glint that keeps sweeping along it, and a slow star on each piece. */
  gilded(ctx, { ax, ay, bx, by, col, w, seed, t, clock, accent, night, part, at }) {
    if (part !== 'over') {
      const g = ctx.createLinearGradient(...at(0, -w * 0.65), ...at(0, w * 0.65));
      g.addColorStop(0, blend(col, '#000000', 0.3)); g.addColorStop(0.45, blend(col, '#FFFFFF', night ? 0.35 : 0.5)); g.addColorStop(1, blend(col, '#000000', 0.15));
      seg(ctx, ax, ay, bx, by, g, w * 1.2, 1);
      dot(ctx, ax, ay, w * 0.42, blend(col, '#000000', 0.25)); dot(ctx, bx, by, w * 0.42, blend(col, '#000000', 0.25)); // a rivet at each dot
    }
    if (part === 'line') return;
    const p = t == null ? 0.6 : ((clock / 1500 + (seed % 9) * 0.11) % 1.6); // the glint: across in a second, then a rest
    if (p < 1) seg(ctx, ...at(Math.max(0, p - 0.16), -w * 0.12), ...at(p, -w * 0.12), '#FFFFFF', w * 0.4, 0.9 * Math.sin(p * Math.PI));
    const s = t == null ? 0.8 : Math.pow((Math.sin(clock / 700 + seed * 1.7) + 1) / 2, 2), [x, y] = at(0.3 + ((seed * 7) % 40) / 100, -w * 0.85);
    star(ctx, x, y, w * (0.5 + 0.9 * s), accent, 0.4 + 0.6 * s);
  },
};
