// Small Play together cards: lost connection (guest), Invite friends from a solo game, and the lobby's How points work page. (Asks to join are corner notes: knock-ui.js.)
import { boardPicks } from './board-picks.js';
import { keepSame } from './keep-dom.js';
import { store } from './store.js';
import { el, dialog, text, button, pick, nameField, needsName } from './ui.js';
import { icon } from './icons.js';
import { scoreGuide } from './score-info.js';
import { JOIN_BASE, shareText, defaultName } from './common.js';
import { passFor } from './room-pass.js';

/** Guest: the host's phone went away. */
export function lostCard({ rejoin, keep }) {
  let d;
  d = dialog(el('div', { class: 'col' },
    text('Lost the connection', { size: 22, bold: true }),
    text('Rejoin to get your seat back, or keep drawing on your own.', { size: 16, color: 'inkSoft' }),
    el('div', { class: 'row gap14' },
      button('Keep drawing', () => { d.close(); keep(); }, { size: 16 }),
      button('Rejoin', () => { d.close(); rejoin(); }, { size: 18, kind: 'primary' })),
  ));
}

/** A room's join link; it carries the room's pass (so the link goes straight in, room-pass.js) and your name, when you've set one, for the friend's "Joining Hana’s room…" card. */
export const roomLink = (code, name = store.playerName, pass = passFor(code)) => {
  const n = String(name || '').trim();
  return `${JOIN_BASE}${String(code).toUpperCase()}${pass ? `&k=${pass}` : ''}${n ? `&by=${encodeURIComponent(n)}` : ''}`;
};

/** Share a room's join link and code. */
export const shareRoom = (code, note) => {
  const c = String(code).toUpperCase();
  shareText(`Join my Fenceline game!\n${roomLink(c)}\nRoom code: ${c}`, note);
};

/**
 * Solo game: draw this same board with friends (co-op). Private unless Open room is picked (Michael, 2026-11-28).
 * [go(open)] makes the room and resolves to its code, or throws with a message to show.
 * [friendRows(code)]: your friends with Invite for the new room ({ el, stop } or null; invite-friends.js), shown above Share invite.
 */
export function inviteSoloCard(go, friendRows, what = 'board', onNoRoom = null) {
  let d, open = false, busy = false, made = false, status = '', rows = null;
  const col = el('div', { class: 'col' });
  // The name lives on the Me tab; asked here only until one is set.
  const nameRow = needsName() ? nameField(defaultName()) : null;
  const keepName = () => { if (nameRow && !store.playerName) store.playerName = defaultName(); };
  const fill = () => col.replaceChildren(
    text(`Invite your friends to draw this ${what} with you. Your fences and your time come along.`, { size: 16, cls: 'center' }),
    ...(nameRow ? [nameRow] : []),
    el('div', { class: 'picks around gap12' },
      pick('Private', !open, () => { open = false; fill(); }),
      pick('Open room', open, () => { open = true; fill(); })),
    text(open ? 'Anyone can find and join it.' : 'Only people with your code can join.', { size: 14, color: 'inkSoft', cls: 'center' }),
    ...(status ? [text(status, { size: 15, color: 'inkSoft', cls: 'center' })] : []),
    el('div', { class: 'gap8' }, button(busy ? 'Making a room…' : 'Make room', make, { size: 20, kind: 'primary' })),
  );
  const make = async () => {
    if (busy) return;
    keepName();
    busy = true; status = ''; fill();
    let code = '';
    try { code = await go(open); } catch (e) { status = (e && e.message) || 'Something went wrong. Try again.'; }
    busy = false;
    if (!code) { fill(); return; }
    made = true;
    const note = t => { status = t; shown(); };
    rows = friendRows ? friendRows(code) : null;
    const shown = () => col.replaceChildren(
      el('div', { class: 'roomcode' }, el('div', { class: 'lbl2', text: 'Room code' }), el('div', { class: 'big', text: code.toUpperCase() })),
      ...(rows ? [rows.el] : []),
      button('Share invite', () => shareRoom(code, note), { size: 18, kind: 'primary' }),
      text("You'll be asked before anyone joins.", { size: 14, color: 'inkSoft', cls: 'center' }),
      ...(status ? [text(status, { size: 15, color: 'inkSoft', cls: 'center' })] : []),
      button('Keep drawing', () => d.close(), { size: 16 }),
    );
    shown();
  };
  fill();
  d = dialog(col, { onClose: () => { if (!busy) keepName(); if (rows) rows.stop(); if (!busy && !made && onNoRoom) onNoRoom(); } });
  return d;
}

/** Host, after a round or a New map vote ([must]: no Back, a Leave instead): pick the shape, size and difficulty of the next board; [onStart(shape, w, h, diff, rand)]; rand: which of shape / outline are rolled each round. */
export function nextBoardCard(now, onStart, { must = false, onLeave, onBack = null } = {}) {
  let d;
  // The same picks as the Play together card (board-picks.js), started at this room's board and dice.
  const board = { shape: now.shape, size: `${now.w}x${now.h}`, diff: now.diff, rand: { tiling: !!(now.rand && now.rand.tiling), outline: !!(now.rand && now.rand.outline) } };
  const col = el('div', { class: 'col' });
  const fill = () => {
    // Only the picks that changed are drawn again (keep-dom.js); the Back / Start buttons read the board when tapped.
    keepSame(col, [...boardPicks(board, now.coop, fill), el('div', { class: 'row gap16' },
      // The team voted for a new map: the card stays until a board is started (or the host leaves, and the next host picks).
      must && !onBack ? button('Leave', () => onLeave && onLeave(), { size: 22, kind: 'outline' }) : button('Back', () => { d.close(); if (onBack) onBack(); }, { size: 22, kind: 'outline' }),
      button('Start', () => {
        d.close();
        const [w, h] = board.size.split('x').map(Number);
        onStart(board.shape, w, h, board.diff, { ...board.rand });
      }, { size: 22, kind: 'primary' }))]);
  };
  fill();
  d = dialog(col, { cancelable: !must });
  return d;
}

/**
 * The page inside the lobby card: Co-op / Versus as ringed words (the room's mode first), then what pays and the ways
 * to earn extra (score-info.js). [coopFirst] the room's mode; [onBack] the back arrow.
 */
export function scoreInfoView(coopFirst, onBack) {
  const col = el('div', { class: 'col frcol scoreinfo' });
  const back = el('button', { type: 'button', class: 'cardback', 'aria-label': 'Back' }, icon('back', 22));
  back.addEventListener('click', () => onBack && onBack());
  let coop = !!coopFirst;
  const fill = () => {
    const g = scoreGuide()[coop ? 'coop' : 'versus'];
    col.replaceChildren(back,
      el('div', { class: 'row gap8 scoretabs' },
        pick('Co-op', coop, () => { coop = true; fill(); }, { size: 18 }),
        pick('Versus', !coop, () => { coop = false; fill(); }, { size: 18 })),
      ...g.main.map(t => text(t, { size: 16 })),
      text('Extra points for:', { size: 15, color: 'inkSoft' }),
      el('ul', { class: 'scorelist' }, ...g.extras.map(t => el('li', {}, text(t, { size: 16 })))));
  };
  fill();
  return { el: col };
}
