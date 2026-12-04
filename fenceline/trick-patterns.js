// The tricks notebook's number pattern pages (Michael, 2026-12-03: "the 3 2 3 one in a diagonal and all those kinds"):
// the solver-checked pattern sheets' cards for plain square boards, each a page like the ones in tricks.js, and the
// one matcher that finds them all in the player's own right moves. Pure: no DOM. See docs/tricks.md.
import { Edge, Shape } from './core.js';

/**
 * The pages (same fields as TRICKS in tricks.js). `edge` says which sides of the picture are the board's own edge
 * ('top', 'left'): the pattern only counts there. The others count anywhere on the board, turned or mirrored any way.
 */
export const PATTERN_PAGES = [
  { id: 'd323', tab: 'threes', words: 'A 2 between two 3s on a diagonal leaves fences on the 3s’ far corners.',
    pic: { view: [1, 1, 3, 3], clues: [[1, 1, 3], [2, 2, 2], [3, 3, 3]], expL: ['H1,1', 'V1,1', 'H4,3', 'V3,4'] } },
  { id: 'd233', tab: 'threes', words: 'A 2 and two 3s on a diagonal have fences on all these corners.',
    pic: { view: [1, 1, 3, 3], clues: [[1, 1, 2], [2, 2, 3], [3, 3, 3]], expL: ['H1,1', 'V1,1', 'H2,2', 'V2,2', 'H4,3', 'V3,4'] } },
  { id: 'l233', tab: 'threes', words: 'A 2 on top of two side-by-side 3s has a fence piece on its far side.',
    pic: { view: [1, 1, 2, 3], clues: [[1, 2, 2], [2, 2, 3], [2, 3, 3]], expL: ['H1,2', 'V2,2', 'V2,3', 'V2,4'], expX: ['V1,3'] } },
  { id: 'e323', tab: 'threes', words: 'A 2 between two 3s on the edge has an X on its inner side.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 1, 3], [0, 2, 2], [0, 3, 3]], expX: ['H1,2'] } },
  { id: 'e31', tab: 'threes', words: 'A 3 beside a 1 on the edge has a fence piece on its edge side.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 1, 3], [0, 2, 1]], expL: ['H0,1'], expX: ['H1,2', 'V0,3'] } },
  { id: 'c13', tab: 'threes', words: 'A 3 beside a corner 1 has fences between them and on its edge side.',
    edge: ['top', 'left'], pic: { view: [0, 0, 1, 2], clues: [[0, 0, 1], [0, 1, 3]], expL: ['H0,1', 'V0,1'], expX: ['H0,0', 'V0,0'] } },
  { id: 'c1d3', tab: 'threes', words: 'A 3 at a corner 1’s inner corner has fences on its two far sides.',
    edge: ['top', 'left'], pic: { view: [0, 0, 2, 2], clues: [[0, 0, 1], [1, 1, 3]], expL: ['H2,1', 'V1,2'], expX: ['H0,0', 'V0,0'] } },
  { id: 'cl3', tab: 'threes', words: 'When a 3’s corner has X both ways out, its two sides there are fences.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 3]], preX: ['V1,2', 'H2,1'], expL: ['H2,2', 'V2,2'] } },
  { id: 'c2', tab: 'twos', words: 'A 2 in a corner has a fence piece on the next side along each edge.',
    edge: ['top', 'left'], pic: { view: [0, 0, 2, 2], clues: [[0, 0, 2]], expL: ['H0,1', 'V1,0'] } },
  { id: 'c21', tab: 'twos', words: 'A corner 2 beside a 1 has fences on both of its corner sides.',
    edge: ['top', 'left'], pic: { view: [0, 0, 1, 2], clues: [[0, 0, 2], [0, 1, 1]], expL: ['H0,0', 'V0,0', 'H0,1'] } },
  { id: 'c23', tab: 'twos', words: 'A corner 2 beside a 3 gives the 3 fences on its edge and far sides.',
    edge: ['top', 'left'], pic: { view: [0, 0, 2, 2], clues: [[0, 0, 2], [0, 1, 3]], expL: ['H0,1', 'V0,2', 'V1,0'] } },
  { id: 'c2d3', tab: 'twos', words: 'A corner 2 with a 3 at its inner corner has fences on both corner sides.',
    edge: ['top', 'left'], pic: { view: [0, 0, 2, 2], clues: [[0, 0, 2], [1, 1, 3]], expL: ['H0,0', 'V0,0', 'H1,1', 'V1,1'] } },
  { id: 'c2d1', tab: 'twos', words: 'A 1 at a corner 2’s inner corner has X on its two near sides.',
    edge: ['top', 'left'], pic: { view: [0, 0, 2, 2], clues: [[0, 0, 2], [1, 1, 1]], expL: ['H0,1', 'V1,0'], expX: ['H1,1', 'V1,1'] } },
  { id: 'e20', tab: 'twos', words: 'A 2 on the edge beside a 0 has an X on its edge side.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 2, 2], [0, 3, 0]], expL: ['V0,2', 'H1,2'], expX: ['H0,2'] } },
  { id: 'e2d0', tab: 'twos', words: 'A 0 at an edge 2’s inner corner makes the edge above it a fence piece.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 2, 2], [1, 3, 0]], expL: ['H0,3'], expX: ['H0,1'] } },
  { id: 'd023', tab: 'twos', words: 'On a 0, 2, 3 diagonal, the 2’s two sides by the 0 are fences.',
    pic: { view: [1, 1, 3, 3], clues: [[1, 1, 0], [2, 2, 2], [3, 3, 3]], expL: ['H2,2', 'V2,2', 'H3,3', 'V3,3'] } },
  { id: 'turn2', tab: 'twos', words: 'When a fence turns past a 2’s corner, the 2’s two far sides are fences.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 2]], preL: ['V1,2', 'H2,1'], expL: ['H3,2', 'V2,3'], expX: ['H2,2', 'V2,2'] } },
  { id: 'past2', tab: 'twos', words: 'When a fence runs straight past a 2, the 2’s far side is a fence piece.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 2]], preL: ['H2,1', 'H2,2', 'H2,3'], expL: ['H3,2'], expX: ['V2,2', 'V2,3'] } },
  { id: 'opp2', tab: 'twos', words: 'When fences reach two opposite corners of a 2, both run along the 2.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 2]], preL: ['V1,2', 'V3,3'], expX: ['H2,1', 'H3,3'] } },
  { id: 'e11', tab: 'ones', words: 'Two 1s side by side on the edge have an X between them.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 1, 1], [0, 2, 1]], expX: ['V0,2'] } },
  { id: 'c11', tab: 'ones', words: 'Two 1s in a corner have X on their edge sides and between them.',
    edge: ['top', 'left'], pic: { view: [0, 0, 1, 2], clues: [[0, 0, 1], [0, 1, 1]], expL: ['H1,0'], expX: ['H0,0', 'H0,1', 'V0,0', 'V0,1'] } },
  { id: 'd021', tab: 'ones', words: 'On a 0, 2, 1 diagonal, the 1’s two sides facing the 2 are X.',
    pic: { view: [1, 1, 3, 3], clues: [[1, 1, 0], [2, 2, 2], [3, 3, 1]], expX: ['H3,3', 'V3,3'] } },
  { id: 'e1in', tab: 'ones', words: 'When a fence along the edge reaches a 1, the 1’s two far sides are X.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 2, 1]], preL: ['H0,1'], expX: ['H1,2', 'V0,3'] } },
  { id: 'in1', tab: 'ones', words: 'When a fence can only go along a 1, the 1’s two far sides are X.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 1]], preL: ['V1,2'], preX: ['H2,1'], expX: ['H3,2', 'V2,3'] } },
  { id: 'one2x', tab: 'ones', words: 'When a 1’s corner has X both ways out, its two sides there are X too.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 1]], preX: ['V1,2', 'H2,1'], expX: ['H2,2', 'V2,2'] } },
];

const SYMS = [[1, 0, 0, 1], [1, 0, 0, -1], [-1, 0, 0, 1], [-1, 0, 0, -1], [0, 1, 1, 0], [0, 1, -1, 0], [0, -1, 1, 0], [0, -1, -1, 0]];
/** 'H2,3' -> its two dots [[row, col], [row, col]]. */
const dots = (s) => { const [r, c] = s.slice(1).split(',').map(Number); return s[0] === 'H' ? [[r, c], [r, c + 1]] : [[r, c], [r + 1, c]]; };
/** Each page ready for matching: clue squares by their middles (doubled, so whole numbers), marks by their dots. */
const READY = PATTERN_PAGES.map((t) => {
  const p = t.pic, clues = p.clues.map(([r, c, n]) => [2 * r + 1, 2 * c + 1, n]), edge = t.edge || [];
  // A square just off the board's edge: it has to land outside the board, which pins the picture's edge to the board's.
  const off = [...(edge.includes('top') ? [[-1, clues[0][1]]] : []), ...(edge.includes('left') ? [[clues[0][0], -1]] : [])];
  const marks = (list, v) => (list || []).map((s) => [dots(s), v]);
  return { id: t.id, clues, off, pre: [...marks(p.preL, Edge.LINE), ...marks(p.preX, Edge.CROSS)], exp: [...marks(p.expL, Edge.LINE), ...marks(p.expX, Edge.CROSS)] };
});

/** The gap between two dots of a square board, or -1. */
function gapAt(g, r0, c0, r1, c1) {
  if (r0 > r1 || c0 > c1) [r0, c0, r1, c1] = [r1, c1, r0, c0];
  if (r0 < 0 || c0 < 0 || r1 > g.height || c1 > g.width) return -1;
  return r0 === r1 ? g.hEdge(r0, c0) : g.vEdge(r0, c0);
}

/**
 * The pattern pages that mark `v` (Edge.LINE or Edge.CROSS) on gap e is part of, on a plain square board: the page's
 * numbers sit around it (turned or mirrored any way), its marks from before are on the board, and e is one of the
 * marks the page gives. `skip`: page ids not to look for (already found).
 */
export function patternsOfMark(game, e, v, skip = []) {
  const g = game.grid, out = [];
  if (g.shape !== Shape.SQUARE) return out;
  const W = g.width, H = g.height, clues = game.puzzle.clues, marks = game.marks;
  const h = e < g.hCount, k = h ? e : e - g.hCount, er = h ? Math.floor(k / W) : Math.floor(k / (W + 1)), ec = h ? k % W : k % (W + 1);
  for (const t of READY) {
    if (skip.includes(t.id)) continue;
    let hit = false;
    for (const [a, b, c, d] of SYMS) {
      if (hit) break;
      for (const [[p, q], mv] of t.exp) {
        if (mv !== v) continue;
        // Turn the page's mark, and slide it so its first dot (top or left one) lies on e's.
        const y0 = a * p[0] + b * p[1], x0 = c * p[0] + d * p[1], y1 = a * q[0] + b * q[1], x1 = c * q[0] + d * q[1];
        if ((y0 === y1) !== h) continue;
        const ty = er - Math.min(y0, y1), tx = ec - Math.min(x0, x1);
        const cell = (y, x) => { const r = (a * y + b * x - 1) / 2 + ty, cc = (c * y + d * x - 1) / 2 + tx; return r < 0 || cc < 0 || r >= H || cc >= W ? -1 : r * W + cc; };
        const gap = ([m, n]) => gapAt(g, a * m[0] + b * m[1] + ty, c * m[0] + d * m[1] + tx, a * n[0] + b * n[1] + ty, c * n[0] + d * n[1] + tx);
        if (t.clues.every(([y, x, n]) => { const i = cell(y, x); return i >= 0 && clues[i] === n; })
          && t.off.every(([y, x]) => cell(y, x) < 0)
          && t.pre.every(([m, pv]) => { const x = gap(m); return x >= 0 && x !== e && marks[x] === pv; })) { hit = true; break; }
      }
    }
    if (hit) out.push(t.id);
  }
  return out;
}
