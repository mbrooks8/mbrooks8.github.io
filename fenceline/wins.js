// The win's three parts you can pick (Michael, 2026-11-30): the Trace that runs round your loop, the Fill inside it,
// and the Show after. Pure data. The first of each list is today's look and free for everyone. Only ever add at the
// end of a list. [earned] = never sold: the achievement of that id gives it (goals.js). Each item carries its own sound (sound.js WIN_SOUNDS) and its drawing (winfx-*.js), by the same id.
import { EV_WINS } from './event-packs.js';

export const WIN_TRACES = [
  // (`colourOf`: the item whose Shop tile this one sits on, as a dot; `tile`: that tile's name. Michael, 2026-12-10.)
  { id: 'glow', name: 'Warm glow', tile: 'Glow', rarity: '' },
  { id: 'moon', name: 'Moonlight', rarity: 'common', colourOf: 'glow' },
  { id: 'rose', name: 'Rose glow', rarity: 'common', colourOf: 'glow' },
  { id: 'sparkler', name: 'Sparkler', rarity: 'uncommon' },
  { id: 'beads', name: 'Beads', rarity: 'uncommon' },
  { id: 'comet', name: 'Comet', rarity: 'rare' },
  { id: 'stitch', name: 'Stitches', rarity: 'rare' },
  { id: 'mushroom', name: 'Mushroom ring', rarity: 'rare' },
  { id: 'vine', name: 'Vine', rarity: 'epic' },
  { id: 'ribbon', name: 'Ribbon', rarity: 'epic' },
  { id: 'rocket', name: 'Rocket', rarity: 'epic' },
  { id: 'fish', name: 'Fish school', rarity: 'epic' },
  { id: 'gold', name: 'Golden glow', rarity: 'legendary', earned: 'solve_1750', colourOf: 'glow' },
  { id: 'train', name: 'Little train', rarity: 'legendary' },
  { id: 'catwalk', name: 'Cat walk', rarity: 'legendary' },
  { id: 'chase', name: 'Rainbow chase', rarity: 'legendary' },
  ...EV_WINS.trace, // each event's own, bought with its points or given by its tasks (event-packs.js)
];
export const WIN_FILLS = [
  { id: 'hatch', name: 'Pencil shading', rarity: '' },
  { id: 'cross', name: 'Cross-hatch', rarity: 'common' },
  { id: 'dots', name: 'Dots', rarity: 'common' },
  { id: 'wash', name: 'Colour wash', rarity: 'uncommon' },
  { id: 'gingham', name: 'Gingham', rarity: 'uncommon' },
  { id: 'bloom', name: 'Watercolour bloom', rarity: 'rare' },
  { id: 'mosaic', name: 'Mosaic', rarity: 'rare' },
  { id: 'yarn', name: 'Yarn', rarity: 'rare' },
  { id: 'meadow', name: 'Meadow', rarity: 'epic' },
  { id: 'pond', name: 'Pond', rarity: 'epic' },
  { id: 'pine', name: 'Pine wood', rarity: 'epic' },
  { id: 'nightsky', name: 'Night sky', rarity: 'legendary' },
  { id: 'goldfish', name: 'Goldfish', rarity: 'legendary' },
  { id: 'sunbeam', name: 'Sunbeam', rarity: 'legendary' },
  ...EV_WINS.fill,
];
export const WIN_SHOWS = [
  { id: 'confetti', name: 'Paper confetti', tile: 'Paper shower', rarity: '' },
  { id: 'hearts', name: 'Paper hearts', rarity: 'common', colourOf: 'confetti' },
  { id: 'stars', name: 'Paper stars', rarity: 'common', colourOf: 'confetti' },
  { id: 'snow', name: 'Snowflakes', rarity: 'common', colourOf: 'confetti' },
  { id: 'bubbles', name: 'Bubbles', rarity: 'uncommon' },
  { id: 'leaves', name: 'Falling leaves', rarity: 'uncommon' },
  { id: 'balloons', name: 'Balloons', rarity: 'uncommon' },
  { id: 'planes', name: 'Paper planes', rarity: 'rare' },
  { id: 'dandelion', name: 'Dandelion', rarity: 'rare' },
  { id: 'stickers', name: 'Stickers', rarity: 'rare' },
  { id: 'shooting', name: 'Shooting stars', rarity: 'rare' },
  { id: 'butterfly', name: 'Butterflies', rarity: 'rare' },
  { id: 'flowers', name: 'Flower fence', rarity: 'epic' },
  { id: 'rainbow', name: 'Pencil rainbow', rarity: 'epic' },
  { id: 'fireworks', name: 'Pencil fireworks', rarity: 'epic' },
  { id: 'fishjump', name: 'Jumping fish', rarity: 'epic' },
  { id: 'cats', name: 'Peeking cats', rarity: 'epic' },
  { id: 'hands', name: 'Holding hands', rarity: 'epic', earned: 'coop_100' },
  { id: 'finish', name: 'Finish ribbon', rarity: 'epic', earned: 'race_100' },
  { id: 'lanterns', name: 'Lantern release', rarity: 'legendary' },
  { id: 'fireflies', name: 'Firefly gathering', rarity: 'legendary' },
  { id: 'birds', name: 'Bird flock', rarity: 'legendary' },
  { id: 'sunrise', name: 'Sunrise', rarity: 'legendary', earned: 'streak_365' },
  { id: 'starshower', name: 'Star shower', rarity: 'legendary', earned: 'marks_3' }, // the mastery marks' gift (marks.js)
  ...EV_WINS.show,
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
