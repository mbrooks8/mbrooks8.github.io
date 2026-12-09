// Where the game's floating sticky note goes (audit 4, s2 and m1, Michael 2026-12-09): in the free space above the
// bottom buttons when the board leaves room there, else over the top of the board, and never over what it is about
// (the hint's ring, the circled mistakes) when the other place is clear. At the top it always sits under the names
// row and any vote or knock card, so it never covers who is playing or how far they've got.

const GAP = 10; // room for the note's tape

/**
 * Puts [note] (position: absolute in [root]) where it belongs; returns 'top' or 'bottom'.
 * [above]: the elements it must sit under when it goes to the top (top bar, names row, vote card, knocks).
 */
export function placeFloatNote({ root, note, canvas, bar, board, above }) {
  const r = root.getBoundingClientRect(), c = canvas.getBoundingClientRect();
  const h = note.offsetHeight;
  let top = 0;
  for (const e of above()) {
    if (!e || e.hidden || !e.isConnected) continue;
    const b = e.getBoundingClientRect();
    if (b.height) top = Math.max(top, b.bottom - r.top);
  }
  top += GAP;
  const barTop = bar.getBoundingClientRect().top - r.top;
  const bottom = barTop - h - GAP;
  // The board as drawn (it may be zoomed past the canvas), and what the note talks about, in the root's terms.
  let drawnBottom = -Infinity;
  const g = board.game && board.game.grid;
  if (g) for (let v = 0; v < g.vertexCount; v++) drawnBottom = Math.max(drawnBottom, c.top - r.top + board.sy(g, v));
  const { spots, r: reach } = board.highlightSpots();
  const ys = spots.map(([, y]) => c.top - r.top + y);
  const covers = y0 => ys.filter(y => y + reach > y0 && y - reach < y0 + h).length;
  let at;
  if (bottom < top) at = top; // no room for two places (a tiny screen): the top as before
  else if (drawnBottom <= bottom - 4 && !covers(bottom)) at = bottom; // free paper under the board
  else if (!covers(top)) at = top;
  else at = covers(bottom) < covers(top) ? bottom : top;
  note.style.top = at + 'px';
  return at === top ? 'top' : 'bottom';
}
