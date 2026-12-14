// The tricks notebook (Learn > Tricks; retention audit 2026-12-02, idea 13): each kind of reason a hint can give, and a
// few number patterns from the solver-checked pattern sheets, is a page with a before and after picture. A page is
// added the first time the player meets its trick: in a hint's note, or by drawing such a piece alone (so playing
// without hints fills the notebook too). No DOM here: the card is tricks-ui.js. See docs/tricks.md.
import { Edge, Shape } from './core.js';
import { pieceReason } from './hints.js';
import { PATTERN_PAGES, patternsOfMark } from './trick-patterns.js';
import { SHAPE_PAGES, shapePatternsOfMark } from './trick-shapes.js';
import { store } from './store.js';
import { trickFound, shapeWord } from './play-stats.js';

/** The card's tabs (Michael, 2026-12-03), in order: every page is on one. */
export const TRICK_TABS = [['basics', 'Basics'], ['fives', '5s'], ['fours', '4s'], ['threes', '3s'], ['twos', '2s'], ['ones', '1s']];
/** The card's shape picks (Michael, 2026-12-05: so players see which shapes a trick works for), by Shape name. */
export const TRICK_SHAPES = [['SQUARE', 'Square'], ['HEX', 'Hexagon'], ['TRIANGLE', 'Triangle'], ['CAIRO', 'Cairo']];

/**
 * The pages, in the order the card shows them (each tab its own). `tab` is the page's tab. `pic` is a 6x6 square board: `view` the cells drawn [row0, col0, row1, col1],
 * `clues` [row, col, number], and marks named like the pattern sheets: 'H2,3' is the gap on dot row 2 from dot column 3
 * to 4, 'V2,3' the gap on dot column 3 from dot row 2 to 3. pre* are on the board before, exp* are what the trick gives
 * (tests/tricks.test.mjs asks the solver that each one is forced).
 */
