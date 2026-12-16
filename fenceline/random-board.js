// Random boards for "play again": a different shape and/or outline each time, about the same size as the board picked.
// Pure (no DOM, no storage) so the tests can run it. Never used for the daily, lessons or shared codes.
import { Shape, Grid, Boards } from './core.js';
import { OUTLINES } from './outlines.js';

/** How much bigger than the picked size a rolled board may be, by level: Easy boards stay close to the pick. */
export const GROW = { EASY: 1.5, MEDIUM: 2, HARD: 3 };
/** A rolled board's size is at most this much bigger than the pick, when it has such a size. */
export const OVER = 1.1;

const cellCache = new Map();
/** Number of cells on that board. */
export function cellsOf(shape, w, h) {
  const k = `${shape.name}|${w}x${h}`;
  if (!cellCache.has(k)) cellCache.set(k, Grid.create(shape, w, h).cellCount);
  return cellCache.get(k);
}

/** Cells on that board's smallest size. */
export const smallestCells = shape => {
  const [w, h] = Boards.sizes(shape)[0].split('x').map(Number);
  return cellsOf(shape, w, h);
};

/**
 * Rolls the next board. [tiling] / [outline]: which of the two are random (the other comes from [base]).
 * [cells]: how many cells it should have at most (the picked size). [bigSizes(shape)]: extra sizes allowed (co-op big boards).
 * [prev]: the board just played, never picked again when there is any other choice.
 * [diff]: the level picked. It limits which boards can come up: a board whose smallest size has more than
 * GROW[diff] times the picked size's cells is left out (Michael, 2026-12-16: an Easy 5x5 rolled a 68-cell heart).
 * When no board fits, the ones with the fewest cells are rolled.
 * Returns { shape, w, h }.
 */
export function rollBoard({ base, tiling, outline, cells, diff = 'HARD', prev = null, bigSizes = () => [], random = Math.random }) {
  const tilings = tiling ? Shape.entries : [base.tiling];
  const outlines = outline ? [null, ...OUTLINES] : [base.outline];
  let picks = [];
  for (const t of tilings) for (const o of outlines) picks.push(Shape.with(t, o));
  const limit = Math.max(1, cells) * (GROW[diff] || GROW.HARD);
  const least = picks.map(smallestCells), fits = picks.filter((s, i) => least[i] <= limit);
  picks = fits.length ? fits : picks.filter((s, i) => least[i] === Math.min(...least));
  if (picks.length > 1 && prev) picks = picks.filter(s => s !== prev);
  const shape = picks[Math.min(picks.length - 1, Math.floor(random() * picks.length))];
  const sizes = Boards.sizes(shape).concat(shape.outline ? [] : bigSizes(shape) || []);
  // The biggest size that is no bigger than the pick (OVER allows for boards that never match it exactly);
  // only when every size is bigger, the smallest. Michael, 2026-12-16: a 7x7 pick rolled a 10x10 heart.
  let best = null, bestCells = -1, small = null, smallCells = Infinity;
  for (const s of sizes) {
    const [w, h] = s.split('x').map(Number), n = cellsOf(shape, w, h);
    if (n <= Math.max(1, cells) * OVER && n > bestCells) { best = s; bestCells = n; }
    if (n < smallCells) { small = s; smallCells = n; }
  }
  best = best || small;
  const [w, h] = best.split('x').map(Number);
  return { shape, w, h };
}

/** "T", "O", "TO" or "" for the room's setup line (older phones ignore it). */
export const randFlags = r => (r.tiling ? 'T' : '') + (r.outline ? 'O' : '');
export const readFlags = f => ({ tiling: /T/.test(f || ''), outline: /O/.test(f || '') });
