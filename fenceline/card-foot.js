// A finish card whose way on never leaves the screen (audit 5 w2, w3): the win card and Play together's results card
// keep their shaded button and quiet links in a foot at the bottom of the card, and only the rows above scroll, with
// a soft fade where they go under the foot. On a phone on its side the foot is one row: the button, then the links
// (style.css .cardfoot). Also here: a line of words sized to stay on one line (the cheer on a narrow phone, w12).
import { el } from './ui.js';

/**
 * The two parts of such a card: { node (goes in the dialog), rows (the part that scrolls), foot }. Fill them with
 * setRows(...nodes) and setFoot(main, links, ...above): [main] the shaded button (or null), [links] the quiet links,
 * [above] short lines that belong to the button (a countdown, who is picking).
 */
export function footCard(cls = '') {
  const rows = el('div', { class: 'col footrows' });
  const foot = el('div', { class: 'cardfoot' });
  const node = el('div', { class: ('footcard ' + cls).trim() }, rows, foot);
  /** The fade shows only while rows are hidden under the foot. */
  const check = () => foot.classList.toggle('under', rows.scrollHeight - rows.scrollTop - rows.clientHeight > 2);
  rows.addEventListener('scroll', check, { passive: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(check).observe(rows);
  return {
    node, rows, foot, check,
    setRows(...kids) { rows.replaceChildren(...kids.filter(Boolean)); check(); },
    setFoot(main, links = [], ...above) {
      const row = el('div', { class: 'footrow' }, ...(main ? [el('div', { class: 'footmain' }, main)] : []),
        ...(links.length ? [el('div', { class: 'links' }, ...links)] : []));
      foot.replaceChildren(...above.filter(Boolean), row);
      check();
    },
  };
}

/** The dialog's card around [node] (ui.js dialog) lets the foot card do the scrolling. Returns the card. */
export function footed(node) {
  const card = node.closest('.card');
  if (card) card.classList.add('footed');
  return card;
}

/**
 * Keeps [line]'s words on one line: its font shrinks from its own size down to [min] px until it fits [box] (the
 * element whose width it must stay inside). Again when the screen turns. Returns a function that stops watching.
 */
export function fitLine(line, box, min = 18) {
  const fit = () => {
    if (!line.isConnected) return;
    line.style.fontSize = '';
    let size = parseFloat(getComputedStyle(line).fontSize) || 28;
    while (size > min && box.scrollWidth > box.clientWidth + 1) { size -= 1; line.style.fontSize = size + 'px'; }
  };
  requestAnimationFrame(fit);
  window.addEventListener('resize', fit);
  return () => window.removeEventListener('resize', fit);
}
