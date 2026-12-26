// Puzzles players make, the cards (docs/made-puzzles.md): Me's Puzzles page (Make a puzzle, the
// puzzles that came from friends, your own) and the card that sends one (its link, for anyone).
// The maker's board is make.js; the rules and the token are made.js.
import { el, text, button, chip, dialog, closeAllDialogs } from './ui.js';
import { listRow, rowScrap } from './list-row.js';
import { formatTime } from './store.js';
import { shareText } from './common.js';
import { boardWords, shareWords } from './made.js';
import { made } from './made-book.js';
import { openGame } from './app.js';
import * as stats from './stats.js';
import { friends, onFriendsChange, lookForFriends, startFriends } from './friends-net.js';
import { who } from './friends-ui.js';
import { sendTo } from './made-send.js';
import { onMadeNews } from './made-net.js';
import { makerCard, madeBlocked } from './block-ui.js';

/** Most friends on the send card; the link reaches everyone else. */
const MOST = 8;

/**
 * The card that sends made puzzle [m]: its name and board, your friends each with Send (a friend who is off gets it
 * the next time both phones are on: "Waiting"), then Share link. [place]: 'bottom' on the maker's board
 * (the puzzle stays in view above it), else a card of its own. Returns the dialog.
 */
export function sendCard(m, { place = 'center', onClose = null } = {}) {
  let status = '', open = true;
  startFriends();
  const sent = new Map(); // friend key -> 'Sending' | 'Sent' | 'Waiting'
  const col = el('div', { class: 'col madesend' });
  const send = async f => {
    sent.set(f.k, 'Sending'); fill();
    stats.track('share', { content_type: 'made_puzzle', method: 'friend' });
    sent.set(f.k, await sendTo(f.k, m) ? 'Sent' : 'Waiting');
    if (open) fill();
  };
  const rows = () => friends.lists().friends.slice(0, MOST).map(f => {
    const how = sent.get(f.k) || (made.waiting(f.k, m.id) ? 'Waiting' : '');
    return el('div', { class: 'frrow' + (f.here ? ' here' : '') },
      el('div', { class: 'frwho' }, who(f), f.here ? el('span', { class: 'frhere' }, '● here') : null),
      el('div', { class: 'frbtns' }, how ? text(how, { size: 14, color: 'inkSoft', cls: 'madesent' }) : chip('Send', false, () => send(f), { size: 15 })));
  });
  const fill = () => col.replaceChildren(
    text(m.name, { size: 24, cls: 'center madename' }),
    text(boardWords(m), { size: 15, color: 'inkSoft', cls: 'center' }),
    ...rows(),
    el('div', { class: 'gap12' }, button('Share link', () => { stats.track('share', { content_type: 'made_puzzle' }); shareText(shareWords(m), t => { status = t; fill(); }); }, { size: 19, kind: 'outline', icon: 'share' })),
    ...(status ? [text(status, { size: 15, color: 'inkSoft', cls: 'center madestatus' })] : []));
  fill();
  const offs = [onFriendsChange(() => open && fill()), onMadeNews(() => open && fill()), lookForFriends()];
  return dialog(col, { place, onClose: () => { open = false; for (const off of offs) off(); if (onClose) onClose(); } });
}

/** The Puzzles page (a word of Me; Michael, 2026-12-26). Returns { el, stop }. */
export function puzzlesView() {
  const col = el('div', { class: 'col frcol madecol' });
  let deleting = false; // Delete puzzles was tapped: each row has Delete in place of its button until Done
  /** One row: a name, a line under it and one button. Deleting asks first, on the row itself (Keep / Delete). */
  const row = (m, sub, label, run, who = null) => {
    const btns = el('div', { class: 'frbtns' });
    const ask = () => btns.replaceChildren(chip('Keep', false, quiet, { size: 16 }), chip('Delete', false, () => { made.remove(m.id); fill(); }, { size: 16 }));
    const quiet = () => btns.replaceChildren(...(deleting ? [button('Delete', ask, { size: 18, aria: `Delete ${m.name}` })] : label ? [button(label, run, { size: 19, kind: 'outline', aria: `${label} ${m.name}` })] : []));
    quiet();
    // A friend's puzzle: a tap on its name opens its maker's Report and Block (block-ui.js).
    return listRow(null, m.name, sub, btns, { cls: 'maderow', tapWords: who ? { run: who, aria: `${m.name} by ${m.by || 'a player'}: report or block` } : null });
  };
  const scrap = (head, rows) => (rows.length ? [rowScrap([el('div', { class: 'madehead', text: head }), ...rows])] : []);
  const fill = () => {
    const { mine } = made.lists(), got = made.lists().got.filter(x => !madeBlocked(x)); // never a blocked maker's
    if (!mine.length && !got.length) deleting = false;
    col.replaceChildren(
      el('div', { class: 'gap8' }, button('Make a puzzle', () => { closeAllDialogs(); openGame({ mode: 'make' }); }, { size: 22, kind: 'primary', icon: 'draw', cls: 'makebtn' })),
      ...scrap('From friends', got.map(m => row(m, [m.by ? `from ${m.by}` : '', boardWords(m), m.secs ? `solved ${formatTime(m.secs * 1000)}` : ''].filter(Boolean).join(' · '),
        m.secs ? '' : 'Play', () => { closeAllDialogs(); openGame({ mode: 'made', made: m }); }, () => makerCard(m, fill)))),
      ...scrap('Made by you', mine.map(m => row(m, [boardWords(m), m.solvedBy ? `solved by ${m.solvedBy}` : ''].filter(Boolean).join(' · '), 'Send', () => sendCard(m)))),
      ...(mine.length || got.length ? [el('div', { class: 'center gap8' }, button(deleting ? 'Done' : 'Delete puzzles', () => { deleting = !deleting; fill(); }, { size: 18, kind: 'link' }))] : []));
  };
  fill();
  const off = onMadeNews(fill); // a friend's puzzle came in, or one of yours was solved
  return { el: col, stop() { off(); } };
}
