// One row of a plain list, the same everywhere (Michael, 2026-12-26, for older players: fewer things on a page, each
// with its name in words): a small picture, a big line with a smaller one under it, and at the right a button, a number
// or an arrow. Used by the waiting room, the open games, Play together's results, History, Friends' puzzles and the pass.
import { el, theme } from './ui.js';
import { icon } from './icons.js';
import { pencilSwatch } from './sketch.js';

/**
 * [pic] a node (or null), [title] words or a node, [sub] words, a node or '', [right] a node (or null).
 * [run]: a tap anywhere on the row; the row is then a button named [aria] (its title without one), with an arrow at the
 * right when [right] is left out.
 * [tapWords] { run, aria }: only the words are a button, beside another one at the right.
 */
export function listRow(pic, title, sub = '', right = null, { run = null, aria = '', cls = '', tapWords = null } = {}) {
  const line = (x, c) => (x ? [el('span', { class: c }, ...(typeof x === 'string' ? [el('span', { text: x })] : [x]))] : []);
  const kids = [pic ? el('span', { class: 'lrpic' }, pic) : null,
    tapWords ? el('button', { type: 'button', class: 'lrwords lrtap', 'aria-label': tapWords.aria, onclick: tapWords.run }, ...line(title, 'lrtitle'), ...line(sub, 'lrsub'))
      : el('span', { class: 'lrwords' }, ...line(title, 'lrtitle'), ...line(sub, 'lrsub')),
    right ? el('span', { class: 'lrright' }, right) : run ? el('span', { class: 'lrright lrgo', 'aria-hidden': 'true' }, icon('next', 20)) : null].filter(Boolean);
  if (!run) return el('div', { class: `lrow ${cls}`.trim() }, ...kids);
  const b = el('button', { type: 'button', class: `lrow lrtap ${cls}`.trim(), ...(aria ? { 'aria-label': aria } : {}) }, ...kids);
  b.addEventListener('click', run);
  return b;
}

/** A player's pencil for a row: their colour in their own line (solid, dashed, dotted), so it reads without colour. */
export const penMark = (pencil, style = 'solid') => pencilSwatch(pencil || 0, theme.night, style);

/** The rows on one taped scrap. */
export const rowScrap = (rows, cls = '') => el('div', { class: `scrap rowscrap ${cls}`.trim() }, el('div', { class: 'tape', 'aria-hidden': 'true' }), ...rows);
