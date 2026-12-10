// What every screen with a board sets up the same way (audit 5 d6): the game (game.js), the maker (make.js) and the
// watcher (watch-game.js). The board wears the paper and the player's pencil, follows Plain numbers and the buzz
// setting, the phone is kept awake while the screen is open, and a paper or night-mode change is picked up at once.
import { store } from './store.js';
import { theme, onThemeChange } from './ui.js';
import { pencilFx, pencilAccent } from './sketch.js';
import { keepAwake } from './common.js';

/** Wider than tall: the tools go down the side (the same test as the @media rule in style.css). */
export const wide = () => !!(window.matchMedia && window.matchMedia('(min-aspect-ratio: 6/5)').matches);

/**
 * Sets [board] up for one screen. more(): what only this screen sets (it runs after the shared part, each time).
 * Returns { apply() (again: a setting changed), stop() (the screen is closing) }.
 */
export function boardSetup(board, more = null) {
  const apply = () => {
    board.palette = theme.pal;
    board.pencilColor = theme.accent;
    board.pencilFx = pencilFx(store.pencil); board.pencilAccent = pencilAccent(store.pencil, theme.night); board.night = theme.night;
    board.haptics = store.haptics;
    board.plainNumbers = store.plainNumbers;
    if (more) more();
    keepAwake(store.keepAwake);
    board.invalidate();
  };
  const onVis = () => { if (document.visibilityState !== 'hidden') keepAwake(store.keepAwake); };
  document.addEventListener('visibilitychange', onVis);
  onThemeChange.add(apply);
  return {
    apply,
    stop() { onThemeChange.delete(apply); document.removeEventListener('visibilitychange', onVis); keepAwake(false); },
  };
}

/**
 * The board shrinks to sit above a card at the bottom (the win card, the maker's cards), again when the card grows.
 * side: wider than tall the card sits to the right (style.css), so the board makes room on that side instead.
 */
export function roomAbove(root, bar, { side = false } = {}) {
  const card = document.querySelector('.overlay.place-bottom .card');
  if (!card) return false;
  const c = card.getBoundingClientRect(), b = bar.getBoundingClientRect();
  if (side && wide()) root.style.setProperty('--wonSide', Math.max(0, Math.round(c.width) - b.width + 8) + 'px');
  else root.style.setProperty('--wonPad', Math.max(0, Math.round(c.height) - b.height + 8) + 'px');
  root.classList.add('won');
  return true;
}
/** The card is gone: the board has its room back. */
export function roomBack(root) { root.classList.remove('won'); root.style.removeProperty('--wonPad'); root.style.removeProperty('--wonSide'); }
