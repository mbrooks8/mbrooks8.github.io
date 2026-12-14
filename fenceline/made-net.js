// Made puzzles between friends (docs/made-puzzles.md): what rides in the hi two friends swap (friends-net.js calls
// these; friends-seal.js locks and checks the fields). A puzzle sent to a friend and a "solved it" wait in the book
// (made.js out) until that friend's phone says it took them.
import { made } from './made-book.js';
import { store } from './store.js';
import { madeSolvedByFriend } from './play-stats.js';

const listeners = new Set();
/** fn({ k, got, solved, points }) when a friend's hi brought puzzles or "solved it", and fn(null) when a send went through. */
export const onMadeNews = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const tell = ev => { for (const f of [...listeners]) { try { f(ev); } catch (_) { /* a card went away */ } } };

/** The friends something waits for (friends-net.js polls them). */
export const madeKeys = () => made.outKeys();
/** The made-puzzle fields for the next hi to friend [k], or null. */
export const madeOut = k => made.outFor(k);
/**
 * A hi from proven friend [k] is in ([m]: its checked fields). Takes what it brings, pays the maker's thanks, and
 * returns the ids to answer with (mk), or null.
 */
export function madeHeard(k, m) {
  if (!m) return null;
  if (m.mk && made.acked(k, m.mk)) tell(null);
  if (!m.mz && !m.ms) return null;
  const r = made.took(k, { mz: m.mz, ms: m.ms });
  if (r.points) store.addPoints(r.points);
  for (let i = 0; i < r.solved.length; i++) madeSolvedByFriend(); // Play Games' Game Stats
  if (r.got.length || r.solved.length) tell({ k, got: r.got, solved: r.solved, points: r.points });
  return r.ack.length ? r.ack : null;
}
