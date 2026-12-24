// Online now on the Together page (docs/online.md; online.js has the rules): how many players are on, then who, with
// friends and people you played with first and marked, what each is doing, and Ask to play for anyone between games.
// Ask to play invites them to the online room you are in, or makes a private co-op room on your home picks and asks
// them once it has its code (friends-room.js, the same way a friend is invited). Someone you played with also has Add.
import { el, text, chip, closeAllDialogs } from './ui.js';
import { store } from './store.js';
import { Mode } from './room.js';
import { openGame } from './app.js';
import { friends, askFriend } from './friends-net.js';
import { currentRoom } from './friends-room.js';
import { who } from './friends-ui.js';
import { playingText } from './playing-now.js';
import { lookOnline, onlineOn, canAsk, askToPlay, startOnline, doingText, askNote } from './online.js';
import { pause } from './testing.js';
import * as stats from './stats.js';

/** The list is asked for again this often while the page shows (the worker's answer is cached 20 s). */
export const REFRESH_MS = 30000;
/** Rows shown at most. */
export const ROWS = 30;

/**
 * "23 other players are on now." and the like: [others] is how many the list shows (Michael, 2026-12-24: it said 4
 * and showed 2). The worker's count also has players hidden from the list, this player on another phone and starts of
 * the game that closed without saying so, so it is not what the line counts.
 */
export function countText(others, hidden = !store.showOnline) {
  const line = others === 0 ? 'Nobody else is on right now.' : others === 1 ? 'One other player is on now.' : `${others} other players are on now.`;
  return hidden ? `${line} You are hidden from this list.` : line;
}

/** Hosts a private co-op room on the home picks and asks [e] in once it has a code (friends-room.js asks). */
function hostFor(e) {
  const [w, h] = String(store.lastSize).split('x').map(Number);
  closeAllDialogs();
  openGame({ mode: 'mp', role: 'host', mpMode: Mode.COOP, w, h, d: store.lastDifficulty, shape: store.lastShape,
    rand: { tiling: store.randomTiling, outline: store.randomOutline }, via: 'online', open: false, invite: [], ask: [e] });
}

/** The Online now part of the Together page: { el, stop }, or null when there is no list (no worker, online_s 0). */
export function onlineView() {
  if (!onlineOn()) return null;
  startOnline();
  const box = el('div', { class: 'col onlinelist', 'data-online': '1' });
  const said = new Map(); // id -> what its row says after Ask to play
  let got = null, timer = 0, stopped = false;
  const ask = async e => {
    const room = currentRoom();
    stats.track('online_ask', { room: room ? 1 : 0, kn: e.kn || '' });
    if (!room) { hostFor(e); return; }
    said.set(e.s, askNote(e.n)); fill();
    said.set(e.s, askNote(e.n, await askToPlay(e, room))); fill();
  };
  const row = e => {
    const now = playingText(e.w ? { m: e.m, sh: e.sh, w: e.w, h: e.h, d: e.d } : null);
    const mark = e.kn === 'f' ? 'friend' : e.kn === 'm' ? 'played with' : '';
    const right = [];
    if (said.has(e.s)) right.push(text(said.get(e.s), { size: 14, color: 'inkSoft' }));
    else if (e.a && !canAsk(e)) right.push(chip('Ask to play', false, () => ask(e), { size: 15 }));
    if (e.kn === 'm' && !friends.isFriend(e.k)) right.push(chip('Add', false, () => { if (askFriend(e.k)) { said.set(e.s, 'Asked to be friends.'); stats.track('friend_asked', { from: 'online' }); fill(); } }, { size: 15 }));
    return el('div', { class: 'frrow onlinerow', 'data-s': e.s },
      el('div', { class: 'frwho' }, who(e),
        el('span', { class: 'frhere' }, `● ${e.m === 'menu' ? 'here' : doingText(e)}${mark ? ` · ${mark}` : ''}`),
        now && now.sub ? text(now.sub, { size: 14, color: 'inkSoft', cls: 'frboard' }) : null),
      el('div', { class: 'frbtns' }, ...right));
  };
  const fill = () => {
    if (stopped) return;
    if (!got) { box.replaceChildren(text('Looking for who is on…', { size: 15, color: 'inkSoft', cls: 'center' })); return; }
    box.replaceChildren(text(countText(got.list.length), { size: 15, color: 'inkSoft', cls: 'center onlinecount' }), ...got.list.slice(0, ROWS).map(row));
  };
  const look = async () => {
    clearTimeout(timer); timer = 0;
    if (stopped) return;
    const res = await lookOnline();
    if (stopped) return;
    if (res) got = res;
    else if (!got) { box.replaceChildren(text('Couldn’t see who is on right now.', { size: 15, color: 'inkSoft', cls: 'center' })); }
    if (got) fill();
    timer = setTimeout(look, pause(REFRESH_MS));
  };
  fill();
  look();
  return { el: box, stop() { stopped = true; clearTimeout(timer); } };
}
