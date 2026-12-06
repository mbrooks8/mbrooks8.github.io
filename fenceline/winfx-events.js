// The events' win animations (event-packs.js EV_WINFX): one engine each for a Trace, a Fill and a Show, drawn from a
// few words and the event's own little drawings, so an event brings them as data, not code. Like the rest of the
// win's parts they are drawn from the clock alone, so a replay video shows the same thing.
//   trace: { g, every (dots between stamps), size, cols: [stamp colours], line: [day, night], head: a drawing that leads }
//   fill:  { g, size (of a cell), each (how many cells get one, 0..1), wash (a tint under them, 0..1) }
//   show:  { gs: [drawings], cols, move (a way of moving from winfx-show.js, or none: tossed like confetti), count,
//            spread (ms), size, spin: 'turn' | 'sway' | 'flip' | 'still', ms, still }
// Each also names an existing win sound to play ([sound], sound.js).
import { rgba, rng, blend } from './sketch.js';
import { EV_WINFX } from './event-packs.js';
import { drawGlyph } from './event-canvas.js';

const pop = age => (age >= 1 ? 1 : age <= 0 ? 0 : age * (1 + 0.35 * Math.sin(age * Math.PI)));

/** One frame of an event trace. [kit]: winfx-trace.js's own line(), posAt() and along(). */
export function eventTrace(ctx, env, upto, id, kit) {
  const S = EV_WINFX.trace[id], { pt, n, f, fade, lineW } = env, col = S.line[env.night ? 1 : 0], u = Math.max(lineW, 5.5);
  kit.line(ctx, pt, 0, upto, rgba(col, 0.7 * fade), Math.max(1.2, lineW * 0.5));
  const step = S.every || 2, size = u * (S.size || 2.6);
  for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += step) {
    const [x, y] = pt(i), g = pop((upto - i) / 0.8), c = S.cols[(i / step) % S.cols.length | 0];
    ctx.save(); ctx.translate(x, y); ctx.rotate((((i * 7 + env.seed) % 9) - 4) * 0.09); ctx.globalAlpha = 0.96 * fade;
    drawGlyph(ctx, S.g, size * g, c, blend(c, '#000000', 0.45), Math.max(1.3, 26 / size));
    ctx.restore();
  }
  if (S.head && f < 1) kit.along(ctx, pt, upto, () => { ctx.globalAlpha = 0.98; drawGlyph(ctx, S.head, size * 1.5, S.cols[0], blend(S.cols[0], '#000000', 0.45), 1.3); });
}

/** One cell of an event fill, in the player's pencil [color]. */
export function eventFill(ctx, id, box, color, gap, seed, night) {
  const S = EV_WINFX.fill[id], { l, t, r, b } = box, w = r - l, h = b - t, rnd = rng(seed);
  ctx.save();
  if (S.wash) { ctx.fillStyle = color; ctx.globalAlpha = S.wash * (night ? 0.8 : 1); ctx.fillRect(l, t, w, h); }
  if (rnd() < (S.each == null ? 0.7 : S.each)) {
    // Off the middle, where the number is.
    const a = rnd() * 6.2832, d = 0.27 + rnd() * 0.08, size = Math.min(w, h) * (S.size || 0.4);
    ctx.translate(l + w * (0.5 + Math.cos(a) * d), t + h * (0.5 + Math.sin(a) * d)); ctx.rotate((rnd() - 0.5) * 0.7);
    ctx.globalAlpha = night ? 0.5 : 0.6;
    drawGlyph(ctx, S.g, size, rgba(color, 0.22), color, Math.max(1.3, 30 / size));
  }
  ctx.restore();
}

/** One bit of an event show (winfx-show.js DRAW): [p] the bit, [age] ms since it set off. */
export function eventShowBit(id) {
  const S = EV_WINFX.show[id];
  return (ctx, p, age, alpha) => {
    if (S.spin === 'sway') ctx.rotate(Math.sin(p.rot + age / 620) * 0.45);
    else if (S.spin !== 'still') ctx.rotate(p.rot + p.vr * age * (S.spin === 'flip' ? 0.4 : 1));
    if (S.spin === 'flip') ctx.scale(Math.max(0.35, Math.abs(Math.cos(p.flip + p.vf * age))), 1);
    const c = S.cols[p.seed % S.cols.length], size = p.w * (S.size || 2);
    ctx.globalAlpha = 0.95 * alpha;
    drawGlyph(ctx, S.gs[(p.seed >> 3) % S.gs.length], size, c, blend(c, '#000000', 0.42), Math.max(1.3, 28 / size));
  };
}
