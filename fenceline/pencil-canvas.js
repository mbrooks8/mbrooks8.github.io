// A pencil line on a small canvas in one pencil's look (colour, line style, special looks that move or draw in).
// Moved out of shop.js (2026-12-01) so the friend card (friend-card.js) can write in a friend's pencil too.
// A try-on fence (`creatures`) plays a creature pencil's real board creatures (critters.js) while it moves: they come in
// as its pieces are drawn, one after another, and keep up their idle moves for as long as it is on show (Michael,
// 2026-12-13: "there's no preview animation for a lot of the newer moving pencils"). Shelf pictures stay still.
import { el, theme } from './ui.js';
import { pencilColor, pencilLine, pencilFx, pencilAccent } from './sketch.js';
import { drawFx, isAnimated, drawsIn, followsFence, DRAW_IN_MS } from './linefx.js';
import { critterSpec } from './event-critters.js';
import { poseEvery, painter } from './critters-draw.js';
import { Swarm, hashText } from './critters.js';
import { critterLook } from './event-critters.js';
import { still, unstill } from './still-pic.js';

/** How long a try-on's creatures stay at rest before its fence is drawn again (ms). */
const REST_MS = 1500;
const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/**
 * A pencil line drawn through [pts] on a small canvas, in pencil [i]'s look. Still by default (shelves stay quiet);
 * `live(true)` lets a moving line move (about 18 frames a second, only while on screen, never with reduced motion), and
 * a draw-in pencil draws its line in piece by piece, once, as if just drawn.
 */
