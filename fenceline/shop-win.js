// The win's three shelves on the Me card's Pencils tab (shop.js): Trace, Fill and Show (wins.js), a small still
// picture of each item, and the try-on board that plays a whole win in the look you pick.
import { el, theme } from './ui.js';
import { pencilLine } from './sketch.js';
import { drawTrace, traceEase, GLOW_FADE_MS } from './winfx-trace.js';
import { fillCell, fillMoves, fillLive } from './winfx-fill.js';
import { drawShow, showMs, showIcon } from './winfx-show.js';
import { FILL_AT } from './board-celebrate.js';
import { EV_WINFX } from './event-packs.js';
import { eventFillIcon } from './winfx-events.js';
import { still, unstill } from './still-pic.js';

const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const canvas = (W, H, cls = '') => {
  const c = el('canvas', { 'aria-hidden': 'true', class: cls, style: `width:${W}px;height:${H}px;display:block` });
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const ctx = c.getContext('2d');
  return { c, ctx, clear: () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); } };
};
const showColors = () => [theme.accent, theme.pal.hint, theme.pal.done];

/** A small still picture of one item for its shelf: a glowing loop, a filled square, or a few bits of its show. */
export function winSample(slot, id) {
  const W = 44, H = 30, { c, ctx, clear } = canvas(W, H);
  const box = { l: 9, t: 6, r: 35, b: 24 }, loop = [[box.l, box.t], [box.r, box.t], [box.r, box.b], [box.l, box.b]];
  const paint = () => {
    clear();
    if (slot === 'show') return void showIcon(ctx, id, W, H, showColors(), theme.night);
    if (slot === 'fill' && EV_WINFX.fill[id]) eventFillIcon(ctx, id, box, theme.accent, theme.night); // its own drawing, not a patch too small to hold one
    else if (slot === 'fill') { ctx.save(); ctx.beginPath(); ctx.rect(box.l, box.t, box.r - box.l, box.b - box.t); ctx.clip(); fillCell(ctx, id, box, theme.accent, 3.4, 3, theme.night); if (fillMoves(id)) fillLive(ctx, id, (box.l + box.r) / 2, (box.t + box.b) / 2, 9, 0, 3, theme.night); ctx.restore(); }
    loop.forEach((p, k) => { const q = loop[(k + 1) % 4]; pencilLine(ctx, p[0], p[1], q[0], q[1], theme.accent, 2.2, 40 + k, 2); });
    if (slot === 'trace') drawTrace(ctx, id, { pt: i => loop[i % 4], n: 4, f: 0.86, fade: 1, lineW: 2.2, hint: theme.pal.hint, night: theme.night, seed: 4 });
  };
  // Kept as a picture between paints, not a layer of its own (still-pic.js).
  c.paint = () => { unstill(c); paint(); still(c); };
  c.paint();
  return c;
}

/**
 * The try-on: a little solved loop that plays the whole win in [look] ({ trace, fill, show }), again and again while
 * `live(true)` (and on screen); with reduced motion, or held still, it shows the finished picture.
 */
export function winStage(look) {
  const s = 26, ox = 13, oy = 10, W = ox * 2 + 5 * s, H = oy * 2 + 2 * s, { c, ctx, clear } = canvas(W, H, 'stage');
  const at = ([x, y]) => [ox + x * s, oy + y * s];
  const loop = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [4, 1], [5, 1], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [1, 1], [0, 1]].map(at);
  const cells = [[0, 0], [1, 0], [2, 0], [1, 1], [2, 1], [3, 1], [4, 1]]; // the squares inside that loop
  const TRACE_MS = 1300, n = loop.length;
  let want = false, timer = 0, start = 0, cache = {};
  const draw = t => { // t: ms since the loop closed, or null for the finished picture
    const fillT = t == null ? 1 : Math.max(0, Math.min(1, (t - TRACE_MS * FILL_AT) / 700));
    clear();
    ctx.fillStyle = theme.pal.inkSoft;
    for (let y = 0; y <= 2; y++) for (let x = 0; x <= 5; x++) { const [px, py] = at([x, y]); ctx.beginPath(); ctx.arc(px, py, 1.8, 0, 6.2832); ctx.fill(); }
    cells.forEach(([x, y], k) => {
      if (fillT * 2.2 < y + 0.5) return; // sweeping down, row by row
      const [l, tp] = at([x, y]);
      ctx.save(); ctx.beginPath(); ctx.rect(l, tp, s, s); ctx.clip(); fillCell(ctx, look.fill, { l, t: tp, r: l + s, b: tp + s }, theme.accent, s / 6, k * 131, theme.night); ctx.restore();
      if (fillMoves(look.fill)) fillLive(ctx, look.fill, l + s / 2, tp + s / 2, s / 2, t == null ? 0 : t, k * 131, theme.night);
    });
    loop.forEach((p, k) => { const q = loop[(k + 1) % n]; pencilLine(ctx, p[0], p[1], q[0], q[1], theme.accent, 4, 90 + k, 2); });
    // (The finished picture keeps the Trace most of the way round, so a held-still try-on still shows all three.)
    const fade = t == null || t <= TRACE_MS ? 1 : Math.max(0, 1 - (t - TRACE_MS) / GLOW_FADE_MS);
    if (fade > 0) drawTrace(ctx, look.trace, { pt: i => loop[i % n], n, f: t == null ? 0.8 : traceEase(t / TRACE_MS), fade, lineW: 4, hint: theme.pal.hint, night: theme.night, seed: n });
    const env = { w: W, h: H, seed: 11, night: theme.night, small: true, colors: showColors(), cache, loop: { pts: loop }, unit: s };
    if (t == null) drawShow(ctx, look.show, 1000, { ...env, still: true });
    else if (t > TRACE_MS) drawShow(ctx, look.show, t - TRACE_MS, env);
  };
  const cycle = () => TRACE_MS + Math.min(showMs(look.show), 4200) + 500;
  const moving = () => want && !calm();
  let seen = false; // once on screen, taking it off stops it for good
  const tick = () => {
    timer = 0;
    if (!moving()) return draw(null);
    if (!c.isConnected) { if (!seen) timer = setTimeout(tick, 100); return; }
    seen = true; draw((performance.now() - start) % cycle()); timer = setTimeout(tick, 33);
  };
  /** Plays (true) or holds the finished picture (false). */
  c.live = on => { want = !!on; start = performance.now(); clearTimeout(timer); timer = 0; if (moving()) tick(); else draw(null); return c; };
  /** Another look in the same place; it starts again from the loop closing. */
  c.setLook = l => { if (l.trace !== look.trace || l.fill !== look.fill || l.show !== look.show) { look = { ...l }; cache = {}; start = performance.now(); if (!moving()) draw(null); } return c; };
  look = { ...look };
  draw(null);
  return c;
}
