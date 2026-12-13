// The Shop's still pictures (moved out of shop.js, 2026-12-13): a pencil's fence piece, a sticker, the try-on fence and a
// paper's corner. Other cards use them too (the event pages, marks, the friend card).
import { el, theme } from './ui.js';
import { pencilCanvas } from './pencil-canvas.js';
import { stickerNode } from './stickers.js';
import { motifPreview, tileSize, MOTIFS } from './stationery.js';
import { keepPic } from './warm.js';

/** A pencil's picture on its shelf: one straight fence piece between two dots, as it looks on a board (2026-12-02: the
 *  old squiggle hid the patterns). Still. */
export const pencilSample = i => pencilCanvas(i, 56, 30, [[10, 15], [46, 15]], { dots: [[6, 15], [50, 15]], w: 4 });

/** A sticker's shelf picture (an empty dashed ring for no sticker). */
export const stickerSample = id => el('span', { class: 'stickersample' }, stickerNode(id, theme.accent, 30, theme.night) || el('span', { class: 'nosticker' }));

/** The try-on: a little closed fence on dots, drawn with pencil [i]. */
export function fenceStage(i) {
  const s = 26, ox = 13, oy = 10;
  const at = ([x, y]) => [ox + x * s, oy + y * s];
  const loop = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [4, 1], [5, 1], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [1, 1], [0, 1]].map(at);
  const dots = [];
  for (let y = 0; y <= 2; y++) for (let x = 0; x <= 5; x++) dots.push(at([x, y]));
  return pencilCanvas(i, ox * 2 + 5 * s, oy * 2 + 2 * s, loop, { closed: true, dots, w: 4, cls: 'stage', creatures: true });
}

export const paperSample = bg => {
  const pal = { ...theme.pal, ...((theme.night ? bg.night : bg.day) || {}) };
  const m = bg.motif && MOTIFS[bg.motif];
  const doodle = !m ? '' : m.grid ? `${motifPreview(bg.motif, theme.night)} 0 0 / ${tileSize(bg.motif) / 3}px repeat, ` : `${motifPreview(bg.motif, theme.night)} center / 40px 27px no-repeat, `;
  return el('span', { class: 'paperprev', 'aria-hidden': 'true', style: { background: `${doodle}repeating-linear-gradient(transparent 0 7px, ${pal.ruling} 7px 8px), ${pal.paper}` } });
};

/**
 * The pencil shelf's pictures, kept from one opening of the Shop to the next (warm.js): they are still, and drawing them
 * was the biggest part of opening it (speed, 2026-12-13).
 */
export const shelfPencil = i => keepPic(`pencil|${i}|${theme.night ? 'n' : 'd'}`, () => pencilSample(i));
