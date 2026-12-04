// Inviting friends from inside a game (Michael, 2026-12-04: "in game we should be able to also invite friends the same
// way that we do in the friends menu"): your friends, here now first, each with Invite, as on the Friends page
// (friends-ui.js inviteToPlay: a note to a friend who is on, a push to a closed Android app, else Send link), and the
// room's link for everyone else. On ⋯ Invite friends in a room, and on a solo board's Invite friends card once the
// room is made (play-cards.js inviteSoloCard).
import { el, text, button, chip, dialog } from './ui.js';
import { friends, onFriendsChange, lookForFriends, startFriends } from './friends-net.js';
import { inviteToPlay, sendLink, who } from './friends-ui.js';
import { shareRoom } from './play-cards.js';

/** Most friends shown; the rest are on the Friends page. */
const MOST = 8;

/**
 * Your friends as rows with Invite, for online room [room]. Returns { el, stop } (call stop when it goes away), or
 * null with no friends yet.
 */
export function friendRows(room) {
  startFriends();
  if (!friends.lists().friends.length) return null;
  const col = el('div', { class: 'col invrows' });
  const sent = new Map(); // friend key -> { t: how it went, room: set when Send link is offered }
  const fill = () => col.replaceChildren(...friends.lists().friends.slice(0, MOST).map(f => {
    const note = sent.get(f.k);
    const right = !note ? chip('Invite', false, () => inviteToPlay(f, (t, r) => { sent.set(f.k, { t, room: r }); fill(); }, room), { size: 15 })
      : note.room ? chip('Send link', false, () => sendLink(note.room, t => { sent.set(f.k, { t }); fill(); }), { size: 15 })
        : text(note.t, { size: 14, color: 'inkSoft' });
    return el('div', { class: 'frrow' + (f.here ? ' here' : '') },
      el('div', { class: 'frwho' }, who(f), f.here ? el('span', { class: 'frhere' }, '● here') : note && note.room ? text('not on now', { size: 14, color: 'inkSoft' }) : null),
      el('div', { class: 'frbtns' }, right));
  }));
  const off = onFriendsChange(fill);
  const stopLooking = lookForFriends();
  fill();
  let stopped = false;
  return { el: col, stop() { if (stopped) return; stopped = true; off(); stopLooking(); } };
}

/** ⋯ Invite friends in online room [room]: your friends with Invite, then Share invite. No friends yet: the share sheet at once; [note] says when the link was copied. */
export function inviteRoomCard(room, note) {
  const rows = friendRows(room);
  if (!rows) { shareRoom(room, note); return null; }
  let status = '';
  const col = el('div', { class: 'col frcol' });
  const fill = () => col.replaceChildren(rows.el,
    button('Share invite', () => shareRoom(room, t => { status = t; fill(); }), { size: 18, kind: 'primary' }),
    ...(status ? [text(status, { size: 15, color: 'inkSoft', cls: 'center' })] : []));
  fill();
  return dialog(col, { onClose: () => rows.stop() });
}
