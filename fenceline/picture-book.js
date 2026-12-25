// This phone's pictures: the book of solved pieces (pictures.js pictureBook, kept in store.picturesRaw) and the pieces
// left half drawn. The piece played last is in the `picture` save slot, like any game; the ones before it wait in a
// small stash (store.pictureStash), so opening another piece never wipes one. See docs/pictures.md.
import { pictureBook, pieceKey } from './pictures.js';
import { store } from './store.js';
import { Game, Edge } from './core.js';

export const pictures = pictureBook({ get raw() { return store.picturesRaw; }, set raw(v) { store.picturesRaw = v; } });

const STASH_MAX = 20;
const readStash = () => { try { const a = JSON.parse(store.pictureStash || '[]'); return Array.isArray(a) ? a.filter(s => s && s.made && s.game) : []; } catch (_) { return []; } };
const writeStash = a => { store.pictureStash = a.length ? JSON.stringify(a.slice(-STASH_MAX)) : ''; };

/** The piece in the save slot, "red-fox/12", or ''. */
export const pieceSaved = () => (store.slot('picture') || {}).made || '';
/** Is piece [key] half drawn on this phone? */
export const pieceStarted = key => pieceSaved() === key || readStash().some(s => s.made === key);

/** The slot's piece makes room: kept in the stash when it has marks on it. */
function putAside() {
  const s = store.slot('picture');
  if (!s) return;
  let g = null;
  try { g = Game.load(s.game); } catch (_) { g = null; }
  if (g && !g.isSolved() && g.marks.some(m => m !== Edge.UNKNOWN)) writeStash([...readStash().filter(x => x.made !== s.made), { made: s.made, game: s.game, taps: s.taps }]);
  store.clearSlot('picture');
}
/** Piece [key] is about to be played: the slot is its own. True when it was half drawn (the slot has it again). */
export function takePiece(key) {
  if (pieceSaved() === key) {
    try { Game.load(store.slot('picture').game); return true; } catch (_) { store.clearSlot('picture'); return false; } // a damaged save: a fresh board
  }
  putAside();
  const all = readStash(), s = all.find(x => x.made === key);
  if (!s) return false;
  writeStash(all.filter(x => x !== s));
  store.writeSlot('picture', { game: s.game, mode: 'picture', taps: s.taps, made: key });
  return true;
}

/** Piece [i] of [id] is solved (in [ms]): true the first time on this phone. Its half drawn copy goes. */
export function solvePiece(id, i, ms) {
  const key = pieceKey(id, i), all = readStash();
  if (all.some(s => s.made === key)) writeStash(all.filter(s => s.made !== key));
  if (!pictures.solve(id, i, ms)) return false;
  store.noteRoomSolve('I:' + key); // the unlock path (unlocks.js) counts it like a board solved with friends
  return true;
}
