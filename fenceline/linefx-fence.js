// Moving pencils that move along the whole fence, not each piece on its own (Michael's picks from the pencil quality
// review, 2026-12-18): Comet (a comet or two running round), Lantern parade (paper lanterns walking in a line),
// Heartbeat (a ba-dum passing from piece to piece) and Fairy lights (a glow sweeping round), and Confetti, whose bits
// turn over and now and then flutter off. Called by linefx.js like linefx-more.js, with the same P plus P.path: where
// the piece sits along its fence ({ k, n, fwd, closed }, fence-path.js), or null (one piece alone: each piece then
// keeps to itself, as a still picture or a shelf's one piece does).
import { blend } from './sketch.js';
import { dot, star, heart, ease } from './linefx.js';

/** The looks here that need P.path (board-draw.js works it out only for these). */
export const FENCE_LOOKS = new Set(['comet', 'lanterns', 'heartbeat', 'lights']);
/**
 * Looks that move fast enough to look jumpy at the usual 18 steps a second (Michael, 2026-12-20: "this animation for the
 * comet pencil is laggy"): while one is on screen the layer over the board steps on every frame (board-draw.js afterFrame).
 */
export const GLIDES = new Set(['comet']);

const TAU = Math.PI * 2;
const wrap = (v, m) => ((v % m) + m) % m;
const hash = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7 + 1.3) * 43758.5453; return x - Math.floor(x); };
const BULBS = ['#E8505B', '#F2B33D', '#4CAF7A', '#4A8FD6'];
const CONFETTI = ['#E8505B', '#F2B33D', '#4CAF7A', '#4A8FD6', '#A863C9'];

/** Comets: pieces a second, how long the tail is (pieces), and one more comet for every this many pieces of fence. */
export const COMET = { speed: 2.2, tail: 1.3, per: 40 };
/** Lantern parade: pieces a second, and pieces between lanterns. */
export const LANTERNS = { speed: 0.45, space: 1.7 };
/** Heartbeat: one beat (ms), and how much later each next piece beats (ms). */
export const BEAT = { ms: 1400, step: 80 };

/** The run position [s] (in pieces along the fence) as a point on this piece, or null when it is on another piece. */
function onPiece(P, s) {
  const { k, n, fwd, closed } = P.path;
  if (closed) s = wrap(s, n);
  const local = s - k;
  if (local < 0 || local >= 1) return null;
  return fwd ? local : 1 - local;
}
/** Quick on the straights, a little slower through each dot: where a steady [x] pieces along puts a comet. */
const eased = x => { const f = wrap(x, 1); return Math.floor(x) + f - 0.45 * Math.sin(TAU * f) / TAU; };

