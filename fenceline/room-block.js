// Report and Block for the people in a room (docs/report-block.md): a tap on a name in the lobby's list or the game's
// names row opens that player's small card (block-ui.js). Every phone in a room knows each seat's friend key (FKEY,
// friends-room.js), so a block here is the same block as on a friend's card. On this phone a blocked player's name
// shows as "Player" and their pings stay off the board; a room this phone hosts tells them no, and a lobby it hosts
// takes them out at once.
import { friends } from './friends-net.js';
import { playerCard } from './block-ui.js';
import { el, dialog, theme, button } from './ui.js';
import { pencilSwatch } from './sketch.js';

/** The name shown for a blocked player. */
export const BLOCKED_NAME = 'Player';

/** Did this phone block the player in seat [p]? ([tie]: friends-room.js createFriendTie) */
export const seatBlocked = (tie, p) => friends.isBlocked(tie.keyOf(p));

/** What this phone shows for seat [p]'s name: their own, or "Player" once blocked. */
export const seatName = (tie, r, p, fallback = '') => (seatBlocked(tie, p) ? BLOCKED_NAME : (r && r.names[p]) || fallback);

/** For Room.blocked: tells a host which friend keys to turn away. */
export const isBlockedKey = k => friends.isBlocked(k);

/**
 * Opens the card for seat [p] of room [r]. [onBlocked]() after a block: the host of a lobby takes them out there and
 * then (the game screen redraws its names either way). [remove]() (the host, on the waiting page): Take out of the room.
 */
export function seatCard(tie, r, p, onBlocked = () => {}, remove = null) {
  if (!r || p === r.me || r.names[p] == null) return null;
  const id = tie.keyOf(p);
  const d = playerCard({ n: seatName(tie, r, p, 'Player'), id, p: r.pencils[p] || 0, where: 'room', room: r.roomId || '' }, {
    onBlocked: () => { if (r.isHost && !r.started) r.remove(p); onBlocked(); },
    top: remove ? [button('Take out of the room', () => { d.close(); remove(); }, { size: 19, kind: 'outline' })] : [],
  });
  return d;
}

/**
 * A room too full for names on the row (past four): its note's Report or block opens this, everyone else here as a
 * name to tap, each opening their card. [seats]: the seats to list.
 */
export function peopleCard(tie, r, seats, onBlocked = () => {}) {
  const others = seats.filter(p => p !== r.me && r.names[p] != null);
  const col = el('div', { class: 'col playercard' }, ...others.map(p => el('button', { type: 'button', class: 'pcname pltap', 'aria-label': `${seatName(tie, r, p, 'Player')}: report or block`, onclick: () => seatCard(tie, r, p, onBlocked) },
    pencilSwatch(r.pencils[p] || 0, theme.night), el('span', { text: seatName(tie, r, p, 'Player') }))));
  return dialog(col);
}
