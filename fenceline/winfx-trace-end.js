// How a Trace ends (Michael, 2026-12-17: a win should hit the way Paper confetti does). When the loop closes:
// - a traveller does one trick where it stopped: the rocket blasts off, the train toots a heart of steam, the fish
//   leap out, the comet bursts into stars (the cat's jump is in its own drawing, winfx-trace.js);
// - what a Trace left on the loop (beads, stitches, leaves, mushrooms...) pops once more in a wave that runs round twice.
// Drawn from the clock alone like the Trace itself: [since] is the ms since the loop closed, [fade] the Trace's own.
import { rgba } from './sketch.js';

const clamp = k => Math.max(0, Math.min(1, k));
/** How long the wave takes to run once round the loop. It runs twice while the Trace fades. */
export const WAVE_MS = 620;
/**
 * How much the thing on dot [i] of [n] swells right now (0..1): a bump that runs round the loop, twice.
 * 0 while the Trace is still running.
 */
export const wave = (since, i, n) => {
  if (!(since > 0)) return 0;
  let w = 0;
  for (const lap of [0, 1]) { const x = (since / WAVE_MS - lap - i / Math.max(1, n)) * 5; if (x > 0 && x < 1) w = Math.max(w, Math.sin(x * Math.PI)); }
  return w;
};
/** Up and back down over [ms], [since] ms after the close: 0, 1 in the middle, 0. */
export const hopAt = (since, ms = 460) => (since > 0 && since < ms ? Math.sin(Math.PI * since / ms) : 0);

const dot = (ctx, x, y, r, style) => { ctx.fillStyle = style; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); };
/** Stars thrown out from [x, y], growing dim as they go. */
function starburst(ctx, x, y, since, u, style, n = 10, far = 9) {
  const k = since / 900;
  if (k <= 0 || k >= 1) return;
  const d = u * far * (1 - Math.pow(1 - k, 3)), q = u * 1.5 * (1 - k * 0.6);
  ctx.strokeStyle = style(1 - k); ctx.lineWidth = Math.max(1, u * 0.38); ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = i * 6.2832 / n + 0.3, cx = x + Math.cos(a) * d * (i % 2 ? 1 : 0.62), cy = y + Math.sin(a) * d * (i % 2 ? 1 : 0.62) + k * k * u * 2;
    ctx.moveTo(cx - q, cy); ctx.lineTo(cx + q, cy); ctx.moveTo(cx, cy - q); ctx.lineTo(cx, cy + q);
  }
  ctx.stroke();
}

/**
 * The trick of traveller [id] at [x, y], where it stopped: (ctx, since, u = the size its things are drawn at, night).
 * The alpha is the caller's: these stay bright while the rest of the Trace fades.
 */
export const TRICKS = {
  /** Lift-off: a ring of stars where it stood, and smoke hanging under the rocket as it climbs (the rocket is drawn by its Trace). */
  rocket(ctx, x, y, since, u, night) {
    starburst(ctx, x, y, since, u, a => rgba(night ? '#FFE9A8' : '#E3A32D', a), 10, 8);
    for (let j = 0; j < 7; j++) { const b = since - j * 60; if (b > 0 && b < 900) dot(ctx, x + Math.sin(j * 2.3) * u * 1.2, y - rise(b, u) + u * (3 + j * 0.9), u * (0.8 + j * 0.28), rgba(night ? '#DADADA' : '#A9A297', 0.6 * (1 - b / 900))); }
  },
  /** Toot: a heart of steam swells up out of the funnel. */
  train(ctx, x, y, since, u, night) {
    const k = since / 1100; if (k <= 0 || k >= 1) return;
    const r = u * 2.6 * Math.min(1, k * 3) * (1 + k * 0.4);
    ctx.save(); ctx.translate(x, y - u * (2.2 + k * 5));
    ctx.fillStyle = rgba(night ? '#F2D5DC' : '#E8A9B8', 0.85 * Math.min(1, (1 - k) * 2.2));
    ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.6, -r * 1.2, 0, -r * 0.35); ctx.bezierCurveTo(r * 0.6, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.9); ctx.fill();
    ctx.restore();
    for (const s of [-1, 1]) dot(ctx, x + s * u * (1.5 + k * 3), y - u * (1.5 + k * 3), u * 0.7 * (1 - k), rgba(night ? '#E6E6E6' : '#B9B2A6', 0.7 * (1 - k)));
  },
  /** The landing: a ring of little dashes where the cat comes down (its jump is in its drawing). */
  catwalk(ctx, x, y, since, u, night) {
    const k = (since - 420) / 380; if (k <= 0 || k >= 1) return;
    ctx.strokeStyle = rgba(night ? '#E9DCC8' : '#5A4632', 0.8 * (1 - k)); ctx.lineWidth = Math.max(1, u * 0.3); ctx.lineCap = 'round';
    ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i * 0.698, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(x + c * u * (2.6 + k * 2), y + s * u * (2.6 + k * 2)); ctx.lineTo(x + c * u * (3.4 + k * 3.4), y + s * u * (3.4 + k * 3.4)); } ctx.stroke();
  },
  /** The splash the fish leave as they leap out (their leap is in their drawing). */
  fish(ctx, x, y, since, u, night) {
    for (const at of [0, 520]) {
      const k = (since - at) / 520; if (k <= 0 || k >= 1) continue;
      for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.12 + i * 0.127), d = u * (1.5 + k * 4.5); dot(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d + k * k * u * 3, u * 0.42 * (1 - k * 0.5), rgba(night ? '#CFE6F5' : '#7FB6E0', 0.85 * (1 - k))); }
    }
  },
  /** The comet's head breaks into stars. */
  comet(ctx, x, y, since, u, night) {
    if (since < 260) dot(ctx, x, y, u * (1.4 + since / 60), rgba('#FFFFFF', 0.8 * (1 - since / 260)));
    starburst(ctx, x, y, since, u, a => rgba(night ? '#FFFFFF' : '#5B8FD9', a), 12, 10);
  },
};
/** How high the rocket is [since] ms after lift-off: slow off the pad, then away. */
export const rise = (since, u) => (since <= 0 ? 0 : since * since * 0.0011 * u / 6 + since * 0.05 * u / 6);
/** How far out of the water a fish is on its leap, 0..1 (the fish leap one after another, [k] its place in the school). */
export const leap = (since, k) => hopAt(since - k * 70, 620);
export { clamp };
