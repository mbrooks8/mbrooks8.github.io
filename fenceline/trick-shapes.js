// The tricks notebook's pages for hexagon, triangle and Cairo boards (Michael, 2026-12-05: "lets get some tricks for
// all of the shapes"), from the solver-checked "Other shapes" pattern sheet and new solver runs, and the matcher that
// finds them in the player's own right moves. Pure: no DOM. See docs/tricks.md.
import { Edge } from './core.js';

/**
 * The pages (fields as TRICKS in tricks.js). `shapes` names the board shapes the trick is for. The picture is a piece
 * of a real board: `pic.shape` (a Shape name), `w` x `h`, `clues` [cell, number], and marks by edge number (Grid.create
 * numbering); tests/tricks.test.mjs asks the solver that every exp* mark is forced.
 */
export const SHAPE_PAGES = [
  { id: 'hex0', tab: 'basics', shapes: ['HEX'], words: 'On hexagons, also X the six lines that lead away from a 0’s corners.',
    pic: { shape: 'HEX', w: 6, h: 6, clues: [[14, 0]], expX: [35, 36, 37, 38, 39, 56, 58, 59, 60, 61, 63, 77] } },
  { id: 'cairo0', tab: 'basics', shapes: ['CAIRO'], words: 'If a 0’s corner has just one more line leading away, X that line too.',
    pic: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 0]], expX: [42, 43, 47, 48, 49, 50, 71, 74] } },
  { id: 'hex5e', tab: 'fives', shapes: ['HEX'], words: 'When a 5 sits in a corner of the edge, fence both sides of that corner.',
    pic: { shape: 'HEX', w: 6, h: 6, clues: [[2, 5]], expL: [13, 14] } },
  { id: 'hex55', tab: 'fives', shapes: ['HEX'], words: 'Two 5s side by side get fences between them and on the 3 sides facing away.',
    pic: { shape: 'HEX', w: 6, h: 6, clues: [[14, 5], [20, 5]], expL: [35, 39, 58, 59, 78, 79, 80] } },
  { id: 'cairo4e', tab: 'fours', shapes: ['CAIRO'], words: 'When a 4 sits in a corner of the edge, fence both sides of that corner.',
    pic: { shape: 'CAIRO', w: 5, h: 5, clues: [[3, 4]], expL: [13, 14] } },
  { id: 'cairo44', tab: 'fours', shapes: ['CAIRO'], words: 'Two 4s side by side get fences between them and on the 2 sides facing away.',
    pic: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 4], [22, 4]], expL: [43, 48, 50, 72, 73] } },
  { id: 'hex30', tab: 'threes', shapes: ['HEX'], words: 'A 3 next to a 0 gets fences on the three sides facing away from it.',
    pic: { shape: 'HEX', w: 6, h: 6, clues: [[14, 3], [20, 0]], expL: [35, 39, 58] } },
  { id: 'cairo30', tab: 'threes', shapes: ['CAIRO'], words: 'A 3 next to a 0 gets three fences, and one carries on past the 0.',
    pic: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 3], [22, 0]], expL: [43, 47, 50, 51] } },
  { id: 'tri2c', tab: 'twos', shapes: ['TRIANGLE'], words: 'A 2 in a corner gets fences on both edge sides and an X inside.',
    pic: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[0, 2]], expL: [0, 2], expX: [1] } },
  { id: 'tri22', tab: 'twos', shapes: ['TRIANGLE'], words: 'Two 2s side by side share a fence piece. X the other lines at its ends.',
    pic: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[23, 2], [24, 2]], expL: [42], expX: [25, 26, 27, 46, 59, 60] } },
  { id: 'tri20', tab: 'twos', shapes: ['TRIANGLE'], words: 'A 2 next to a 0 gets fences on its other two sides.',
    pic: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[23, 2], [24, 0]], expL: [41, 43] } },
  { id: 'hex1e', tab: 'ones', shapes: ['HEX'], words: 'When a 1 sits in a corner of the edge, X both sides of that corner.',
    pic: { shape: 'HEX', w: 6, h: 6, clues: [[2, 1]], expX: [13, 14] } },
  { id: 'cairo1e', tab: 'ones', shapes: ['CAIRO'], words: 'When a 1 sits in a corner of the edge, X both sides of that corner.',
    pic: { shape: 'CAIRO', w: 5, h: 5, clues: [[3, 1]], expX: [13, 14] } },
  { id: 'tri1c', tab: 'ones', shapes: ['TRIANGLE'], words: 'A 1 in a corner gets X on its edge sides and a fence piece inside.',
    pic: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[0, 1]], expL: [1], expX: [0, 2] } },
];

