// Event packs, October to December 2027 and Winter 2027 (docs/event-packs.md says what every field means).
// Pure data: each pack is one event with everything drawn for it. Only ever add packs at the end of a file, and
// never change a pack's ids or a pencil's number once it has shipped (players own them by id).
import { C, E, S, hill, flake, star } from './event-glyph.js';

export const PACKS_2027D = [
  {
    key: 'ghosts', id: 'ghosts-2027', kind: 'month', name: 'Friendly ghosts', from: '2027-10-01', to: '2027-10-31',
    look: { at: [14, 40, 28], day: { bg: '#3A2E52', name: '#F2A04E', a: '#F28A2E', b: '#5A4A7A', d: '#B79AE8' }, night: { bg: '#1E1830', name: '#F7B46A', a: '#F29A4E', b: '#463A62', d: '#C9B2F2' } },
    scene: (c, k) => `<circle cx="286" cy="26" r="15" fill="${c.gold}"/>` + hill([102, 96, 100, 92], 'url(#evh-b)')
      + k.g('ghost', 186, 24, 2.6, -6, c.snow) + k.g('ghost', 236, 44, 1.7, 8, c.snow) + k.g('ghost', 146, 52, 1.3, 4, c.snow)
      + k.g('jack', 268, 70, 1.5, 0, c.a) + k.g('bat', 216, 8, 1.2, -8, c.d) + k.g('bat', 256, 22, 0.8, 10, c.d) + k.g('sweet', 300, 84, 0.9, 20, c.a) + star(160, 20, 2.4, c.gold),
    glyphs: {
      ghost: ['FM5 20.5 L5 11 Q5 3.5 12 3.5 Q19 3.5 19 11 L19 20.5 L16.6 18.2 L14.4 20.5 L12 18.2 L9.6 20.5 L7.4 18.2 Z', 'D' + E(9.6, 10.4, 1, 1.5), 'D' + E(14.4, 10.4, 1, 1.5), 'LM10.6 14 Q12 15.4 13.4 14'],
      jack: ['FM12 7 Q20.5 6.4 20.5 13.6 Q20.5 20.5 12 20.5 Q3.5 20.5 3.5 13.6 Q3.5 6.4 12 7 Z', 'LM12 7 Q11.6 4.4 13.6 3.2', 'DM7.4 11 L10 11 L8.7 13.4 Z', 'DM14 11 L16.6 11 L15.3 13.4 Z', 'LM7.6 16 L9.6 17.6 L12 16 L14.4 17.6 L16.4 16'],
      bat: ['FM12 9 Q13.6 9 14 11 Q17 7.6 21.5 9.6 Q19 11 19.4 14 Q17 12.6 15.4 15 Q14 13.4 12 16 Q10 13.4 8.6 15 Q7 12.6 4.6 14 Q5 11 2.5 9.6 Q7 7.6 10 11 Q10.4 9 12 9 Z', 'LM10.8 9.4 L10.2 7.4 M13.2 9.4 L13.8 7.4'],
      sweet: ['F' + C(12, 12, 4.6), 'FM7.6 12 L3 8.4 L3 15.6 Z', 'FM16.4 12 L21 8.4 L21 15.6 Z', 'LM10 10 Q12 12 10 14'],
      web: ['LM3 4 L20 4 M3 4 L3 21 M3 4 L18 19', 'LM9 4 Q9 9.6 3 10 M15 4 Q14 15 3 16 M20 4 Q19 20 3 21'],
      hat: ['FM12 2.5 Q15.6 8 16.6 15 L7.4 15 Q9 9 12 2.5 Z', 'FM2.5 17 Q12 12.6 21.5 17 Q12 21.4 2.5 17 Z', 'LM8.4 12.6 L16 12.6'],
      candle: ['FM9 10 L15 10 L15 20.5 L9 20.5 Z', 'FM12 3 Q14.6 6.4 12 8.6 Q9.4 6.4 12 3 Z', 'LM12 8.6 L12 10', 'LM9 13 Q10 14.4 9 15.6'],
    },
    stickers: [['ghost', 'Little ghost', 'uncommon'], ['sweet', 'Wrapped sweet', 'common'], ['hat', 'Pointy hat', 'common', 10]],
    papers: [
      { id: 'hauntedhouse', name: 'Haunted house', rarity: 'epic', hue: 268, dark: { paper: '#2A2240', paperShade: '#332A4C', card: '#382F54', ruling: 'rgba(190,170,240,0.13)' }, tile: ['ghost', 'web', 'candle', 'bat', 'jack', 'ghost'], anim: 'rise' },
      { id: 'ghostparade', name: 'Ghost parade', rarity: 'legendary', hue: 284, dark: { paper: '#261C38', paperShade: '#2F2444', card: '#34284C', ruling: 'rgba(210,170,240,0.13)' }, tile: ['web', 'candle', 'hat', 'web', 'sweet', 'jack'],
        live: [{ g: 'ghost', n: 34000, size: 16, vx: 10, vy: -16, sway: 22, a: 0.75, cols: { day: ['#F4EEFF', '#B79AE8'], night: ['#F4EEFF', '#B79AE8'] } },
          { g: 'bat', n: 80000, size: 12, vx: -44, vy: -6, sway: 12, cols: { day: ['#6A558F', '#C9B2F2'], night: ['#6A558F', '#C9B2F2'] } }] },
    ],
    pencils: [{ n: 324, name: 'Cobweb', day: '#6E6680', night: '#D6CEE8', rarity: 'epic', accent: '#F4F0FA', accentDay: '#B8AED0', line: { base: 'thin', g: 'web', every: 3.6, size: 1.35, side: 'hang', grow: true } }],
    wins: [
      { slot: 'trace', id: 'sweets', name: 'Sweet trail', rarity: 'rare', sound: 'beads', g: 'sweet', every: 1, size: 2.2, cols: ['#F28A2E', '#B79AE8', '#7FC27A', '#F2607A'], line: ['#6E6680', '#D6CEE8'] },
      { slot: 'fill', id: 'bats', name: 'Bats', rarity: 'rare', sound: 'nightsky', g: 'bat', wash: 0.1, size: 0.42, each: 0.7 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 6], ['MEDIUM', 8], ['HARD', 4], ['o_RING', 4], ['t_CAIRO', 5], ['dailies', 8], ['noHints', 12], ['outline', 6]],
  },
  {
    key: 'sweater', id: 'sweater-2027', kind: 'month', name: 'Sweater weather', from: '2027-11-01', to: '2027-11-30',
    look: { at: [12, 28, 22], day: { bg: '#F2E2D6', name: '#8A3A4A', a: '#B8485A', b: '#5E7A96', d: '#D9A441' }, night: { bg: '#30222A', name: '#F29AAA', a: '#E07A8C', b: '#8FAAC6', d: '#F0C870' } },
    scene: (c, k) => `<path d="M140 100 H322" fill="none" stroke-width="2"/>` + k.g('jumper', 190, 28, 3, -4, 'url(#evh-a)') + k.g('yarn', 268, 60, 1.8, 0, c.b) + k.g('yarn', 298, 70, 1.3, 0, c.d)
      + k.g('mug', 148, 56, 1.8, 0, c.snow) + k.g('sock', 272, 10, 1.6, 14, 'url(#evh-b)') + `<path d="M270 96 Q250 104 226 96 Q210 90 196 100" fill="none" stroke="${c.b}"/>` + k.g('button', 236, 78, 0.8, 0, c.d),
    glyphs: {
      jumper: ['FM8 4 Q12 7 16 4 L22 8.6 L19.6 13 L17.4 11.6 L17.4 20.5 L6.6 20.5 L6.6 11.6 L4.4 13 L2 8.6 Z', 'LM6.6 17.6 L17.4 17.6', 'LM9 11 L10.6 13 L12 11 L13.4 13 L15 11'],
      mug: ['FM5 8 L16 8 L15.4 20 L5.6 20 Z', 'LM16 10.6 Q20.4 10.4 20 14 Q19.6 17 15.8 16.6', 'LM8.6 5.6 Q7.6 4 9 2.4 M12 5.6 Q11 4 12.4 2.4'],
      yarn: ['F' + C(12, 12, 8), 'LM5.6 8 Q12 10 18.4 8 M4.4 12.6 Q12 15 19.6 12.6 M8 5.4 Q10 12 8 18.6 M14 4.4 Q17 12 14 19.6', 'LM18 18 Q20 21.6 22.4 20'],
      sock: ['FM8 3 L15 3 L15 12 Q20.5 13.6 20.5 17.4 Q20.5 20.5 17 20.5 L11.6 20.5 Q8 20.5 8 17 Z', 'LM8 6.4 L15 6.4', 'LM11 15 Q12.6 17.4 11 19.6'],
      beanie: ['FM4.5 15 Q4.5 6 12 6 Q19.5 6 19.5 15 Z', 'FM3.5 15 L20.5 15 L20.5 19.6 L3.5 19.6 Z', 'F' + C(12, 4.6, 2.4), 'LM7 15 L7 19.6 M10.4 15 L10.4 19.6 M13.6 15 L13.6 19.6 M17 15 L17 19.6'],
      button: ['F' + C(12, 12, 7.5), 'D' + C(9.6, 9.8, 1), 'D' + C(14.4, 9.8, 1), 'D' + C(9.6, 14.2, 1), 'D' + C(14.4, 14.2, 1)],
      vee: ['LM5 7 L12 17 L19 7', 'LM5 12 L12 22 L19 12'],
      needles: ['LM4 20 L18 4 M20 20 L6 4', 'D' + C(18.6, 3.4, 1.4), 'D' + C(5.4, 3.4, 1.4)],
    },
    stickers: [['jumper', 'Sweater', 'uncommon'], ['mug', 'Warm mug', 'common'], ['beanie', 'Beanie', 'common', 10]],
    papers: [{ id: 'knitted', name: 'Knitted', rarity: 'epic', hue: 350, sat: 0.42, tile: ['vee', 'yarn', 'vee', 'button', 'needles', 'sock'], anim: 'drift' }],
    pencils: [
      { n: 325, name: 'Cable knit', day: '#A8485E', night: '#F29CB0', rarity: 'epic', accent: '#FBE0E6', accentDay: '#E8A8B6', line: { base: 'double', g: 'vee', every: 1.6, size: 0.9, side: 'on', grow: true } },
      { n: 326, name: 'Loose buttons', day: '#4E6E8E', night: '#A6C6E6', rarity: 'legendary', accent: '#F0C870', accentDay: '#D9A441', line: { base: 'thin', g: 'button', every: 3.4, size: 1.25, side: 'hang', move: 'swing', period: 1800 } },
    ],
    wins: [
      { slot: 'trace', id: 'buttons', name: 'Button row', rarity: 'rare', sound: 'stitch', g: 'button', every: 1, size: 2, cols: ['#B8485A', '#5E7A96', '#D9A441', '#FBE0E6'], line: ['#8A3A4A', '#F29CB0'] },
      { slot: 'fill', id: 'stitches', name: 'Stitches', rarity: 'rare', sound: 'yarn', g: 'vee', wash: 0.09, size: 0.36, each: 0.85 },
    ],
    tasks: [['solve', 22], ['clean', 8], ['EASY', 8], ['MEDIUM', 8], ['HARD', 3], ['friends', 3], ['t_HEX', 5], ['dailies', 7], ['noHints', 12], ['o_HEART', 3]],
  },
  {
    key: 'wrap27', id: 'giftwrap-2027', kind: 'month', name: 'Gift wrap', from: '2027-12-01', to: '2027-12-31',
    look: { at: [14, 42, 36], day: { bg: '#E2F0E6', name: '#B02A3A', a: '#C8323F', b: '#3F8A5E', d: '#E0B03A' }, night: { bg: '#1C2E26', name: '#FF8A96', a: '#F06A76', b: '#6FC292', d: '#F2CB66' } },
    scene: (c, k) => `<path d="M140 104 H322" fill="none" stroke-width="2"/>` + k.g('box', 188, 38, 2.7, 0, 'url(#evh-a)') + k.g('box', 244, 56, 2, 0, 'url(#evh-b)') + k.g('box', 150, 68, 1.5, 0, c.d)
      + k.g('roll', 286, 58, 1.9, -20, 'url(#evh-a)') + k.g('tag', 264, 14, 1.5, 16, c.snow) + k.g('bell', 304, 16, 1.2, -10, c.d) + star(232, 26, 3, c.d) + star(214, 20, 2.4, c.d),
    glyphs: {
      box: ['FM4 10 L20 10 L20 20.5 L4 20.5 Z', 'FM3 6.6 L21 6.6 L21 10 L3 10 Z', 'LM12 6.6 L12 20.5', 'LM12 6.6 Q7 6 7.6 3.4 Q9.6 1.6 12 6.6 Q14.4 1.6 16.4 3.4 Q17 6 12 6.6'],
      tag: ['FM3 12 L9 6 L21 6 L21 18 L9 18 Z', 'F' + C(8.4, 12, 1.5), 'LM12.6 10 L18 10 M12.6 13.6 L16.6 13.6'],
      bell: ['FM12 4.4 Q17.6 4.4 17.6 12 L19.6 17 L4.4 17 L6.4 12 Q6.4 4.4 12 4.4 Z', 'D' + C(12, 19.4, 1.5), 'LM12 4.4 L12 2.4'],
      roll: ['FM5 8 L19 8 L19 16 L5 16 Z', 'F' + E(5, 12, 1.8, 4), 'LM8.4 8 L11 16 M12.4 8 L15 16 M16.4 8 L19 16'],
      tree: ['FM12 2.5 L17.4 10 L14.6 10 L19.6 17.6 L4.4 17.6 L9.4 10 L6.6 10 Z', 'LM12 17.6 L12 21.6', 'D' + C(10.6, 13.6, 0.9), 'D' + C(14, 15, 0.9), 'D' + C(12, 9, 0.9)],
      bow: ['FM12 12 Q6 5.6 3.5 8.6 Q2.6 13.6 12 12 Z', 'FM12 12 Q18 5.6 20.5 8.6 Q21.4 13.6 12 12 Z', 'LM12 12 L8.6 20 M12 12 L15.4 20', 'D' + C(12, 12, 1.5)],
      curl: ['LM3 8 Q6 14 9 8 Q12 2 15 8 Q18 14 21 8', 'LM5 17 Q8 21 11 17'],
      scissors: ['F' + C(7, 17.4, 2.8), 'F' + C(17, 17.4, 2.8), 'LM8.6 15 L16.6 3.4 M15.4 15 L7.4 3.4'],
    },
    stickers: [['tag', 'Gift tag', 'uncommon'], ['bell', 'Bell', 'common'], ['tree', 'Little tree', 'common', 10]],
    papers: [{ id: 'wrappingpaper', name: 'Wrapping paper', rarity: 'epic', hue: 140, sat: 0.4, tile: ['box', 'bow', 'tree', 'bell', 'box', 'tag'], anim: 'fall' }],
    pencils: [{ n: 327, name: 'Curling ribbon', day: '#B5283C', night: '#FF8C9C', rarity: 'epic', accent: '#F2CB66', accentDay: '#E0B03A', line: { base: 'wave', g: 'bow', every: 4, size: 1.4, side: 'on', grow: true } }],
    wins: [
      { slot: 'trace', id: 'tags', name: 'Gift tags', rarity: 'rare', sound: 'ribbon', g: 'tag', every: 2, size: 2.3, cols: ['#FFFFFF', '#F7E3C0', '#F2CB66'], line: ['#B5283C', '#FF8C9C'] },
      { slot: 'fill', id: 'wrapped', name: 'Wrapped up', rarity: 'rare', sound: 'gingham', g: 'box', wash: 0.08, size: 0.4, each: 0.75 },
      { slot: 'show', id: 'presents', name: 'Present pile', rarity: 'legendary', sound: 'confetti', gs: ['box', 'bow', 'bell'], cols: ['#C8323F', '#3F8A5E', '#E0B03A', '#FFFFFF', '#5B8FD9'], count: 0.3, spread: 1400, size: 2.4, spin: 'turn', ms: 6000, still: 1900 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 8], ['MEDIUM', 8], ['HARD', 4], ['o_STAR', 4], ['friends', 3], ['dailies', 8], ['noHints', 12], ['outline', 6]],
  },
  {
    key: 'winter27', id: 'winter-2027', kind: 'season', name: 'Winter', from: '2027-12-01', to: '2028-02-29',
    look: { at: [14, 46, 42], day: { bg: '#DCE6F5', name: '#3A5E9E', a: '#5E86C6', b: '#8FB0DC', d: '#C8485A' }, night: { bg: '#18223A', name: '#A9C6F7', a: '#7FA6E6', b: '#4E6E9E', d: '#F28A96' } },
    scene: (c, k) => [[152, 16, 4], [178, 34, 3], [210, 12, 3.4], [246, 28, 3], [300, 14, 4], [318, 44, 3]].map(([x, y, r]) => flake(x, y, r, c.snow)).join('')
      + hill([92, 100, 90, 98], c.snow) + k.g('igloo', 232, 46, 2.6, 0, c.snow) + k.g('snowman', 178, 46, 2.2, 0, c.snow) + k.g('pine', 290, 34, 2.5, 0, c.green)
      + k.g('penguin', 142, 68, 1.3, 0, c.a) + k.g('sled', 262, 88, 1.1, -8, c.d),
    glyphs: {
      snowman: ['F' + C(12, 16, 5.5), 'F' + C(12, 7.6, 3.8), 'D' + C(10.6, 7, 0.6), 'D' + C(13.4, 7, 0.6), 'LM12 8.4 L14.6 9', 'D' + C(12, 14, 0.6), 'D' + C(12, 17, 0.6), 'LM6.8 14 L3.4 11 M17.2 14 L20.6 11'],
      igloo: ['FM2.5 20 Q2.5 6.5 12 6.5 Q21.5 6.5 21.5 20 Z', 'FM9 20 L9 16 Q12 12.6 15 16 L15 20 Z', 'LM4 12.6 L20 12.6 M8 7.6 L8 12.6 M16 7.6 L16 12.6 M12 12.6 L12 14.4 M5 12.6 L5 20 M19 12.6 L19 20'],
      skate: ['FM7 3.5 L12 3.5 L12 10 Q18.4 10.6 18.4 15.5 L7 15.5 Z', 'LM4 19.6 L20 19.6 Q21.6 19.6 21.6 18 M9 15.5 L9 19.6 M16 15.5 L16 19.6', 'LM7 7 L10 7 M7 10 L10 10'],
      sled: ['FM4 9 L18 9 L18 12 L4 12 Z', 'LM6 12 L6 17 M16 12 L16 17', 'LM2.5 17 L18 17 Q21.5 17 21.5 13.6'],
      pine: ['FM12 2.5 L16.6 9 L14.4 9 L18.4 14.6 L15.6 14.6 L19.6 19.6 L4.4 19.6 L8.4 14.6 L5.6 14.6 L9.6 9 L7.4 9 Z', 'LM12 19.6 L12 22.6', 'LM9 8.6 Q12 10.4 15 8.6 M7.4 14.4 Q12 16.4 16.6 14.4'],
      bobble: ['FM4.5 15 Q4.5 6 12 6 Q19.5 6 19.5 15 Z', 'FM3.5 15 L20.5 15 L20.5 19.6 L3.5 19.6 Z', 'F' + C(12, 4.6, 2.4), 'LM6 11 L9 8.6 L12 11 L15 8.6 L18 11'],
      fox: ['FM3 5 L8.6 8 Q12 6.6 15.4 8 L21 5 L19.6 12.6 Q17.6 19 12 20.5 Q6.4 19 4.4 12.6 Z', 'D' + C(9, 12, 0.9), 'D' + C(15, 12, 0.9), 'D' + C(12, 17.4, 1.2), 'LM7 15.4 Q12 13.6 17 15.4'],
      penguin: ['FM12 3 Q18.5 3 18.5 12 Q18.5 20.5 12 20.5 Q5.5 20.5 5.5 12 Q5.5 3 12 3 Z', 'F' + E(12, 14, 4, 5.4), 'D' + C(10, 8, 0.8), 'D' + C(14, 8, 0.8), 'DM10.8 10 L13.2 10 L12 11.8 Z', 'LM5.5 11 L3.4 15 M18.5 11 L20.6 15'],
      ball: ['F' + C(12, 12, 6.5), 'LM8.6 9.4 Q9.6 7.6 11.6 7.2'],
      flake: ['LM12 3 L12 21 M4.2 7.5 L19.8 16.5 M19.8 7.5 L4.2 16.5', 'LM10 5 L12 6.6 L14 5 M10 19 L12 17.4 L14 19'],
      fringe: ['FM4 4 L20 4 L20 10 L4 10 Z', 'LM6 10 L6 16 M9 10 L9 17 M12 10 L12 16 M15 10 L15 17 M18 10 L18 16'],
      fishy: ['FM3.5 12 Q9 5.5 16 12 Q9 18.5 3.5 12 Z', 'FM16 12 L21 8 L21 16 Z', 'D' + C(7.4, 11.2, 0.9)],
      cabin: ['FM4 11 L20 11 L20 20.5 L4 20.5 Z', 'FM2.5 11 L12 3.5 L21.5 11 Z', 'FM10 20.5 L10 15 L14 15 L14 20.5 Z', 'LM4 14 L10 14 M14 14 L20 14 M4 17.4 L10 17.4 M14 17.4 L20 17.4'],
      sparkle: ['F' + S(12, 12.5, 7)],
    },
    stickers: [['snowman', 'Snowman', 'rare'], ['igloo', 'Igloo', 'uncommon'], ['sled', 'Sled', 'uncommon'], ['skate', 'Ice skate', 'common'], ['bobble', 'Bobble hat', 'common'], ['fox', 'Arctic fox', 'common', 5], ['pine', 'Snowy pine', 'common', 12]],
    papers: [
      { id: 'starrysnow', name: 'Starry snow', rarity: 'legendary', hue: 222, dark: { paper: '#1C2644', paperShade: '#243052', card: '#283558', ruling: 'rgba(170,190,240,0.13)' }, tile: ['flake', 'sparkle', 'flake', 'pine', 'flake', 'cabin'],
        live: [{ g: 'flake', n: 9000, size: 9, vx: 8, vy: 40, sway: 18, spin: 0.8, cols: { day: ['#FFFFFF', '#DCE8FF'], night: ['#FFFFFF', '#DCE8FF'] } },
          { g: 'sparkle', n: 40000, size: 6, vx: 1, vy: -2, sway: 3, a: 0.7, cols: { day: ['#F7E3A0', '#C9B466'], night: ['#F7E3A0', '#C9B466'] } }] },
      { id: 'wintercabin', name: 'Winter cabin', rarity: 'epic', hue: 214, sat: 0.5, tile: ['cabin', 'pine', 'snowman', 'flake', 'pine', 'sled'], anim: 'fall' },
      { id: 'icerink', name: 'Ice rink', rarity: 'rare', hue: 196, sat: 0.5, tile: ['skate', 'flake', 'penguin', 'skate', 'flake', 'ball'] },
      { id: 'woolly', name: 'Woolly', rarity: 'uncommon', hue: 352, sat: 0.3, tile: ['bobble', 'fringe', 'bobble', 'fox', 'fringe', 'ball'] },
    ],
    pencils: [
      { n: 328, name: 'Pine garland', day: '#2E7A5A', night: '#8CDCB6', rarity: 'epic', accent: '#C8485A', accentDay: '#B03A4C', line: { base: 'line', g: 'pine', every: 3.2, size: 1.3, side: 'top', grow: true } },
      { n: 329, name: 'Snowballs', day: '#6E8EB8', night: '#C6DCF7', rarity: 'epic', accent: '#FFFFFF', accentDay: '#EEF4FB', line: { base: 'dots', g: 'ball', every: 2.4, size: 1.15, side: 'on', grow: true } },
      { n: 330, name: 'Sled tracks', day: '#7A5E4E', night: '#D6BCAC', rarity: 'rare', accent: '#C8485A', accentDay: '#B03A4C', line: { base: 'double', g: 'sled', every: 6, size: 1.5, side: 'top' } },
      { n: 331, name: 'Scarf fringe', day: '#B83A56', night: '#F78CA6', rarity: 'rare', accent: '#FBE0E6', accentDay: '#F2B6C4', gift: 20, line: { base: 'band', g: 'fringe', every: 3, size: 1.2, side: 'hang' } },
    ],
    wins: [
      { slot: 'trace', id: 'skates', name: 'Skate marks', rarity: 'rare', sound: 'glow', g: 'skate', every: 2, size: 2.3, cols: ['#FFFFFF', '#DCE8FF', '#F28A96'], line: ['#6E8EB8', '#C6DCF7'] },
      { slot: 'fill', id: 'snowmen', name: 'Snowmen', rarity: 'epic', sound: 'wash', g: 'snowman', wash: 0.1, size: 0.44, each: 0.8 },
      { slot: 'show', id: 'sledrun', name: 'Sled run', rarity: 'epic', sound: 'planes', gs: ['sled', 'penguin'], cols: ['#C8485A', '#5E86C6', '#E0B03A', '#FFFFFF'], move: 'planes', count: 0.12, spread: 2800, size: 2.6, spin: 'still', ms: 6800, still: 3200 },
      { slot: 'show', id: 'snowballs', name: 'Snowball fight', rarity: 'rare', sound: 'snow', gs: ['ball'], cols: ['#FFFFFF', '#EEF4FB', '#DCE8FF'], count: 0.3, spread: 1200, size: 1.8, spin: 'turn', ms: 5400, still: 1600 },
    ],
    pings: { id: 'penguins', name: 'Penguins', rarity: 'epic', own: 'fishy',
      body: ['FM12 3.6 Q19.4 3.6 19.4 12.6 Q19.4 20.6 12 20.6 Q4.6 20.6 4.6 12.6 Q4.6 3.6 12 3.6 Z', 'WM12 7.6 Q16.8 7.6 16.8 13.6 Q16.8 19.6 12 19.6 Q7.2 19.6 7.2 13.6 Q7.2 7.6 12 7.6 Z'],
      face: { lx: 9.6, rx: 14.4, ey: 11, mx: 12, my: 14, k: 0.88 }, arms: [[5, 14], [19, 14]] },
    tasks: [['solve', 75], ['EASY', 22], ['MEDIUM', 22], ['HARD', 12], ['clean', 25], ['noHints', 38], ['dailies', 30], ['t_HEX', 10], ['t_TRIANGLE', 10], ['t_CAIRO', 10],
      ['#shapes', 4], ['outline', 12], ['o_STAR', 6], ['o_ROUND', 6], ['o_RING', 5], ['o_HEART', 5], ['o_DIAMOND', 5], ['big', 5], ['friends', 6], ['t_SQUARE', 15]],
  },
];
