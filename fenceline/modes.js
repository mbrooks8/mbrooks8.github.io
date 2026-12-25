// Modes (Michael, 2026-12-20: "we should put this doodle mode somewhere else. we will eventually have more different
// single player modes"; 2026-12-24 "start should be in the right"): the mode button left of Start drawing shows the
// mode in use (its picture and word) and opens this card: one taped scrap per single-player mode, the one in use ringed.
// A tap picks it and closes the card. Home's shape, size and level apply to every mode (a picture's pieces bring their own shape and size: only the level), and Start drawing names it
// ("Start doodle"; app.js). No headings or explaining words. A new mode is one more entry in MODES.
import { el, dialog, sk } from './ui.js';
import { icon } from './icons.js';
import { store } from './store.js';

/** The single-player modes, in the card's order: [id] (store.mode), [game] the game's mode, [name], [start] the start
 *  button's words, [pic](size) its picture. */
export const MODES = [
  { id: 'puzzle', game: 'free', name: 'Puzzle', start: 'Start drawing', pic: s => icon('hash', s, 'var(--accent)', 1.8) },
  { id: 'doodle', game: 'doodle', name: 'Doodle', start: 'Start doodle', pic: s => icon('moon', s, 'var(--hint)', 1.8) },
  { id: 'picture', game: 'picture', name: 'Picture', start: 'Open pictures', pic: s => icon('picture', s, 'var(--accent)', 1.8) },
];

/** The mode in use (store.mode; an unknown one is Puzzle). */
export const modeNow = () => MODES.find(m => m.id === store.mode) || MODES[0];

/** Opens the Modes card; a tap on a mode makes it the one in use, closes the card and runs [picked]. */
export function modesDialog(picked) {
  let d;
  const scrap = m => {
    const on = m.id === modeNow().id;
    const word = el('span', { class: 'modeword', text: m.name });
    const b = el('button', { type: 'button', class: 'scrap modescrap' + (on ? ' sel' : ''), 'data-mode': m.id, 'aria-pressed': on ? 'true' : 'false', 'aria-label': m.name },
      el('span', { class: 'tape', 'aria-hidden': 'true' }), el('span', { 'aria-hidden': 'true' }, m.pic(40)), word);
    if (on) sk(word, { kind: 'ring', stroke: 'accent' });
    b.addEventListener('click', () => { store.mode = m.id; d.close(); picked(); });
    return b;
  };
  d = dialog(el('div', { class: 'modes' }, ...MODES.map(scrap)));
  return d;
}
