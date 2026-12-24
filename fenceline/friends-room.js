// Friends inside a Play together room (docs/friends.md): every phone tells the room its friend key (FKEY) whenever
// the people here change, and when a game is finished everyone else here goes into Played with (friends.js).
// It also knows the online room we're in, so the Friends card can invite a friend to it, and sends the invites
// the Friends card asked for when it started a new room.
import { friends, inviteFriend } from './friends-net.js';
import { store } from './store.js';
import { askToPlay, askNote } from './online.js';

let roomNow = ''; // the online room code we're in ('' = none, or Nearby)
/** The online room this phone is in now ('' = none). */
export const currentRoom = () => roomNow;

/** What the lobby says about an invite to friend [n]: on its way, or how it went (inviteFriend's answer [res]). */
export function inviteNote(n, res) {
  if (res === undefined) return `Inviting ${n}…`;
  return res === 'here' ? `Asked ${n} to play.` : res === 'sent' ? `Sent to ${n}’s phone.` : `${n} isn’t on now. Share invite sends them the link.`;
}

/**
 * invite: friend keys to invite once the room has its code; onNote(text): what the lobby should say about them.
 * ask: people from Online now (online.js) to ask to play once the room has its code.
 */
export function createFriendTie(invite = [], onNote = () => {}, ask = []) {
  const keys = new Map(); // seat -> { key, shy } (shy: Friend requests is off on that phone, so no Add for them)
  let told = '';
  let toInvite = [...invite], toAsk = [...(ask || [])];
  return {
    /** The room changed (onLobby). code = the online room code ('' for Nearby). */
    lobby(r, code) {
      if (!r || r.me < 0) return;
      roomNow = code || '';
      const shy = !store.friendAsks;
      const here = r.here.join(',') + (shy ? '|shy' : '');
      if (here !== told) { told = here; r.broadcast({ t: 'FKEY', player: r.me, key: friends.key, ...(shy ? { shy: 1 } : {}) }); }
      if (roomNow && toInvite.length) {
        const ks = toInvite; toInvite = [];
        for (const k of ks) {
          const n = (friends.lists().friends.find(f => f.k === k) || {}).n || 'your friend';
          onNote(inviteNote(n));
          inviteFriend(k, roomNow).then(res => onNote(inviteNote(n, res)), () => onNote(inviteNote(n, '')));
        }
      }
      if (roomNow && toAsk.length) {
        const es = toAsk; toAsk = [];
        for (const e of es) {
          onNote(askNote(e.n));
          askToPlay(e, roomNow).then(res => onNote(askNote(e.n, res)), () => onNote(askNote(e.n, '')));
        }
      }
    },
    message(msg) { if (msg.t === 'FKEY') keys.set(msg.player, { key: msg.key, shy: !!msg.shy }); },
    /** The friend key seat [p] told the room ('' until it has). */
    keyOf: p => (keys.get(p) || {}).key || '',
    /** This phone finished a game together: the others here who took part ([seats], coop-score.js others) go into Played with. */
    solved(r, seats = null) {
      if (!r || r.me < 0) return;
      const people = r.here.filter(p => p !== r.me && keys.has(p) && (!seats || seats.includes(p))).map(p => ({ k: keys.get(p).key, n: r.names[p], p: r.pencils[p], ...(keys.get(p).shy ? { shy: 1 } : {}) }));
      if (people.length) friends.played(people);
    },
    dispose() { roomNow = ''; keys.clear(); },
  };
}
