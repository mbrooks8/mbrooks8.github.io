// The win's Fill (wins.js WIN_FILLS): how the inside of the solved loop is filled in. It stays on the finished board,
// so every fill is light enough to read the numbers through. Drawn cell by cell (the caller clips to the cell), a
// pure function of the cell, so it can be kept in the board's saved picture (board-layers.js).
import { rng, pencilHatch } from './sketch.js';

/**
 * Fills one cell. [box] = { l, t, r, b } of the cell on screen, [color] the player's pencil, [gap] the space between
 * shading lines (about a sixth of a side), [seed] the cell's own.
 */
export function fillCell(ctx, id, box, color, gap, seed) {
  const { l, t, r, b } = box;
  if (id === 'cross') { // shading one way, then the other, a little lighter each
    ctx.save(); ctx.globalAlpha = 0.6;
    pencilHatch(ctx, l, t, r, b, color, gap * 1.6, seed);
    ctx.translate(l + r, 0); ctx.scale(-1, 1); // the same lines leaning the other way
    pencilHatch(ctx, l, t, r, b, color, gap * 1.6, seed + 7);
    ctx.restore();
  } else if (id === 'dots') {
    // Pencil dots scattered over the cell: placed by the cell's own seed and size, so they stay put when the board moves.
    const step = gap * 0.95, rad = Math.max(0.7, gap * 0.17), rnd = rng(seed);
    const count = Math.max(4, Math.round((r - l) * (b - t) / (step * step)));
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = 0.42;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const x = l + rnd() * (r - l), y = t + rnd() * (b - t), k = rad * (0.8 + rnd() * 0.5);
      ctx.moveTo(x + k, y); ctx.arc(x, y, k, 0, 6.2832);
    }
    ctx.fill();
    ctx.restore();
  } else pencilHatch(ctx, l, t, r, b, color, gap, seed);
}
