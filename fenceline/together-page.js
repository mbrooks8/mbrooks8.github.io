// The Together page (a page of the home bar; Michael, 2026-12-24, his pick "B. Three words"): three tab words across the
// top, Friends · Rooms · Everyone, turned by a tap or a sideways swipe (swipe.js) like Me and Shop, and Host and Join at
// the bottom by the thumb, with Online / Same room just above them in the Android app.
// - Friends: your friends first, each with Invite (friends-ui.js), then Invite with a link (a private co-op room on the
//   home picks whose invite link goes out at once), then Played with. It opens first once you have a friend or an ask.
// - Rooms: Open room / Private, and with Open room the open rooms to join (Michael, 2026-12-19).
// - Everyone: who else has the game open (online-ui.js), friends and people you played with first.
// Same room has no words: only nearby phones, so just Host and Join. Chat may come later as a fourth word.
import { OPEN_TEXT, PRIVATE_TEXT } from './room-open.js';
import { store } from './store.js';
import { el, dialog, text, button, pick, chip, nameField, needsName } from './ui.js';
import { isApp } from './native.js';
import { Mode } from './room.js';
import { warmUp } from './net.js';
import { defaultName } from './common.js';
import { openGame } from './app.js';
import { friendsView } from './friends-ui.js';
import { friends, onFriendsChange } from './friends-net.js';
import { onlineView } from './online-ui.js';
import { onlineOn } from './online.js';
import { roomList, codeDialog } from './dialogs.js';
import { bubble } from './shop-free-ui.js';
import * as stats from './stats.js';

/** The page's words, in order. */
export const WORDS = [['friends', 'Friends'], ['rooms', 'Rooms'], ['everyone', 'Everyone']];
/** The words shown: Everyone only while there is a list (a worker, and Remote Config online_s above 0). */
const shown = () => WORDS.filter(([k]) => k !== 'everyone' || onlineOn());
/** Which word the page opens on: Friends once there is a friend or an ask, else Rooms. */
export const firstWord = (ls = friends.lists()) => (ls.friends.length || ls.asks.length ? 'friends' : 'rooms');

export function playTogetherDialog() {
  let d;
  const col = el('div', { class: 'col togetherpage' });
  let open = store.mpOpen;
  let word = firstWord();
  let looking = null; // stops the open rooms' looking when the word or pick changes or the page closes
  let ov = null; // Everyone (online-ui.js)
  let fv = null; // Friends (friends-ui.js)
  // In the Android app, also offer same-room play over Nearby (no internet).
  let via = isApp ? store.mpVia : 'online';
  // The name lives on the Me tab; asked here only until one is set (what's shown at first is kept on close).
  const nameRow = needsName() ? nameField(defaultName()) : null;
  const saveName = () => { if (nameRow && !store.playerName) store.playerName = defaultName(); };
  const stopAll = () => { if (looking) looking.abort(); looking = null; if (ov) ov.stop(); ov = null; if (fv) fv.stop(); fv = null; };
  const host = (more = {}) => {
    saveName(); stopAll(); d.close();
    // The room starts as co-op on your last home picks; the host changes them on the waiting page.
    const [w, h] = store.lastSize.split('x').map(Number);
    openGame({ mode: 'mp', role: 'host', mpMode: Mode.COOP, w, h, d: store.lastDifficulty, shape: store.lastShape, rand: { tiling: store.randomTiling, outline: store.randomOutline }, via, open: via === 'online' && open, ...more });
  };
  // Invite with a link: a private co-op room whose invite link is shared as soon as it has one (play.js opts.share).
  const linkButton = () => el('div', { class: 'center tglink' }, button('Invite with a link', () => { stats.track('friend_link', {}); host({ via: 'online', open: false, share: true }); }, { size: 16, kind: 'outline', icon: 'invite' }));
  const words = () => {
    const asks = friends.lists().asks.length;
    return el('div', { class: 'metabs tgwords' }, ...shown().map(([k, label]) => {
      const c = chip(label, word === k, () => { if (word !== k) { word = k; fill(); } }, { size: 16 });
      c.setAttribute('aria-pressed', word === k ? 'true' : 'false');
      if (k === 'friends' && asks) { c.setAttribute('aria-description', `${asks} new`); c.append(bubble(asks)); }
      return c;
    }));
  };
  const body = () => {
    if (word === 'friends') { fv = friendsView(null, { bare: true, foot: linkButton }); return [fv.el]; }
    if (word === 'everyone' && (ov = onlineView())) return [ov.el];
    const kids = [el('div', { class: 'picks around gap12' },
      pick('Open room', open, () => { open = true; store.mpOpen = true; fill(); }),
      pick('Private', !open, () => { open = false; store.mpOpen = false; fill(); })),
    // What the pick does, always shown (audit 2026-11-30).
    text(open ? OPEN_TEXT : PRIVATE_TEXT, { size: 14, color: 'inkSoft', cls: 'center roomwhat' })];
    if (open) {
      warmUp();
      looking = new AbortController();
      kids.push(roomList(r => { saveName(); stopAll(); d.close(); openGame({ mode: 'mp', role: 'join', code: r.code, fromList: true, term: r.term }); }, looking.signal));
    }
    return kids;
  };
  const fill = () => {
    stopAll();
    const kids = [];
    if (nameRow) kids.push(nameRow);
    if (via === 'online') kids.push(words(), el('div', { class: 'col tgbody', 'data-word': word }, ...body()));
    const go = role => {
      saveName();
      if (role === 'host') { host(); return; }
      if (via !== 'nearby') { codeDialog('', { sheet: true }); return; } // the code box, at the bottom, over this page
      stopAll(); d.close();
      openGame({ mode: 'mp', role: 'join', via });
    };
    // Online / Same room, then Host and Join, at the bottom of the page, by the thumb (Michael, 2026-12-19, 2026-12-24).
    kids.push(el('div', { class: 'togetherfoot' },
      ...(isApp ? [el('div', { class: 'picks around gap12 tgvia' },
        pick('Online', via === 'online', () => { via = 'online'; store.mpVia = via; fill(); }, { size: 17 }),
        pick('Same room', via === 'nearby', () => { via = 'nearby'; store.mpVia = via; fill(); }, { size: 17 }))] : []),
      el('div', { class: 'row gap16' },
        button('Host', () => go('host'), { size: 22, kind: 'primary' }),
        button('Join', () => go('join'), { size: 22, kind: 'outline' }))));
    col.replaceChildren(...kids);
  };
  // A friend's ask comes in while the page shows: the Friends word gets its bubble (the Friends page redraws itself).
  const off = onFriendsChange(() => { if (!col.isConnected) return; const w = col.querySelector('.tgwords'); if (w) w.replaceWith(words()); });
  fill();
  d = dialog(col, { onClose: () => { saveName(); stopAll(); off(); } });
  return d;
}
