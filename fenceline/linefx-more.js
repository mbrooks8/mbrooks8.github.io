// More pencil looks for linefx.js (it passed 500 lines): one function draws one fence piece, like the cases there.
// Each gets (ctx, P): P = { ax, ay, bx, by, col, w, seed, t (ms or null for a still picture), clock, accent, night,
// age, part ('line' | 'over' | null for looks that move on top of a still line), fresh (drawing in), L (length),
// ux, uy, nx, ny (along and across), at(p, o) -> point p of the way along and o across, grow(i, n), wave(k) }.
// A look that moves is named in MORE_ANIMATED (and MORE_ON_TOP when its line itself stays still); one that draws in, in MORE_DRAWS_IN.
import { pencilLine, rng, blend } from './sketch.js';
import { seg, dot, star, dayStar, strokePath, shaped } from './linefx.js';

export const MORE_ANIMATED = ['gilded', 'yarn'];
export const MORE_ON_TOP = ['gilded', 'yarn'];
export const MORE_DRAWS_IN = ['ivy', 'icicles'];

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
    (night ? star : dayStar)(ctx, x, y, w * (0.5 + 0.9 * s), accent, 0.4 + 0.6 * s);
  },
  // ---- The 2026-12-02 pencils (Michael's picks from the cosmetics audit) ----
  /** Pine: a brown twig with green needles fanning off both sides. */
  pine(ctx, { ax, ay, bx, by, col, w, seed, L, at, ux, uy, nx, ny, night }) {
    pencilLine(ctx, ax, ay, bx, by, blend(col, night ? '#C9A27A' : '#6B4A2A', 0.5), w * 0.5, seed);
    const n = Math.max(4, Math.round(L / (w * 1.5)));
    ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, w * 0.26); ctx.globalAlpha = 0.95; ctx.beginPath();
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
      const [x, y] = at((i + 0.3) / n), len = w * (1.25 + ((seed + i * 3) % 4) * 0.12);
      ctx.moveTo(x, y); ctx.lineTo(x + (ux * 0.75 + side * nx * 0.75) * len, y + (uy * 0.75 + side * ny * 0.75) * len);
    }
    ctx.stroke(); ctx.restore();
  },
  /** Ink: a fountain pen's line, swelling and thinning, with a blot where the nib landed and a few flecks. */
  ink(ctx, { col, w, seed, at }) {
    const rnd = rng(seed), N = 10;
    ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.globalAlpha = 0.96;
    for (let i = 0; i < N; i++) {
      ctx.lineWidth = w * (0.35 + 0.9 * Math.sin(((i + 0.5) / N) * Math.PI));
      ctx.beginPath(); ctx.moveTo(...at(i / N)); ctx.lineTo(...at((i + 1) / N)); ctx.stroke();
    }
    ctx.restore();
    dot(ctx, ...at(0.04 + rnd() * 0.05, (rnd() - 0.5) * w * 0.3), w * 0.62, col, 0.95);
    for (let i = 0; i < 3; i++) dot(ctx, ...at(0.1 + rnd() * 0.8, (rnd() < 0.5 ? -1 : 1) * w * (0.9 + rnd() * 0.9)), w * (0.1 + rnd() * 0.12), col, 0.85);
  },
  /** Washi tape: a strip of see-through tape with slanted pale stripes, both ends torn. */
  washi(ctx, { col, w, seed, L, at, night }) {
    const h = w * 1.05, teeth = 4, a = 0.03 + (seed % 3) * 0.01;
    ctx.save(); ctx.globalAlpha = night ? 0.55 : 0.5; ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(...at(a, -h)); ctx.lineTo(...at(0.97, -h));
    for (let i = 1; i <= teeth; i++) ctx.lineTo(...at(0.97 + (i % 2 ? 0.035 : 0), -h + (2 * h * i) / teeth));
    ctx.lineTo(...at(a, h));
    for (let i = teeth - 1; i >= 0; i--) ctx.lineTo(...at(a - (i % 2 ? 0.035 : 0), -h + (2 * h * i) / teeth));
    ctx.closePath(); ctx.fill(); ctx.clip();
    ctx.globalAlpha = 0.65; ctx.strokeStyle = blend(col, night ? '#1E1B18' : '#FFFFFF', 0.7); ctx.lineWidth = w * 0.3; ctx.beginPath();
    const n = Math.max(4, Math.round(L / (w * 1.1)));
    for (let i = -1; i <= n; i++) { ctx.moveTo(...at(i / n, -h)); ctx.lineTo(...at((i + 1.2) / n, h)); }
    ctx.stroke(); ctx.restore();
  },
  /** Ivy: a stem that bends from side to side, with three-pointed leaves; drawn in, the leaves open one after another. */
  ivy(ctx, { ax, ay, bx, by, col, w, seed, L, at, ux, uy, grow, night }) {
    const k = Math.max(2, Math.round(L / (w * 4.2)));
    strokePath(ctx, shaped(ax, ay, bx, by, Array.from({ length: 2 * k + 1 }, (_, i) => [i / (2 * k), (i % 2 ? (i % 4 === 1 ? 1 : -1) : 0) * w * 0.35])), blend(col, night ? '#FFFFFF' : '#000000', 0.18), w * 0.6, seed);
    const ang = Math.atan2(uy, ux), vein = blend(col, night ? '#1E1B18' : '#F4F0D8', 0.6);
    for (let i = 0; i < k; i++) {
      const side = i % 2 ? 1 : -1, [x, y] = at((i + 0.5) / k, side * w * 0.35), g = grow(i, k);
      if (g <= 0) continue;
      const s = w * 1.3 * g;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang + side * 1.2); ctx.globalAlpha = 0.95; ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(0.3 * s, 0); ctx.lineTo(0.45 * s, -0.62 * s); ctx.lineTo(0.85 * s, -0.3 * s); ctx.lineTo(1.5 * s, 0); ctx.lineTo(0.85 * s, 0.3 * s); ctx.lineTo(0.45 * s, 0.62 * s); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = vein; ctx.lineWidth = Math.max(0.7, w * 0.16); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1.2 * s, 0); ctx.moveTo(0.5 * s, 0); ctx.lineTo(0.55 * s, -0.42 * s); ctx.moveTo(0.5 * s, 0); ctx.lineTo(0.55 * s, 0.42 * s); ctx.stroke();
      ctx.restore();
    }
  },
  /** Icicles: an icy line with icicles hanging down the page; drawn in, each one grows to its length. */
  icicles(ctx, { ax, ay, bx, by, col, w, seed, L, at, ux, uy, nx, ny, accent, grow }) {
    pencilLine(ctx, ax, ay, bx, by, col, w * 0.9, seed);
    const n = Math.max(2, Math.round(L / (w * 1.9))), s = ny < 0 ? -1 : 1; // the side of the line that faces down the page
    for (let i = 0; i < n; i++) {
      const g = grow(i, n, x => Math.max(0, Math.min(1, x)));
      if (g <= 0) continue;
      const [x, y] = at((i + 0.5) / n), half = w * 0.42, len = w * (1.3 + ((seed * 3 + i * 5) % 7) * 0.28) * g;
      const tx = x + nx * s * w * 0.45, ty = y + ny * s * w * 0.45 + len;
      ctx.save(); ctx.globalAlpha = 0.92; ctx.fillStyle = accent; ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.7, w * 0.14); ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x - ux * half, y - uy * half); ctx.lineTo(x + ux * half, y + uy * half); ctx.lineTo(tx, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },
  /** Star pupil (the mastery marks' gift): a warm pencil line with a row of little gold stars stuck along it. */
  starpupil(ctx, { ax, ay, bx, by, col, w, seed, L, at, accent, night }) {
    pencilLine(ctx, ax, ay, bx, by, col, w * 0.8, seed);
    const n = Math.max(1, Math.round(L / (w * 5)));
    for (let i = 0; i < n; i++) {
      const [x, y] = at((i + 0.5) / n), r = w * (1.25 + ((seed + i * 3) % 3) * 0.12), turn = ((seed + i * 5) % 7) * 0.12 - 0.4;
      ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.46 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
      ctx.closePath(); ctx.globalAlpha = 0.97; ctx.fillStyle = accent; ctx.fill();
      ctx.strokeStyle = blend(col, night ? '#1E1B18' : '#000000', 0.25); ctx.lineWidth = Math.max(0.7, w * 0.16); ctx.lineJoin = 'round'; ctx.stroke();
      ctx.restore();
    }
  },
  /** Kitten yarn: a strand of yarn with a gentle wave; now and then a little ball of yarn rolls along it. */
  yarn(ctx, { ax, ay, bx, by, col, w, seed, t, clock, accent, night, part, L, at }) {
    if (part !== 'over') {
      const n = 14, pts = [];
      for (let i = 0; i <= n; i++) pts.push([i / n, Math.sin((i / n) * Math.PI * 2) * w * 0.3]);
      strokePath(ctx, shaped(ax, ay, bx, by, pts), col, w * 1.05, seed);
      // The twist of the strand: short pale marks slanting across it.
      const m = Math.max(4, Math.round(L / (w * 1.3)));
      ctx.save(); ctx.strokeStyle = blend(col, night ? '#1E1B18' : '#FFFFFF', 0.55); ctx.lineWidth = Math.max(0.8, w * 0.22); ctx.lineCap = 'round'; ctx.globalAlpha = 0.8; ctx.beginPath();
      for (let i = 0; i < m; i++) { const o = Math.sin(((i + 0.5) / m) * Math.PI * 2) * w * 0.3; ctx.moveTo(...at((i + 0.3) / m, o - w * 0.26)); ctx.lineTo(...at((i + 0.65) / m, o + w * 0.26)); }
      ctx.stroke(); ctx.restore();
    }
    if (part === 'line') return;
    // Now and then, each piece in its own time, a little ball of yarn rolls along the strand. It stays on the line,
    // so it never covers a number (Michael, 2026-12-02: the paw that reached in from the side did).
    const u = t == null ? (seed % 4 ? 1 : 0.5) : ((clock / 3600 + (seed % 13) / 13) % 1) / 0.45;
    if (u >= 1) return;
    const r = Math.min(w * 1.15, L * 0.22), fade = Math.min(1, u * 6, (1 - u) * 6), dir = seed % 2 ? 1 : -1, p = 0.1 + 0.8 * (dir > 0 ? u : 1 - u), [cx, cy] = at(p, 0);
    const wrapCol = blend(accent, night ? '#1E1B18' : '#5A4632', 0.55);
    // A loose end trails behind the ball, the way the Yarn pencil's ball has one (pencil review, 2026-12-18).
    ctx.save(); ctx.globalAlpha = 0.9 * fade; ctx.strokeStyle = accent; ctx.lineWidth = Math.max(0.8, r * 0.22); ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(...at(p, r * 0.6)); ctx.quadraticCurveTo(...at(p - dir * r * 1.6 / L, r * 1.3), ...at(p - dir * r * 2.6 / L, r * 0.5)); ctx.stroke(); ctx.restore();
    dot(ctx, cx, cy, r, accent, 0.98 * fade);
    // The wraps on the ball turn as it rolls: a wound ball, not a plain dot.
    const spin = (p * L) / r;
    ctx.save(); ctx.globalAlpha = 0.9 * fade; ctx.strokeStyle = wrapCol; ctx.lineWidth = Math.max(0.8, r * 0.2); ctx.lineCap = 'round';
    for (const k of [0, 1, 2, 3]) { const a = spin + k * 0.8; ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.9, r * (0.22 + 0.18 * k), a, 0.25, Math.PI - 0.25); ctx.stroke(); }
    ctx.lineWidth = Math.max(0.8, r * 0.14); ctx.beginPath(); ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  },
};
