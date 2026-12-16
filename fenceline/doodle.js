// Doodle (Michael, 2026-12-16: "something that requires very little thinking", to play before bed): an Easy board where
// a soft glow shows the next fence piece (the hint's own pick, free) and only a right gap takes a tap, so nothing can go
// wrong. No timer, tools, points, Clean, ads, History, tasks or saved game: the loop's Trace, then a small card with
// Next doodle and Home. Home's level row has it as a fourth word (app.js). docs/doodle.md.
import { Edge } from './core.js';
import { el, button } from './ui.js';
import { icon } from './icons.js';
import { footCard, footed } from './card-foot.js';

/** Only a right gap with no fence yet takes a tap; a long-press (an X) never does. */
export const doodleTap = (g, edge, long) => !long && !!g && !!g.solution[edge] && g.marks[edge] !== Edge.LINE;

/** The next piece glows (the hint's pick: findHint, so its order follows the numbers); nothing once the loop is closed. */
export function doodleGlow(board, g) {
  if (!g || g.isSolved()) { board.setGuide([], false); return; }
  const h = g.findHint();
  board.setGuide(h && h.edge >= 0 ? [h.edge] : [], false);
}

/** The board in Doodle: no X, no Draw pen, no sketch, and only right gaps answer a tap. */
export function doodleBoard(board, g) {
  board.crossPen = false; board.drawPen = false; board.guessPen = false; board.tintPen = false;
  board.allowTap = (edge, long) => doodleTap(g, edge, long);
}

/** The card after a doodle: a moon, the shaded Next doodle and a quiet Home. No numbers. */
export function doodleCard({ next, home }) {
  const fc = footCard('wincard doodlecard');
  fc.setRows(el('div', { class: 'doodlemoon', 'aria-hidden': 'true' }, icon('moon', 40, 'var(--hint)', 1.8)));
  fc.setFoot(button('Next doodle', next, { size: 21, kind: 'primary' }), [button('Home', home, { size: 17, kind: 'link' })]);
  return { node: fc.node, shown: () => footed(fc.node) };
}
