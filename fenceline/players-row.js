// The game screen's names row in Play together, when it is too long for one line (moved out of play.js).
import { el } from './ui.js';

/**
 * Past four players, those who don't fit on the line end the row as a small "+3" (liveux u1), never cut off without a
 * sign; you always stay. A tap on the row (the "+3" too) says every name.
 */
export function fitPlayers(row) {
  const old = row.querySelector('.plmore');
  if (old) old.remove();
  const kids = [...row.querySelectorAll('.pl')];
  for (const k of kids) k.style.display = '';
  if (!row.classList.contains('many') || row.hidden || row.scrollWidth <= row.clientWidth + 1) return;
  const more = el('span', { class: 'plmore' });
  row.append(more);
  let n = 0;
  for (let i = kids.length - 1; i >= 0 && row.scrollWidth > row.clientWidth + 1; i--) {
    if (kids[i].dataset.me) continue;
    kids[i].style.display = 'none';
    n++;
    more.textContent = `+${n}`;
    more.setAttribute('aria-label', `and ${n} more`);
  }
}
