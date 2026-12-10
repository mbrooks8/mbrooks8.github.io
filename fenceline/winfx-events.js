// The events' win animations (event-packs.js EV_WINFX): one engine each for a Trace, a Fill and a Show, drawn from a
// few words and the event's own little drawings, so an event brings them as data, not code. Like the rest of the
// win's parts they are drawn from the clock alone, so a replay video shows the same thing.
//   trace: { g, every (dots between things), size, cols: [their colours], line: [day, night], head: a drawing that leads },
//          played by one of ten motions (event-trace-map.js, winfx-ev-trace.js)
//   fill:  { g, size (of a cell), each (how many cells get one, 0..1), wash (a tint under them, 0..1) }; it moves by its
//          motion (event-fill-map.js, winfx-ev-fill.js)
//   show:  { gs: [drawings], cols, move (a way of moving from winfx-show.js, or none: tossed like confetti), count,
//            spread (ms), size, spin: 'turn' | 'sway' | 'flip' | 'still', ms, still }; a Show with a scene of its own
//            (event-scenes.js) is drawn as that scene instead, with the same ms, still and sound.
// Each also names an existing win sound to play ([sound], sound.js).
import { rgba, rng, blend } from './sketch.js';
import { EV_WINFX } from './event-packs.js';
import { drawGlyph } from './event-canvas.js';
import { EV_TRACE_MAP } from './event-trace-map.js';
import { TRACE_DRAW } from './winfx-ev-trace.js';
import { frameOf } from './winfx-ev-kit.js';
import { FILL_MOTIONS } from './event-fill-map.js';
import { drawFillMotion } from './winfx-ev-fill.js';


const OWN = { moons: ['#4E5A9C', '#AFA8E0'], lovenotes: ['#C8507A', '#F29BB8'], blossoms: ['#D97AA0', '#F2B4CC'], blanket: ['#3F7FB0', '#8FC0E0'], leafpile: ['#C26A22', '#E8A060'], steam: ['#7C8A96', '#C9D2DA'], combs: ['#D9962A', '#F0C060'] };
/** One frame of an event trace: the motion event-trace-map.js names for it (winfx-ev-trace.js). [kit]: winfx-trace.js's own line(), posAt() and along(). */
export function eventTrace(ctx, env, upto, id, kit) {
  const S = EV_WINFX.trace[id], o = EV_TRACE_MAP[id] || { m: 'Leader' };
  (TRACE_DRAW[o.m] || TRACE_DRAW.Leader)(ctx, frameOf(env, upto, S), S, o, kit);
}

/**
 * One cell of an event fill, in the player's pencil [color]. A Fill with a motion (event-fill-map.js) moves by it
 * (winfx-ev-fill.js), [at] saying where the Fill is (winfx-fill.js fillFrame; null: finished).
 */
export function eventFill(ctx, id, box, color, gap, seed, night, at = null) {
  if (OWN[id]) color = OWN[id][night ? 1 : 0]; // its own colours, not the pencil's
  if (FILL_MOTIONS[id]) return drawFillMotion(ctx, EV_WINFX.fill[id], FILL_MOTIONS[id], box, color, seed, night, at);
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

/**
 * An event fill's picture on its Shop tile (Michael, 2026-12-10: every event fill had the same empty square): a wash
 * of its colour and its own drawing, large, in the middle of [box].
 */
export function eventFillIcon(ctx, id, box, color, night) {
  const S = EV_WINFX.fill[id];
  if (!S) return;
  if (OWN[id]) color = OWN[id][night ? 1 : 0];
  const { l, t, r, b } = box;
  ctx.save();
  ctx.fillStyle = color; ctx.globalAlpha = 0.1; ctx.fillRect(l, t, r - l, b - t);
  ctx.translate((l + r) / 2, (t + b) / 2); ctx.globalAlpha = night ? 0.85 : 0.9;
  drawGlyph(ctx, S.g, (b - t) * 0.86, rgba(color, 0.22), color, 1.7);
  ctx.restore();
}

/** An event show that is a scene of its own (event-scenes.js): { ms, still, draw }, or null (then it is a cloud of bits). */
export { sceneShow as eventShowScene } from './event-scenes.js';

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
