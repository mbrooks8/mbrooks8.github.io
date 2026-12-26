// The tricks notebook's number pattern pages (Michael, 2026-12-03: "the 3 2 3 one in a diagonal and all those kinds"):
// the solver-checked pattern sheets' cards for plain square boards, each a page like the ones in tricks.js, and the
// one matcher that finds them all in the player's own right moves. Pure: no DOM. See docs/tricks.md.
import { Edge, Shape } from './core.js';

/**
 * The pages (same fields as TRICKS in tricks.js). `edge` says which sides of the picture are the board's own edge
 * ('top', 'left'): the pattern only counts there. The others count anywhere on the board, turned or mirrored any way.
 * The picture gives only the marks the words speak of: a page is found when all of them are drawn (tricks.js).
 */
export const PATTERN_PAGES = [
  { id: 'corner3', tab: 'threes', words: 'When a 3 is in a corner, both of its sides along the edge are lines.',
    edge: ['top', 'left'], pic: { view: [0, 0, 1, 1], clues: [[0, 0, 3]], expL: ['H0,0', 'V0,0'] } },
  { id: 'n30', tab: 'threes', words: 'A 3 next to a 0 gets lines on its other three sides.',
    pic: { view: [1, 1, 3, 4], clues: [[2, 2, 0], [2, 3, 3]], expL: ['H2,3', 'H3,3', 'V2,4'] } },
  { id: 'n33', tab: 'threes', words: 'Two 3s side by side get three lines: one each side and one between them.',
    pic: { view: [1, 1, 3, 4], clues: [[2, 2, 3], [2, 3, 3]], expL: ['V2,2', 'V2,3', 'V2,4'] } },
  { id: 'd33', tab: 'threes', words: 'When two 3s touch at a corner, draw both lines at each 3’s far corner.',
    pic: { view: [1, 1, 4, 4], clues: [[2, 2, 3], [3, 3, 3]], expL: ['H2,2', 'V2,2', 'H4,3', 'V3,4'] } },
  { id: 'd30', tab: 'threes', words: 'When a 3 touches a 0 at a corner, draw both lines at that corner.',
    pic: { view: [1, 1, 4, 4], clues: [[2, 2, 3], [3, 3, 0]], expL: ['H3,2', 'V2,3'] } },
  { id: 'd323', tab: 'threes', words: 'On a 3-2-3 diagonal, draw both lines at each 3’s far corner.',
    pic: { view: [1, 1, 3, 3], clues: [[1, 1, 3], [2, 2, 2], [3, 3, 3]], expL: ['H1,1', 'V1,1', 'H4,3', 'V3,4'] } },
  { id: 'd233', tab: 'threes', words: 'On a 2-3-3 diagonal, draw both ends and the middle 3’s corner by the 2.',
    pic: { view: [1, 1, 3, 3], clues: [[1, 1, 2], [2, 2, 3], [3, 3, 3]], expL: ['H1,1', 'V1,1', 'H2,2', 'V2,2', 'H4,3', 'V3,4'] } },
  { id: 'l233', tab: 'threes', words: 'A 2 sitting on top of two side-by-side 3s gets a line on its top.',
    pic: { view: [1, 1, 2, 3], clues: [[1, 2, 2], [2, 2, 3], [2, 3, 3]], preL: ['V2,2', 'V2,3', 'V2,4'], expL: ['H1,2'] } },
  { id: 'e323', tab: 'threes', words: 'In a 3-2-3 row along the edge, X the 2’s side facing into the board.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 1, 3], [0, 2, 2], [0, 3, 3]], expX: ['H1,2'] } },
  { id: 'e31', tab: 'threes', words: 'A 3 next to a 1 on the edge gets a line along the edge.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 1, 3], [0, 2, 1]], expL: ['H0,1'] } },
  { id: 'c13', tab: 'threes', words: 'With a 3 beside a corner 1, draw lines between them and along the 3’s edge.',
    edge: ['top', 'left'], pic: { view: [0, 0, 1, 2], clues: [[0, 0, 1], [0, 1, 3]], expL: ['H0,1', 'V0,1'] } },
  { id: 'c1d3', tab: 'threes', words: 'With a 3 diagonal to a corner 1, draw both lines at the 3’s far corner.',
    edge: ['top', 'left'], pic: { view: [0, 0, 2, 2], clues: [[0, 0, 1], [1, 1, 3]], expL: ['H2,1', 'V1,2'] } },
  { id: 'cl3', tab: 'threes', words: 'When both gaps leading out of a 3’s corner are X, draw that corner’s lines.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 3]], preX: ['V1,2', 'H2,1'], expL: ['H2,2', 'V2,2'] } },
  { id: 'c2', tab: 'twos', words: 'A 2 in a corner gets a line just past it along each edge.',
    edge: ['top', 'left'], pic: { view: [0, 0, 2, 2], clues: [[0, 0, 2]], expL: ['H0,1', 'V1,0'] } },
  { id: 'c21', tab: 'twos', words: 'With a 1 beside a corner 2, draw the 2’s two sides along the edge.',
    edge: ['top', 'left'], pic: { view: [0, 0, 1, 2], clues: [[0, 0, 2], [0, 1, 1]], expL: ['H0,0', 'V0,0'] } },
  { id: 'c23', tab: 'twos', words: 'A 3 beside a corner 2 gets lines along the edge and away from the 2.',
    edge: ['top', 'left'], pic: { view: [0, 0, 2, 2], clues: [[0, 0, 2], [0, 1, 3]], expL: ['H0,1', 'V0,2'] } },
  { id: 'c2d3', tab: 'twos', words: 'With a 3 diagonal to a corner 2, draw their sides facing the corner.',
    edge: ['top', 'left'], pic: { view: [0, 0, 2, 2], clues: [[0, 0, 2], [1, 1, 3]], expL: ['H0,0', 'V0,0', 'H1,1', 'V1,1'] } },
  { id: 'c2d1', tab: 'twos', words: 'With a 1 diagonal to a corner 2, X the 1’s two sides facing the corner.',
    edge: ['top', 'left'], pic: { view: [0, 0, 2, 2], clues: [[0, 0, 2], [1, 1, 1]], expX: ['H1,1', 'V1,1'] } },
  { id: 'e20', tab: 'twos', words: 'A 2 on the edge next to a 0 gets an X on its edge side.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 2, 2], [0, 3, 0]], expX: ['H0,2'] } },
  { id: 'e2d0', tab: 'twos', words: 'With a 0 diagonal to an edge 2, draw the edge line just above the 0.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 2, 2], [1, 3, 0]], expL: ['H0,3'] } },
  { id: 'd023', tab: 'twos', words: 'On a 0-2-3 diagonal, draw the 2’s and the 3’s sides facing the 0.',
    pic: { view: [1, 1, 3, 3], clues: [[1, 1, 0], [2, 2, 2], [3, 3, 3]], expL: ['H2,2', 'V2,2', 'H3,3', 'V3,3'] } },
  { id: 'turn2', tab: 'twos', words: 'When the fence bends around a 2’s corner, draw the 2’s opposite corner too.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 2]], preL: ['V1,2', 'H2,1'], expL: ['H3,2', 'V2,3'] } },
  { id: 'past2', tab: 'twos', words: 'When the fence runs straight along one side of a 2, draw the opposite side.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 2]], preL: ['H2,1', 'H2,2', 'H2,3'], expL: ['H3,2'] } },
  { id: 'opp2', tab: 'twos', words: 'When lines touch two opposite corners of a 2, both must turn onto the 2.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 2]], preL: ['V1,2', 'V3,3'], expX: ['H2,1', 'H3,3'] } },
  { id: 'e11', tab: 'ones', words: 'Two 1s side by side on the edge get an X between them.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 1, 1], [0, 2, 1]], expX: ['V0,2'] } },
  { id: 'c11', tab: 'ones', words: 'With two 1s in a corner, X their edge sides and the side between them.',
    edge: ['top', 'left'], pic: { view: [0, 0, 1, 2], clues: [[0, 0, 1], [0, 1, 1]], expX: ['H0,0', 'H0,1', 'V0,0', 'V0,1'] } },
  { id: 'd021', tab: 'ones', words: 'On a 0-2-1 diagonal, X the 1’s two sides facing the 2.',
    pic: { view: [1, 1, 3, 3], clues: [[1, 1, 0], [2, 2, 2], [3, 3, 1]], expX: ['H3,3', 'V3,3'] } },
  { id: 'e1in', tab: 'ones', words: 'When a line along the edge reaches a 1’s corner, X the 1’s opposite corner.',
    edge: ['top'], pic: { view: [0, 1, 1, 3], clues: [[0, 2, 1]], preL: ['H0,1'], expX: ['H1,2', 'V0,3'] } },
  { id: 'in1', tab: 'ones', words: 'When a line must turn onto a 1 at a corner, X the 1’s opposite corner.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 1]], preL: ['V1,2'], preX: ['H2,1'], expX: ['H3,2', 'V2,3'] } },
  { id: 'one2x', tab: 'ones', words: 'When both gaps leading out of a 1’s corner are X, X that corner too.',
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
 * The pattern pages that mark `v` (Edge.LINE or Edge.CROSS), on gap e now, has just finished on a plain square board:
 * the page's numbers sit around it (turned or mirrored any way), every mark of its after picture is on the board, and e
 * is one of the marks the page gives.
 */
export function patternsOfMark(game, e, v) {
  const g = game.grid, out = [];
  if (g.shape !== Shape.SQUARE) return out;
  const W = g.width, H = g.height, clues = game.puzzle.clues, marks = game.marks;
  const h = e < g.hCount, k = h ? e : e - g.hCount, er = h ? Math.floor(k / W) : Math.floor(k / (W + 1)), ec = h ? k % W : k % (W + 1);
  for (const t of READY) {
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
          && [...t.pre, ...t.exp].every(([m, mark]) => { const x = gap(m); return x >= 0 && marks[x] === mark; })) { hit = true; break; }
      }
    }
    if (hit) out.push(t.id);
  }
  return out;
}
