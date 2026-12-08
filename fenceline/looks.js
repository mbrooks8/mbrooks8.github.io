// Saved looks (the row of small pictures at the top of the Shop's shelves, shop-looks.js; Michael, 2026-12-05, kept in the Shop
// 2026-12-08): a look is everything worn at once, with a name. One tap wears all of it; "Any look" wears another saved look on each new board.
// Pure (no DOM, no storage) so the tests can run it. Saved as `fenceline.looks`, a JSON list of
// { n: name, pencil, paper, trace, fill, show, sticker, pings }. Additive: an older app never reads the key, and a
// newer app may add a kind to a look (this one keeps the kinds it knows and wears only those).
import { LOOK_KINDS } from './any-look.js';
import { pencilBase } from './pencils.js';

/** At most this many looks. */
export const LOOKS_MAX = 6;
/** A look's name is short: it sits under a small picture. */
export const LOOK_NAME_MAX = 14;

const fine = (kind, v) => (kind === 'pencil' ? Number.isInteger(v) && v >= 0 && v < 100000 : typeof v === 'string' && /^[\w-]{1,40}$/.test(v));

/** The saved text as looks; anything damaged is left out (a save from the cloud is never trusted to be whole). */
export function readLooks(textValue) {
  let a;
  try { a = JSON.parse(textValue || '[]'); } catch (e) { return []; }
  if (!Array.isArray(a)) return [];
  const out = [];
  for (const o of a) {
    if (!o || typeof o !== 'object' || typeof o.n !== 'string' || !o.n.trim()) continue;
    if (!LOOK_KINDS.every(k => fine(k, o[k]))) continue;
    out.push({ n: o.n.trim().slice(0, LOOK_NAME_MAX), ...Object.fromEntries(LOOK_KINDS.map(k => [k, o[k]])) });
    if (out.length === LOOKS_MAX) break;
  }
  return out;
}

export const writeLooks = looks => JSON.stringify(looks.slice(0, LOOKS_MAX));

/** Is [look] exactly what is [worn] ({ pencil, paper, trace, fill, show, sticker, pings })? */
export const sameLook = (look, worn) => LOOK_KINDS.every(k => look[k] === worn[k]);

/** Which saved look is worn (the first that matches), or -1. */
export const lookWorn = (looks, worn) => looks.findIndex(l => sameLook(l, worn));

/** The first free "Look N" name. */
export function freeLookName(looks) {
  for (let n = 1; ; n++) if (!looks.some(l => l.n === 'Look ' + n)) return 'Look ' + n;
}

/**
 * Any look: which saved look the next board wears. Never the one worn now when there is another, and while one is
 * free, not a look whose pencil a friend in the room holds ([takenPencils]). -1 with fewer than two looks.
 */
export function rollSavedLook(looks, worn, random = Math.random, takenPencils = []) {
  if (looks.length < 2) return -1;
  const now = lookWorn(looks, worn);
  const other = looks.map((_, i) => i).filter(i => i !== now), free = other.filter(i => !takenPencils.map(pencilBase).includes(pencilBase(looks[i].pencil))); // (a pattern is taken in every shade)
  const picks = free.length ? free : other;
  return picks[Math.min(picks.length - 1, Math.floor(random() * picks.length))];
}
