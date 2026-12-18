// Event packs, July to September 2027 and Autumn 2027 (docs/event-packs.md says what every field means).
// Pure data: each pack is one event with everything drawn for it. Only ever add packs at the end of a file, and
// never change a pack's ids or a pencil's number once it has shipped (players own them by id).
import { C, E, S, hill, star } from './event-glyph.js';

export const PACKS_2027C = [
  {
    key: 'stars', id: 'stargazing-2027', kind: 'month', name: 'Stargazing', from: '2027-07-01', to: '2027-07-31',
    look: { at: [14, 44, 36], day: { bg: '#2B3560', name: '#F2D98A', a: '#8FA6E8', b: '#3E4C82', d: '#F2C24B' }, night: { bg: '#161C38', name: '#F7E3A0', a: '#A9BCF2', b: '#33406E', d: '#F7D26A' } },
    scene: (c, k) => [[214, 40, 3], [176, 64, 2], [204, 12, 4], [236, 26, 2.4], [262, 10, 3], [306, 30, 3.4], [286, 52, 2], [160, 58, 2.4]].map(([x, y, r]) => star(x, y, r, c.d)).join('')
      + `<path d="M204 12 L236 26 L262 10 M236 26 L286 52" fill="none" stroke="${c.a}" stroke-opacity=".6" stroke-width="1"/>`
      + hill([104, 96, 100, 92], 'url(#evh-b)') + k.g('moon', 274, 12, 1.9, -12, c.d) + k.g('scope', 196, 46, 2.5, 0, c.a) + k.g('comet', 292, 52, 1.3, 0, c.d),
    glyphs: {
      scope: ['FM4 12.5 L16 5.5 L18.5 9.8 L6.5 16.8 Z', 'LM16 5.5 L19.6 3.4 M18.5 9.8 L21.6 8', 'LM11.4 14 L8 22 M11.4 14 L15 22 M11.4 14 L11.4 21'],
      moon: ['FM15.5 3.5 Q7 5 7 12.5 Q7 20 15.5 21 Q10.6 17.6 10.6 12.4 Q10.6 7 15.5 3.5 Z'],
      star: ['F' + S(12, 12.5, 8.5)],
      saturn: ['F' + C(12, 12, 5.6), 'LM3 15.4 Q12 19.4 21 9 M3 15.4 Q1.6 13.6 6.6 11.6 M21 9 Q22.4 10.8 17.4 13.2'],
      comet: ['F' + C(16.5, 15.5, 3.6), 'LM13.4 13 L3.5 5 M14.6 11.4 L8 4 M12.6 15 L4 10.4'],
      dots: ['LM4 16 L10 8 L16 13 L21 6', 'D' + C(4, 16, 1.5), 'D' + C(10, 8, 1.5), 'D' + C(16, 13, 1.5), 'D' + C(21, 6, 1.5)],
      spark: ['FM12 4 L13.6 10.4 L20 12 L13.6 13.6 L12 20 L10.4 13.6 L4 12 L10.4 10.4 Z'],
    },
    stickers: [['scope', 'Telescope', 'uncommon'], ['moon', 'Crescent moon', 'common'], ['saturn', 'Ringed planet', 'common', 10]],
    papers: [
      { id: 'nightsky', name: 'Night sky', rarity: 'epic', hue: 228, dark: { paper: '#1E2444', paperShade: '#262D52', card: '#2A3158', ruling: 'rgba(160,176,230,0.13)' }, tile: ['star', 'moon', 'dots', 'spark', 'saturn', 'star'], anim: 'drift' },
      { id: 'meteorshower', name: 'Meteor shower', rarity: 'legendary', hue: 250, dark: { paper: '#1A1A3A', paperShade: '#222248', card: '#26264E', ruling: 'rgba(180,170,240,0.13)' }, tile: ['spark', 'dots', 'spark', 'moon', 'spark', 'scope'],
        live: [{ g: 'comet', n: 70000, size: 15, vx: 120, vy: 90, cols: { day: ['#FFF2B8', '#F2D98A'], night: ['#FFF2B8', '#F2D98A'] } },
          { g: 'spark', n: 22000, size: 7, vx: 2, vy: -3, sway: 4, a: 0.7, cols: { day: ['#F7E3A0', '#C9B466'], night: ['#F7E3A0', '#C9B466'] } }] },
    ],
    pencils: [{ n: 316, name: 'Constellation', day: '#3D4A8C', night: '#B4C2F7', rarity: 'epic', accent: '#F7E3A0', accentDay: '#E0B93A', line: { base: 'thin', g: 'spark', every: 3, size: 1.25, side: 'on', grow: true } }],
    wins: [
      { slot: 'trace', id: 'stardust', name: 'Stardust', rarity: 'rare', sound: 'sparkler', g: 'spark', every: 1, size: 1.9, cols: ['#FFF2B8', '#F7D26A', '#FFFFFF', '#B4C2F7'], line: ['#3D4A8C', '#B4C2F7'] },
      { slot: 'fill', id: 'moons', name: 'Little moons', rarity: 'rare', sound: 'nightsky', g: 'moon', wash: 0.1, size: 0.38, each: 0.7 },
    ],
    tasks: [['solve', 22], ['o_STAR', 4], ['clean', 7], ['MEDIUM', 8], ['HARD', 4], ['t_TRIANGLE', 5], ['big', 2], ['dailies', 7], ['noHints', 12], ['o_RING', 3]],
  },
  {
    key: 'camp', id: 'camping-2027', kind: 'month', name: 'Camping', from: '2027-08-01', to: '2027-08-31',
    look: { at: [14, 46, 42], day: { bg: '#DCE8D0', name: '#2F6B4A', a: '#E0733A', b: '#4E8A5E', d: '#8A6A42' }, night: { bg: '#1C2A24', name: '#9CD6AE', a: '#F59A5E', b: '#6FA882', d: '#C9A77A' } },
    scene: (c, k) => hill([100, 96, 100, 94], 'url(#evh-b)') + k.g('pine', 286, 22, 3, 0, c.green) + k.g('pine', 262, 40, 2.1, 0, c.green) + k.g('pine', 146, 60, 1.4, 0, c.green)
      + k.g('tent', 180, 36, 2.8, 0, 'url(#evh-a)') + k.g('fire', 244, 66, 1.5, 0, c.a) + k.g('mallow', 226, 56, 1, -30, c.snow) + star(210, 16, 3, c.gold) + star(246, 24, 2.2, c.gold) + star(168, 22, 2.4, c.gold),
    glyphs: {
      tent: ['FM12 4 L21.5 20 L2.5 20 Z', 'FM12 10 L15.6 20 L8.4 20 Z', 'LM12 4 L10.6 2 M12 4 L13.4 2'],
      fire: ['FM12 3 Q17.5 9 16 14 Q15.4 17.6 12 17.6 Q8.6 17.6 8 14 Q7.4 11 10 9 Q10.2 11.4 11.6 11.6 Q10.6 7 12 3 Z', 'LM5 21.5 L19 18.5 M5 18.5 L19 21.5'],
      mallow: ['FM8 3.5 L16 3.5 Q17.4 3.5 17.4 5 L17.4 10 Q17.4 11.5 16 11.5 L8 11.5 Q6.6 11.5 6.6 10 L6.6 5 Q6.6 3.5 8 3.5 Z', 'LM12 11.5 L12 22'],
      lamp: ['FM8 8 L16 8 L17 18 L7 18 Z', 'LM7 18 L6.4 20.5 L17.6 20.5 L17 18 M9 8 L9.6 5.6 L14.4 5.6 L15 8', 'LM9.6 5.6 Q12 0.6 14.4 5.6', 'D' + C(12, 13.6, 1.8)],
      pine: ['FM12 2.5 L16.6 9 L14.4 9 L18.4 14.6 L15.6 14.6 L19.6 19.6 L4.4 19.6 L8.4 14.6 L5.6 14.6 L9.6 9 L7.4 9 Z', 'LM12 19.6 L12 22.6'],
      pack: ['FM7 8 Q7 5 12 5 Q17 5 17 8 L17.6 19 Q17.6 21 15.6 21 L8.4 21 Q6.4 21 6.4 19 Z', 'FM9 13 L15 13 L15 18 L9 18 Z', 'LM10 5.2 Q12 1.6 14 5.2'],
      compass: ['F' + C(12, 12.5, 8), 'FM12 6.5 L14 12.5 L12 18.5 L10 12.5 Z', 'D' + C(12, 12.5, 0.9), 'LM12 4.5 L12 2.4'],
      knot: ['F' + E(12, 12, 4.6, 3.2), 'LM3 12 L7.4 12 M16.6 12 L21 12 M9.6 10 L14.4 14 M14.4 10 L9.6 14'],
      spark: ['FM12 5 L13.3 10.7 L19 12 L13.3 13.3 L12 19 L10.7 13.3 L5 12 L10.7 10.7 Z'],
    },
    stickers: [['tent', 'Tent', 'uncommon'], ['mallow', 'Marshmallow', 'common'], ['compass', 'Compass', 'common', 10]],
    papers: [{ id: 'campsite', name: 'Campsite', rarity: 'epic', hue: 140, sat: 0.38, tile: ['tent', 'pine', 'fire', 'pine', 'lamp', 'pack'], anim: 'drift' }],
    pencils: [{ n: 317, name: 'Rope', day: '#9A7440', night: '#E3C492', rarity: 'epic', accent: '#F4E2BE', accentDay: '#D9BA84', line: { base: 'double', g: 'knot', every: 3.8, size: 1.3, side: 'on', grow: true } }],
    wins: [
      { slot: 'trace', id: 'mallows', name: 'Marshmallows', rarity: 'rare', sound: 'beads', g: 'mallow', every: 2, size: 2.4, cols: ['#FFFFFF', '#FBEFE0', '#F2D6B8'], line: ['#9A7440', '#E3C492'] },
      { slot: 'fill', id: 'tents', name: 'Tents', rarity: 'rare', sound: 'pine', g: 'tent', wash: 0.08, size: 0.4, each: 0.7 },
      { slot: 'show', id: 'embers', name: 'Campfire sparks', rarity: 'legendary', sound: 'fireflies', gs: ['spark'], cols: ['#F7B24B', '#F27A3A', '#FFE08A', '#F25A3A'], move: 'lanterns', count: 0.5, spread: 3400, size: 1.1, spin: 'turn', ms: 7500, still: 4600 },
    ],
    tasks: [['solve', 24], ['clean', 7], ['EASY', 6], ['MEDIUM', 8], ['HARD', 4], ['t_TRIANGLE', 6], ['t_CAIRO', 4], ['dailies', 7], ['noHints', 12], ['outline', 6]],
  },
  {
    key: 'school', id: 'pencilcase-2027', kind: 'month', name: 'Pencil case', from: '2027-09-01', to: '2027-09-30',
    look: { at: [14, 44, 36], day: { bg: '#FBF3C8', name: '#2C5E9E', a: '#E0503F', b: '#3F8FB8', d: '#F2B01E' }, night: { bg: '#2E2A14', name: '#9CC6F7', a: '#F58A7A', b: '#7FC0E0', d: '#F7CD5E' } },
    scene: (c, k) => [0, 1, 2, 3, 4].map(i => `<path d="M140 ${24 + i * 18} H322" fill="none" stroke="${c.b}" stroke-opacity=".35" stroke-width="1"/>`).join('')
      + k.g('pencil', 190, 26, 3, 30, 'url(#evh-d)') + k.g('ruler', 240, 54, 2.2, -8, c.snow) + k.g('apple', 150, 56, 1.8, 0, c.a)
      + k.g('plane', 262, 6, 1.7, -8, c.snow) + k.g('clip', 300, 40, 1.2, 20, c.b) + k.g('eraser', 206, 82, 1.1, -10, c.a),
    glyphs: {
      pencil: ['FM9.5 3 L14.5 3 L14.5 16 L12 21.5 L9.5 16 Z', 'LM9.5 6 L14.5 6 M9.5 16 L14.5 16', 'DM11.2 19.6 L12.8 19.6 L12 21.5 Z'],
      eraser: ['FM4 15 L10 7 L20 7 L14 15 Z', 'FM4 15 L14 15 L14 19 L4 19 Z', 'LM14 15 L20 7 L20 11 L14 19', 'LM7 11 L17 11'],
      ruler: ['FM2.5 9 L21.5 9 L21.5 16 L2.5 16 Z', 'LM5.5 9 L5.5 12 M8.5 9 L8.5 11 M11.5 9 L11.5 12 M14.5 9 L14.5 11 M17.5 9 L17.5 12'],
      sharp: ['FM4 8 L16 8 L20 14 L16 18 L4 18 Z', 'F' + C(8.5, 13, 2.4), 'LM13 10.4 L17 15.4'],
      clip: ['LM8 7 L8 17 Q8 20.5 12 20.5 Q16 20.5 16 17 L16 6.5 Q16 4 13.6 4 Q11.4 4 11.4 6.5 L11.4 16'],
      book: ['FM5 4 L19 4 L19 20.5 L5 20.5 Z', 'LM8 4 L8 20.5', 'LM10.6 8 L16.4 8 M10.6 11 L16.4 11', 'LM3.6 7 L6 7 M3.6 11 L6 11 M3.6 15 L6 15 M3.6 18.6 L6 18.6'],
      apple: ['FM12 8 Q7 5.6 5 10.4 Q4 16 8 20 Q10 21.4 12 20.2 Q14 21.4 16 20 Q20 16 19 10.4 Q17 5.6 12 8 Z', 'LM12 8 Q12 5 13.6 3.4', 'FM13.4 5 Q16.4 3 18 5 Q15.6 7 13.4 5 Z'],
      plane: ['FM2.5 11 L21.5 4 L15 20 L11.4 13.6 Z', 'LM11.4 13.6 L21.5 4', 'LM11.4 13.6 L10.6 18.4 L13 16.4'],
      shave: ['LM4 12 Q6 5.6 12 6 Q18 6.6 18 12 Q18 17 13 17 Q9 17 9 13 Q9 10.4 12 10.4 Q14.4 10.4 14.4 12.6'],
      gold: ['F' + S(12, 12.5, 8.5)],
    },
    stickers: [['apple', 'Apple', 'uncommon'], ['eraser', 'Eraser', 'common'], ['sharp', 'Sharpener', 'common', 10]],
    papers: [{ id: 'notepad', name: 'Yellow notepad', rarity: 'epic', hue: 52, sat: 0.75, tile: ['pencil', 'clip', 'ruler', 'eraser', 'book', 'sharp'], anim: 'drift' }],
    pencils: [
      { n: 318, name: 'Paperclip chain', day: '#5E7A96', night: '#B8CCE0', rarity: 'epic', accent: '#DCE8F2', accentDay: '#9FB6CC', line: { base: 'thin', g: 'clip', every: 2.6, size: 1.2, side: 'on', grow: true } },
      { n: 319, name: 'Paper plane', day: '#2E66B0', night: '#8EBCF7', rarity: 'legendary', accent: '#FFFFFF', accentDay: '#F2F6FB', line: { base: 'dash', g: 'plane', every: 5, size: 1.5, side: 'on', move: 'slide', period: 2000 } },
    ],
    wins: [
      { slot: 'trace', id: 'shavings', name: 'Pencil shavings', rarity: 'rare', sound: 'stitch', g: 'shave', every: 1, size: 2, cols: ['#F2B01E', '#F2D98A', '#E0823A'], line: ['#8A6A42', '#D9BA84'] },
      { slot: 'fill', id: 'goldstars', name: 'Gold stars', rarity: 'rare', sound: 'sunbeam', g: 'gold', wash: 0.06, size: 0.36, each: 0.75 },
    ],
    tasks: [['solve', 22], ['clean', 8], ['EASY', 6], ['MEDIUM', 8], ['HARD', 4], ['t_SQUARE', 8], ['#shapes', 3], ['dailies', 7], ['noHints', 12], ['o_DIAMOND', 3]],
  },
  {
    key: 'autumn27', id: 'autumn-2027', kind: 'season', name: 'Autumn', from: '2027-09-01', to: '2027-11-30',
    look: { at: [14, 48, 42], day: { bg: '#F7E4C4', name: '#A84A1E', a: '#D9662A', b: '#B8862A', d: '#8A3A2A' }, night: { bg: '#33221A', name: '#F7A873', a: '#F28A4E', b: '#E0B04E', d: '#E08A72' } },
    scene: (c, k) => hill([98, 104, 94, 100], 'url(#evh-b)') + k.g('tree', 250, 6, 3.6, 0, 'url(#evh-a)') + k.g('pumpkin', 186, 62, 1.9, 0, c.a) + k.g('pumpkin', 224, 74, 1.2, 0, c.a)
      + k.g('hog', 150, 76, 1.2, 0, c.d) + k.g('shroom', 300, 78, 1, 0, c.red)
      + [[168, 14, 1, 20, c.a], [206, 30, 0.8, -30, c.d], [232, 10, 0.9, 60, c.gold], [154, 44, 0.7, 100, c.gold], [318, 52, 0.8, -50, c.a]].map(([x, y, s, t, f]) => k.g('maple', x, y, s, t, f)).join(''),
    glyphs: {
      maple: ['FM12 2.5 L14 7 L18 5.6 L17 10 L21.5 11.4 L17.6 14 L19 18 L14 16.6 L12 18.4 L10 16.6 L5 18 L6.4 14 L2.5 11.4 L7 10 L6 5.6 L10 7 Z', 'LM12 18.4 L12 22.5'],
      oak: ['FM12 3 Q14.4 3.6 14 6 Q17 6 16.4 9 Q19 10 17.6 12.6 Q19.4 14.6 17 16.4 Q16.6 19.6 12 20 Q7.4 19.6 7 16.4 Q4.6 14.6 6.4 12.6 Q5 10 7.6 9 Q7 6 10 6 Q9.6 3.6 12 3 Z', 'LM12 22 L12 7'],
      acorn: ['FM6.5 11 Q12 13 17.5 11 Q17.5 17 12 21 Q6.5 17 6.5 11 Z', 'FM5.5 11 Q5.5 6 12 6 Q18.5 6 18.5 11 Q12 13 5.5 11 Z', 'LM12 6 L12 3.4'],
      shroom: ['FM3.5 12 Q4 4.5 12 4.5 Q20 4.5 20.5 12 Z', 'FM9.6 12 L14.4 12 L15.4 20.5 L8.6 20.5 Z', 'D' + C(8.6, 8.6, 1.1), 'D' + C(13.4, 7.4, 1.3), 'D' + C(16.4, 10, 0.9)],
      pumpkin: ['FM12 7 Q20.5 6.4 20.5 13.6 Q20.5 20.5 12 20.5 Q3.5 20.5 3.5 13.6 Q3.5 6.4 12 7 Z', 'LM12 7 Q9 13.6 12 20.5 M12 7 Q15 13.6 12 20.5 M8 7.6 Q5.6 13.6 8 19.6 M16 7.6 Q18.4 13.6 16 19.6', 'LM12 7 Q11.6 4.4 13.6 3.2'],
      hog: ['FM3 17 Q4 8 12 7.5 Q20 8 20.5 15.5 Q20.5 18.5 17.6 18.5 L6 18.5 Q3.6 18.5 3 17 Z', 'LM8 8.6 L7 5.4 M11 7.6 L10.6 4.4 M14 7.6 L14.6 4.4 M17 9 L18.6 6 M19.4 11.6 L21.6 9.6', 'D' + C(6.4, 14, 0.8), 'D' + C(3.2, 16.6, 0.8)],
      scarf: ['FM6 5 L18 5 L18 9.5 L6 9.5 Z', 'FM13 9.5 L17.5 9.5 L17.5 19 L13 19 Z', 'LM13 21 L13 19 M15.2 21 L15.2 19 M17.5 21 L17.5 19 M8.6 5 L8.6 9.5 M11.2 5 L11.2 9.5 M15.2 12 L15.2 16'],
      pie: ['FM2.5 13 Q12 4 21.5 13 Z', 'FM3.5 13 L20.5 13 L18.6 19 L5.4 19 Z', 'LM9 10.6 L10 8.6 M12 10 L12 7.6 M15 10.6 L14 8.6'],
      corn: ['FM12 3 Q16.5 8 15.6 16 Q14.6 20 12 20 Q9.4 20 8.4 16 Q7.5 8 12 3 Z', 'LM10 7 L14 7 M9 10.4 L15 10.4 M8.8 13.8 L15.2 13.8 M12 5 L12 19', 'FM8.4 16 Q4 15 4.6 20.5 Q8 21 12 20 Z', 'FM15.6 16 Q20 15 19.4 20.5 Q16 21 12 20 Z'],
      crow: ['FM2.5 13 Q6 5.5 11 11 Q12 9.8 13 11 Q18 5.5 21.5 13 Q17.5 9.6 13.6 13.6 Q12 16.6 10.4 13.6 Q6.5 9.6 2.5 13 Z', 'D' + C(12, 11.6, 1.5), 'DM11.2 12.4 L12 14.6 L12.8 12.4 Z'],
      berry: ['F' + C(9, 14, 3.2), 'F' + C(15, 14, 3.2), 'F' + C(12, 9.4, 3.2)],
      tree: ['F' + C(12, 9, 6.8), 'F' + C(7, 12, 4), 'F' + C(17, 12, 4), 'LM12 14 L12 23 M12 18 L9 15.4 M12 16.4 L14.6 14'],
    },
    stickers: [['hog', 'Hedgehog', 'rare'], ['pumpkin', 'Pumpkin', 'uncommon'], ['shroom', 'Toadstool', 'uncommon'], ['acorn', 'Acorn', 'common'], ['pie', 'Pie', 'common'], ['scarf', 'Scarf', 'common', 5], ['corn', 'Corn', 'common', 12]],
    papers: [
      { id: 'leaffall', name: 'Falling leaves', rarity: 'legendary', hue: 30, sat: 0.5, tile: ['maple', 'acorn', 'oak', 'maple', 'shroom', 'oak'],
        live: [{ g: 'maple', n: 24000, deep: true, size: 12, vx: 14, vy: 38, sway: 24, spin: 1.4, flip: 1.2, cols: { day: ['#F2A04E', '#B8501E'], night: ['#D9783A', '#FFC08A'] } },
          { g: 'oak', n: 42000, deep: true, size: 11, vx: -8, vy: 30, sway: 18, spin: 1, flip: 1.6, cols: { day: ['#E6C04E', '#A87A1E'], night: ['#C99A3A', '#F7DC8A'] } }] },
      { id: 'forestfloor', name: 'Forest floor', rarity: 'epic', hue: 24, sat: 0.5, tile: ['acorn', 'shroom', 'oak', 'berry', 'maple', 'acorn'], anim: 'fall' },
      { id: 'harvest', name: 'Harvest', rarity: 'rare', hue: 42, sat: 0.6, tile: ['pumpkin', 'corn', 'pie', 'pumpkin', 'corn', 'pie'] },
      { id: 'mistymorning', name: 'Misty morning', rarity: 'uncommon', hue: 216, sat: 0.18, tile: ['crow', 'tree', 'crow', 'oak', 'crow', 'tree'] },
    ],
    pencils: [
      { n: 320, name: 'Acorn row', day: '#8A5A2A', night: '#DDB07E', rarity: 'epic', accent: '#E8C89A', accentDay: '#C99A5E', line: { base: 'line', g: 'acorn', every: 3.2, size: 1.25, side: 'hang', grow: true } },
      { n: 321, name: 'Bramble', day: '#7A2E4A', night: '#E08AA8', rarity: 'epic', accent: '#C4507A', accentDay: '#A83A62', line: { base: 'zig', g: 'berry', every: 3, size: 1.05, side: 'on', grow: true } },
      { n: 322, name: 'Leaf pile', day: '#C4541E', night: '#F7A070', rarity: 'rare', accent: '#F7C04E', accentDay: '#E0982A', line: { base: 'dash', g: 'maple', every: 4, size: 1.3, side: 'alt' } },
      { n: 323, name: 'Mushroom ring', day: '#A8443A', night: '#F0988E', rarity: 'rare', accent: '#FFF2E6', accentDay: '#F7DCC8', gift: 20, line: { base: 'dots', g: 'shroom', every: 4.4, size: 1.3, side: 'top' } },
    ],
    wins: [
      { slot: 'trace', id: 'acorns', name: 'Acorn trail', rarity: 'rare', sound: 'mushroom', g: 'acorn', every: 1, size: 2.1, cols: ['#C99A5E', '#A8743A', '#E8C89A'], line: ['#8A5A2A', '#DDB07E'] },
      { slot: 'fill', id: 'leafpile', name: 'Leaf pile', rarity: 'epic', sound: 'meadow', g: 'maple', wash: 0.1, size: 0.42, each: 0.9 },
      { slot: 'show', id: 'leafswirl', name: 'Leaf swirl', rarity: 'epic', sound: 'leaves', gs: ['maple', 'oak'], cols: ['#F2A04E', '#D9662A', '#E6C04E', '#B8501E', '#8A3A2A'], move: 'dandelion', count: 0.3, spread: 3000, size: 1.9, spin: 'flip', ms: 7000, still: 3400 },
      { slot: 'show', id: 'crows', name: 'Crows', rarity: 'rare', sound: 'birds', gs: ['crow'], cols: ['#7A6A5C', '#94826E', '#A89684'], move: 'planes', count: 0.1, spread: 2600, size: 2.6, spin: 'still', ms: 6500, still: 3000 },
    ],
    pings: { id: 'hedgehogs', name: 'Hedgehogs', rarity: 'epic', own: 'acorn',
      body: ['FM3.6 14 Q3.6 5.6 12 5.6 Q20.4 5.6 20.4 14 Q20.4 20.4 12 20.4 Q3.6 20.4 3.6 14 Z', 'WM6.4 14.6 Q6.4 9.6 12 9.6 Q17.6 9.6 17.6 14.6 Q17.6 19.6 12 19.6 Q6.4 19.6 6.4 14.6 Z', 'LM6 7.4 L4.6 4.6 M9 5.8 L8.4 2.8 M12 5.6 L12 2.4 M15 5.8 L15.6 2.8 M18 7.4 L19.4 4.6'],
      face: { lx: 9.6, rx: 14.4, ey: 13, mx: 12, my: 15.8, k: 0.85 }, arms: [[5.6, 15.6], [18.4, 15.6]] },
    tasks: [['solve', 75], ['EASY', 20], ['MEDIUM', 22], ['HARD', 12], ['clean', 25], ['noHints', 38], ['dailies', 28], ['t_HEX', 10], ['t_TRIANGLE', 10], ['t_CAIRO', 12],
      ['#shapes', 4], ['outline', 12], ['o_DIAMOND', 6], ['o_PLUS', 6], ['o_HEART', 5], ['o_STAR', 5], ['o_RING', 5], ['big', 5], ['friends', 5], ['t_SQUARE', 15]],
  },
];
