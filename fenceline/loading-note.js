// The note while a board is being made, "sharpening pencils…" (Michael, 2026-12-06, animation audit: a still screen
// looks stuck): a little pencil line scribbles beside the words for as long as the note is up. Setting the note's
// textContent to anything else (an error, the countdown) takes the scribble away with it. Reduce motion: a still squiggle.
import { el } from './ui.js';

/** The note's content: the scribble, then [words]. Use with replaceChildren. */
export function sharpening(words = 'sharpening pencils…') {
  const s = el('span', { class: 'scribble', 'aria-hidden': 'true' });
  s.innerHTML = '<svg viewBox="0 0 46 20" width="46" height="20"><path pathLength="100" d="M2 12 C5 2 8 2 10 12 C12 20 15 20 17 10 C19 2 22 2 24 11 C26 19 29 19 31 10 C33 3 36 3 38 10 C39 14 42 15 44 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  return [s, words];
}
