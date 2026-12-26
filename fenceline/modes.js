// Modes: the single-player modes (Michael, 2026-12-20: "we should put this doodle mode somewhere else. we will eventually
// have more different single player modes"). They are the first row of home's Change card (home-board.js; Michael,
// 2026-12-26). Home's shape, size and level apply to every mode (a picture's pieces bring their own shape and size: only
// the level), and Start drawing names the one in use ("Start doodle"; app.js). A new mode is one more entry in MODES.
import { icon } from './icons.js';
import { store } from './store.js';

/** The single-player modes, in the card's order: [id] (store.mode), [game] the game's mode, [name], [start] the start
 *  button's words, [pic](size) its picture. */
export const MODES = [
  { id: 'puzzle', game: 'free', name: 'Puzzle', start: 'Start drawing', pic: s => icon('hash', s, 'var(--accent)', 1.8) },
  { id: 'doodle', game: 'doodle', name: 'Doodle', start: 'Start doodle', pic: s => icon('moon', s, 'var(--hint)', 1.8) },
  { id: 'picture', game: 'picture', name: 'Picture', start: 'Draw the next piece', pic: s => icon('picture', s, 'var(--accent)', 1.8) },
];

/** The mode in use (store.mode; an unknown one is Puzzle). */
export const modeNow = () => MODES.find(m => m.id === store.mode) || MODES[0];
