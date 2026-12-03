// Sketch: Tint: which squares are shaded inside or outside (pure, no drawing). The player taps one square; the shade
// runs over the X marks they drew (an X = both squares are on the same side) and swaps at each of their fences
// (a fence = the two squares are on different sides). It stops at gaps with no mark. Only the player's own marks
// and the board's edge are used (the paper round the board is outside): never the numbers, never the answer.
// A wrong mark just gives a wrong shade. The shade is worked out again from the tapped squares on every frame,
// so it follows the fences as they change. Never part of the game's marks: no undo, no % right, no Clean, no win.
import { Edge } from './core.js';

export const OUTSIDE = 1, INSIDE = 2;

/**
 * The patch square [start] is joined to through marks: {cells, rel, edge}. rel[c] is 1 for the same side as
 * [start], 2 for the other side, 0 for not in the patch. [edge]: the side the board's edge gives [start]
 * (OUTSIDE or INSIDE), 0 when the patch doesn't reach the edge. Marks that disagree: the first way there wins.
 */
export function patch(grid, marks, start) {
  const rel = new Int8Array(grid.cellCount), cells = [start];
  let edge = 0;
  rel[start] = 1;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    for (const e of grid.cellEdges[c]) {
      const m = marks[e];
      if (m === Edge.UNKNOWN) continue;
      const cs = grid.edgeCells[e];
      if (cs.length === 1) { // the board's edge: an X there = this square is outside, a fence = inside
        if (!edge) { const side = m === Edge.CROSS ? OUTSIDE : INSIDE; edge = rel[c] === 1 ? side : 3 - side; }
        continue;
      }
      for (const n of cs) if (n !== c && !rel[n]) { rel[n] = m === Edge.CROSS ? rel[c] : 3 - rel[c]; cells.push(n); }
    }
  }
  return { cells, rel, edge };
}

/**
 * The shade of every square (0 none, OUTSIDE, INSIDE), or null with no tapped squares.
 * [seeds]: Map of tapped square -> [side, taps], in the order tapped; where patches have grown together, the
 * latest tap decides. A patch that reaches the board's edge takes its sides from the edge.
 */
export function tintSides(grid, marks, seeds) {
  if (!seeds || !seeds.size) return null;
  const out = new Int8Array(grid.cellCount);
  const order = [...seeds].reverse();
  for (const [cell, [side]] of order) {
    if (!(cell >= 0 && cell < grid.cellCount) || out[cell]) continue;
    const p = patch(grid, marks, cell), mine = p.edge || side;
    for (const c of p.cells) if (!out[c]) out[c] = p.rel[c] === 1 ? mine : 3 - mine;
  }
  return out;
}

/**
 * A tap on [cell] with Sketch: Tint. Returns what happened: 'on' (the patch is shaded, the tapped square inside),
 * 'swap' (the two shades trade places) or 'off' (cleared). A patch that reaches the board's edge already has its
 * sides the right way round, so its second tap clears it.
 */
export function tapTint(grid, marks, seeds, cell) {
  const p = patch(grid, marks, cell);
  const held = [...seeds.keys()].filter(c => p.rel[c]);
  if (!held.length) { seeds.set(cell, [INSIDE, 1]); return 'on'; }
  const last = seeds.get(held[held.length - 1]);
  const shown = tintSides(grid, marks, seeds)[cell];
  for (const c of held) seeds.delete(c);
  if (p.edge || last[1] >= 2) return 'off';
  seeds.set(cell, [3 - shown, 2]);
  return 'swap';
}

/** Saved with the game: "t" + square.side.taps for each tapped square ("t12.2.1_40.1.2"); '' with none. */
export function tintText(seeds) {
  return seeds && seeds.size ? 't' + [...seeds].map(([c, [s, n]]) => `${c}.${s}.${n}`).join('_') : '';
}

/** Reads tintText back for a board of [cellCount] squares; anything odd is left out. */
export function readTint(text, cellCount) {
  const seeds = new Map();
  if (typeof text !== 'string' || text[0] !== 't') return seeds;
  for (const part of text.slice(1).split('_')) {
    const [c, s, n] = part.split('.').map(Number);
    if (Number.isInteger(c) && c >= 0 && c < cellCount && (s === OUTSIDE || s === INSIDE) && (n === 1 || n === 2)) seeds.set(c, [s, n]);
  }
  return seeds;
}
