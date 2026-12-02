// The store's pencils (numbered from 100 on the wire). Only ever ADD to the end: a pencil's place in the list is its number,
// and friends' apps draw it from that number. `rarity` is internal (it only sets the price, see cosmetics.js); it is never shown.
// Tiers (Michael, 2026-11-30): common = plain colours, uncommon = simple still patterns, rare = fancier still patterns,
// epic = draws in (the line is there at once, its leaves / hearts / flowers draw in), legendary = always moving (some
// also draw in; Opal, whose colours only drift slowly, is priced as epic, Michael 2026-12-02). `fx` is a special line look drawn by
// linefx.js; `accent` is the sparkle colour (`accentDay` on day paper, where a pale sparkle would look like a gap). Every pencil also has a line style so it can be
// told apart without colour (pattern and animated ones are told apart by their pattern or sparkle).

export const EXTRA_PENCIL_BASE = 100;
/** How many store pencils a phone may send (numbers 100 to 199). Room code only checks this range. */
export const EXTRA_PENCIL_LIMIT = 100;

export const EXTRA_PENCILS = [
  // The first six shipped with the store.
  { name: 'Forest', day: '#3E7B4B', night: '#8FD19B', style: 'solid', rarity: 'common' },
  { name: 'Plum', day: '#7B3F8F', night: '#C69AE0', style: 'dashed', rarity: 'common' },
  { name: 'Teal', day: '#1E8C8C', night: '#6FD6D2', style: 'dotted', rarity: 'common' },
  { name: 'Cocoa', day: '#6B4630', night: '#C9A383', style: 'dashed', rarity: 'common' },
  { name: 'Lime', day: '#667F14', night: '#C6E05A', style: 'dotted', rarity: 'common' },
  { name: 'Cherry', day: '#B01E4A', night: '#F27A9E', style: 'solid', rarity: 'common' },
  // More colours.
  { name: 'Tangerine', day: '#D9631A', night: '#F5A25D', style: 'solid', rarity: 'common' },
  { name: 'Slate', day: '#5A6E80', night: '#A9BCCB', style: 'dashed', rarity: 'common' },
  { name: 'Moss', day: '#5F6B2B', night: '#B5C46A', style: 'dotted', rarity: 'common' },
  { name: 'Coral', day: '#E0575B', night: '#F7A0A2', style: 'solid', rarity: 'common' },
  { name: 'Navy', day: '#213A7A', night: '#8EA6EE', style: 'dashed', rarity: 'common' },
  { name: 'Berry', day: '#8A2A66', night: '#E79BCB', style: 'dotted', rarity: 'common' },
  { name: 'Gold', day: '#A8620A', night: '#F5B642', style: 'solid', rarity: 'common' },
  { name: 'Ocean', day: '#1F78B4', night: '#7CC3EE', style: 'dashed', rarity: 'common' },
  { name: 'Lavender', day: '#8D78D1', night: '#CBBEF5', style: 'dotted', rarity: 'common' },
  // Patterned lines.
  { name: 'Wavy', day: '#2A8F9E', night: '#7FD6E0', style: 'solid', fx: 'wave', rarity: 'uncommon' },
  { name: 'Zigzag', day: '#CC5A2B', night: '#F5A27C', style: 'solid', fx: 'zigzag', rarity: 'uncommon' },
  { name: 'Beads', day: '#A33F7A', night: '#EDA0CF', style: 'solid', fx: 'beads', rarity: 'uncommon' },
  { name: 'Stitch', day: '#3F6FB0', night: '#9CBCF0', style: 'solid', fx: 'stitch', rarity: 'uncommon' },
  { name: 'Railway', day: '#6B4A9A', night: '#C7A9EE', style: 'solid', fx: 'double', rarity: 'uncommon' },
  { name: 'Loopy', day: '#2E8B57', night: '#8EE0AE', style: 'solid', fx: 'loop', rarity: 'epic' },
  // Lines that move.
  { name: 'Glimmer', day: '#C48A0C', night: '#F5CF55', style: 'solid', fx: 'sparkle', accent: '#FFF6C2', accentDay: '#8A5200', rarity: 'legendary' },
  { name: 'Starry', day: '#26356B', night: '#9DB2F7', style: 'solid', fx: 'sparkle', accent: '#FFFFFF', accentDay: '#F2B33D', rarity: 'legendary' },
  { name: 'Ember', day: '#D5481A', night: '#FF8A4D', style: 'solid', fx: 'ember', rarity: 'legendary' },
  { name: 'Confetti', day: '#D0527A', night: '#F59AB8', style: 'solid', fx: 'confetti', rarity: 'legendary' },
  { name: 'Aurora', day: '#2FA58A', night: '#7FF0CF', style: 'solid', fx: 'aurora', rarity: 'legendary' },
  { name: 'Rainbow', day: '#E0508C', night: '#FF9CC4', style: 'solid', fx: 'rainbow', rarity: 'legendary' },
  // Cute patterns.
  { name: 'Paw prints', day: '#8A5A3C', night: '#D9AE8E', style: 'solid', fx: 'paws', rarity: 'rare' },
  { name: 'Hearts', day: '#D63050', night: '#FF8596', style: 'solid', fx: 'hearts', rarity: 'epic' },
  { name: 'Vine', day: '#4E8A3A', night: '#9ED67E', style: 'solid', fx: 'vine', rarity: 'epic' },
  { name: 'Fish scales', day: '#2C7FA8', night: '#86C9EC', style: 'solid', fx: 'scales', rarity: 'epic' },
  { name: 'Gingham', day: '#C0504D', night: '#F29A93', style: 'solid', fx: 'gingham', rarity: 'uncommon' },
  { name: 'Pastel stripes', day: '#B0609A', night: '#E8A6D6', style: 'solid', fx: 'pastel', rarity: 'rare' },
  { name: 'Highlighter', day: '#8C7A00', night: '#ECE24E', style: 'solid', fx: 'highlight', rarity: 'uncommon' },
  // Christmas.
  { name: 'Candy cane', day: '#C8283A', night: '#FF7F8A', style: 'solid', fx: 'candycane', rarity: 'rare' },
  { name: 'Holly', day: '#1F5E36', night: '#5FBF7E', style: 'solid', fx: 'holly', rarity: 'epic' },
  { name: 'Fairy lights', day: '#3B5A3A', night: '#B6D6A8', style: 'solid', fx: 'lights', rarity: 'legendary' },
  // More lines that move.
  { name: 'Heartbeat', day: '#B8325C', night: '#F590AE', style: 'solid', fx: 'heartbeat', accent: '#F06C93', rarity: 'legendary' },
  { name: 'Sakura', day: '#B5577E', night: '#F4B3CB', style: 'solid', fx: 'petals', accent: '#F7A8C4', rarity: 'legendary' },
  { name: 'Comet', day: '#4B3BB5', night: '#A9A0FF', style: 'solid', fx: 'comet', accent: '#F2B33D', rarity: 'legendary' },
  { name: 'Opal', day: '#6E72B8', night: '#C9CCF5', style: 'solid', fx: 'opal', rarity: 'epic' },
  // Draws in: little flowers open along each new piece.
  { name: 'Bloom', day: '#4F8F5A', night: '#9FDCA8', style: 'solid', fx: 'bloom', accent: '#F29AB8', rarity: 'epic' },
  // The 2026-11-30 lineup: still materials, then two that draw in, then two that always move.
  { name: 'Twine', day: '#9A6B3F', night: '#DDB892', style: 'solid', fx: 'rope', rarity: 'uncommon' },
  { name: 'Crayon', day: '#D0452F', night: '#F5866F', style: 'solid', fx: 'crayon', rarity: 'uncommon' },
  { name: 'Chalk', day: '#4A6FA5', night: '#E6EEF8', style: 'solid', fx: 'chalk', rarity: 'rare' },
  { name: 'Watercolour', day: '#2F7FB5', night: '#8FBFE6', style: 'solid', fx: 'watercolor', rarity: 'rare' },
  { name: 'Neon', day: '#E0338C', night: '#FF6FC0', style: 'solid', fx: 'neon', rarity: 'rare' },
  { name: 'Gold leaf', day: '#A8790A', night: '#EBC768', style: 'solid', fx: 'gold', rarity: 'rare' },
  { name: 'Frost', day: '#5A88B0', night: '#BFDDF5', style: 'solid', fx: 'frost', accent: '#8EC9EE', rarity: 'epic' },
  { name: 'Bunting', day: '#7A5A44', night: '#D6A98A', style: 'solid', fx: 'bunting', rarity: 'epic' },
  { name: 'Lantern parade', day: '#5A3E2B', night: '#E2B98E', style: 'solid', fx: 'lanterns', accent: '#F2A23D', rarity: 'legendary' },
  { name: 'Ripple', day: '#2A8AB8', night: '#8AD0F0', style: 'solid', fx: 'ripple', accent: '#7FD3E8', rarity: 'legendary' },
  // Earned only (goals.js achievements), never sold: `earned` is the achievement that gives it.
  { name: 'Golden loop', day: '#9C6B00', night: '#F0C64E', style: 'solid', fx: 'gilded', accent: '#FFF1B8', accentDay: '#6E4600', rarity: 'legendary', earned: 'solve_1000' },
  { name: 'Racing stripe', day: '#C0392B', night: '#FF8A7A', style: 'solid', fx: 'racing', rarity: 'rare', earned: 'race_25' },
  // The 2026-12-02 pencils (Michael's picks from the cosmetics audit); the looks are in linefx-more.js.
  { name: 'Pine', day: '#2C5E63', night: '#8CCBD0', style: 'solid', fx: 'pine', rarity: 'rare' },
  { name: 'Ink', day: '#1F2A44', night: '#B8C4E8', style: 'solid', fx: 'ink', rarity: 'rare' },
  { name: 'Washi tape', day: '#E07A8C', night: '#F7B3C0', style: 'solid', fx: 'washi', rarity: 'rare' },
  { name: 'Ivy', day: '#1E6F5C', night: '#7FD8BE', style: 'solid', fx: 'ivy', rarity: 'epic' },
  { name: 'Icicles', day: '#4F9CC4', night: '#C4E8FA', style: 'solid', fx: 'icicles', accent: '#E6F6FF', accentDay: '#CFEAF8', rarity: 'epic' },
  { name: 'Kitten yarn', day: '#1FA59A', night: '#7FE6DA', style: 'solid', fx: 'yarn', accent: '#F0C8A0', accentDay: '#C88F5E', rarity: 'legendary' },
];

/** The store pencil for a wire number, or null (a number from a newer app, or a plain pencil). */
export const extraPencil = i => (i >= EXTRA_PENCIL_BASE && i < EXTRA_PENCIL_BASE + EXTRA_PENCILS.length ? EXTRA_PENCILS[i - EXTRA_PENCIL_BASE] : null);
