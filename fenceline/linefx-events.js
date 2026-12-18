// The event pencils' lines (event-packs.js EV_LINES): one engine draws them all from a few words each, so an event
// brings a new pencil as data, not code. Called by linefx.js like its other looks, with the same P (see linefx-more.js).
// A line is a [base] with the event's own little drawing ([g]) stamped along it:
//   base: 'line' | 'thin' | 'wave' | 'zig' | 'double' | 'dash' | 'dots' | 'band'
//   every: how far apart the stamps are (in line widths), size: how big, side: 'on' the line | 'alt' (one side, then
//   the other) | 'hang' (under it, upright) | 'top' (over it, upright), fill: 'col' (the pencil's colour) or its accent,
//   grow: true = the stamps pop in one after another when a piece is drawn (the draw-in pencils),
//   move: the always-moving pencils: 'slide' (one glides along each piece), 'twinkle' (they swell in turn),
//         'swing' (they rock), 'float' (they lift off the line and fade); period: how long one round takes (ms).
import { pencilLine, blend } from './sketch.js';
import { seg, dot, strokePath, shaped, pop } from './linefx.js';
import { EV_LINES } from './event-packs.js';
import { drawGlyph } from './event-canvas.js';
import { critterSpec, critterFill, stampEdge } from './event-critters.js';
import { stillPose } from './critters-draw.js';

function base(ctx, kind, { ax, ay, bx, by, col, w, seed, L, at, night }) {
  if (kind === 'thin') return pencilLine(ctx, ax, ay, bx, by, col, w * 0.5, seed);
  if (kind === 'wave' || kind === 'zig') {
    const n = Math.max(2, Math.round(L / (w * 2.6))) * 2, pts = [];
    for (let i = 0; i <= n * 3; i++) { const p = i / (n * 3); pts.push([p, (kind === 'wave' ? Math.sin(p * n * Math.PI) : (Math.abs(((p * n) % 2) - 1) * 2 - 1)) * w * 0.42]); }
    return strokePath(ctx, shaped(ax, ay, bx, by, kind === 'wave' ? pts : pts.filter((_, i) => i % 3 === 0)), col, w * 0.7, seed);
  }
  if (kind === 'double') { for (const o of [-0.42, 0.42]) seg(ctx, ...at(0, o * w), ...at(1, o * w), col, w * 0.34, 0.95); return undefined; }
  if (kind === 'dash') { const n = Math.max(2, Math.round(L / (w * 2.4))); for (let i = 0; i < n; i++) seg(ctx, ...at((i + 0.18) / n), ...at((i + 0.72) / n), col, w * 0.8, 0.95); return undefined; }
  if (kind === 'dots') { const n = Math.max(3, Math.round(L / (w * 1.5))); for (let i = 0; i < n; i++) dot(ctx, ...at((i + 0.5) / n), w * 0.4, col, 0.95); return undefined; }
  if (kind === 'band') { seg(ctx, ax, ay, bx, by, col, w * 1.25, 0.95); seg(ctx, ...at(0.03), ...at(0.97), blend(col, night ? '#1E1B18' : '#FFFFFF', 0.6), w * 0.3, 0.9, 'butt'); return undefined; }
  return pencilLine(ctx, ax, ay, bx, by, col, w * 0.9, seed);
}

/** One fence piece in event look [fx]. */
export function eventFx(ctx, fx, P) {
  const S = EV_LINES[fx];
  if (!S) return pencilLine(ctx, P.ax, P.ay, P.bx, P.by, P.col, P.w, P.seed);
  const { col, w, seed, L, at, ux, uy, t, clock, accent, night, part, grow } = P;
  // A look with board creatures (event-critters.js) is a calm line: its stamps stay still, or are the creatures.
  const C = critterSpec(fx), move = C ? null : S.move;
  if (part !== 'over') { ctx.save(); base(ctx, S.base, P); ctx.restore(); }
  if (!S.g || (C && part === 'over')) return undefined;
  // Stamps that move are drawn on top each frame; still ones stay in the board's saved picture with the line.
  const moving = !!move && move !== 'slide';
  const stamps = C ? C.keep : !S.only && (part == null || (part === 'line' ? !moving : moving));
  const gs = w * (S.size || 1.5) * 1.7, n = Math.max(1, Math.round(L / (w * (S.every || 4))));
  const fill = S.fill === 'col' ? col : accent, edge = stampEdge(col, fill, night), ang = Math.atan2(uy, ux);
  const still = t == null;
  // A look of lights (spec glow) at night: a soft light round each stamp all the time, not only when a wave passes.
  const halo = C && C.glow && night && part !== 'over';
  const stamp = (x, y, size, turn, a = 0.96) => {
    if (halo) dot(ctx, x, y, size * 0.46, accent, 0.16 * a);
    ctx.save(); ctx.translate(x, y); if (turn) ctx.rotate(turn); ctx.globalAlpha = a; drawGlyph(ctx, S.g, size, fill, edge, Math.max(1.3, 24 / size)); ctx.restore();
  };
  if (stamps) {
    for (let i = 0; i < n; i++) {
      const g = S.grow ? pop(grow(i, n)) : 1;
      if (g <= 0) continue;
      const p = (i + 0.5) / n, side = S.side === 'alt' ? (i % 2 ? 1 : -1) : 0;
      let [x, y] = at(p, side * w * 0.95), turn = S.side === 'hang' || S.side === 'top' ? 0 : ang + (side > 0 ? Math.PI : 0), size = gs * g, a = 0.96;
      if (S.side === 'hang') y += gs * 0.52; else if (S.side === 'top') y -= gs * 0.52;
      const ph = (seed * 0.7 + i * 1.9) % 6.283, c = still ? 0 : clock / (S.period || 1600) * 6.283;
      if (move === 'twinkle') { const k = still ? (i % 2 ? 1 : 0.55) : 0.5 + 0.5 * Math.sin(c + ph); size *= 0.6 + 0.55 * k; a = 0.55 + 0.45 * k; }
      if (move === 'swing') turn += (still ? 0.18 : Math.sin(c + ph) * 0.4);
      if (move === 'float') { const k = still ? 0.35 : ((clock / (S.period || 2600) + ph / 6.283) % 1); y -= k * w * 3.2; x += Math.sin(k * 6.283 + ph) * w * 0.6; a = 0.95 * Math.sin(Math.min(1, k * 1.15) * Math.PI); size *= 0.7 + 0.4 * k; }
      stamp(x, y, size, turn, a);
    }
  }
  // On the board the creatures are the board's own (board-critters.js, part 'calm'); a still picture shows them resting.
  if (C) { if (part !== 'calm') stillPose(ctx, C, P, critterFill(C, col, accent), edge); return undefined; }
  if (move === 'slide' && part !== 'line') {
    // One glides along each piece, fading in and out at its dots, each piece in its own time.
    const q = still ? 0.5 : (clock / (S.period || 2200) + (seed % 7) / 7) % 1, fade = Math.min(1, q * 6, (1 - q) * 6);
    const [x, y] = at(seed % 2 ? q : 1 - q, still ? 0 : Math.sin(clock / 260 + seed) * w * 0.25);
    stamp(x, y, gs * 1.15, S.side === 'hang' || S.side === 'top' ? 0 : ang + (seed % 2 ? 0 : Math.PI), 0.97 * fade);
  }
  return undefined;
}
