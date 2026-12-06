// Puzzles players make, the cards (docs/made-puzzles.md): the Puzzles list under Me > Friends (Make a puzzle, the
// puzzles that came from friends, your own) and the card that sends one (its link, for anyone).
// The maker's board is make.js; the rules and the token are made.js.
import { el, text, button, chip, dialog, closeAllDialogs } from './ui.js';
import { formatTime } from './store.js';
import { shareText } from './common.js';
import { boardWords, shareWords } from './made.js';
import { made } from './made-book.js';
import { openGame } from './app.js';
import * as stats from './stats.js';

/**
 * The card that sends made puzzle [m]: its name and board, then Share link. [place]: 'bottom' on the maker's board
 * (the puzzle stays in view above it), else a card of its own. Returns the dialog.
 */
export function sendCard(m, { place = 'center', onClose = null } = {}) {
  let status = '';
  const col = el('div', { class: 'col madesend' });
  const fill = () => col.replaceChildren(
    text(m.name, { size: 24, cls: 'center madename' }),
    text(boardWords(m), { size: 15, color: 'inkSoft', cls: 'center' }),
    el('div', { class: 'gap12' }, button('Share link', () => { stats.track('share', { content_type: 'made_puzzle' }); shareText(shareWords(m), t => { status = t; fill(); }); }, { size: 19, kind: 'outline', icon: 'share' })),
    ...(status ? [text(status, { size: 15, color: 'inkSoft', cls: 'center madestatus' })] : []));
  fill();
  return dialog(col, { place, onClose });
}

/** One row of the list: a name, a quiet line under it, and one small button. */
const row = (m, sub, label, run) => el('div', { class: 'frrow maderow' },
  el('div', { class: 'frwho' }, el('span', { class: 'madename', text: m.name }), text(sub, { size: 14, color: 'inkSoft' })),
  el('div', { class: 'frbtns' }, label ? chip(label, false, run, { size: 15 }) : null));

/** The Puzzles list. Returns { el, stop }. */
export function puzzlesView() {
  const col = el('div', { class: 'col frcol madecol' });
  const fill = () => {
    const { mine, got } = made.lists();
    const kids = [el('div', { class: 'gap8' }, button('Make a puzzle', () => { closeAllDialogs(); openGame({ mode: 'make' }); }, { size: 21, kind: 'primary', icon: 'draw', cls: 'makebtn' }))];
    if (got.length) {
      kids.push(text('From friends', { size: 14, color: 'inkSoft', cls: 'madehead' }));
      for (const m of got) {
        const sub = [m.by, boardWords(m), m.secs ? `solved ${formatTime(m.secs * 1000)}` : ''].filter(Boolean).join(' · ');
        kids.push(row(m, sub, m.secs ? '' : 'Play', () => { closeAllDialogs(); openGame({ mode: 'made', made: m }); }));
      }
    }
    if (mine.length) {
      kids.push(text('Mine', { size: 14, color: 'inkSoft', cls: 'madehead' }));
      for (const m of mine) kids.push(row(m, boardWords(m), 'Send', () => sendCard(m)));
    }
    col.replaceChildren(...kids);
  };
  fill();
  return { el: col, stop() {} };
}
