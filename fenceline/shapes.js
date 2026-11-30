// The shape pickers: one cell of each board shape, and each board outline, drawn in pencil and ringed when picked.
import { Shape, Grid } from './core.js';
import { OUTLINES } from './outlines.js';
import { el, theme } from './ui.js';
import { pencilLine, pencilCircle } from './sketch.js';

/** Draws a cell of that board shape in pencil, as a picker button. */
export function shapeChip(shape, selected, onClick) {
  const b = el('button', { type: 'button', class: 'shapechip' + (selected ? ' sel' : ''), 'aria-label': shape.label, 'aria-pressed': selected ? 'true' : 'false' });
  const c = el('canvas');
  b.append(c);
  b.addEventListener('click', onClick);
  const g = Grid.create(shape, 3, 3);
  let cell = 0;
  if (shape === Shape.TRIANGLE) {
    for (let k = 0; k < g.cellCount; k++) {
      const ys = Array.from(g.cellVertices[k], v => g.vy[v]).sort((a, b2) => a - b2);
      if (ys[0] < ys[1] - 1e-6) { cell = k; break; }
    }
  }
  let pts = Array.from(g.cellVertices[cell], v => [g.vx[v], g.vy[v]]);
  if (shape === Shape.HEX) pts = pts.map(([x, y]) => [y, x]); // flat-top hexagon
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY);
  const poly = pts.map(([x, y]) => [(x - (minX + maxX) / 2) / span, (y - (minY + maxY) / 2) / span]);
  const draw = () => {
    const r = b.getBoundingClientRect();
    if (r.width < 2) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const size = Math.min(r.width, r.height) * 0.42;
    const cx = r.width / 2, cy = r.height / 2;
    const P = poly.map(([x, y]) => [cx + x * size, cy + y * size]);
    const stroke = selected ? theme.accent : theme.pal.inkSoft;
    for (let i = 0; i < P.length; i++) {
      const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length];
      pencilLine(ctx, x0, y0, x1, y1, stroke, 1.9, shape.label.length * 31 + i, 2);
    }
    // The ring (not just the colour) shows which shape is picked.
    if (selected) pencilCircle(ctx, cx, cy, Math.min(r.width, r.height) * 0.44, theme.accent, 2, 77 + shape.label.length);
  };
  new ResizeObserver(draw).observe(b);
  return b;
}

/** Outline of a whole board (plain square when outline is null), as [x0, y0, x1, y1] lines in -0.5..0.5. */
function outlineLines(outline) {
  const n = 24;
  if (!outline) return [[-0.5, -0.5, 0.5, -0.5], [0.5, -0.5, 0.5, 0.5], [0.5, 0.5, -0.5, 0.5], [-0.5, 0.5, -0.5, -0.5]];
  const g = Grid.create(Shape.with(Shape.SQUARE, outline), n, n);
  // Border sides, joined into longer straight runs so the pencil doesn't stutter.
  const segs = [];
  for (let e = 0; e < g.edgeCount; e++) if (g.edgeCells[e].length === 1) {
    const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
    segs.push([g.vx[a], g.vy[a], g.vx[b], g.vy[b]]);
  }
  const key = s2 => s2.join(',');
  const set = new Set(segs.map(key));
  const out = [];
  for (const [x0, y0, x1, y1] of segs) {
    const hz = y0 === y1, lo = hz ? Math.min(x0, x1) : Math.min(y0, y1);
    const prev = hz ? [lo - 1, y0, lo, y0] : [x0, lo - 1, x0, lo];
    if (set.has(key(prev)) || set.has(key([prev[2], prev[3], prev[0], prev[1]]))) continue; // not the start of a run
    let end = lo + 1;
    for (;;) {
      const nx = hz ? [end, y0, end + 1, y0] : [x0, end, x0, end + 1];
      if (!set.has(key(nx)) && !set.has(key([nx[2], nx[3], nx[0], nx[1]]))) break;
      end++;
    }
    out.push(hz ? [lo, y0, end, y0] : [x0, lo, x0, end]);
  }
  return out.map(l => l.map(v => v / n - 0.5));
}

/** Picks a board outline (null = plain): the picture drawn in pencil, ringed when picked. */
export function outlineChip(outline, selected, onClick) {
  const label = outline ? outline.label : 'Plain';
  const b = el('button', { type: 'button', class: 'shapechip outlinechip' + (selected ? ' sel' : ''), 'aria-label': label, 'aria-pressed': selected ? 'true' : 'false' });
  const c = el('canvas');
  b.append(c);
  b.addEventListener('click', onClick);
  const lines = outlineLines(outline);
  const draw = () => {
    const r = b.getBoundingClientRect();
    if (r.width < 2) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const size = Math.min(r.width, r.height) * 0.56;
    const cx = r.width / 2, cy = r.height / 2;
    const stroke = selected ? theme.accent : theme.pal.inkSoft;
    lines.forEach(([x0, y0, x1, y1], i) =>
      pencilLine(ctx, cx + x0 * size, cy + y0 * size, cx + x1 * size, cy + y1 * size, stroke, 1.6, label.length * 17 + i, 1));
    if (selected) pencilCircle(ctx, cx, cy, Math.min(r.width, r.height) * 0.46, theme.accent, 2, 51 + label.length);
  };
  new ResizeObserver(draw).observe(b);
  return b;
}

/** A pencil die: "a different one each game". [small] for the outline row. */
export function diceChip(label, selected, onClick, small = false) {
  const b = el('button', { type: 'button', class: 'shapechip dicechip' + (small ? ' outlinechip' : '') + (selected ? ' sel' : ''), 'aria-label': label, 'aria-pressed': selected ? 'true' : 'false' });
  const c = el('canvas');
  b.append(c);
  b.addEventListener('click', onClick);
  const draw = () => {
    const r = b.getBoundingClientRect();
    if (r.width < 2) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const m = Math.min(r.width, r.height), half = m * (small ? 0.27 : 0.2);
    const cx = r.width / 2, cy = r.height / 2;
    const stroke = selected ? theme.accent : theme.pal.inkSoft;
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [cx + x * half, cy + y * half]);
    for (let i = 0; i < 4; i++) pencilLine(ctx, P[i][0], P[i][1], P[(i + 1) % 4][0], P[(i + 1) % 4][1], stroke, small ? 1.6 : 1.9, 41 + i, 1);
    const pip = half * 0.5;
    for (const [x, y] of [[-1, -1], [0, 0], [1, 1], [1, -1], [-1, 1]]) pencilCircle(ctx, cx + x * pip, cy + y * pip, Math.max(1.2, half * 0.11), stroke, 1.6, 7 + x * 3 + y);
    if (selected) pencilCircle(ctx, cx, cy, m * (small ? 0.46 : 0.44), theme.accent, 2, 63);
  };
  new ResizeObserver(draw).observe(b);
  return b;
}

/** The tile shape picks, then the die (a different shape each game). */
export function shapeRow(current, random, onPick, onRandom) {
  return el('div', { class: 'row shapes' }, ...Shape.entries.map(sh => shapeChip(sh, !random && current.tiling === sh, () => onPick(sh))),
    diceChip('Any shape', random, onRandom));
}

/** The outline picks: plain, then each picture, then the die (a different outline each game, when [onRandom] is given). */
export function outlineRow(current, onPick, random = false, onRandom = null) {
  return el('div', { class: 'row shapes outlines' }, outlineChip(null, !random && !current, () => onPick(null)),
    ...OUTLINES.map(o => outlineChip(o, !random && current === o, () => onPick(o))),
    ...(onRandom ? [diceChip('Any outline', random, onRandom, true)] : []));
}
