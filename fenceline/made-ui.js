// Puzzles players make, the cards (docs/made-puzzles.md): the Puzzles list under Me > Friends (Make a puzzle, the
// puzzles that came from friends, your own) and the card that sends one (its link, for anyone).
// The maker's board is make.js; the rules and the token are made.js.
import { el, text, button, chip, iconButton, dialog, closeAllDialogs } from './ui.js';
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

/**
 * One row of the list: a name, a quiet line under it, one small button and an eraser. The eraser asks first, on the
 * row itself (Keep / Delete); [del]() deletes the puzzle.
 */
function row(m, sub, label, run, del, onName = null) {
  const btns = el('div', { class: 'frbtns' });
  const quiet = () => btns.replaceChildren(...(label ? [chip(label, false, run, { size: 15 })] : []),
    iconButton('eraser', '', ask, { size: 20, aria: `Delete ${m.name}`, cls: 'madedel' }));
  const ask = () => btns.replaceChildren(chip('Keep', false, quiet, { size: 15 }), chip('Delete', false, del, { size: 15 }));
  quiet();
  const kids = [el('span', { class: 'madename', text: m.name }), text(sub, { size: 14, color: 'inkSoft' })];
  // A friend's puzzle: a tap on it opens its maker's Report and Block (block-ui.js).
  return el('div', { class: 'frrow maderow' },
    onName ? el('button', { type: 'button', class: 'frwho frtap', 'aria-label': `${m.name} by ${m.by || 'a player'}: report or block`, onclick: onName }, ...kids) : el('div', { class: 'frwho' }, ...kids), btns);
}

/** The Puzzles list. Returns { el, stop }. */
export function puzzlesView() {
  const col = el('div', { class: 'col frcol madecol' });
  const del = m => { made.remove(m.id); fill(); };
  const fill = () => {
    const { mine } = made.lists(), got = made.lists().got.filter(x => !madeBlocked(x)); // never a blocked maker's
    const kids = [el('div', { class: 'gap8' }, button('Make a puzzle', () => { closeAllDialogs(); openGame({ mode: 'make' }); }, { size: 21, kind: 'primary', icon: 'draw', cls: 'makebtn' }))];
    if (got.length) {
      kids.push(text('From friends', { size: 14, color: 'inkSoft', cls: 'madehead' }));
      for (const m of got) {
        const sub = [m.by, boardWords(m), m.secs ? `solved ${formatTime(m.secs * 1000)}` : ''].filter(Boolean).join(' · ');
        kids.push(row(m, sub, m.secs ? '' : 'Play', () => { closeAllDialogs(); openGame({ mode: 'made', made: m }); }, () => del(m), () => makerCard(m, fill)));
      }
    }
    if (mine.length) {
      kids.push(text('Mine', { size: 14, color: 'inkSoft', cls: 'madehead' }));
      for (const m of mine) kids.push(row(m, [boardWords(m), m.solvedBy ? `solved by ${m.solvedBy}` : ''].filter(Boolean).join(' · '), 'Send', () => sendCard(m), () => del(m)));
    }
    col.replaceChildren(...kids);
  };
  fill();
  const off = onMadeNews(fill); // a friend's puzzle came in, or one of yours was solved
  return { el: col, stop() { off(); } };
}
