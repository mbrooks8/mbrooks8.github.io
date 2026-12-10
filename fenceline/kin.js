// Look-alikes that share one Shop tile (Michael, 2026-12-10: "combine some of them and just give them the different
// color rather than listing it as a whole different item"): plain papers, squared papers, a month's paper with its
// pass colours, the glows, the paper shows, a month's pass copy of its trace or fill, twin stickers. Pure.
// Nothing a player owns changes: every item keeps its id, is owned, worn, hearted, rolled and sent as before. An item
// only says whose tile it sits on (`colourOf`, the first of its set; that one's `tile` is the tile's name), and the
// Shop shows the set as one tile with a dot for each (shop-kin.js). Pencils have their own way (cosmetics.js family).
import { BACKGROUNDS } from './cosmetics.js';
import { WIN_SLOTS } from './wins.js';
import { STICKERS } from './stickers.js';

/** The kinds that come in sets, and each kind's list. */
const LISTS = { paper: BACKGROUNDS, sticker: STICKERS, ...Object.fromEntries(WIN_SLOTS.map(([slot, , list]) => [slot, list])) };
const PREFIX = { paper: 'bg-', sticker: 'sticker-', trace: 'trace-', fill: 'fill-', show: 'show-' };
const BY = Object.fromEntries(Object.entries(LISTS).map(([kind, list]) => [kind, new Map(list.map(x => [x.id, x]))]));
const SETS = Object.fromEntries(Object.entries(LISTS).map(([kind, list]) => {
  const sets = new Map();
  for (const x of list) { const r = x.colourOf || x.id; sets.set(r, [...(sets.get(r) || []), x.id]); }
  // (The first of a set leads it, wherever the list has it.)
  for (const [r, ids] of sets) sets.set(r, [r, ...ids.filter(id => id !== r)]);
  return [kind, sets];
}));

export const kinKinds = Object.keys(LISTS);
export const kinItem = (kind, id) => BY[kind].get(id) || null;
/** The item whose tile [id] sits on (itself, when it has a tile of its own). */
export const kinRoot = (kind, id) => (kinItem(kind, id) || {}).colourOf || id;
/** Every item on [id]'s tile, the tile's own first. */
export const kinOf = (kind, id) => SETS[kind].get(kinRoot(kind, id)) || [id];
/** The good id of an item ('' for a free one). */
export const kinGood = (kind, id) => { const x = kinItem(kind, id); return x && x.rarity ? PREFIX[kind] + id : ''; };
/** The item a good id stands for, or '' (not of this kind). */
export const kinFromGood = (kind, good) => (good && good.startsWith(PREFIX[kind]) && BY[kind].has(good.slice(PREFIX[kind].length)) ? good.slice(PREFIX[kind].length) : '');
/** Is this item the player's? (A free one always is.) */
export const kinHas = (kind, id, owned) => { const g = kinGood(kind, id); return !g || owned.includes(g); };
/** Can points buy it? (Not an achievement's gift, an event's thing or a pass reward.) */
const sold = (kind, id) => { const x = kinItem(kind, id); return !!(x && x.rarity && !x.earned); };
/** The dots of [id]'s tile: the items that are the player's, and those points can buy. */
export const kinShown = (kind, id, owned) => kinOf(kind, id).filter(m => kinHas(kind, m, owned) || sold(kind, m));
/** How many the tile counts ("3 of 8"): all of them but an achievement's gift the player has not earned yet. */
export const kinTotal = (kind, id, owned) => kinOf(kind, id).filter(m => kinHas(kind, m, owned) || (kinItem(kind, m).earned || 'event') === 'event').length;
/** The tile's name: the set's own ("Plain", "Glow"), or its first item's. */
export const kinName = (kind, id) => { const r = kinItem(kind, kinRoot(kind, id)); return r ? (kinOf(kind, id).length > 1 && r.tile) || r.name : ''; };