export const TRICKS = [
  { id: 'zero', tab: 'basics', words: 'A 0 has no fences around it, so X all of its sides.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 0]], expX: ['H2,2', 'H3,2', 'V2,2', 'V2,3'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[15, 0]], expX: [62, 63, 61, 38, 42, 64] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[24, 0]], expX: [29, 44, 42] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 0]], expX: [43, 47, 48, 49, 50] } } },
  { id: 'needs', tab: 'basics', words: 'If a 3 has only 3 sides left without an X, fence all 3 of them.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 3]], preX: ['V2,2'], expL: ['H2,2', 'H3,2', 'V2,3'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[15, 5]], preX: [62], expL: [63, 61, 38, 42, 64] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[24, 2]], preX: [29], expL: [44, 42] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 4]], preX: [43], expL: [47, 48, 49, 50] } } },
  { id: 'done', tab: 'basics', words: 'Once a 1 has its fence piece, X all of its other sides.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 1]], preL: ['H2,2'], expX: ['H3,2', 'V2,2', 'V2,3'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[15, 1]], preL: [62], expX: [63, 61, 38, 42, 64] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[24, 1]], preL: [29], expX: [44, 42] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 1]], preL: [43], expX: [47, 48, 49, 50] } } },
  { id: 'dot', tab: 'basics', words: 'When a dot already has two fence pieces, X its other ways out.',
    pic: { view: [1, 1, 2, 2], preL: ['H2,1', 'H2,2'], expX: ['V1,2', 'V2,2'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, preL: [59, 61], expX: [63] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, preL: [28, 29], expX: [30, 32, 44, 45] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, preL: [48, 49], expX: [74] } } },
  { id: 'end', tab: 'basics', words: 'A fence can’t just stop. If it has only one way to go, draw it there.',
    pic: { view: [1, 1, 2, 2], preL: ['H2,1'], preX: ['V1,2', 'V2,2'], expL: ['H2,2'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, preL: [59], preX: [63], expL: [61] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, preL: [28], preX: [30, 32, 44, 45], expL: [29] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, preL: [48], preX: [74], expL: [49] } } },
  { id: 'deadend', tab: 'basics', words: 'If a gap leads to a dot with no other way out, X it.',
    pic: { view: [0, 0, 1, 1], preX: ['H0,0'], expX: ['V0,0'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, preX: [18], expX: [19] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, preX: [0], expX: [2] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, preX: [13], expX: [14] } } },
  { id: 'soon', tab: 'basics', words: 'Don’t close a small loop while other numbers still need fences. X that gap.',
    pic: { view: [1, 1, 3, 4], clues: [[2, 4, 2]], preL: ['H2,2', 'V2,2', 'H3,2'], expX: ['V2,3'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[28, 2]], preL: [62, 63, 61, 38, 42], expX: [64] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[35, 2]], preL: [29, 44], expX: [42] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[32, 2]], preL: [43, 47, 48, 49], expX: [50] } } },
  { id: 'corner3', tab: 'threes', words: 'When a 3 is in a corner, both of its sides along the edge are fences.',
    pic: { view: [0, 0, 1, 1], clues: [[0, 0, 3]], expL: ['H0,0', 'V0,0'] } },
  { id: 'n30', tab: 'threes', words: 'A 3 next to a 0 gets fences on its other three sides.',
    pic: { view: [1, 1, 3, 4], clues: [[2, 2, 0], [2, 3, 3]], expL: ['H2,3', 'H3,3', 'V2,4'], expX: ['H2,2', 'H3,2', 'V2,2', 'V2,3'] } },
  { id: 'n33', tab: 'threes', words: 'Two 3s side by side get three fences: one each side and one between them.',
    pic: { view: [1, 1, 3, 4], clues: [[2, 2, 3], [2, 3, 3]], expL: ['V2,2', 'V2,3', 'V2,4'], expX: ['V1,3', 'V3,3'] } },
  { id: 'd33', tab: 'threes', words: 'When two 3s touch at a corner, fence the far corner of each 3.',
    pic: { view: [1, 1, 4, 4], clues: [[2, 2, 3], [3, 3, 3]], expL: ['H2,2', 'V2,2', 'H4,3', 'V3,4'] } },
  { id: 'd30', tab: 'threes', words: 'When a 3 touches a 0 at a corner, fence that corner of the 3.',
    pic: { view: [1, 1, 4, 4], clues: [[2, 2, 3], [3, 3, 0]], expL: ['H3,2', 'V2,3'], expX: ['H3,3', 'H4,3', 'V3,3', 'V3,4'] } },
  { id: 'without', tab: 'basics', words: 'Stuck? Imagine a gap left empty. If that breaks something, fence it.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 3]], preL: ['V1,2'], expL: ['H3,2', 'V2,3'], expX: ['H2,1'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[15, 5]], preL: [66], expL: [63, 61, 38, 42] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[24, 2]], preL: [25], expL: [44] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 4]], preL: [74], expL: [43, 50, 47] } } },
  { id: 'ahead', tab: 'basics', words: 'Stuck? Imagine a fence piece in a gap. If that breaks something, X it.',
    pic: { view: [0, 0, 1, 1], clues: [[0, 0, 1]], expX: ['H0,0', 'V0,0'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[2, 1]], expX: [13, 14] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[0, 1]], expX: [0, 2] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[3, 1]], expX: [13, 14] } } },
  ...PATTERN_PAGES, // the pattern sheets' other cards (trick-patterns.js)
  ...SHAPE_PAGES, // hexagon, triangle and Cairo pages (trick-shapes.js)
];
// `shapes`: the boards a page's trick works on. The Basics are reasons a hint gives on every shape, so each has a
// picture on every shape (`pics`, by Shape name, drawn like the shape pages'; Michael, 2026-12-05: a square picture
// read as square only); the square pages above are square only (their pictures and matchers are); the shape pages
// say their own.
for (const t of TRICKS) if (!t.shapes) t.shapes = t.tab === 'basics' ? TRICK_SHAPES.map(([k]) => k) : ['SQUARE'];
export const TRICK_IDS = TRICKS.map((t) => t.id);
/** A page's picture on a shape (a Shape name): its own for that shape, else its one picture. */
export const trickPic = (t, shape) => (t.pics && t.pics[shape]) || t.pic;

