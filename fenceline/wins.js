// The win's three parts you can pick (Michael, 2026-11-30): the Trace that runs round your loop, the Fill inside it,
// and the Show after. Pure data. The first of each list is today's look and free for everyone. Only ever add at the
// end of a list. Each item carries its own sound (sound.js WIN_SOUNDS) and its drawing (winfx-*.js), by the same id.
export const WIN_TRACES = [
  { id: 'glow', name: 'Warm glow', rarity: '' },
  { id: 'moon', name: 'Moonlight', rarity: 'common' },
  { id: 'rose', name: 'Rose glow', rarity: 'common' },
];
export const WIN_FILLS = [
  { id: 'hatch', name: 'Pencil shading', rarity: '' },
  { id: 'cross', name: 'Cross-hatch', rarity: 'common' },
  { id: 'dots', name: 'Dots', rarity: 'common' },
];
export const WIN_SHOWS = [
  { id: 'confetti', name: 'Paper confetti', rarity: '' },
  { id: 'hearts', name: 'Paper hearts', rarity: 'common' },
  { id: 'stars', name: 'Paper stars', rarity: 'common' },
  { id: 'snow', name: 'Snowflakes', rarity: 'common' },
];
/** The three shelves, in the order they play: [slot, the word on the shelf, its list]. A good's id is `slot-id`. */
export const WIN_SLOTS = [['trace', 'Trace', WIN_TRACES], ['fill', 'Fill', WIN_FILLS], ['show', 'Show', WIN_SHOWS]];
/** The look everybody has. */
export const PLAIN_WIN = Object.freeze({ trace: 'glow', fill: 'hatch', show: 'confetti' });
const listOf = slot => (WIN_SLOTS.find(s => s[0] === slot) || [])[2] || [];
/** The item [id] of [slot] if a player with these [owned] goods may use it, else the free one. */
export const winInUse = (slot, owned, id) => listOf(slot).find(w => w.id === id && (!w.rarity || owned.includes(slot + '-' + id))) || listOf(slot)[0];
/** A whole look from saved picks: anything unknown or not owned falls back to the free one. */
export const winLook = (owned, picks = {}) => Object.fromEntries(WIN_SLOTS.map(([slot]) => [slot, winInUse(slot, owned, picks[slot]).id]));