export function pencilCanvas(i, W, H, pts, { closed = false, dots = null, w = 3.4, cls = '', creatures = false } = {}) {
  const c = el('canvas', { 'aria-hidden': 'true', class: cls, style: `width:${W}px;height:${H}px;display:block` });
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const ctx = c.getContext('2d');
  let pencil = i, want = false, timer = 0, start = 0, begun = null;
  const STEP = 90; // ms between pieces when a draw-in pencil is tried on
  const n = closed ? pts.length : pts.length - 1;
  const drawingIn = t => t != null && drawsIn(pencilFx(pencil)) && t - start < n * STEP + DRAW_IN_MS;
  // The creatures of a creature pencil (only with [creatures], while it moves): a swarm on this little fence, whose
  // dots are its points and whose edge length is its first piece's, in css px.
  let swarm = null;
  const crit = () => creatures && critterSpec(pencilFx(pencil));
  const grid = creatures ? fenceGrid(pts, closed) : null;
  const herd = t => {
    const C = crit(), fx = pencilFx(pencil);
    if (!swarm || swarm.fx !== fx || swarm.from !== start) {
      swarm = new Swarm(C, grid, hashText(fx), { cap: 8 }); swarm.fx = fx; swarm.from = start;
      swarm.sync([], start); // nothing yet: each piece then comes as it is drawn, as on a board
    }
    const m = Math.min(n, Math.floor((t - start) / STEP) + 1), edges = [];
    for (let k = 0; k < m; k++) edges.push(k);
    swarm.sync(edges, t);
    swarm.lastChange = Math.max(swarm.lastChange, t); // a try-on is always lively: the idle moves never stop
    const col = pencilColor(pencil, theme.night), accent = pencilAccent(pencil, theme.night) || '#FFFFFF';
    const P = painter(ctx, { ox: 0, oy: 0, k: 1, U: grid.edgeLength, dpr, t, lw: w, seen: () => true,
      ...critterLook(C, col, accent, theme.night, theme.pal.paper) });
    swarm.draw(P); P.end();
    // Creatures that only answer a piece put down (hangers swing, stamps grow) come to rest: after a short while at
    // rest the little fence is drawn again, so its animation plays again and again.
    const next = swarm.next(t);
    if (next !== Infinity || t - start < n * STEP) swarm.restAt = null;
    else if (swarm.restAt == null) swarm.restAt = t;
    else if (t - swarm.restAt >= REST_MS) start = t;
    return next;
  };
  // Under moving creatures the dots and calm line stay the same from frame to frame: drawn once, then copied.
  let base = null, baseKey = '';
  // A still line is kept as a picture, not a layer of its own (still-pic.js); a moving one stays a canvas.
  const draw = (t, live = false) => {
    unstill(c);
    const next = paint(t, live);
    if (t == null) still(c);
    return next;
  };
  const paint = (t, live) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (live && crit() && !drawingIn(t)) {
      const key = pencil + '|' + theme.night + '|' + theme.pal.inkSoft;
      if (baseKey !== key) {
        if (!base) { base = document.createElement('canvas'); base.width = c.width; base.height = c.height; }
        lines(null, true); // drawn here, then kept
        const x = base.getContext('2d'); x.clearRect(0, 0, base.width, base.height); x.drawImage(c, 0, 0); baseKey = key;
      } else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
      return herd(t);
    }
    lines(t, live);
    return live && crit() ? herd(t) : Infinity;
  };
  /** The dots and the line's pieces (at time [t], null: still). */
  const lines = (t, live) => {
    const col = pencilColor(pencil, theme.night), fx = pencilFx(pencil), accent = pencilAccent(pencil, theme.night);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (dots) { ctx.fillStyle = theme.pal.inkSoft; for (const [x, y] of dots) { ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill(); } }
    for (let k = 0; k < n; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % pts.length];
      const age = drawingIn(t) ? t - start - k * STEP : Infinity;
      if (age < 0) continue; // not drawn yet
      // A look with board creatures shows them resting on its first piece and every poseEvery() after (critters-draw.js),
      // so a shelf's one piece always has its creature; the pieces between are its calm line.
      // While its creatures are out (herd), the line is the board's calm line under them.
      const C = fx && critterSpec(fx), part = C ? (live && C === crit() ? 'calm' : k % poseEvery(C) === 0 ? 'pose' : 'calm') : null;
      if (fx) drawFx(ctx, fx, ax, ay, bx, by, col, w, pencil * 9 + k, t, accent, theme.night, age, part, followsFence(fx) && n > 1 ? { k, n, fwd: true, closed } : null);
      else pencilLine(ctx, ax, ay, bx, by, col, w, pencil * 9 + k, 2);
    }
  };
  const moving = () => want && !calm() && (isAnimated(pencilFx(pencil)) || !!crit() || drawingIn(performance.now()));
  let seen = false; // once on screen, taking it off stops it for good
  const tick = () => {
    timer = 0;
    if (!moving()) return draw(null);
    if (!c.isConnected) { if (!seen) timer = setTimeout(tick, 100); return; }
    seen = true;
    // A phone with the app in the background draws nothing (the browser slows timers there too).
    if (document.hidden) { timer = setTimeout(tick, 500); return; }
    const now = performance.now(), next = draw(now, true);
    // Creatures go at the board's pace (up to about 30 frames a second, slower while they rest); a moving line at 18.
    const wait = drawingIn(now) ? 16 : crit() ? Math.min(isAnimated(pencilFx(pencil)) ? 55 : 500, Math.max(33, next)) : 55;
    timer = setTimeout(tick, wait);
  };
  /** Lets a moving line move (true) or holds it still (false). */
  c.live = on => {
    // Asked again for the same pencil (the Shop asks after every tap): only a redraw, a draw-in doesn't start over.
    if (want !== !!on || pencil !== begun) start = performance.now();
    want = !!on; begun = pencil; clearTimeout(timer); timer = 0; if (moving()) tick(); else { swarm = null; draw(null); } return c;
  };
  /** Draws another pencil in the same place. */
  c.setPencil = p => { pencil = p; return c; };
  draw(null);
  return c;
}

/** A grid for board creatures (critters.js) made of a little fence's points [pts] (css px): its dots, its pieces in order
 *  and their bounds; the edge length is the first piece's. */
function fenceGrid(pts, closed) {
  const n = closed ? pts.length : pts.length - 1, vx = pts.map(p => p[0]), vy = pts.map(p => p[1]), edgeVertices = [];
  for (let k = 0; k < n; k++) edgeVertices.push(k, (k + 1) % pts.length);
  const vertexEdges = pts.map((_, v) => []);
  for (let k = 0; k < n; k++) { vertexEdges[edgeVertices[2 * k]].push(k); vertexEdges[edgeVertices[2 * k + 1]].push(k); }
  return {
    vx, vy, edgeVertices, vertexEdges, edgeCount: n, cellCount: 0,
    edgeLength: Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) || 1,
    minX: Math.min(...vx), maxX: Math.max(...vx), minY: Math.min(...vy), maxY: Math.max(...vy),
  };
}
