// Drawing the board creatures (critters.js): each glyph is drawn once into a small sprite per size, colour and screen
// density, then copied, turned and squashed with one transform a creature. painter() makes the P an engine draws with
// (board units in, the board's pan and zoom applied here); stillPose() draws a look's creatures resting on one piece,
// for pictures that never move (the Shop's and event page's try-on lines, reduced motion previews).
import { drawGlyph } from './event-canvas.js';
import { stampsPer, stampSize } from './critters.js';
import { BOX } from './critters-move.js';

const sprites = new Map();
/** Sprites kept at most (the oldest go first). */
const MAX_SPRITES = 160;
/** A sprite is this much bigger than its glyph's box, so wide lines aren't cut off. */
const PAD = 1.3;
/** How wide a creature's paper-coloured rim is, as a share of its size. */
const HALO = 0.06;

/** Glyph [g] about [dpx] device pixels across, in [fill] with [edge] lines, as a canvas [B * PAD] across ({ c, B }). */
function sprite(g, dpx, fill, edge, dpr, halo = null) {
  const B = Math.max(4, Math.round(2 ** (Math.round(Math.log2(Math.max(1, dpx)) * 4) / 4))); // sizes in steps of about a fifth
  const key = g + '|' + B + '|' + fill + '|' + edge + '|' + dpr + '|' + halo;
  let s = sprites.get(key);
  if (s) { sprites.delete(key); sprites.set(key, s); return s; }
  const n = Math.ceil(B * PAD), c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d');
  x.translate(n / 2, n / 2);
  drawGlyph(x, g, B, fill, edge, Math.max(1.3, 24 / (B / dpr)));
  if (halo) {
    // A thin rim in the paper's colour all round the creature (its own shape, in [halo], behind it on every side).
    const rim = document.createElement('canvas'); rim.width = rim.height = n;
    const r = rim.getContext('2d'); r.drawImage(c, 0, 0); r.globalCompositeOperation = 'source-in'; r.fillStyle = halo; r.fillRect(0, 0, n, n);
    const out = document.createElement('canvas'); out.width = out.height = n;
    const o = out.getContext('2d'), d = Math.max(1, Math.round(B * HALO));
    for (let i = 0; i < 8; i++) o.drawImage(rim, Math.round(Math.cos(i * Math.PI / 4) * d), Math.round(Math.sin(i * Math.PI / 4) * d));
    o.drawImage(c, 0, 0);
    s = { c: out, B };
  } else s = { c, B };
  sprites.set(key, s);
  if (sprites.size > MAX_SPRITES) sprites.delete(sprites.keys().next().value);
  return s;
}

/**
 * The P an engine draws with, on [ctx] (whose transform is the board's dpr scale): [ox, oy, k] place board units on
 * the screen (css px = o + v * k), [U] is the board's edge length, [lw] the fence's width (css px), [fill]/[edge]/[accent]
 * the look's colours, [halo] the paper's colour for a rim round each creature (null: none), [seen(e)] whether piece e is on screen. Leaves the transform and alpha as it found them.
 */
export function painter(ctx, { ox, oy, k, U, dpr, t, lw, fill, edge, accent, seen, halo = null }) {
  const d = dpr, base = () => { ctx.setTransform(d, 0, 0, d, 0, 0); ctx.globalAlpha = 1; };
  return {
    t, k, lw, seen,
    /** Glyph [g] centred on (x, y), [size] edge lengths across, turned [rot], mirrored ([flip]), squashed upright by [sy] (across by [sx]). */
    paint(g, x, y, size, rot = 0, alpha = 1, flip = false, sy = 1, sx = 1) {
      const px = size * U * k;
      if (px < 1.5 || alpha <= 0.01) return;
      const s = sprite(g, px * d, fill, edge, d, halo), w = px * PAD, c = Math.cos(rot), n = Math.sin(rot), f = flip ? -sx : sx;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.setTransform(d * c * f, d * n * f, -d * n * sy, d * c * sy, d * (ox + x * k), d * (oy + y * k));
      ctx.drawImage(s.c, -w / 2, -w / 2, w, w);
    },
    /** A thin thread from (x0, y0) to (x1, y1). */
    line(x0, y0, x1, y1) {
      base(); ctx.strokeStyle = edge; ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(0.8, lw * 0.15);
      ctx.beginPath(); ctx.moveTo(ox + x0 * k, oy + y0 * k); ctx.lineTo(ox + x1 * k, oy + y1 * k); ctx.stroke();
    },
    /** A soft round light in the accent colour ([r] board units). */
    glow(x, y, r, alpha) {
      base(); ctx.globalAlpha = alpha; ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(ox + x * k, oy + y * k, Math.max(1, r * k), 0, 6.2832); ctx.fill();
    },
    /** A curl of steam rising from (x, y), [p] of the way through its life (0 to 1). */
    wisp(x, y, p, size) {
      base(); ctx.strokeStyle = edge; ctx.globalAlpha = 0.55 * (1 - p); ctx.lineWidth = Math.max(1, lw * 0.3); ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) { const q = i / 10; ctx.lineTo(ox + (x + Math.sin(q * 6 + p * 9) * size * 0.08) * k, oy + (y - (q * 0.7 + p * 0.5) * size) * k); }
      ctx.stroke();
    },
    end: base,
  };
}

