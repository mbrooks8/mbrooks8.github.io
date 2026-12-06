// December 2026's pass cosmetics (Michael, 2026-12-06: "put some pass cosmetics in for December"; docs/event-packs.md,
// The pass row). Gift wrap 2026 was made before the packs, from things the game already had, so it has no pack to
// make pass things from. This is a pack of pass things only: no event, no scene, no shelf. Every thing here is marked
// 'pass' where a gift's tasks would be; event-packs.js builds them like any pack's things and hands the row to
// event-list.js (EV_ROWS). Never change an id or a pencil's number once it has shipped (players own them by id).
import { C } from './event-glyph.js';

export const PASS_2026 = [
  {
    key: 'wrap26', kind: 'pass', for: 'giftwrap-2026', name: 'Gift wrap',
    glyphs: {
      stocking: ['FM8 6 L15 6 L15 13 Q19.6 14 19.6 17.6 Q19.6 20.6 16 20.6 L10.6 20.6 Q8 20.6 8 17.6 Z', 'FM7 2.6 L16 2.6 L16 6 L7 6 Z', 'LM15 13 Q12.6 13.4 12 16'],
      ginger: ['FM9.4 9.6 L4.4 8.8 L4.4 12 L9 12.8 L7.2 20 L10.4 20.6 L12 16.4 L13.6 20.6 L16.8 20 L15 12.8 L19.6 12 L19.6 8.8 L14.6 9.6 Z', 'F' + C(12, 6.2, 3.4), 'D' + C(10.8, 5.6, 0.6), 'D' + C(13.2, 5.6, 0.6), 'D' + C(12, 11.6, 0.7), 'D' + C(12, 14, 0.7)],
      wreath: ['F' + C(12, 12, 8.4), 'L' + C(12, 12, 4.2), 'DM12 18.4 L8.4 22 L12 20.6 L15.6 22 Z', 'D' + C(7.4, 8.4, 0.9), 'D' + C(16.8, 9.4, 0.9), 'D' + C(12, 5.6, 0.9), 'D' + C(6.4, 13.8, 0.9), 'D' + C(17.6, 14.6, 0.9)],
      cracker: ['FM8 8 L16 8 L16 16 L8 16 Z', 'FM8 10 L2.6 6.4 L2.6 17.6 L8 14 Z', 'FM16 10 L21.4 6.4 L21.4 17.6 L16 14 Z', 'LM10.6 8 L10.6 16 M13.4 8 L13.4 16'],
      bulb: ['FM12 8.4 Q16.6 12 15.2 17 Q14.2 20.6 12 20.6 Q9.8 20.6 8.8 17 Q7.4 12 12 8.4 Z', 'FM10.2 5 L13.8 5 L13.8 8.6 L10.2 8.6 Z', 'LM12 5 L12 2.4', 'LM10.4 13 Q10.6 11.4 11.8 10.8'],
      knot: ['LM12 12 Q5 4.4 3.4 9 Q3 14 12 12 Q21 14 20.6 9 Q19 4.4 12 12', 'LM12 12 L8 20.4 M12 12 L16 20.4', 'D' + C(12, 12, 1.3)],
      mistle: ['FM12 6 Q5 7.4 4 15.6 Q10.4 14 12 6 Z', 'FM12 6 Q19 7.4 20 15.6 Q13.6 14 12 6 Z', 'LM12 6 L12 2.4', 'D' + C(10.8, 16.4, 1.4), 'D' + C(13.6, 17.6, 1.4)],
    },
    stickers: [['stocking', 'Stocking', 'common', 'pass'], ['ginger', 'Gingerbread man', 'common', 'pass'], ['wreath', 'Wreath', 'common', 'pass'], ['cracker', 'Cracker', 'uncommon', 'pass']],
    papers: [
      { id: 'wishlist', name: 'Wish list', rarity: 'uncommon', hue: 352, sat: 0.3, tile: ['stocking', 'bulb', 'cracker', 'knot', 'stocking', 'bulb'], gift: 'pass' },
      { id: 'gingerbreadtin', name: 'Gingerbread tin', rarity: 'rare', hue: 28, sat: 0.45, tile: ['ginger', 'knot', 'ginger', 'cracker', 'ginger', 'wreath'], gift: 'pass' },
      { id: 'mistletoe', name: 'Mistletoe', rarity: 'rare', hue: 152, sat: 0.34, tile: ['mistle', 'wreath', 'mistle', 'bulb', 'mistle', 'knot'], gift: 'pass' },
    ],
    pencils: [
      { n: 388, name: 'Parcel string', day: '#9C6E3A', night: '#E4C08E', rarity: 'rare', accent: '#F6E6C8', accentDay: '#D8B684', gift: 'pass', line: { base: 'dash', g: 'knot', every: 5, size: 1.25, side: 'on' } },
      { n: 389, name: 'Gingerbread men', day: '#8C5630', night: '#E2AE82', rarity: 'rare', accent: '#FFF4E4', accentDay: '#F2DCC0', gift: 'pass', line: { base: 'line', g: 'ginger', every: 4.2, size: 1.3, side: 'top' } },
      { n: 390, name: 'Mistletoe sprig', day: '#3C7C56', night: '#9ED8B4', rarity: 'epic', accent: '#FFFFFF', accentDay: '#DCEEDD', gift: 'pass', line: { base: 'thin', g: 'mistle', every: 3.4, size: 1.25, side: 'hang', grow: true } },
    ],
    wins: [
      { slot: 'trace', id: 'gingermen', name: 'Gingerbread trail', rarity: 'rare', sound: 'beads', g: 'ginger', every: 2, size: 2.3, cols: ['#C98A52', '#A86A36', '#E8C49A'], line: ['#8C5630', '#E2AE82'], gift: 'pass' },
      { slot: 'fill', id: 'stockings', name: 'Stockings', rarity: 'rare', sound: 'gingham', g: 'stocking', wash: 0.08, size: 0.4, each: 0.75, gift: 'pass' },
    ],
  },
];
