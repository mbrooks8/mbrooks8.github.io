// Board outlines: a picture (round, heart, star...) cut out of a plain board.
// Each outline is a test on a cell's centre, scaled so the whole board spans -1..1 on both axes
// (u to the right, v downward). A cell stays when score(u, v) < 0. (Once mirrored in Kotlin, removed 2026-12-02):
// keep the arithmetic in the same order, because the kept cells decide the puzzle a share code makes.
// tests/outlines.test.mjs checks that no cell sits right on a line, so tiny rounding differences can't matter.

const sq = (x) => x * x;

function starPoints() {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const r = k % 2 === 0 ? 1.08 : 0.5;
    const a = Math.PI / 180 * (-90 + 36 * k);
    pts.push([r * Math.cos(a), r * Math.sin(a) + 0.1]);
  }
  return pts;
}
const STAR = starPoints();
const HEART_POINT = [[-1.0, -0.2], [1.0, -0.2], [0, 1.02]];

/** Distance to the polygon's outline: negative inside (even-odd rule), positive outside. */
function polygonScore(poly, x, y) {
  let inside = false, best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    const dx = xj - xi, dy = yj - yi;
    let t = ((x - xi) * dx + (y - yi) * dy) / (dx * dx + dy * dy);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = xi + t * dx - x, ey = yi + t * dy - y;
    const d = ex * ex + ey * ey;
    if (d < best) best = d;
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}

const PICTURES = {
  ROUND: (u, v) => sq(u) + sq(v) - 1.0,
  DIAMOND: (u, v) => Math.abs(u) + Math.abs(v) - 0.9,
  PLUS: (u, v) => Math.min(Math.abs(u), Math.abs(v)) - 0.37,
  // Two round lobes on top of a point.
  HEART: (u, v) => Math.min(
    Math.sqrt(sq(u + 0.48) + sq(v + 0.45)) - 0.52,
    Math.sqrt(sq(u - 0.48) + sq(v + 0.45)) - 0.52,
    polygonScore(HEART_POINT, u, v)),
  RING: (u, v) => { const d = sq(u) + sq(v); return Math.max(d - 1.0, 0.15 - d); },
  STAR: (u, v) => polygonScore(STAR, u, v),
};
const LABELS = { ROUND: 'Round', DIAMOND: 'Diamond', PLUS: 'Plus', HEART: 'Heart', RING: 'Ring', STAR: 'Star' };
const BIG = { STAR: true }; // the heart reads well small too (Michael, 2026-12-16: a 7x7 square heart)
const make = (pic, code, fit, suffix) => ({ name: pic + suffix, code, label: LABELS[pic], big: !!BIG[pic], fit, score: PICTURES[pic] });

/**
 * The outlines players pick. fit: the picture is grown until it reaches every side of the board, so a 10x10 heart is
 * 10 cells wide and 10 tall like the plain board. code: one letter in share codes (never H, T or C, the tiling letters).
 * big: skips the smallest size (the star: its points are one cell wide there).
 */
export const OUTLINES = [
  make('ROUND', 'A', true, ''), make('DIAMOND', 'B', true, ''), make('PLUS', 'G', true, ''),
  make('HEART', 'J', true, ''), make('RING', 'K', true, ''), make('STAR', 'N', true, ''),
];
/** The first outlines (2026-11-29, before fitting), kept only so their share codes and saves still make the same boards. */
export const OLD_OUTLINES = [
  make('ROUND', 'R', false, '1'), make('DIAMOND', 'D', false, '1'), make('PLUS', 'P', false, '1'),
  make('HEART', 'V', false, '1'), make('RING', 'O', false, '1'), make('STAR', 'S', false, '1'),
];
const ALL = OUTLINES.concat(OLD_OUTLINES);
export const OUTLINE_LETTERS = ALL.map((o) => o.code).join('');

export const outlineFromCode = (c) => ALL.find((o) => o.code === String(c || '').toUpperCase()) || null;
export const outlineFromName = (n) => ALL.find((o) => o.name === n) || null;

