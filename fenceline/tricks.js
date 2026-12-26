// The tricks notebook (Learn > Tricks; retention audit 2026-12-02, idea 13): each kind of reason a hint can give, and a
// few number patterns from the solver-checked pattern sheets, is a page with a before and after picture. A page is
// added once the player's own marks make its whole after picture on their board (Michael, 2026-12-26: "they are
// unlocking tricks when they haven't played the full trick"), never by a hint. No DOM here: the card is tricks-ui.js.
// See docs/tricks.md.
import { Edge } from './core.js';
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
  { id: 'zero', tab: 'basics', words: 'A 0 has no lines around it, so X all of its sides.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 0]], expX: ['H2,2', 'H3,2', 'V2,2', 'V2,3'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[15, 0]], expX: [62, 63, 61, 38, 42, 64] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[24, 0]], expX: [29, 44, 42] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 0]], expX: [43, 47, 48, 49, 50] } } },
  { id: 'needs', tab: 'basics', words: 'If a 3 has only 3 sides left without an X, draw lines on all 3.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 3]], preX: ['V2,2'], expL: ['H2,2', 'H3,2', 'V2,3'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[15, 5]], preX: [62], expL: [63, 61, 38, 42, 64] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[24, 2]], preX: [29], expL: [44, 42] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 4]], preX: [43], expL: [47, 48, 49, 50] } } },
  { id: 'done', tab: 'basics', words: 'Once a 1 has its line, X all of its other sides.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 1]], preL: ['H2,2'], expX: ['H3,2', 'V2,2', 'V2,3'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[15, 1]], preL: [62], expX: [63, 61, 38, 42, 64] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[24, 1]], preL: [29], expX: [44, 42] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 1]], preL: [43], expX: [47, 48, 49, 50] } } },
  { id: 'dot', tab: 'basics', words: 'When a dot already has two lines, X its other ways out.',
    pic: { view: [1, 1, 2, 2], preL: ['H2,1', 'H2,2'], expX: ['V1,2', 'V2,2'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, preL: [59, 61], expX: [63] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, preL: [28, 29], expX: [30, 32, 44, 45] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, preL: [48, 49], expX: [74] } } },
  { id: 'end', tab: 'basics', words: 'A line can’t just stop. If it has only one way to go, draw it there.',
    pic: { view: [1, 1, 2, 2], preL: ['H2,1'], preX: ['V1,2', 'V2,2'], expL: ['H2,2'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, preL: [59], preX: [63], expL: [61] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, preL: [28], preX: [30, 32, 44, 45], expL: [29] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, preL: [48], preX: [74], expL: [49] } } },
  { id: 'deadend', tab: 'basics', words: 'If a gap leads to a dot with no other way out, X it.',
    pic: { view: [0, 0, 1, 1], preX: ['H0,0'], expX: ['V0,0'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, preX: [18], expX: [19] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, preX: [0], expX: [2] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, preX: [13], expX: [14] } } },
  { id: 'soon', tab: 'basics', words: 'Don’t close a small loop while other numbers still need lines. X that gap.',
    pic: { view: [1, 1, 3, 4], clues: [[2, 4, 2]], preL: ['H2,2', 'V2,2', 'H3,2'], expX: ['V2,3'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[28, 2]], preL: [62, 63, 61, 38, 42], expX: [64] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[35, 2]], preL: [29, 44], expX: [42] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[32, 2]], preL: [43, 47, 48, 49], expX: [50] } } },
  { id: 'without', tab: 'basics', words: 'Stuck? Imagine a gap left empty. If that breaks something, draw a line.',
    pic: { view: [1, 1, 3, 3], clues: [[2, 2, 3]], preL: ['V1,2'], expL: ['H3,2', 'V2,3'] },
    pics: { HEX: { shape: 'HEX', w: 6, h: 6, clues: [[15, 5]], preL: [66], expL: [63, 61, 38, 42] },
      TRIANGLE: { shape: 'TRIANGLE', w: 5, h: 5, clues: [[24, 2]], preL: [25], expL: [44] },
      CAIRO: { shape: 'CAIRO', w: 5, h: 5, clues: [[13, 4]], preL: [74], expL: [43, 50, 47] } } },
  { id: 'ahead', tab: 'basics', words: 'Stuck? Imagine a line in a gap. If that breaks something, X it.',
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

const CLUE_COUNT = new Map([...PATTERN_PAGES, ...SHAPE_PAGES].map((t) => [t.id, t.pic.clues.length]));

/**
 * The Basics that mark `v` on gap e has just finished: each one's whole after picture is on the board, with e its last
 * mark. The clearest reason comes first. True on every shape.
 */
function basicsOfMark(game, e, v) {
  const g = game.grid, clues = game.puzzle.clues, marks = game.marks, out = [];
  const ends = [g.edgeVertices[2 * e], g.edgeVertices[2 * e + 1]], cells = [...g.edgeCells[e]].filter((c) => clues[c] >= 0);
  const count = (list, m) => { let n = 0; for (const x of list) if (marks[x] === m) n++; return n; };
  /** Every gap of `list` is marked, with n fences and at least one X. */
  const filled = (list, n) => count(list, Edge.LINE) === n && list.length > n && count(list, Edge.CROSS) === list.length - n;
  if (v === Edge.LINE) {
    // A fence runs into a corner of a number one short of all its sides, and every side away from that corner is drawn.
    if (cells.some((c) => { const sides = [...g.cellEdges[c]]; return clues[c] === sides.length - 1 && [...g.cellVertices[c]].some((u) => !ends.includes(u)
      && g.vertexEdges[u].some((x) => marks[x] === Edge.LINE && !sides.includes(x))
      && sides.every((x) => marks[x] === Edge.LINE || g.vertexEdges[u].includes(x))); })) out.push('without');
    if (ends.some((u) => filled(g.vertexEdges[u], 2))) out.push('end');
    if (cells.some((c) => clues[c] > 0 && filled(g.cellEdges[c], clues[c]))) out.push('needs');
    return out;
  }
  if (cells.some((c) => clues[c] === 0 && filled(g.cellEdges[c], 0))) out.push('zero');
  // A 1 in a corner: a dot whose only two lines are both its sides, and both are X.
  if (cells.some((c) => clues[c] === 1 && ends.some((u) => g.vertexEdges[u].length === 2 && [...g.vertexEdges[u]].every((x) => g.cellEdges[c].includes(x) && marks[x] === Edge.CROSS)))) out.push('ahead');
  // An X beside a number that has all its fences is there for the number, not for these two.
  const forNumber = cells.some((c) => count(g.cellEdges[c], Edge.LINE) >= clues[c]);
  if (!forNumber && joined(game, ends[0], ends[1])) out.push('soon');
  if (!forNumber && ends.some((u) => filled(g.vertexEdges[u], 0))) out.push('deadend');
  if (cells.some((c) => clues[c] > 0 && filled(g.cellEdges[c], clues[c]))) out.push('done');
  if (ends.some((u) => filled(g.vertexEdges[u], 2))) out.push('dot');
  return out;
}

/** One fence runs from dot a to dot b, both its loose ends. */
function joined(game, a, b) {
  const g = game.grid, lines = (u) => [...g.vertexEdges[u]].filter((x) => game.marks[x] === Edge.LINE);
  if (lines(a).length !== 1 || lines(b).length !== 1) return false;
  for (let u = a, from = -1, n = 0; n <= g.edgeCount; n++) {
    const on = lines(u).filter((x) => x !== from);
    if (on.length !== 1) return u === b;
    from = on[0];
    u = g.edgeVertices[2 * from] === u ? g.edgeVertices[2 * from + 1] : g.edgeVertices[2 * from];
    if (u === b) return true;
  }
  return false;
}

/**
 * The pages the mark on gap e (on the board now) has just finished, with every mark of their after picture there and e
 * one of them. The most telling comes first: number patterns with the most numbers, then the Basics.
 */
export function tricksOfMark(game, e) {
  const v = game.marks[e];
  if (v !== Edge.LINE && v !== Edge.CROSS) return [];
  const patterns = [...patternsOfMark(game, e, v), ...shapePatternsOfMark(game, e, v)];
  return [...patterns.sort((a, b) => CLUE_COUNT.get(b) - CLUE_COUNT.get(a)), ...basicsOfMark(game, e, v)];
}

/** Adds pages to the notebook; gives back the ones that are new. */
export function foundTricks(ids) {
  const have = store.tricks(), fresh = [];
  for (const id of ids) if (TRICK_IDS.includes(id) && !have.includes(id) && !fresh.includes(id)) fresh.push(id);
  if (fresh.length) store.addTricks(fresh);
  for (const id of fresh) { const sh = (TRICKS.find(t => t.id === id) || {}).shapes; trickFound(id, sh && sh.length === 1 ? shapeWord(sh[0]) : 'any'); } // Play Games' Game Stats
  return fresh;
}

/** A short name for a board, the same each time it is opened (its numbers and answer in 32 bits). */
function boardKey(game) {
  let h = 2166136261;
  for (const c of game.puzzle.encode(true)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}

/** How many marks one move may add and still be looked at (a long drag is not one trick). */
const MOVE_MAX = 4;

/**
 * Watches one screen's games for tricks the player has played in full. `moved(game)` after every change gives the new
 * page as a list; the first look at a game only remembers its marks. A board adds one page at most (Michael, 2026-12-26:
 * "let them unlock only one new trick per game"), also after Start over or when it is left and continued; the others
 * come on a later board, when they are played there. Nothing is worked out on a board that gave its page, once the
 * notebook is full, while a wrong mark is on the board (then nothing drawn can be trusted), or for the X marks Cross out
 * spare gaps puts in by itself.
 */
export function trickWatcher() {
  let seen = null, last = null, gave = false; // gave: this board has added its page
  const look = (game) => { if (game !== seen) gave = store.trickBoards().includes(boardKey(game)); seen = game; last = Uint8Array.from(game.marks); };
  return {
    look,
    moved(game) {
      if (!game) return [];
      if (game !== seen || !last || last.length !== game.marks.length) { look(game); return []; }
      if (gave) return [];
      const marks = game.marks, sol = game.solution, lines = [], crosses = [];
      for (let e = 0; e < marks.length; e++) {
        if (marks[e] === last[e]) continue;
        if (marks[e] === Edge.LINE) lines.push(e); else if (marks[e] === Edge.CROSS) crosses.push(e);
        last[e] = marks[e];
      }
      const mine = game.autoCross && lines.length ? lines : [...lines, ...crosses], have = store.tricks();
      if (!mine.length || mine.length > MOVE_MAX || have.length >= TRICK_IDS.length) return [];
      for (let e = 0; e < marks.length; e++) if ((marks[e] === Edge.LINE) !== !!sol[e] && marks[e] !== Edge.UNKNOWN) return [];
      const auto = mine === lines ? crosses : []; // looked at without them, then put straight back
      for (const e of auto) marks[e] = Edge.UNKNOWN;
      let id;
      for (const e of mine) if ((id = tricksOfMark(game, e).find((t) => !have.includes(t)))) break;
      for (const e of auto) marks[e] = Edge.CROSS;
      if (!id) return [];
      gave = true; store.addTrickBoard(boardKey(game));
      return foundTricks([id]);
    },
  };
}
