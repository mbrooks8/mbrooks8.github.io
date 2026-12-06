// Small event parts other screens use (events.js has the rules): the little icon an event's points wear, and the
// win card's line of them. Michael (2026-12-05): no words here, the icon says which points they are: a star for the
// month's, a snowflake for the season's, a bare number for regular points.
import { el } from './ui.js';
import { icon } from './icons.js';

const num = n => n.toLocaleString('en-US');
/** Each mark's colour, day and night (the shapes differ too, so they read without colour). */
const MARK_COLOR = { star: 'var(--hint)', snowflake: 'var(--evblue)' };

/** The icon an event's points wear ([mark]: 'star' | 'snowflake'), [size] px. */
export const markIcon = (mark, size = 16) => icon(mark === 'snowflake' ? 'snowflake' : 'star', size, MARK_COLOR[mark] || MARK_COLOR.star, 2);

/** Event points as an icon and a number ("☆ 1,240"); [sign] puts a + before it. */
export function markPoints(mark, n, { size = 16, sign = false } = {}) {
  return el('span', { class: 'evpts' }, markIcon(mark, size), el('span', { text: (sign ? '+' : '') + num(n) }));
}

/** The win card's line for what a win paid into each running event ([{ name, mark, n }], events.js earn): "☆ +4  ✳ +4". Null for none. */
export function eventPoints(list) {
  if (!list || !list.length) return null;
  const line = el('span', { class: 'eventpts', role: 'img', 'aria-label': list.map(g => `${num(g.n)} ${g.name} point${g.n === 1 ? '' : 's'}`).join(', ') });
  for (const g of list) line.append(markPoints(g.mark, g.n, { sign: true }));
  return line;
}