export const FENCE_FX = {
  comet(ctx, P) {
    const { at, w, accent, night, t, clock, fresh, age, path } = P;
    if (P.part === 'line') return;
    const head = (hx, hy) => {
      dot(ctx, hx, hy, w * 1.35, accent, 0.28);
      dot(ctx, hx, hy, w * 0.72, blend(accent, '#FFFFFF', night ? 0.75 : 0.35), 1);
      star(ctx, hx, hy, w * 1.15, accent, 0.95);
    };
    // A new piece: the comet zips along it once as it is drawn.
    if (fresh && age < 600) { const p = ease(age / 600); for (let j = 5; j >= 1; j--) { const q = p - j * 0.09; if (q > 0) dot(ctx, ...at(q), w * (0.3 + 0.12 * (5 - j)), accent, 0.15 + 0.12 * (5 - j)); } head(...at(p)); }
    if (!path) {
      // One piece on its own (a shelf picture): the comet sits two thirds along it, its tail behind.
      if (fresh) return;
      for (let j = 10; j >= 0; j--) { const q = 0.65 - j * 0.05, k = 1 - j / 11; if (q > 0) dot(ctx, ...at(q), w * (0.25 + 0.9 * k), accent, 0.15 + 0.7 * k * k); }
      head(...at(0.65));
      return;
    }
    const { n, closed, fwd } = path, count = 1 + Math.floor(n / COMET.per), ring = closed ? n : n + COMET.tail + 1;
    for (let i = 0; i < count; i++) {
      const x = (t == null ? n * 0.3 : clock / 1000 * COMET.speed) + i * ring / count;
      const h = eased(wrap(x, ring)) - (closed ? 0 : 0.5);
      // The tail: dots behind the head, thinning out, on whichever piece they fall.
      for (let j = 12; j >= 1; j--) {
        const s = h - COMET.tail * j / 12, p = (closed || (s >= 0 && s < n)) ? onPiece(P, s) : null;
        if (p == null) continue;
        const q = 1 - j / 13;
        dot(ctx, ...at(p, (j % 2 ? 1 : -1) * w * 0.12 * (1 - q)), w * (0.25 + 0.9 * q), accent, 0.12 + 0.68 * q * q);
      }
      const p = (closed || (h >= 0 && h < n)) ? onPiece(P, h) : null;
      if (p != null) {
        // Two sparks shed just behind it.
        for (let k = 0; k < 2; k++) { const q = p - (fwd ? 1 : -1) * (0.2 + 0.22 * k); if (q > 0 && q < 1) dot(ctx, ...at(q, (k ? 1 : -1) * w * 0.9), w * 0.2, accent, 0.7 - 0.25 * k); }
        head(...at(p));
      }
    }
  },

  lanterns(ctx, P) {
    const { at, w, col, accent, night, t, clock, path } = P;
    if (P.part === 'line') return;
    // A paper lantern hanging from the cord at (x, y): a cap, a round body with a light inside, a tassel; it sways.
    const lantern = (x, y, sway, glow, a = 1) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(sway); ctx.globalAlpha = a;
      const cy = w * 1.3, rx = w * 0.8, ry = w * 1.0, dark = blend(col, '#000000', night ? 0 : 0.2);
      ctx.fillStyle = '#FFC46B'; ctx.globalAlpha = a * (night ? 0.3 : 0.14) * glow; ctx.beginPath(); ctx.arc(0, cy, w * 1.9, 0, TAU); ctx.fill();
      ctx.globalAlpha = a;
      ctx.strokeStyle = dark; ctx.lineWidth = Math.max(0.7, w * 0.12); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, cy - ry); ctx.stroke();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.ellipse(0, cy, rx, ry, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = blend(accent, '#FFF3C4', 0.6); ctx.globalAlpha = a * (0.55 + 0.4 * glow); ctx.beginPath(); ctx.ellipse(0, cy, rx * 0.45, ry * 0.75, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = a; ctx.fillStyle = dark;
      ctx.fillRect(-rx * 0.55, cy - ry - w * 0.08, rx * 1.1, w * 0.22); ctx.fillRect(-rx * 0.45, cy + ry - w * 0.12, rx * 0.9, w * 0.2);
      ctx.strokeStyle = accent; ctx.beginPath(); ctx.moveTo(0, cy + ry); ctx.lineTo(0, cy + ry + w * 0.5); ctx.stroke();
      ctx.restore();
    };
    const sway = i => (t == null ? 0.08 : Math.sin(clock / 520 + i * 1.3) * 0.2);
    const glow = i => (t == null ? 0.8 : 0.65 + 0.35 * Math.sin(clock / 700 + i * 2.1));
    if (!path) { lantern(...at(0.5), sway(P.seed), glow(P.seed)); return; }
    // The parade: lanterns a steady step apart, walking slowly round; on a fence with ends they come in at one end
    // and fade out at the other.
    const { n, closed } = path, go = t == null ? 0 : clock / 1000 * LANTERNS.speed;
    const m = closed ? Math.max(1, Math.round(n / LANTERNS.space)) : Math.max(1, Math.ceil((n + LANTERNS.space) / LANTERNS.space));
    const gap = closed ? n / m : LANTERNS.space, ring = closed ? n : m * gap;
    for (let i = 0; i < m; i++) {
      const s = wrap(go + i * gap, ring) - (closed ? 0 : gap * 0.5);
      if (!closed && (s < 0 || s >= n)) continue;
      const p = onPiece(P, s);
      if (p == null) continue;
      const fade = closed ? 1 : Math.min(1, (s + 0.01) / 0.4, (n - s) / 0.4);
      lantern(...at(p), sway(i), glow(i), fade);
    }
  },

  heartbeat(ctx, P) {
    const { at, w, accent, t, clock, seed, path } = P;
    if (P.part === 'line') return;
    // A ba-dum: two quick thumps and a rest, starting from the fence's first piece and passing along it.
    const delay = path ? path.k * BEAT.step : (seed % 17) * BEAT.step;
    const a = t == null ? 160 : wrap(clock - delay, BEAT.ms);
    const b = Math.exp(-(((a - 90) / 45) ** 2)) + 0.65 * Math.exp(-(((a - 290) / 45) ** 2));
    for (let k = 0; k < 2; k++) {
      const [x, y] = at(0.3 + 0.4 * k, (k ? 1 : -1) * w * 0.8);
      if (b > 0.45) dot(ctx, x, y, w * (1 + 0.5 * b), accent, 0.12 * b);
      heart(ctx, x, y, w * (0.62 + 0.5 * b), accent, 0.75 + 0.25 * Math.min(1, b));
    }
  },

  confetti(ctx, P) {
    const { at, w, t, clock, seed } = P;
    if (P.part === 'line') return;
    // Three paper bits a piece that turn over as they catch the light; now and then one flutters off and falls away,
    // and a new one is there when it has gone.
    for (let i = 0; i < 3; i++) {
      const id = seed * 3 + i, per = 5200 + hash(id) * 3200, ph = t == null ? 0.3 : wrap(clock / per + hash(id, 2), 1);
      const off = ph > 0.86 ? (ph - 0.86) / 0.14 : 0, back = ph < 0.04 ? ph / 0.04 : 1;
      const [x0, y0] = at(0.2 + 0.3 * i, (i % 2 ? 1 : -1) * w * 0.75);
      const x = x0 + Math.sin(off * 6 + id) * w * 1.2 * off, y = y0 + off * off * w * 7;
      const flip = t == null ? 0.7 : clock / (280 + hash(id, 3) * 300) + id;
      ctx.save(); ctx.globalAlpha = (1 - off * 0.95) * back; ctx.translate(x, y); ctx.rotate(hash(id, 4) * TAU + off * 4);
      ctx.scale(1, Math.max(0.2, Math.abs(Math.cos(flip)))); ctx.fillStyle = CONFETTI[(seed + i) % 5];
      ctx.fillRect(-w * 0.42, -w * 0.24, w * 0.84, w * 0.48); ctx.restore();
    }
  },

  lights(ctx, P) {
    const { at, w, t, clock, seed, night, fresh, age, L, path } = P;
    if (P.part === 'line') return;
    // At night each bulb has a soft halo all the time and a brighter glow sweeps round the fence like a beacon; by day
    // a bulb has a dark rim so it shows on cream paper.
    const n = Math.max(2, Math.round(L / (w * 2.8)));
    const round = path ? Math.max(3500, path.n * 350) : 3500, headAt = t == null ? 0.3 : wrap(clock / round, 1);
    for (let i = 0; i < n; i++) {
      const k = (seed + i) % 4, [x, y] = at((i + 0.5) / n, (i % 2 ? 1 : -1) * w * 0.45);
      const base = night ? blend(BULBS[k], '#FFFFFF', 0.3) : BULBS[k];
      const on = fresh ? (age - i * (600 / n)) / 220 : 1;
      if (on <= 0) { dot(ctx, x, y, w * 0.3, '#9A8F80', 0.6); continue; }
      const flash = on < 1 ? Math.sin(on * Math.PI) : 0;
      const u = path ? (path.k + (path.fwd ? (i + 0.5) / n : 1 - (i + 0.5) / n)) / path.n : 0.5;
      const near = path ? Math.max(0, 1 - Math.abs(wrap(u - headAt + 0.5, 1) - 0.5) * (path.n > 12 ? 10 : 4)) : 0;
      const g = Math.max(flash, t == null ? 0.8 : 0.45 + 0.25 * (Math.sin(clock / 900 + k * 1.6 + i) + 1) / 2 + 0.5 * near);
      dot(ctx, x, y, w * (night ? 0.85 + 0.35 * g : 0.75 + 0.35 * g), base, night ? 0.14 + 0.22 * g : 0.1 + 0.18 * g);
      if (!night) dot(ctx, x, y, w * 0.5, blend(BULBS[k], '#000000', 0.45), 0.9);
      dot(ctx, x, y, w * 0.4, base, 0.75 + 0.25 * Math.min(1, g));
      if (night && g > 0.7) dot(ctx, x, y, w * 0.18, '#FFFFFF', (g - 0.7) * 2);
    }
  },
};
