// Small event parts other screens use (events.js has the rules): the little icon an event's points wear, and the
// win card's line of them. Michael (2026-12-05): no words here, the icon says which points they are: a star for the
// month's, a snowflake for the season's; regular points wear the points chip's coin (audit 4 s6, Michael's pick 2026-12-09).
import { el } from './ui.js';
import { icon } from './icons.js';
import { coinPile } from './buy-page.js';

const num = n => n.toLocaleString('en-US');
/** Each mark's colour, day and night (the shapes differ too, so they read without colour). */
const MARK_COLOR = { star: 'var(--hint)', snowflake: 'var(--evblue)' };

/** The icon an event's points wear ([mark]: 'star' | 'snowflake'), [size] px. */
export const markIcon = (mark, size = 16) => icon(mark === 'snowflake' ? 'snowflake' : 'star', size, MARK_COLOR[mark] || MARK_COLOR.star, 2);

/** Regular points as the coin and a number with a comma ("🪙 8,000"), so a price is never read as event points. */
export function coinPoints(n, size = 14) {
  const coin = el('span', { class: 'ptscoin mini', 'aria-hidden': 'true' }, coinPile([1]));
  coin.style.width = coin.style.height = size + 'px';
  return el('span', { class: 'evpts coinpts' }, coin, el('span', { text: num(n) }));
}

/** Event points as an icon and a number ("☆ 1,240"); [sign] puts a + before it. */
export function markPoints(mark, n, { size = 16, sign = false } = {}) {
  return el('span', { class: 'evpts' }, markIcon(mark, size), el('span', { text: (sign ? '+' : '') + num(n) }));
}

/** The win card's line for what a win paid into each running event ([{ name, mark, n }], events.js earn): "☆ +4  ✳ +4". Null for none. */
export function eventPoints(list) {
  list = (list || []).filter(g => g.n > 0); // a month in its week after the end fills its pass only, with no points of its own
  if (!list.length) return null;
  const line = el('span', { class: 'eventpts', role: 'img', 'aria-label': list.map(g => `${num(g.n)} ${g.name} point${g.n === 1 ? '' : 's'}`).join(', ') });
  for (const g of list) line.append(markPoints(g.mark, g.n, { sign: true }));
  return line;
}
