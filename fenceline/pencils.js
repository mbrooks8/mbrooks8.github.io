// The store's pencils (numbered from 100 on the wire). Only ever ADD to the end: a pencil's place in the list is its number,
// and friends' apps draw it from that number. `rarity` is internal (it only sets the price, see cosmetics.js); it is never shown.
// Tiers (Michael, 2026-11-30): common = plain colours, uncommon = simple still patterns, rare = fancier still patterns,
// epic = draws in (the line is there at once, its leaves / hearts / flowers draw in), legendary = always moving (some
// also draw in; Opal, whose colours only drift slowly, is priced as epic, Michael 2026-12-02). `fx` is a special line look drawn by
// linefx.js; `accent` is the sparkle colour (`accentDay` on day paper, where a pale sparkle would look like a gap). Every pencil also has a line style so it can be
// told apart without colour (pattern and animated ones are told apart by their pattern or sparkle).
// Patterns also come in shades (see Shades, below the list).
import { EV_PENCILS, EVENT_PENCIL_BASE } from './event-packs.js';

export const EXTRA_PENCIL_BASE = 100;
/** The Shop's own pencils keep to numbers 100 to 299; the events' pencils have 300 and up (event-packs.js), each with
 *  a number its pack gives it, so a new Shop pencil never moves one. A phone that doesn't know a number draws a plain colour. */
export const EXTRA_PENCIL_LIMIT = 200;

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
  // Starry is Glimmer's pattern in navy with gold sparkles: a colour on Glimmer's tile (Michael, 2026-12-10), still pencil 122.
  { name: 'Starry', day: '#26356B', night: '#9DB2F7', style: 'solid', fx: 'sparkle', accent: '#FFFFFF', accentDay: '#F2B33D', rarity: 'legendary', colourOf: 121, colour: 'starry' },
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
  // Mastery marks' gift (marks.js): two stars on every kind of board. Never sold.
  { name: 'Star pupil', day: '#B07A12', night: '#F2CC6B', style: 'solid', fx: 'starpupil', accent: '#F5CF55', accentDay: '#E0A526', rarity: 'rare', earned: 'marks_2' },
];

/** The store pencil for a wire number, or null (a number from a newer app, or a plain pencil). */
const EVENT_BY_NUMBER = new Map(EV_PENCILS.map(p => [p.n, p]));
export const extraPencil = i => { i = pencilBase(i); return i >= EVENT_PENCIL_BASE ? EVENT_BY_NUMBER.get(i) || null : i >= EXTRA_PENCIL_BASE && i < EXTRA_PENCIL_BASE + EXTRA_PENCILS.length ? EXTRA_PENCILS[i - EXTRA_PENCIL_BASE] : null; };

// ---- Shades (Michael, 2026-12-05: "simplify the pencil types and let them come in different shades and colors") ----
// A pencil is a pattern plus a shade. Inside the app a shaded pencil is one number: the pattern's number plus 1000 times
// the shade's number (Vine 130 in shade 6 is 6130), so everything that passes a pencil number along carries the shade
// too. On the wire the pattern's number stays where it was and the shade goes in a new field (room.js), so a phone from
// before shades draws the pattern in its first colour. Shade 0 is the pattern's own colour.

const SHADE_STEP = 1000;
/** The most shades a phone may send (numbers 1 to 99). */
export const SHADE_LIMIT = 100;
/** The pattern (or plain pencil) of a pencil number, without its shade. */
export const pencilBase = n => ((n | 0) >= SHADE_STEP ? (n | 0) % SHADE_STEP : n | 0);
/** The shade's number of a pencil number (0: the pattern's own colour). */
export const pencilShade = n => ((n | 0) >= SHADE_STEP ? Math.floor((n | 0) / SHADE_STEP) : 0);
/** Pencil [base] in shade [s]. */
export const withShade = (base, s) => pencilBase(base) + SHADE_STEP * Math.max(0, s | 0);

/** The shades, numbered from 1 in this order. Only ever ADD to the end: the number travels to friends' phones and
 *  the id is in what a player bought (`pencil-vine~forest`). They are the plain pencils' colours, so every one is
 *  already checked against every paper. */
