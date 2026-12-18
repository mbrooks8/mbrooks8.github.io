// How the Shop's own Fills come in (Michael, 2026-12-18, the Fill picker page: every ticked card). Before, all
// fourteen arrived by the same top-to-bottom wipe; now each moves in one of eight ways, the same kinds of motion the
// event Fills have (winfx-ev-fill.js). The motion only decides which part of a cell shows, and how it is turned or
// sized, at a moment: the picture itself is the finished cell (winfx-fill.js fillCell with no [at]), so the finished
// board is exactly what it was, and the numbers read as easily. Drawn from the clock alone, one cell at a time (no
// state between frames, no Math.random), so a replay video draws the same thing.
//   spread  hatch, cross      coloured in outwards from the player's last fence piece, a soft pencil edge in front
//   flood   wash, pond         rises from the bottom of the loop like water, with a wavy moving top
//   flood   goldfish           the same, quicker; then the fish plop in from above and start to circle (fillLive)
//   flip    gingham, mosaic    squares turn over like cards along a diagonal, with a small bounce
//   grow    meadow, pine       grass and trees spring up from the bottom row upwards
//   blink   dots, nightsky     each square lights up at its own moment with a small flash; the stars twinkle after
//   bloom   bloom              each bloom spreads from its own drop like paint on wet paper
//   wind    yarn               wound in square by square from the fence to the middle, row by row in each square
//   sun     sunbeam            light breaks in from the loop's top corner and spreads with a few soft rays
import { blend } from './sketch.js';

export const SHOP_FILL_MOTIONS = {
  hatch: 'spread', cross: 'spread', wash: 'flood', pond: 'flood', goldfish: 'flood', gingham: 'flip', mosaic: 'flip',
  meadow: 'grow', pine: 'grow', dots: 'blink', nightsky: 'blink', bloom: 'bloom', yarn: 'wind', sunbeam: 'sun',
};

const TAU = Math.PI * 2;
const c01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const eo = x => 1 - Math.pow(1 - c01(x), 3);
const bump = x => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x));
const backOut = x => { if (x <= 0) return 0; if (x >= 1) return 1; const y = x - 1; return 1 + 2.7 * y * y * y + 1.7 * y * y; };
const bounceOut = x => {
  x = c01(x);
  if (x < 1 / 2.75) return 7.5625 * x * x;
  if (x < 2 / 2.75) { x -= 1.5 / 2.75; return 7.5625 * x * x + 0.75; }
  if (x < 2.5 / 2.75) { x -= 2.25 / 2.75; return 7.5625 * x * x + 0.9375; }
  x -= 2.625 / 2.75; return 7.5625 * x * x + 0.984375;
};
/** A steady 0..1 from a cell's seed. */
const hash = (seed, k) => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
/** The bloom's own spot in the cell: the first spot winfx-fill.js's bloom takes from the cell's seed. */
function bloomSpot(rnd, l, t, w, h) {
  const a = rnd() * 6.2832, d = 0.3 + rnd() * 0.14;
  return [l + w * (0.5 + Math.cos(a) * d), t + h * (0.5 + Math.sin(a) * d * 0.95)];
}
/** The water's moving top across x, at [level]. */
const waveAt = (x, level, amp, ms) => level + Math.sin(x * 0.11 + ms / 170) * amp + Math.sin(x * 0.047 - ms / 260) * amp * 0.6;

/** When cell [seed] of Night sky has blinked on, 0..1, [k] into the Fill (fillLive waits for it before it twinkles). */
export const blinkShown = (seed, k) => c01((k - hash(seed, 2) * 0.72) / 0.12);

/**
 * One cell of a Shop Fill while it moves: [id] the Fill, [box] the cell ({ l, t, r, b }; the caller clips to the cell),
 * [color] the player's pencil, [seed] the cell's own, [at] where the Fill is (winfx-fill.js fillFrame), [rnd] a fresh
 * rng(seed) and [finished] draws the finished cell. Returns false when the Fill is over (the caller draws it whole).
 */