/** The pages a hint's (or a piece's) reason words are about. */
export function tricksOfReason(reason) {
  const r = String(reason || ''), out = [];
  // What blocks the other gaps is the note's second sentence ("The 0 and a dead end block the other sides.").
  const by = (/^[^.]*\. (.*) blocks? the other/i.exec(r) || [])[1] || '';
  if (/^This \d needs /.test(r)) out.push('needs');
  if (/^A fence can't just stop/.test(r)) out.push('end');
  if (/^A 3 in a corner /.test(r)) out.push('corner3');
  if (/^Without this fence piece, /.test(r)) out.push('without');
  if (/hard to see|a way that gets stuck/i.test(r)) out.push('ahead');
  if (/\bthe 0\b/i.test(by)) out.push('zero');
  if (/\bthe finished \d/i.test(by)) out.push('done');
  if (/\ba dot with 2 fences/i.test(by)) out.push('dot');
  if (/\ba dead end/i.test(by)) out.push('deadend');
  if (/\ba loop closing too soon/i.test(by)) out.push('soon');
  return out;
}

/** The cells that meet cell c only at dot v (corner to corner). */
function cornerCells(g, c, v) {
  const beside = new Set([c]);
  for (const x of g.cellEdges[c]) for (const d of g.edgeCells[x]) beside.add(d);
  const out = [];
  for (const x of g.vertexEdges[v]) for (const d of g.edgeCells[x]) if (!beside.has(d) && !out.includes(d)) out.push(d);
  return out;
}
const touches = (g, e, v) => g.edgeVertices[2 * e] === v || g.edgeVertices[2 * e + 1] === v;
const meet = (g, a, b) => touches(g, a, g.edgeVertices[2 * b]) || touches(g, a, g.edgeVertices[2 * b + 1]);

/**
 * The number patterns (plain square boards) that right fence piece e belongs to; `marks` are the marks without it.
 * Each is true whatever else is on the board (the pattern sheets' solver runs), so the piece only has to be in place.
 */
function patternsOfLine(game, e, marks) {
  const g = game.grid, clues = game.puzzle.clues, out = [];
  if (g.shape !== Shape.SQUARE) return out;
  for (const c of g.edgeCells[e]) {
    if (clues[c] !== 3) continue;
    for (const x of g.cellEdges[c]) {
      for (const d of g.edgeCells[x]) {
        if (d === c) continue;
        if (clues[d] === 0 && x !== e) out.push('n30');
        if (clues[d] === 3 && (x === e || !meet(g, e, x))) out.push('n33');
      }
    }
    for (const v of g.cellVertices[c]) {
      for (const d of cornerCells(g, c, v)) {
        if (clues[d] === 3 && !touches(g, e, v)) out.push('d33');
        if (clues[d] === 0 && touches(g, e, v)) out.push('d30');
      }
      // A fence already runs into this corner of the 3 from outside: leave a far side empty and three pieces meet here.
      if (!touches(g, e, v) && g.vertexEdges[v].some((x) => marks[x] === Edge.LINE && !g.cellEdges[c].includes(x))) out.push('without');
    }
    if (g.edgeCells[e].length === 1 && game.isCornerCell(c) && g.cellEdges[c].every((x) => x === e || marks[x] === Edge.UNKNOWN)) out.push('corner3');
  }
  return out;
}

/** The pages right fence piece e stands for, on the board as it was before it (e is drawn on `game` now). */
export function tricksOfLine(game, e) {
  const marks = game.marks, was = marks[e];
  let reason = null;
  marks[e] = Edge.UNKNOWN; // look at the board without the piece, then put it straight back
  try { reason = pieceReason(game, e); } finally { marks[e] = was; }
  const out = tricksOfReason(reason);
  for (const id of patternsOfLine(game, e, marks)) if (!out.includes(id)) out.push(id);
  out.push(...patternsOfMark(game, e, Edge.LINE, store.tricks()), ...shapePatternsOfMark(game, e, Edge.LINE, store.tricks()));
  return out;
}

/** The pages a right X on gap e stands for: a number pattern's X, or a 1 in a square board's corner (a fence there would get stuck). */
export function tricksOfCross(game, e) {
  const g = game.grid, out = [...patternsOfMark(game, e, Edge.CROSS, store.tricks()), ...shapePatternsOfMark(game, e, Edge.CROSS, store.tricks())];
  if (g.edgeCells[e].length !== 1) return out;
  const c = g.edgeCells[e][0];
  if (game.puzzle.clues[c] === 1 && game.isCornerCell(c)) out.push('ahead');
  return out;
}

/** Adds pages to the notebook; gives back the ones that are new. */
export function foundTricks(ids) {
  const have = store.tricks(), fresh = [];
  for (const id of ids) if (TRICK_IDS.includes(id) && !have.includes(id) && !fresh.includes(id)) fresh.push(id);
  if (fresh.length) store.addTricks(fresh);
  for (const id of fresh) { const sh = (TRICKS.find(t => t.id === id) || {}).shapes; trickFound(id, sh && sh.length === 1 ? shapeWord(sh[0]) : 'any'); } // Play Games' Game Stats
  return fresh;
}

/** A hint was shown: its reason's pages. */
export function hintTricks(reason) { return foundTricks(tricksOfReason(reason)); }

/** How many marks one move may add and still be looked at (a long drag is not one trick). */
const MOVE_MAX = 4;

/**
 * Watches one screen's games for the player's own right moves. `moved(game)` after every change gives the pages
 * that are new; the first look at a game only remembers its marks. Nothing is worked out once the notebook is full,
 * or while a wrong mark is on the board (then no reason can be trusted).
 */
export function trickWatcher() {
  let seen = null, last = null;
  const look = (game) => { seen = game; last = Uint8Array.from(game.marks); };
  return {
    look,
    moved(game) {
      if (!game) return [];
      if (game !== seen || !last || last.length !== game.marks.length) { look(game); return []; }
      const marks = game.marks, sol = game.solution, lines = [], crosses = [];
      for (let e = 0; e < marks.length; e++) {
        if (marks[e] === last[e]) continue;
        if (marks[e] === Edge.LINE) lines.push(e); else if (marks[e] === Edge.CROSS) crosses.push(e);
        last[e] = marks[e];
      }
      const n = lines.length + crosses.length;
      if (!n || n > MOVE_MAX || store.tricks().length >= TRICK_IDS.length) return [];
      for (let e = 0; e < marks.length; e++) if ((marks[e] === Edge.LINE) !== !!sol[e] && marks[e] !== Edge.UNKNOWN) return [];
      const ids = [];
      for (const e of lines) ids.push(...tricksOfLine(game, e));
      for (const e of crosses) ids.push(...tricksOfCross(game, e));
      return foundTricks(ids);
    },
  };
}
