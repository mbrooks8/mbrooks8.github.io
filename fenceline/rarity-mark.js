// The rarity mark (Michael, 2026-12-08: "some kind of indicator that shows the rarity"): a small pencil doodle with no
// word. On a shelf it sits in the middle of a dashed line across the shelf where that rarity begins (Michael, 2026-12-26:
// "a horizonal separation bar with the symbol on it so you can see where it changed"), on a pass row in the tile's corner. Common to epic are a little pile of 1 to 4 gems in their own colour
// (grey, green, blue, violet), so the count reads without colour too; legendary is one gold star with two sparkle ticks.
// Free things (no rarity) have none. Used by the Shop, an event's Things and the pass rows.
// The colours are CSS (style.css .rmark), one set by day and one by night.
import { RARITIES } from './config.js';

const NS = 'http://www.w3.org/2000/svg';
const TIER_WORDS = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
/** A gem's width, and where each gem of a little pile sits (1 to 4 gems), in the mark's own units: two side by side,
 *  then a pile (one on two), then two on two. Small enough to sit beside a tile's picture, never on it. */
const GEM = 6;
const PILES = [[[0, 0]], [[0, 0], [7, 0]], [[3.5, 0], [0, 8], [7, 8]], [[0, 0], [7, 0], [0, 8], [7, 8]]];

/** A tiny wobble so each gem looks drawn by hand, the same every time for one tile. */
const wob = (seed, k) => (((Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1 - 0.5) * 0.7;

/** One gem at [x], [y]: a cut stone (flat top, point at the bottom) with its table line. */
function gem(x, y, seed) {
  const w = (k, v) => (v + wob(seed, k)).toFixed(2);
  const d = `M${w(1, x + 1.2)} ${w(2, y + 0.4)} L${w(3, x + GEM - 1.2)} ${w(4, y + 0.4)} L${w(5, x + GEM)} ${w(6, y + 2.8)} L${w(7, x + GEM / 2)} ${w(8, y + 7.6)} L${w(9, x)} ${w(10, y + 2.8)} Z M${w(11, x + 0.3)} ${w(12, y + 2.8)} H${w(13, x + GEM - 0.3)}`;
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', d);
  return p;
}

/** The legendary star with two sparkle ticks beside it. */
function star() {
  const g = document.createElementNS(NS, 'g');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', 'M6 .8 L7.5 4 L11 4.3 L8.4 6.6 L9.2 10 L6 8.2 L2.8 10 L3.6 6.6 L1 4.3 L4.5 4 Z');
  const t = document.createElementNS(NS, 'path');
  t.setAttribute('class', 'spark');
  t.setAttribute('d', 'M13 1.2 V3.6 M11.8 2.4 H14.2 M13.4 7.6 V9.2 M12.6 8.4 H14.2');
  g.append(p, t);
  return g;
}

/** The rarity of good [g] (cosmetics.js), or '' for a free thing or no good. */
export const rarityOf = g => (g && RARITIES.includes(g.rarity) ? g.rarity : '');

const made = new Map(); // rarity and seed -> the mark, copied for each tile

/** The mark for good [g], or null when it has no rarity. [seed]: the tile's, so its gems keep their wobble. */
export function rarityMark(g, seed = 1) {
  const r = rarityOf(g);
  if (!r) return null;
  // Made once for each rarity and seed, then copied: a Shop shelf holds a few hundred of these (speed, 2026-12-08).
  const key = r + ' ' + seed;
  let m = made.get(key);
  if (!m) { m = makeMark(r, seed); made.set(key, m); }
  return m.cloneNode(true);
}

function makeMark(r, seed) {
  const n = RARITIES.indexOf(r) + 1;
  const svg = document.createElementNS(NS, 'svg');
  const [w, h] = r === 'legendary' ? [15, 10.4] : [n > 1 ? 13.4 : 6.4, n > 2 ? 16.4 : 8.4];
  svg.setAttribute('viewBox', `-0.2 -0.2 ${w} ${h}`);
  svg.setAttribute('width', (w * 1.3).toFixed(1)); svg.setAttribute('height', (h * 1.3).toFixed(1));
  svg.setAttribute('aria-hidden', 'true');
  if (r === 'legendary') svg.append(star());
  else PILES[n - 1].forEach(([x, y], k) => svg.append(gem(x, y, seed * 7 + k)));
  const m = document.createElement('span');
  m.className = 'rmark r-' + r;
  m.setAttribute('role', 'img'); m.setAttribute('aria-label', TIER_WORDS[r]); // said aloud by a screen reader, never shown
  m.append(svg);
  return m;
}

/** Puts [g]'s mark (if it has one) into tile [node] and returns the node. */
export function withRarity(node, g, seed = 1) {
  const m = rarityMark(g, seed);
  if (m) { node.append(m); node.classList.add('hasrmark'); }
  return node;
}

/** Where [g]'s rarity comes on a shelf: 0 for none, then common 1 to legendary 5. */
export const tierRank = g => RARITIES.indexOf(rarityOf(g)) + 1;

/** The dashed line across a shelf above good [g], with its rarity's mark in the middle, when [g] begins another rarity
 *  than [before] (the good above it, or null); else null. */
export function tierLine(g, before = null, seed = 1) {
  const r = rarityOf(g);
  if (!r || r === rarityOf(before)) return null;
  const line = document.createElement('div');
  line.className = 'tierline';
  line.append(rarityMark(g, seed + 1));
  return line;
}