export function drawShopFillMotion(ctx, id, box, color, seed, night, at, rnd, finished) {
  const how = SHOP_FILL_MOTIONS[id];
  if (!how || !at || !(at.k < 1)) return false;
  const { l, t, r, b } = box, w = r - l, h = b - t, m = Math.min(w, h), k = Math.max(0, at.k), cx = l + w / 2, cy = t + h / 2;
  ctx.save();
  if (how === 'spread' || how === 'bloom') {
    const q = how === 'spread' ? c01((k - at.d * 0.7) / 0.3) : c01((k - at.d * 0.4 - hash(seed, 5) * 0.25) / 0.35);
    if (q >= 1) finished();
    else if (q > 0) {
      const [px, py] = how === 'spread' ? [Math.max(l, Math.min(r, at.ox)), Math.max(t, Math.min(b, at.oy))] : bloomSpot(rnd, l, t, w, h);
      const R = eo(q) * Math.hypot(w, h) * (how === 'spread' ? 1.05 : 1.1);
      ctx.save(); ctx.beginPath(); ctx.arc(px, py, R, 0, TAU); ctx.clip(); finished(); ctx.restore();
      // the edge in front: a soft pencil line (spread), or the darker rim of wet paint (bloom)
      ctx.globalAlpha = (how === 'spread' ? 0.3 : 0.35) * (1 - q); ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, m * (how === 'spread' ? 0.05 : 0.04));
      ctx.beginPath(); ctx.arc(px, py, R, 0, TAU); ctx.stroke();
    }
  } else if (how === 'flood') {
    const kk = id === 'goldfish' ? c01(k / 0.55) : k;
    const level = at.T + (at.B - at.T) * (1.12 - 1.35 * eo(kk)), amp = m * 0.08 * (1 - kk);
    if (level - amp * 1.6 <= t) finished();
    else if (level - amp * 1.6 < b) {
      const n = 6;
      ctx.save(); ctx.beginPath(); ctx.moveTo(l - 1, b + 1);
      for (let i = 0; i <= n; i++) ctx.lineTo(l + w * i / n, waveAt(l + w * i / n, level, amp, at.ms));
      ctx.lineTo(r + 1, b + 1); ctx.closePath(); ctx.clip(); finished(); ctx.restore();
      ctx.globalAlpha = 0.7; ctx.strokeStyle = id === 'wash' ? blend(color, '#FFFFFF', 0.45) : '#FFFFFF'; ctx.lineWidth = Math.max(1, m * 0.045); ctx.lineCap = 'round';
      ctx.beginPath(); // its moving top
      for (let i = 0; i <= n; i++) { const x = l + w * i / n; if (i) ctx.lineTo(x, waveAt(x, level, amp, at.ms)); else ctx.moveTo(x, waveAt(x, level, amp, at.ms)); }
      ctx.stroke();
    }
  } else if (how === 'flip') {
    const q = c01((k - (at.u + at.v) * 0.5 * 0.72) / 0.26), s = Math.cos(q * Math.PI);
    const land = 1 + 0.08 * bump((q - 0.7) / 0.3); // the little bounce as it lands
    ctx.translate(cx, cy); ctx.scale(Math.max(0.02, Math.abs(s)) * (s > 0 ? 1 : land), s > 0 ? 1 : land); ctx.translate(-cx, -cy);
    if (s > 0) { // the card's back: plain, with a border
      const g = m * 0.06, rr = m * 0.1, x = l + g, y = t + g, W = w - 2 * g, H = h - 2 * g;
      ctx.beginPath(); ctx.moveTo(x + rr, y); ctx.arcTo(x + W, y, x + W, y + H, rr); ctx.arcTo(x + W, y + H, x, y + H, rr); ctx.arcTo(x, y + H, x, y, rr); ctx.arcTo(x, y, x + W, y, rr); ctx.closePath();
      ctx.globalAlpha = 0.07 + 0.05 * k; ctx.fillStyle = color; ctx.fill();
      ctx.globalAlpha = 0.3; ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.8, m * 0.035); ctx.stroke();
    } else finished();
  } else if (how === 'grow') {
    const q = c01((k - (1 - at.v) * 0.68 - hash(seed, 3) * 0.05) / 0.3);
    if (q > 0) { // springs up from the cell's foot, a touch narrow at first
      const s = backOut(q);
      ctx.translate(cx, b); ctx.scale(0.7 + 0.3 * Math.min(1, s), s); ctx.translate(-cx, -b);
      finished();
    }
  } else if (how === 'blink') {
    const q = k - hash(seed, 2) * 0.72, p = blinkShown(seed, k);
    if (p > 0) { // opens from the middle with a spring
      const R = backOut(p) * Math.hypot(w, h) * 0.55;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip(); finished(); ctx.restore();
    }
    const f = bump(q / 0.2); // and a small flash
    if (f > 0.02) { ctx.globalAlpha = (night ? 0.3 : 0.4) * f; ctx.fillStyle = id === 'nightsky' ? '#FFFFFF' : '#FFE08A'; ctx.beginPath(); ctx.arc(cx, cy, m * 0.42 * (0.6 + 0.4 * f), 0, TAU); ctx.fill(); }
  } else if (how === 'wind') {
    const q = c01((k - at.ring * 0.62 - hash(seed, 4) * 0.08) / 0.3);
    if (q >= 1) finished();
    else if (q > 0) { // row after row of stitches, top to bottom, with the strand at the row being knitted
      const y = t + h * eo(q);
      ctx.save(); ctx.beginPath(); ctx.rect(l - 1, t - 1, w + 2, y - t + 1); ctx.clip(); finished(); ctx.restore();
      ctx.globalAlpha = 0.5 * (1 - q); ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, m * 0.04); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(l, y); ctx.quadraticCurveTo(cx, y + h * 0.08, r, y); ctx.stroke();
    }
  } else if (how === 'sun') {
    const far = Math.hypot(at.R - at.L, at.B - at.T), q = c01(k / 0.85), R = eo(q) * far * 1.08;
    ctx.save(); ctx.beginPath(); ctx.arc(at.L, at.T, R, 0, TAU); ctx.clip(); finished(); ctx.restore();
    // a few soft rays from the corner, and the bright edge of the light
    const ray = bump(k);
    ctx.lineCap = 'round'; ctx.strokeStyle = night ? '#FFC98A' : '#FFE08A';
    for (let i = 0; i < 4; i++) {
      const a = 0.25 + i * 0.36 + Math.sin(at.ms / 700 + i) * 0.03;
      ctx.globalAlpha = (night ? 0.12 : 0.2) * ray; ctx.lineWidth = far * 0.05;
      ctx.beginPath(); ctx.moveTo(at.L, at.T); ctx.lineTo(at.L + Math.cos(a) * R, at.T + Math.sin(a) * R); ctx.stroke();
    }
    ctx.globalAlpha = 0.4 * (1 - q); ctx.lineWidth = Math.max(1, m * 0.06); ctx.beginPath(); ctx.arc(at.L, at.T, R, 0, TAU); ctx.stroke();
  }
  ctx.restore();
  return true;
}

/**
 * How far fillLive's moving part of cell [seed] has come in, 0..1, [since] ms after the Fill began (Infinity: it is
 * over): the goldfish plop in once the water is in, Night sky's stars twinkle once their square is lit, Sunbeam's
 * shimmer waits for the light. [fillMs] is the Fill's length.
 */
export function liveShown(id, seed, since, fillMs) {
  if (!(since < fillMs)) return 1;
  const k = Math.max(0, since / fillMs);
  if (id === 'nightsky') return blinkShown(seed, k);
  if (id === 'sunbeam') return c01((k - 0.7) / 0.3);
  if (id === 'goldfish') return c01((k - 0.5 - hash(seed, 6) * 0.25) / 0.25);
  return 1;
}
/** A goldfish's drop from above while it plops in ([q] liveShown): how far above its circle it still is, in cell radii. */
export const fishDrop = q => (1 - bounceOut(q)) * 1.6;
