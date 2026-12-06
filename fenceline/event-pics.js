// The picture of a thing from an event's shelf or a pass's row, by what it is (a pencil's stroke, a paper's swatch, a
// sticker, a win animation's sample). Used by event-ui.js and pass-ui.js.
import { el, theme, myLook } from './ui.js';
import { icon } from './icons.js';
import { PENCIL_GOODS, backgroundById } from './cosmetics.js';
import { WIN_SLOTS } from './wins.js';
import { stickerNode } from './stickers.js';
import { pingMark } from './ping-art.js';
import { pencilSample, paperSample } from './shop.js';
import { winSample } from './shop-win.js';

/** The pencil number of good [id] (undefined when it is no pencil). */
export const pencilOf = id => (PENCIL_GOODS.find(p => p.id === id) || {}).pencil;

/** A thing's picture, by what it is. */
export function picture(good) {
  const id = good.id;
  if (good.kind === 'pencil') return pencilSample(pencilOf(id));
  if (good.kind === 'background') return paperSample(backgroundById(id.slice(3)));
  if (good.kind === 'sticker') return el('span', { class: 'stickersample' }, stickerNode(id.slice(8), theme.accent, 30, theme.night));
  if (WIN_SLOTS.some(w => w[0] === good.kind)) return winSample(good.kind, id.slice(good.kind.length + 1));
  if (good.kind === 'pings') return el('span', { class: 'stickersample' }, pingMark('cheer', myLook(), 34, id.slice(6))); // the set's own Yay
  return el('span', { class: 'stickersample' }, icon('ping', 26));
}