const touches = (g, e, x) => [0, 1].some((i) => { const v = g.edgeVertices[2 * e + i]; return v === g.edgeVertices[2 * x] || v === g.edgeVertices[2 * x + 1]; });

/**
 * The shape pages whose numbers sit at cell c (alone, or with a neighbour), on a hexagon, triangle or Cairo board (with
 * an outline too: every rule only looks at the cells and dots right there): [id, fences, X marks], the whole trick.
 */
export function shapePagesAt(g, clues, c) {
  const t = (g.shape.tiling || g.shape).name, n = clues[c], out = [];
  if (t === 'SQUARE' || n < 0) return out;
  const sides = [...g.cellEdges[c]], tri = t === 'TRIANGLE';
  const ids = { HEX: { zero: 'hex0', big: 'hex5e', pair: 'hex55', by0: 'hex30', one: 'hex1e' },
    CAIRO: { zero: 'cairo0', big: 'cairo4e', pair: 'cairo44', by0: 'cairo30', one: 'cairo1e' },
    TRIANGLE: { big: 'tri2c', one: 'tri1c', pair: 'tri22', by0: 'tri20' } }[t];
  // A 0 shuts the third line at its three-line dots (hexagon, Cairo).
  if (n === 0 && ids.zero) {
    const away = [...g.cellVertices[c]].filter((u) => g.vertexEdges[u].length === 3).flatMap((u) => [...g.vertexEdges[u]].filter((x) => !sides.includes(x)));
    if (away.length) out.push([ids.zero, [], [...sides, ...away]]);
  }
  // A dot with only two lines: a number one short of all its sides uses both, a 1 neither (on triangles the third side follows).
  const corner = [...g.cellVertices[c]].filter((u) => g.vertexEdges[u].length === 2 && [...g.vertexEdges[u]].every((x) => sides.includes(x))).flatMap((u) => [...g.vertexEdges[u]]);
  if (corner.length) {
    const rest = tri ? sides.filter((x) => !corner.includes(x)) : [];
    if (n === sides.length - 1) out.push([ids.big, corner, rest]);
    if (n === 1) out.push([ids.one, rest, corner]);
  }
  for (const x of sides) for (const d of g.edgeCells[x]) {
    if (d === c) continue;
    const theirs = [...g.cellEdges[d]], far = (list) => list.filter((e) => e !== x && !touches(g, e, x));
    // Two numbers one short of all their sides, side by side: the side between them and each one's far sides. (Triangle
    // 2s have no far side: every other line at the ends of the shared one is X.)
    if (n === sides.length - 1 && clues[d] === theirs.length - 1) {
      if (!tri) out.push([ids.pair, [x, ...far(sides), ...far(theirs)], []]);
      else out.push([ids.pair, [x], [0, 1].flatMap((i) => [...g.vertexEdges[g.edgeVertices[2 * x + i]]]).filter((e) => !sides.includes(e) && !theirs.includes(e))]);
    }
    if (clues[d] !== 0) continue;
    if (tri && n === 2) out.push([ids.by0, sides.filter((e) => e !== x), []]);
    if (t === 'HEX' && n === 3) out.push([ids.by0, far(sides), []]);
    if (t === 'CAIRO' && n === 3) {
      // The shared side has a three-line dot (the 3's side there is X) and a four-line dot, where the fence runs on past the 0.
      const dots = [0, 1].map((i) => [...g.vertexEdges[g.edgeVertices[2 * x + i]]]);
      const shut = dots.find((l) => l.length === 3), open = dots.find((l) => l.length === 4);
      if (shut && open) out.push([ids.by0, [...sides.filter((e) => e !== x && !shut.includes(e)), ...open.filter((e) => !sides.includes(e) && !theirs.includes(e))], []]);
    }
  }
  return out;
}

/** The shape pages that mark `v` (Edge.LINE or Edge.CROSS), on gap e now, has just finished: all their marks are on the board, e one of them. */
export function shapePatternsOfMark(game, e, v) {
  const g = game.grid, marks = game.marks, out = new Set();
  if ((g.shape.tiling || g.shape).name === 'SQUARE') return [];
  const near = new Set([0, 1].flatMap((i) => [...g.vertexEdges[g.edgeVertices[2 * e + i]]].flatMap((x) => [...g.edgeCells[x]])));
  for (const c of near) for (const [id, fences, xs] of shapePagesAt(g, game.puzzle.clues, c)) {
    if ((v === Edge.LINE ? fences : xs).includes(e) && fences.every((x) => marks[x] === Edge.LINE) && xs.every((x) => marks[x] === Edge.CROSS)) out.add(id);
  }
  return [...out];
}
