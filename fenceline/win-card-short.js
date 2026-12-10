// The win card on a short phone (320 x 568 and the like; audit 5 w1): with a pass row, a mark row and an achievement
// row the card hid the loop it is for. There the rows fold into one line of small pictures with their numbers
// ("3/12", "10/50", a tick and its points); a tap on the line opens the full rows, a tap on them folds them again.
// The rows themselves are the same nodes as on a tall phone (win-progress.js), kept in the fold while it is shut, so
// their bars, stars and ticks go on changing and the line follows them. A big show (win-show.js) drops back into the
// line while the rows are folded: it looks for the nearest part of the card that is on screen.
import { el } from './ui.js';
import { icon } from './icons.js';

/** A screen this low, upright, gets the short card. */
export const SHORT_H = 600;
export const shortScreen = () => typeof innerHeight === 'number' && innerHeight <= SHORT_H && innerWidth < innerHeight;

/** One row as a small picture and its number. */
function chip(row) {
  const pic = row.querySelector('svg, canvas');
  const mark = row.dataset.mark != null, pts = row.querySelector('.goalpts');
  const nums = (row.querySelector('.winbarnums') || {}).textContent || '';
  const c = el('span', { class: 'winchip' });
  const star = mark ? row.querySelector('.winstars svg') : null; // a mark shows its first star, filled once it is won
  if (star) c.append(star.cloneNode(true));
  else if (mark) c.append(icon('star', 17, 'var(--inkSoft)', 1.8));
  else if (pic && pic.tagName !== 'CANVAS') c.append(pic.cloneNode(true));
  if (pts && pts.classList.contains('got')) c.append(icon('check', 15, 'var(--done)', 2.2), el('span', { text: pts.textContent.trim() }));
  else c.append(el('span', { text: nums.replace(/\s+/g, '') || (pts ? pts.textContent.trim() : '') }));
  return c;
}

/**
 * [rows] (the win card's pass, mark and achievement rows, in order) as one line that opens. [onChange]() when it
 * opens or folds (the card changed size). Returns the node for the card, or null with no rows.
 */
export function foldRows(rows, onChange = () => {}) {
  rows = rows.filter(Boolean);
  if (!rows.length) return null;
  const line = el('button', { type: 'button', class: 'winchips', 'aria-expanded': 'false' });
  const full = el('div', { class: 'col winfoldrows', hidden: true }, ...rows);
  const node = el('div', { class: 'winfold' }, line, full);
  const draw = () => {
    const now = [...full.children]; // (a row may have been made again: a 2x video's points move the pass)
    line.replaceChildren(...now.map(chip));
    line.setAttribute('aria-label', now.map(r => r.getAttribute('aria-label') || '').filter(Boolean).join('. ') + '. Show more');
  };
  const set = open => {
    full.hidden = !open; line.hidden = open;
    line.setAttribute('aria-expanded', open ? 'true' : 'false');
    node.classList.toggle('open', open);
    onChange();
  };
  line.addEventListener('click', () => set(true));
  full.addEventListener('click', () => set(false));
  draw();
  // A star that lands, a level reached, an achievement ticked: the line shows it too.
  if (typeof MutationObserver === 'function') new MutationObserver(draw).observe(full, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-stars', 'data-level'] });
  return node;
}
