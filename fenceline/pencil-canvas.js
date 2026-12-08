// A pencil line on a small canvas in one pencil's look (colour, line style, special looks that move or draw in).
// Moved out of shop.js (2026-12-01) so the friend card (friend-card.js) can write in a friend's pencil too.
import { el, theme } from './ui.js';
import { pencilColor, pencilLine, pencilFx, pencilAccent } from './sketch.js';
import { drawFx, isAnimated, drawsIn, DRAW_IN_MS } from './linefx.js';
import { critterSpec } from './event-critters.js';
import { poseEvery } from './critters-draw.js';

const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/**
 * A pencil line drawn through [pts] on a small canvas, in pencil [i]'s look. Still by default (shelves stay quiet);
 * `live(true)` lets a moving line move (about 18 frames a second, only while on screen, never with reduced motion), and
 * a draw-in pencil draws its line in piece by piece, once, as if just drawn.
 */
export function pencilCanvas(i, W, H, pts, { closed = false, dots = null, w = 3.4, cls = '' } = {}) {
  const c = el('canvas', { 'aria-hidden': 'true', class: cls, style: `width:${W}px;height:${H}px;display:block` });
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const ctx = c.getContext('2d');
  let pencil = i, want = false, timer = 0, start = 0, begun = null;
  const STEP = 90; // ms between pieces when a draw-in pencil is tried on
  const n = closed ? pts.length : pts.length - 1;
  const drawingIn = t => t != null && drawsIn(pencilFx(pencil)) && t - start < n * STEP + DRAW_IN_MS;
  const draw = t => {
    const col = pencilColor(pencil, theme.night), fx = pencilFx(pencil), accent = pencilAccent(pencil, theme.night);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (dots) { ctx.fillStyle = theme.pal.inkSoft; for (const [x, y] of dots) { ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill(); } }
    for (let k = 0; k < n; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % pts.length];
      const age = drawingIn(t) ? t - start - k * STEP : Infinity;
      if (age < 0) continue; // not drawn yet
      // A look with board creatures shows them resting on its first piece and every poseEvery() after (critters-draw.js),
      // so a shelf's one piece always has its creature; the pieces between are its calm line.
      const C = fx && critterSpec(fx), part = C ? (k % poseEvery(C) === 0 ? 'pose' : 'calm') : null;
      if (fx) drawFx(ctx, fx, ax, ay, bx, by, col, w, pencil * 9 + k, t, accent, theme.night, age, part);
      else pencilLine(ctx, ax, ay, bx, by, col, w, pencil * 9 + k, 2);
    }
  };
  const moving = () => want && !calm() && (isAnimated(pencilFx(pencil)) || drawingIn(performance.now()));
  let seen = false; // once on screen, taking it off stops it for good
  const tick = () => {
    timer = 0;
    if (!moving()) return draw(null);
    if (!c.isConnected) { if (!seen) timer = setTimeout(tick, 100); return; }
    seen = true; const now = performance.now(); draw(now); timer = setTimeout(tick, drawingIn(now) ? 16 : 55);
  };
  /** Lets a moving line move (true) or holds it still (false). */
  c.live = on => {
    // Asked again for the same pencil (the Shop asks after every tap): only a redraw, a draw-in doesn't start over.
    if (want !== !!on || pencil !== begun) start = performance.now();
    want = !!on; begun = pencil; clearTimeout(timer); timer = 0; if (moving()) tick(); else draw(null); return c;
  };
  /** Draws another pencil in the same place. */
  c.setPencil = p => { pencil = p; return c; };
  draw(null);
  return c;
}