export const SHADES = [
  { id: 'terracotta', name: 'Terracotta', day: '#B5533C', night: '#F08A5D' },
  { id: 'indigo', name: 'Indigo', day: '#2F4FA0', night: '#6F93F2' },
  { id: 'ochre', name: 'Ochre', day: '#B07D12', night: '#F0CF5E' },
  { id: 'rose', name: 'Rose', day: '#C467A6', night: '#F2A2C8' },
  { id: 'graphite', name: 'Graphite', day: '#4A4641', night: '#E2DCD2' },
  ...EXTRA_PENCILS.slice(0, 15).map(p => ({ id: p.name.toLowerCase(), name: p.name, day: p.day, night: p.night })),
];

/** How many shades a pattern is sold in, its own colour among them. */
export const SHADES_EACH = 8;
/** Looks whose colours are the point: they keep their own (and the gifts, and the plain pencils, have no shades either). */
const OWN_COLOURS = ['rainbow', 'aurora', 'opal', 'confetti', 'gold', 'candycane', 'pastel'];
/** Does pencil [base] come in shades? Patterns that draw in the pencil's colour do. */
export const canShade = base => { const p = pencilBase(base) === (base | 0) ? extraPencil(base) : null; return !!(p && p.fx && !p.earned && !OWN_COLOURS.includes(p.fx)); };
/** Is [base] a plain pencil (one of the five everyone has, or a plain colour from the store)? The Shop keeps them on one tile. */
export const isPlain = base => ((base | 0) < EXTRA_PENCIL_BASE ? base >= 0 && base < 5 : (base | 0) < SHADE_STEP && !!extraPencil(base) && !extraPencil(base).fx);
/** The shade a pencil number wears ({ id, name, day, night }), or null (its own colour, or a shade from a newer app). */
export const shadeOf = n => { const s = pencilShade(n); return (s && canShade(pencilBase(n)) && SHADES[s - 1]) || null; };

const rgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
const far = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const picked = new Map();
/**
 * The shade numbers pattern [base] is sold in besides its own colour (SHADES_EACH - 1 of them, in the shades' order).
 * A pencil may list its own (`shades: ['rose', 'navy', ...]`); otherwise they are picked to be as unlike the pattern's
 * colour and each other as can be, so every pattern gets a spread of its own. What a player owns never depends on this
 * list (cosmetics.js shadeGood), so it is safe to retune.
 */
export function shadesFor(base) {
  if (!canShade(base)) return [];
  if (picked.has(base)) return picked.get(base);
  const p = extraPencil(base);
  if (p.colourOf != null) return []; // a colour of another pattern is sold in no more shades (the ones bought before stay)
  let out;
  if (p.shades) out = p.shades.map(id => SHADES.findIndex(s => s.id === id) + 1).filter(Boolean);
  else {
    const got = [p.day]; out = [];
    while (out.length < SHADES_EACH - 1) {
      let best = 0, bestD = -1;
      SHADES.forEach((s, k) => { if (out.includes(k + 1)) return; const d = Math.min(...got.map(c => far(c, s.day))); if (d > bestD) { bestD = d; best = k + 1; } });
      out.push(best); got.push(SHADES[best - 1].day);
    }
    out.sort((a, b) => a - b);
  }
  picked.set(base, out);
  return out;
}

/** The pencil that [n] is another colour of (a month's pass pencil, "Teabag in teal", event-pass.js), or [n]'s own pattern. */
export const colourRoot = n => { const b = pencilBase(n), p = extraPencil(b); return p && p.colourOf != null ? p.colourOf : b; };
/** A colour word as a name: "teal" is "Teal". */
export const colourName = p => p.colour[0].toUpperCase() + p.colour.slice(1);

/** A pencil's name on the Shop's dots: the plain pencil's, the shade's, a pass colour's word, or the pattern's for its own colour. */
export const shadeName = n => { const s = pencilShade(n), p = extraPencil(n); return s ? ((SHADES[s - 1] || {}).name || '') + (p && p.colour ? ' ' + p.name : '') : p && p.colour ? colourName(p) : p ? p.name : (SHADES[n] || {}).name || ''; };
