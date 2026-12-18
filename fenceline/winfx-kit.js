// Drawings and moves the win Shows and the living papers share (WIN-29; Michael, 2026-12-17: "some of the papers need
// to match too like the fireflies paper"): one bird, one firefly's light, and how a thing lands and leaves. Pure
// drawing on a canvas context, no state.

const TAU = 6.2832;

/**
 * A small bird flying towards you, at (0, 0): a body with a head, and two wings with some width to them, their tips
 * lifted by [flap] (-1 down .. 1 up). [s] is half its span. The caller sets fillStyle and globalAlpha.
 */
export function bird(ctx, s, flap = 0) {
  const tip = -flap * s * 0.5, mid = -s * 0.42 - flap * s * 0.22;
  ctx.beginPath();
  ctx.moveTo(-s, tip); ctx.quadraticCurveTo(-s * 0.55, mid - s * 0.2, -s * 0.1, -s * 0.14);
  ctx.quadraticCurveTo(0, -s * 0.3, s * 0.1, -s * 0.14);
  ctx.quadraticCurveTo(s * 0.55, mid - s * 0.2, s, tip);
  ctx.quadraticCurveTo(s * 0.55, mid + s * 0.16, s * 0.17, s * 0.1);
  ctx.quadraticCurveTo(0, s * 0.42, -s * 0.17, s * 0.1);
  ctx.quadraticCurveTo(-s * 0.55, mid + s * 0.16, -s, tip);
  ctx.closePath(); ctx.fill();
}

/** A bird sitting at (0, 0), [k] its size: round, with a tail and a beak, looking [side] (1 right, -1 left). */
export function perched(ctx, k, side = 1) {
  ctx.beginPath(); ctx.ellipse(0, -k * 0.9, k * 1.15, k, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(side * k * 0.75, -k * 1.75, k * 0.62, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-side * k * 0.8, -k * 1.1); ctx.lineTo(-side * k * 2.1, -k * 1.7); ctx.lineTo(-side * k * 1.1, -k * 0.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(side * k * 1.25, -k * 1.95); ctx.lineTo(side * k * 1.9, -k * 1.7); ctx.lineTo(side * k * 1.25, -k * 1.5); ctx.closePath(); ctx.fill();
}

/** A soft light at (x, y) that fades to nothing at [r]: a firefly's glow, as the Fireflies paper has it. [alpha] 0..1. */
export function halo(ctx, x, y, r, rgb, alpha) {
  if (!(alpha > 0.004) || !(r > 0.5)) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  if (!g || !g.addColorStop) { // a canvas with no gradients (a test's stand-in): three soft discs
    for (let i = 0; i < 3; i++) { ctx.fillStyle = `rgba(${rgb},${(0.22 * alpha).toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, r * (1 - i * 0.3), 0, TAU); ctx.fill(); }
    return;
  }
  g.addColorStop(0, `rgba(${rgb},${(0.85 * alpha).toFixed(3)})`); g.addColorStop(0.35, `rgba(${rgb},${(0.4 * alpha).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
/** The firefly's colours by day and by night: its light (r,g,b), its bright middle, its body. */
export const FIREFLY = { day: { light: '245,184,29', core: '#FFF8BE', body: '#6E6420' }, night: { light: '222,240,110', core: '#FFFFD7', body: '#3E4418' } };
/** One firefly at (0, 0): its glow [r] wide, lit [lit] (0..1), a small body and a bright middle. */
export function firefly(ctx, r, lit, night, alpha = 1) {
  const L = FIREFLY[night ? 'night' : 'day'];
  halo(ctx, 0, 0, r, L.light, lit * alpha);
  ctx.globalAlpha = (0.35 + 0.65 * lit) * alpha; ctx.fillStyle = L.body; ctx.beginPath(); ctx.ellipse(-r * 0.05, -r * 0.07, r * 0.055, r * 0.09, -0.5, 0, TAU); ctx.fill();
  ctx.globalAlpha = (0.3 + 0.7 * lit) * alpha; ctx.fillStyle = L.core; ctx.beginPath(); ctx.arc(0, 0, r * 0.11, 0, TAU); ctx.fill();
}

/**
 * How a thing that pops up is squashed as it lands: [k] 0..1 of its way in. Returns [sx, sy]: tall and thin on the
 * way up, a little too far, wide and low as it lands, then itself.
 */
export function land(k) {
  if (k <= 0) return [0, 0];
  if (k >= 1) return [1, 1];
  const up = Math.min(1, k / 0.55), set = Math.max(0, (k - 0.55) / 0.45), over = 1 + 0.22 * Math.sin(up * Math.PI * 0.5) * (1 - set), sq = Math.sin(set * Math.PI) * 0.16;
  return [(0.75 + 0.25 * up) * (1 + sq), up * over * (1 - sq)];
}

/** How long one thing takes to leave (ms): a small swell, then gone. */
export const LEAVE_MS = 320;
/** A thing's size as it leaves, [k] 0..1: it swells a little, then shrinks to nothing. */
export const leave = k => (k <= 0 ? 1 : k >= 1 ? 0 : k < 0.3 ? 1 + 0.35 * (k / 0.3) : 1.35 * (1 - (k - 0.3) / 0.7));
