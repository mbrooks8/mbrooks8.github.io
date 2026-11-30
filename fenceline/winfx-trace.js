// The win's Trace (wins.js WIN_TRACES): what runs round the loop when it closes. Drawn from the clock alone, so a
// replay video shows the same thing. No board knowledge here: the caller hands over the loop's dots on screen.
import { rgba, pencilCircle } from './sketch.js';

/** How long the trace's light takes to fade once it is all the way round. */
export const GLOW_FADE_MS = 1400;

/** A glow's colour by day and by night; the plain one uses the board's own hint colour. */
const GLOWS = { moon: ['#6E94D6', '#A9C4F2'], rose: ['#D9648A', '#F29BB8'] };

/**
 * One frame of trace [id].
 * [env]: pt(i) -> [x, y] of the loop's i-th dot on screen (i wraps), n dots, f = how far round (0..1, already eased),
 * fade (1 while running, then down to 0), lineW, hint (the board's glow colour), night, seed.
 */
export function drawTrace(ctx, id, env) {
  const { pt, n, f, fade, lineW, hint, night } = env;
  const col = GLOWS[id] ? GLOWS[id][night ? 1 : 0] : hint;
  const upto = f * n, full = Math.floor(upto);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const stroke = (width, alpha) => {
    ctx.strokeStyle = rgba(col, alpha * fade); ctx.lineWidth = width;
    ctx.beginPath();
    let [x, y] = pt(0); ctx.moveTo(x, y);
    for (let i = 1; i <= Math.min(full, n); i++) { [x, y] = pt(i); ctx.lineTo(x, y); }
    if (full < n) {
      const [ax, ay] = pt(full), [bx, by] = pt(full + 1), k = upto - full;
      ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k);
    }
    ctx.stroke();
  };
  stroke(lineW * 4.2, 0.22);
  stroke(lineW * 2.2, 0.38);
  if (f < 1) { // the bright pencil tip
    const [ax, ay] = pt(full), [bx, by] = pt(full + 1), k = upto - full;
    const hx = ax + (bx - ax) * k, hy = ay + (by - ay) * k;
    ctx.fillStyle = rgba(col, 0.9);
    ctx.beginPath(); ctx.arc(hx, hy, lineW * 1.1, 0, 6.2832); ctx.fill();
    pencilCircle(ctx, hx, hy, lineW * 2.2, col, lineW * 0.45, full);
  }
  ctx.restore();
}

/** How far round the loop the trace is at [t] of its time (0..1): quick at first, easing in to the end. */
export const traceEase = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 1.6);
/** When (0..1 of its time) the trace reaches [part] (0..1) of the way round: the other way about. */
export const traceTimeAt = part => 1 - Math.pow(1 - Math.max(0, Math.min(1, part)), 1 / 1.6);
