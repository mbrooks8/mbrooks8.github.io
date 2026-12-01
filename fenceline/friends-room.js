// Friends inside a Play together room (docs/friends.md): every phone tells the room its friend key (FKEY) whenever
// the people here change, and when a game is finished everyone else here goes into Played with (friends.js).
// It also knows the online room we're in, so the Friends card can invite a friend to it, and sends the invites
// the Friends card asked for when it started a new room.
import { friends, inviteFriend } from './friends-net.js';
import { store } from './store.js';

let roomNow = ''; // the online room code we're in ('' = none, or Nearby)
/** The online room this phone is in now ('' = none). */
export const currentRoom = () => roomNow;

/** invite: friend keys to invite once the room has its code. */
export function createFriendTie(invite = []) {
  const keys = new Map(); // seat -> { key, shy } (shy: Friend requests is off on that phone, so no Add for them)
  let told = '';
  let toInvite = [...invite];
  return {
    /** The room changed (onLobby). code = the online room code ('' for Nearby). */
    lobby(r, code) {
      if (!r || r.me < 0) return;
      roomNow = code || '';
      const shy = !store.friendAsks;
      const here = r.here.join(',') + (shy ? '|shy' : '');
      if (here !== told) { told = here; r.broadcast({ t: 'FKEY', player: r.me, key: friends.key, ...(shy ? { shy: 1 } : {}) }); }
      if (roomNow && toInvite.length) { const ks = toInvite; toInvite = []; for (const k of ks) inviteFriend(k, roomNow); }
    },
    message(msg) { if (msg.t === 'FKEY') keys.set(msg.player, { key: msg.key, shy: !!msg.shy }); },
    /** This phone finished a game together: the others here go into Played with. */
    solved(r) {
      if (!r || r.me < 0) return;
      const people = r.here.filter(p => p !== r.me && keys.has(p)).map(p => ({ k: keys.get(p).key, n: r.names[p], p: r.pencils[p], ...(keys.get(p).shy ? { shy: 1 } : {}) }));
      if (people.length) friends.played(people);
    },
    dispose() { roomNow = ''; keys.clear(); },
  };
}
