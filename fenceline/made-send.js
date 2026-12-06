// Sending a made puzzle to a friend, and telling its maker it was solved (docs/made-puzzles.md). Both wait in the
// book (made.js out) and ride in the next hi to that friend (made-net.js), so a friend who is off gets them later.
import { friends, dial } from './friends-net.js';
import { made } from './made-book.js';
import { makerTag } from './made.js';

/** Sends made puzzle [m] to friend [k]. Resolves true when their phone took it now, false when it waits for them. */
export async function sendTo(k, m) {
  if (!friends.isFriend(k) || !made.queueSend(k, m.token)) return false;
  await dial(k).catch(() => null);
  return !made.waiting(k, m.id);
}

/** The friend who made [m]: the one it came from, else the friend its maker tag fits. '' when no friend did. */
export function makerOf(m) {
  const row = made.lists().got.find(x => x.id === m.id);
  if (row && row.from && friends.isFriend(row.from)) return row.from;
  return (m.tag && friends.friendKeys().find(k => makerTag(k) === m.tag)) || '';
}

/** Made puzzle [m] was solved here in [ms]: its maker hears it, when the maker is a friend. */
export function tellSolved(m, ms) {
  const k = makerOf(m);
  if (!k) return false;
  if (made.queueSolved(k, m.id, ms)) dial(k).catch(() => {});
  return true;
}
