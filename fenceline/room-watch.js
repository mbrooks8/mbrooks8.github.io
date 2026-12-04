// Watching a friend's room (Michael, 2026-12-04: "a way to spectate a game"). A watcher is not a player: no seat, no
// room secret, never host, never in a vote, and nothing they send reaches anyone (room.js keeps them in their own
// list and takes only WATCH and RESYNC from them).
//
// Who gets in: a friend of someone playing. The watcher's phone asks its friend's phone over the locked hi (friends-net.js
// askToWatch); that phone makes a ticket here, a keyed hash (HMAC-SHA-256, the room secret is the key) of the room and
// the watcher's own id. Whoever hosts holds the same secret, so any host can check the ticket with nothing more said in
// the room, also after hosting moved. The ticket opens watching only: it is not the secret and not the room's pass.
const TICKET = /^[0-9a-f]{32}$/;
export const validTicket = (t) => typeof t === 'string' && TICKET.test(t);
/** A watcher's id as it travels (the phone's install id, cut as seats cut theirs). */
export const watchId = (id) => String(id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
/** Watchers a room takes when nobody said otherwise (Remote Config watch_max; play.js sets Room.watchMax). */
export const WATCH_MAX = 8;

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

/** The ticket for watcher [wid] in room [roomId], made with the room secret [key]; '' when it can't be made. */
export async function watchTicket(key, roomId, wid) {
  const id = watchId(wid);
  if (!key || !roomId || !id || typeof crypto === 'undefined' || !crypto.subtle) return '';
  try {
    const enc = new TextEncoder();
    const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(['fenceline-watch', String(roomId).toLowerCase(), id].join('\n'))));
    return hex(mac).slice(0, 32);
  } catch (_) { return ''; }
}

/** Host: is [ticket] the one for [wid] in this room? */
export async function goodTicket(key, roomId, wid, ticket) {
  if (!validTicket(ticket)) return false;
  const want = await watchTicket(key, roomId, wid);
  return !!want && want === ticket;
}

/** May friends watch the room this phone is in? Online, seated, with a secret, and a host that takes watchers (LOBBY's v). */
export const watchable = (room, online = true) => !!room && online && room.me >= 0 && !!room.key && !!room.roomId && (room.isHost || room.hostV >= 2);

/** "Sam is watching." / "Sam and Ivy are watching." / "Sam and 2 others are watching." */
export function watchingText(names) {
  const n = names.length;
  if (!n) return '';
  if (n === 1) return `${names[0]} is watching.`;
  if (n === 2) return `${names[0]} and ${names[1]} are watching.`;
  return `${names[0]} and ${n - 1} others are watching.`;
}