/**
 * Which polygons (cells) of a plain board keep for this outline: the cells whose centre is inside,
 * then only the biggest group of cells joined by sides (the first one found on a tie), in board order.
 * A fitted outline is drawn bigger, step by step (scale 1, 0.9827, 0.9654...), until that group reaches all four sides.
 */
export function keptCells(outline, polys) {
  const n = polys.length;
  const cx = new Float64Array(n), cy = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sx = 0, sy = 0;
    for (const q of polys[i]) { sx += q[0]; sy += q[1]; }
    cx[i] = sx / polys[i].length; cy[i] = sy / polys[i].length;
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of polys) for (const q of p) {
    if (q[0] < minX) minX = q[0]; if (q[0] > maxX) maxX = q[0];
    if (q[1] < minY) minY = q[1]; if (q[1] > maxY) maxY = q[1];
  }
  const midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;
  const halfX = (maxX - minX) / 2, halfY = (maxY - minY) / 2;
  let cMinX = cx[0], cMaxX = cx[0], cMinY = cy[0], cMaxY = cy[0];
  for (let i = 1; i < n; i++) {
    if (cx[i] < cMinX) cMinX = cx[i]; if (cx[i] > cMaxX) cMaxX = cx[i];
    if (cy[i] < cMinY) cMinY = cy[i]; if (cy[i] > cMaxY) cMaxY = cy[i];
  }
  // Cells sharing a side share two corner points.
  const key = (q) => Math.round(q[0] * 1e4) + ',' + Math.round(q[1] * 1e4);
  const byEdge = new Map();
  for (let i = 0; i < n; i++) {
    const p = polys[i];
    for (let k = 0; k < p.length; k++) {
      const a = key(p[k]), b = key(p[(k + 1) % p.length]);
      const ek = a < b ? a + '|' + b : b + '|' + a;
      const l = byEdge.get(ek);
      if (l) l.push(i); else byEdge.set(ek, [i]);
    }
  }
  const nbr = Array.from({ length: n }, () => []);
  for (const l of byEdge.values()) if (l.length === 2) { nbr[l[0]].push(l[1]); nbr[l[1]].push(l[0]); }

  const scores = new Float64Array(n);
  const inside = new Uint8Array(n);
  const group = new Int32Array(n);
  let kept = [];
  const steps = outline.fit ? 30 : 1;
  for (let step = 0; step < steps; step++) {
    const s = 1 - 0.0173 * step;
    for (let i = 0; i < n; i++) {
      scores[i] = outline.score((cx[i] - midX) / halfX * s, (cy[i] - midY) / halfY * s);
      inside[i] = scores[i] < 0 ? 1 : 0;
    }
    group.fill(-1);
    let best = -1, bestSize = 0;
    for (let i = 0; i < n; i++) {
      if (!inside[i] || group[i] >= 0) continue;
      const stack = [i]; group[i] = i; let size = 0;
      while (stack.length) {
        const c = stack.pop(); size++;
        for (const o of nbr[c]) if (inside[o] && group[o] < 0) { group[o] = i; stack.push(o); }
      }
      if (size > bestSize) { bestSize = size; best = i; }
    }
    kept = [];
    for (let i = 0; i < n; i++) if (group[i] === best && best >= 0) kept.push(i);
    let kMinX = Infinity, kMaxX = -Infinity, kMinY = Infinity, kMaxY = -Infinity;
    for (const i of kept) {
      if (cx[i] < kMinX) kMinX = cx[i]; if (cx[i] > kMaxX) kMaxX = cx[i];
      if (cy[i] < kMinY) kMinY = cy[i]; if (cy[i] > kMaxY) kMaxY = cy[i];
    }
    const e = 1e-6;
    if (kMinX < cMinX + e && kMaxX > cMaxX - e && kMinY < cMinY + e && kMaxY > cMaxY - e) break;
  }
  return { kept, scores };
}
