// Where the game's floating sticky note goes. Since Michael, 2026-12-14 ("when we use the hint the hint needs to be at
// the top of the screen not the bottom ... this needs to apply to all notifications"; GAM-22), always at the top: under
// the top bar, and in a room under the names row and any vote or knock card, so it never covers who is playing or how
// far they've got (audit 4, m1). Before, it took the free paper above the bottom buttons when there was some, and
// dodged what it talked about (GAM-17, retired); a tap still puts it away, uncovering the ring under it.

const GAP = 10; // room for the note's tape

/**
 * Puts [note] (position: absolute in [root]) at the top; returns 'top'.
 * [above]: the elements it must sit under (top bar, names row, vote card, knocks).
 */
export function placeFloatNote({ root, note, above }) {
  const r = root.getBoundingClientRect();
  let top = 0;
  for (const e of above()) {
    if (!e || e.hidden || !e.isConnected) continue;
    const b = e.getBoundingClientRect();
    if (b.height) top = Math.max(top, b.bottom - r.top);
  }
  note.style.top = top + GAP + 'px';
  return 'top';
}