/** A still picture of a look whose creatures travel shows one on about every this many pieces (1: every piece). */
export const poseEvery = S => S.eng === 'perch' || S.eng === 'walk' ? 3 : S.eng === 'drift' ? 2 : 1;

/**
 * One piece's creatures at rest, for still pictures ([P]: linefx's piece in screen px; [fill]/[edge]: the stamp colours).
 * Fliers, walkers and drifters sit on some pieces (P.part 'pose', or by the piece's seed), so a short try-on line shows
 * a few and a shelf's one piece always one.
 */
export function stillPose(ctx, S, P, fill, edge) {
  const { L, at, seed } = P, glyph = (g, x, y, px, turn = 0) => {
    ctx.save(); ctx.translate(x, y); if (turn) ctx.rotate(turn);
    drawGlyph(ctx, g, px, fill, edge, Math.max(1.3, 24 / px)); ctx.restore();
  };
  const sz = Math.min((S.size || 0.5) * BOX * L, 4 * P.w); // big ones (kites, hedgehogs) still fit a shelf's picture
  if (S.eng === 'perch' || S.eng === 'walk' || S.eng === 'drift') {
    // A picture that says which pieces get one (part 'pose', pencil-canvas.js: always its first piece, so a shelf's one
    // piece has its creature) has them there; otherwise about one piece in poseEvery() by its seed.
    const pick = P.part === 'pose' || (P.part == null && seed % poseEvery(S) === (S.eng === 'walk' ? 1 : 0));
    if (!pick) return;
    const [x, y] = at(S.eng === 'walk' ? 0.35 : S.eng === 'drift' ? 0.62 : 0.5);
    glyph(S.g, x, S.under ? y + sz * 0.5 : y - sz * 0.42, sz);
    if (S.carry) glyph(S.carry, x + sz * 0.25, y - sz * 0.9, sz * 0.45);
    return;
  }
  if (S.eng === 'spark') return; // its stamps stay on the line
  const n = stampsPer(S.line), s = stampSize(S.line) * (S.scale || 1) * L, side = S.line.side, ang = Math.atan2(P.uy, P.ux);
  for (let i = 0; i < n; i++) {
    const [x, y] = at((i + 0.5) / n);
    if (S.eng === 'grow') {
      const sd = side === 'alt' ? (i % 2 ? 1 : -1) : 0, [gx, gy] = at((i + 0.5) / n, sd * P.w * 0.95);
      const g = S.gs ? S.gs[2] : S.g;
      if (side === 'hang') glyph(g, x, y + s * 0.52, s); else if (side === 'top') glyph(g, x, y - s * 0.52, s);
      else glyph(g, gx, gy, s, ang + (sd > 0 ? Math.PI : 0));
      continue;
    }
    const a = (i % 2 ? 1 : -1) * 0.12, mode = S.mode || 'swing';
    if (mode === 'wobble') {
      // Where the line's own stamp sits (critters-stay.js spot): on the line, or either side of it in turn.
      const sd = side === 'alt' ? (i % 2 ? 1 : -1) : 0, [gx, gy] = at((i + 0.5) / n, sd * P.w * 0.95);
      glyph(S.g, gx, gy, s, (side === 'hang' || side === 'top' ? 0 : ang + (sd > 0 ? Math.PI : 0)) + a);
      continue;
    }
    const thread = mode === 'yoyo' || mode === 'spider', r = s * 0.55 * (thread ? 1.6 : 1), up = mode === 'sway' ? -1 : 1;
    if (thread) { ctx.save(); ctx.strokeStyle = edge; ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(0.8, P.w * 0.15); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + r - s * 0.4); ctx.stroke(); ctx.restore(); }
    glyph(S.g, x - Math.sin(a) * r * up, y + Math.cos(a) * r * up, s, a);
  }
}
