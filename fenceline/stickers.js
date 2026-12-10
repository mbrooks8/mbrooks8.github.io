// Stickers (Michael's pick from the cosmetics audit, 2026-12-02): one small sticker you stick on the corner of your
// win card and your friend card (friends see it on your card). Picked on the Shop's Wins tab, under Sticker (store
// only). Pure data and SVG: each sticker is a doodle from doodles.js on a round white-edged label, drawn in your
// pencil's colour. The first is no sticker and free. Only ever add at the end. A good's id is `sticker-id`.
import { D } from './doodles.js';
import { EV_STICKERS } from './event-packs.js';

export const STICKERS = [
  { id: 'none', name: 'No sticker', rarity: '' },
  { id: 'star', name: 'Star', rarity: 'common', art: 'star' },
  { id: 'heart', name: 'Heart', rarity: 'common', art: 'heart' },
  { id: 'leaf', name: 'Leaf', rarity: 'common', art: 'leaf' },
  { id: 'paw', name: 'Paw', rarity: 'uncommon', art: 'paw' },
  { id: 'cloud', name: 'Cloud', rarity: 'uncommon', art: 'cloud' },
  { id: 'strawberry', name: 'Strawberry', rarity: 'uncommon', art: 'strawberry' },
  { id: 'cat', name: 'Cat', rarity: 'rare', art: 'catFace' },
  { id: 'bunny', name: 'Bunny', rarity: 'rare', art: 'bunny' },
  { id: 'rocket', name: 'Rocket', rarity: 'rare', art: 'rocket' },
  { id: 'planet', name: 'Planet', rarity: 'rare', art: 'planet' },
  // From events only (events.js), never sold in the Shop: bought with an event's points, or one of its gifts.
  { id: 'ornament', name: 'Ornament', rarity: 'common', art: 'ornament', earned: 'event' },
  { id: 'candycane', name: 'Candy cane', rarity: 'common', art: 'candycane', earned: 'event' },
  { id: 'gift', name: 'Gift', rarity: 'common', art: 'gift', earned: 'event' },
  { id: 'holly', name: 'Holly', rarity: 'common', art: 'holly', earned: 'event' },
  { id: 'snowflake', name: 'Snowflake', rarity: 'common', art: 'snowflake', earned: 'event' },
  { id: 'mitten', name: 'Mitten', rarity: 'common', art: 'mitten', earned: 'event' },
  ...EV_STICKERS, // each event's own (event-packs.js)
];
/**
 * Stickers drawn twice or more for different events: each set shares one Shop tile, under the first one's name, with a
 * dot for each drawing (Michael, 2026-12-10). By name, since an event's sticker ids come from its pack; each is still
 * its own sticker, owned and worn by its own id (`colourOf`: the sticker whose tile it sits on).
 */
export const TWINS = [['Heart', 'Little heart'], ['Star', 'Little star'], ['Leaf', 'Little leaf'], ['Cloud', 'Little cloud'], ['Book', 'Little book'], ['Bow', 'Little bow'],
  ['Candle', 'Little candle'], ['Cherry', 'Little cherry'], ['Drop', 'Little drop'], ['Egg', 'Little egg'], ['Marshmallow', 'Little marshmallow'], ['Worm', 'Little worm'],
  ['Gift', 'Box'], ['Bell', 'Bike bell'], ['Feather', 'Owl feather'], ['Snowflake', 'Paper snowflake'], ['Ball', 'Beach ball'], ['Pine', 'Little tree', 'Snowy pine']];
for (const [first, ...rest] of TWINS) {
  const root = STICKERS.find(s => s.name === first);
  for (const name of rest) { const s = STICKERS.find(x => x.name === name); if (root && s) s.colourOf = root.id; }
}
export const stickerById = id => STICKERS.find(s => s.id === id) || null;
/** The sticker [id] if a player with these [owned] goods may use it, else none. */
export const stickerInUse = (owned, id) => STICKERS.find(s => s.id === id && (!s.rarity || owned.includes('sticker-' + id))) || STICKERS[0];

const tint = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
/**
 * The sticker as SVG markup, [size] px across, in pencil colour [color] (a #RRGGBB): a pale round label with a soft
 * shadow and the doodle on it. '' for no sticker or an unknown one.
 */
export function stickerSvg(id, color, size = 44, night = false) {
  const s = stickerById(id);
  if (!s || !s.art || !D[s.art]) return '';
  const label = night ? '#F1EADB' : '#FFFDF7', ink = night ? shade(color) : color;
  if (s.rarity === 'rare' || s.rarity === 'uncommon') { // cut to the doodle's own shape, with a white edge and a little shine
    const art = D[s.art](ink, tint(ink, 0.45)), white = D[s.art]('#FFFFFF', '#FFFFFF');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">` +
      `<g transform="translate(1.6 2.4) scale(1.2)" fill="rgba(60,45,30,.2)" stroke="rgba(60,45,30,.2)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${D[s.art]('rgba(60,45,30,.2)', 'rgba(60,45,30,.2)')}</g>` +
      `<g transform="translate(1.6 1.6) scale(1.2)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="#FFFFFF">${white}</g>` +
      `<g transform="translate(1.6 1.6) scale(1.2)" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${art}</g>` +
      (s.rarity === 'rare' ? '<path d="M7 9 Q9 6.5 12 6" stroke="#FFFFFF" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".85"/>' : '') + '</svg>';
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">` +
    `<circle cx="16.6" cy="17.2" r="13.6" fill="rgba(60,45,30,.18)"/><circle cx="16" cy="16" r="13.6" fill="${label}" stroke="${tint(ink, 0.55)}" stroke-width="1"/>` +
    `<g transform="translate(4.6 4.6) scale(.95)" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${D[s.art](ink, tint(ink, 0.28))}</g></svg>`;
}
/** A night pencil colour is pale: on the pale label it is drawn darker so it still reads. */
function shade(hex) { const n = parseInt(hex.slice(1), 16), f = v => Math.round(v * 0.55).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); }

/** The sticker as an element for a card's corner (class `sticker`, a little askew), or null for none. */
export function stickerNode(id, color, size = 44, night = false) {
  const svg = stickerSvg(id, color, size, night);
  if (!svg) return null;
  const n = document.createElement('span');
  n.className = 'sticker'; n.dataset.sticker = id; n.setAttribute('aria-hidden', 'true'); n.innerHTML = svg;
  return n;
}
