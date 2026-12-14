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
    pic: { shape: 'HEX', w: 6, h: 6, clues: [[14, 3], [20, 0]], expL: [35, 39, 58], expX: [59, 60, 61] } },
  { id: 'cairo30', tab: 'threes', shapes: ['CAIRO'], words: 'A 3 next to a 0 gets three fences, and one carries on past the 0.',
    pic: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 3], [22, 0]], expL: [43, 47, 50, 51, 71], expX: [48, 49] } },
  { id: 'tri2c', tab: 'twos', shapes: ['TRIANGLE'], words: 'A 2 in a corner gets fences on both edge sides and an X inside.',
    pic: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[0, 2]], expL: [0, 2], expX: [1] } },
  { id: 'tri22', tab: 'twos', shapes: ['TRIANGLE'], words: 'Two 2s side by side share a fence piece. X the other lines at its ends.',
    pic: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[23, 2], [24, 2]], expL: [42], expX: [25, 26, 27, 46, 59, 60] } },
  { id: 'tri20', tab: 'twos', shapes: ['TRIANGLE'], words: 'A 2 next to a 0 gets fences on its other two sides.',
    pic: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[23, 2], [24, 0]], expL: [41, 43], expX: [42] } },
  { id: 'hex1e', tab: 'ones', shapes: ['HEX'], words: 'When a 1 sits in a corner of the edge, X both sides of that corner.',
    pic: { shape: 'HEX', w: 6, h: 6, clues: [[2, 1]], expX: [13, 14] } },
  { id: 'cairo1e', tab: 'ones', shapes: ['CAIRO'], words: 'When a 1 sits in a corner of the edge, X both sides of that corner.',
    pic: { shape: 'CAIRO', w: 5, h: 5, clues: [[3, 1]], expX: [13, 14] } },
  { id: 'tri1c', tab: 'ones', shapes: ['TRIANGLE'], words: 'A 1 in a corner gets X on its edge sides and a fence piece inside.',
    pic: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[0, 1]], expL: [1], expX: [0, 2] } },
];

const ends = (g, e) => [g.edgeVertices[2 * e], g.edgeVertices[2 * e + 1]];
const touches = (g, e, x) => ends(g, e).some((v) => v === g.edgeVertices[2 * x] || v === g.edgeVertices[2 * x + 1]);
const side = (g, c, e) => g.cellEdges[c].includes(e);
/** The cell across gap x from cell c, or -1. */
const across = (g, c, x) => { for (const d of g.edgeCells[x]) if (d !== c) return d; return -1; };
/** Gap e meets a dot that has only two lines, both sides of cell c (they are both fence or both empty). */
const twoWay = (g, c, e) => ends(g, e).some((v) => g.vertexEdges[v].length === 2 && [...g.vertexEdges[v]].every((x) => side(g, c, x)));

/**
 * The shape pages that mark `v` (Edge.LINE or Edge.CROSS) on gap e is a right use of, on a hexagon, triangle or Cairo
 * board (with an outline too: every rule here only looks at the cells and dots around the mark). `skip`: ids found.
 */
export function shapePatternsOfMark(game, e, v, skip = []) {
  const g = game.grid, t = (g.shape.tiling || g.shape).name, clues = game.puzzle.clues, out = [];
  if (t === 'SQUARE') return out;
  const add = (id) => { if (!skip.includes(id) && !out.includes(id)) out.push(id); };
  const ids = (kind) => ({ HEX: { zero: 'hex0', big: 'hex5e', pair: 'hex55', n30: 'hex30', one: 'hex1e' },
    CAIRO: { zero: 'cairo0', big: 'cairo4e', pair: 'cairo44', n30: 'cairo30', one: 'cairo1e' },
    TRIANGLE: { big: 'tri2c', one: 'tri1c', pair: 'tri22', n20: 'tri20' } })[t]?.[kind];
  // A 0 shuts the third line at its three-line dots (hexagon, Cairo).
  if (v === Edge.CROSS && ids('zero')) {
    for (const u of ends(g, e)) {
      if (g.vertexEdges[u].length !== 3) continue;
      for (const x of g.vertexEdges[u]) for (const c of g.edgeCells[x]) if (clues[c] === 0 && !side(g, c, e)) add(ids('zero'));
    }
  }
  for (const c of g.edgeCells[e]) {
    const n = clues[c], k = g.cellEdges[c].length;
    if (n < 0) continue;
    // A dot with only two lines: a number one short of all its sides uses both, a 1 neither (on triangles the third side follows).
    const corner = g.cellVertices[c].some((u) => g.vertexEdges[u].length === 2 && [...g.vertexEdges[u]].every((x) => side(g, c, x)));
    if (n === k - 1 && corner && (twoWay(g, c, e) ? v === Edge.LINE : t === 'TRIANGLE' && v === Edge.CROSS)) add(ids('big'));
    if (n === 1 && corner && (twoWay(g, c, e) ? v === Edge.CROSS : t === 'TRIANGLE' && v === Edge.LINE)) add(ids('one'));
    if (v !== Edge.LINE) continue;
    for (const x of g.cellEdges[c]) {
      const d = across(g, c, x);
      if (d < 0) continue;
      // Two numbers one short of all their sides, side by side: the side between them and each one's far sides.
      if (t !== 'TRIANGLE' && n === k - 1 && clues[d] === g.cellEdges[d].length - 1 && (e === x || !touches(g, e, x))) add(ids('pair'));
      if (t === 'TRIANGLE' && n === 2 && clues[d] === 2 && e === x) add(ids('pair'));
      if (t === 'TRIANGLE' && n === 2 && clues[d] === 0 && e !== x) add(ids('n20'));
      if (n === 3 && clues[d] === 0 && e !== x) {
        // A hexagon 3: its three far sides. A Cairo 3: every side but the one at a three-line dot of the shared side.
        if (t === 'HEX' && !touches(g, e, x)) add(ids('n30'));
        if (t === 'CAIRO' && !ends(g, x).some((u) => g.vertexEdges[u].length === 3 && g.vertexEdges[u].includes(e))) add(ids('n30'));
      }
    }
  }
  // The fence runs on past the 0 beside a Cairo 3: out of the four-line dot where the two meet, the last free line.
  if (v === Edge.LINE && t === 'CAIRO') {
    for (const u of ends(g, e)) {
      if (g.vertexEdges[u].length !== 4) continue;
      for (const y of g.vertexEdges[u]) {
        const [c, d] = g.edgeCells[y];
        if (d === undefined || side(g, c, e) || side(g, d, e)) continue;
        if ((clues[c] === 3 && clues[d] === 0) || (clues[c] === 0 && clues[d] === 3)) add(ids('n30'));
      }
    }
  }
  return out;
}
