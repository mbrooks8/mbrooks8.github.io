// Event packs, April to June 2027 and Summer 2027 (docs/event-packs.md says what every field means).
// Pure data: each pack is one event with everything drawn for it. Only ever add packs at the end of a file, and
// never change a pack's ids or a pencil's number once it has shipped (players own them by id).
import { C, E, S, hill, cloud, sun } from './event-glyph.js';

export const PACKS_2027B = [
  {
    key: 'garden', id: 'garden-2027', kind: 'month', name: 'Little gardeners', from: '2027-04-01', to: '2027-04-30',
    look: { at: [14, 40, 27], day: { bg: '#E6F0D2', name: '#3F7A2E', a: '#E0823A', b: '#6FA04E', d: '#8A5A3C' }, night: { bg: '#20301E', name: '#A9DC8C', a: '#F2A566', b: '#8FC27A', d: '#C79A78' } },
    scene: (c, k) => hill([98, 96, 100, 94], 'url(#evh-d)')
      + [[150, 70], [176, 72], [202, 71], [228, 73]].map(([x, y], i) => k.g(i % 2 ? 'radish' : 'carrot', x, y, 1.3, i * 6 - 8, i % 2 ? c.red : c.a)).join('')
      + k.g('can', 244, 22, 2.5, -14, 'url(#evh-b)') + k.g('pot', 126, 54, 1.6, 0, c.a) + k.g('trowel', 292, 62, 1.6, 24, c.snow)
      + `<path d="M246 52 l-6 12 M252 54 l-3 13 M258 55 l1 12" fill="none" stroke="${c.blue}"/>` + sun(300, 20, 9, c.gold),
    glyphs: {
      can: ['FM6 9 L16 9 L16 19.5 L6 19.5 Z', 'LM16 12 L21.5 7.5 M20 6.4 L22.6 9', 'LM6 11 Q1.6 11.5 2.2 15 Q2.8 17.6 6 17', 'LM8 9 Q11 5.4 14 9'],
      carrot: ['FM7.5 9 Q12 6.6 16.5 9 Q15 16 12 21.5 Q9 16 7.5 9 Z', 'LM12 8 L12 3 M10.4 8.2 L8 4.2 M13.6 8.2 L16 4.2', 'LM9.6 12 L12 12.6 M10.6 15.4 L13 16'],
      radish: ['F' + C(12, 13.5, 5), 'LM12 18.5 L12 22', 'LM12 8.5 L12 3.5 M11 8.6 Q7.4 7.4 7 4 M13 8.6 Q16.6 7.4 17 4'],
      trowel: ['FM12 2.5 Q17 8 12 13.5 Q7 8 12 2.5 Z', 'LM12 13.5 L12 16.5', 'FM10.4 16.5 L13.6 16.5 L13.6 21.5 L10.4 21.5 Z'],
      pot: ['FM5.5 12 L18.5 12 L17 21 L7 21 Z', 'LM4.5 12 L19.5 12', 'LM12 12 L12 7', 'FM12 8.5 Q8 8.4 7.4 4.6 Q11.2 4.6 12 8.5 Z', 'FM12 7.5 Q12.6 3.6 16.6 3.2 Q16.6 7 12 7.5 Z'],
      seeds: ['FM6 4 L18 4 L18 20.5 L6 20.5 Z', 'LM6 7.5 L18 7.5', 'F' + C(12, 13.6, 2.6), 'LM12 16.2 L12 18.6'],
      worm: ['LM3.5 15 Q6 9.5 9 14 Q12 18.5 15 14 Q17.4 10.6 20 12.4', 'D' + C(20.2, 12.2, 1)],
      twig: ['LM3 13 L21 11', 'FM9 12.2 Q10 7.4 14.4 7 Q13.6 11.4 9 12.2 Z', 'FM14.5 11.8 Q16.6 15.6 20.4 15.4 Q18.6 11.8 14.5 11.8 Z'],
      leaf: ['FM12 21 Q4 14 12 3 Q20 14 12 21 Z', 'LM12 20 L12 8'],
    },
    stickers: [['carrot', 'Carrot', 'uncommon'], ['can', 'Watering can', 'common'], ['radish', 'Radish', 'common', 10]],
    papers: [
      { id: 'allotment', name: 'Allotment', rarity: 'epic', hue: 104, sat: 0.45, tile: ['pot', 'carrot', 'can', 'seeds', 'radish', 'trowel'], anim: 'rise' },
      { id: 'growinggarden', name: 'Growing garden', rarity: 'legendary', hue: 84, sat: 0.36, tile: ['pot', 'leaf', 'worm', 'leaf', 'seeds', 'pot'],
        live: [{ g: 'leaf', n: 30000, deep: true, size: 10, vx: 12, vy: 22, sway: 20, spin: 1.2, flip: 1.3, cols: { day: ['#BFE0A0', '#5E9A46'], night: ['#6FA35A', '#C6ECAE'] } },
          { g: 'worm', n: 110000, size: 15, vx: 9, vy: 0, inch: 0.8, cols: { day: ['#F2B7A8', '#B56A5A'], night: ['#C98A7C', '#F2C6BA'] } }] },
    ],
    pencils: [{ n: 308, name: 'Twig', day: '#6E4B2E', night: '#CFA982', rarity: 'epic', accent: '#B9E08C', accentDay: '#7FB84E', line: { base: 'line', g: 'twig', every: 3.6, size: 1.5, side: 'alt', grow: true } }],
    wins: [
      { slot: 'trace', id: 'carrots', name: 'Carrot row', rarity: 'rare', sound: 'vine', g: 'carrot', every: 1, size: 2.3, cols: ['#F2994A', '#E0823A', '#F2B46A'], line: ['#6FA04E', '#A9DC8C'] },
      { slot: 'fill', id: 'seedlings', name: 'Seedlings', rarity: 'rare', sound: 'meadow', g: 'pot', wash: 0.08, size: 0.4, each: 0.7 },
    ],
    tasks: [['solve', 22], ['clean', 7], ['EASY', 6], ['MEDIUM', 8], ['HARD', 3], ['t_HEX', 4], ['o_PLUS', 3], ['dailies', 7], ['noHints', 12], ['outline', 5]],
  },
  {
    key: 'picnic', id: 'picnic-2027', kind: 'month', name: 'Picnic', from: '2027-05-01', to: '2027-05-31',
    look: { at: [16, 54, 46], day: { bg: '#FBEBD8', name: '#C23B34', a: '#D9483F', b: '#7FA650', d: '#F2B63A' }, night: { bg: '#35241E', name: '#FF9C8C', a: '#F2857A', b: '#A6CC7A', d: '#F2CB66' } },
    scene: (c, k) => hill([104, 98, 102, 96], 'url(#evh-b)')
      + `<path d="M150 104 L196 84 L318 84 L318 104 Z" fill="url(#evh-a)"/>`
      + k.g('basket', 206, 26, 2.9, -4, c.gold) + k.g('melon', 272, 60, 1.6, 10, c.red) + k.g('lemonade', 166, 48, 1.7, 0, c.snow)
      + k.g('ant', 286, 88, 0.6, 0, c.snow) + k.g('ant', 300, 90, 0.6, 0, c.snow) + k.g('cherry', 250, 22, 1.1, 0, c.red) + cloud(300, 34, 36, c.snow),
    glyphs: {
      basket: ['FM4 11 L20 11 L18 20 L6 20 Z', 'LM6 11 Q12 0.5 18 11', 'LM5 14 L19 14 M5.6 17 L18.4 17 M9 11 L9.8 20 M15 11 L14.2 20'],
      sandwich: ['FM3 17 L12 5 L21 17 Z', 'LM5.4 14 L18.6 14', 'LM7 11.6 Q9 13.4 11 11.6 Q13 13.4 15 11.6 Q16 12.6 17 11.6'],
      cherry: ['F' + C(8, 16.5, 3.6), 'F' + C(16, 17, 3.6), 'LM8 13 Q9 6 14 4 Q15 10 16 13.4', 'FM14 4 Q18 2.6 20 5.6 Q16.6 7 14 4 Z'],
      lemonade: ['FM7 7 L17 7 L15.8 21 L8.2 21 Z', 'LM7.6 12 L16.4 12', 'LM13 12 L16.5 2.5', 'F' + C(7.4, 7, 2.6)],
      ant: ['D' + C(6.5, 13, 2.6), 'D' + C(12, 13, 2), 'D' + C(17.4, 12.4, 2.5), 'LM10 14.6 L8.6 19 M12 15 L12 19.4 M14 14.6 L15.6 19 M18.6 10.4 L20.6 7.4 M17 10.2 L17.4 7'],
      melon: ['FM3 9 Q12 26 21 9 Z', 'LM5.2 9.8 Q12 22 18.8 9.8', 'D' + C(9.6, 13, 0.8), 'D' + C(12.4, 15.6, 0.8), 'D' + C(14.6, 12.6, 0.8)],
      check: ['FM5 5 L19 5 L19 19 L5 19 Z', 'LM12 5 L12 19 M5 12 L19 12', 'DM5 5 L12 5 L12 12 L5 12 Z', 'DM12 12 L19 12 L19 19 L12 19 Z'],
      crumb: ['D' + C(12, 12, 2)],
    },
    stickers: [['basket', 'Picnic basket', 'uncommon'], ['sandwich', 'Sandwich', 'common'], ['melon', 'Watermelon', 'common', 10]],
    // Picnic blanket is the legendary since Ant trail went to epic (Michael, 2026-12-08): ants march across it.
    papers: [{ id: 'picnicblanket', name: 'Picnic blanket', rarity: 'legendary', hue: 4, sat: 0.6, tile: ['check', 'cherry', 'sandwich', 'check', 'lemonade', 'melon'],
      live: [{ g: 'ant', n: 60000, size: 7, vx: 14, vy: 0, flock: 4, file: true, a: 0.8, cols: { day: ['#5A4A42', '#2E2420'], night: ['#D8C8BC', '#3A2E28'] } }] }],
    pencils: [
      { n: 309, name: 'Tablecloth', day: '#C8453C', night: '#F59A90', rarity: 'epic', accent: '#FFF6EE', accentDay: '#FBE3D8', line: { base: 'band', g: 'check', every: 2.2, size: 0.9, side: 'on', grow: true } },
      { n: 310, name: 'Ant trail', day: '#5A4A42', night: '#D8C8BC', rarity: 'epic', accent: '#3A2E28', accentDay: '#2E2420', line: { base: 'dots', g: 'ant', every: 3, size: 1.2, side: 'on' } },
    ],
    wins: [
      { slot: 'show', id: 'cherries', name: 'Cherry toss', rarity: 'rare', sound: 'confetti', gs: ['cherry', 'sandwich'], cols: ['#D9483F', '#F2857A', '#F2B63A', '#FFF6EE'], count: 0.2, spread: 900, size: 2.2, spin: 'turn', ms: 5200, still: 1500 },
      { slot: 'fill', id: 'blanket', name: 'Blanket squares', rarity: 'rare', sound: 'gingham', g: 'check', wash: 0.07, size: 0.36, each: 0.6 },
    ],
    tasks: [['solve', 22], ['clean', 7], ['EASY', 8], ['MEDIUM', 8], ['HARD', 3], ['friends', 3], ['t_SQUARE', 6], ['dailies', 7], ['noHints', 12], ['o_ROUND', 4]],
  },
  {
    key: 'bees', id: 'bees-2027', kind: 'month', name: 'Bees', from: '2027-06-01', to: '2027-06-30',
    look: { at: [18, 62, 52], day: { bg: '#FBEFC4', name: '#9A6A0E', a: '#F2B01E', b: '#7FA650', d: '#5A4226' }, night: { bg: '#33290F', name: '#F7D26A', a: '#F2C24B', b: '#A6CC7A', d: '#C9A77A' } },
    scene: (c, k) => [[196, 14], [214, 24.4], [196, 34.8], [232, 14], [232, 34.8], [250, 24.4]].map(([x, y], i) => `<path d="M${x} ${y} l9 -5.2 l9 5.2 v10.4 l-9 5.2 l-9 -5.2 Z" fill="${i % 2 ? 'url(#evh-a)' : c.snow}"/>`).join('')
      + k.g('hive', 264, 44, 2.4, 0, 'url(#evh-a)') + k.g('bee', 150, 16, 1.5, -12, c.a) + k.g('bee', 176, 60, 1.1, 10, c.a) + k.g('bee', 296, 14, 1.2, 14, c.a)
      + k.g('daisy', 150, 70, 1.6, 0, c.snow) + k.g('daisy', 196, 78, 1.2, 0, c.snow) + k.g('pot', 226, 70, 1.5, 0, c.gold),
    glyphs: {
      bee: ['F' + E(12, 13.5, 6, 4.4), 'LM10 9.6 L10 17.4 M13.5 9.4 L13.5 17.6', 'F' + E(9.5, 7.2, 2.6, 3.2), 'F' + E(14.5, 7.2, 2.6, 3.2), 'D' + C(16.2, 12.6, 0.8), 'LM18 13.5 L20.5 13.5'],
      hive: ['FM12 3 Q17 3 17.4 7 Q20 7.4 20 11 Q21.6 12 21 15.4 Q21.6 20.5 12 20.5 Q2.4 20.5 3 15.4 Q2.4 12 4 11 Q4 7.4 6.6 7 Q7 3 12 3 Z', 'LM6.6 7 L17.4 7 M4 11 L20 11 M3 15.4 L21 15.4', 'D' + C(12, 17.6, 1.7)],
      hex: ['FM12 3.5 L19.4 7.75 L19.4 16.25 L12 20.5 L4.6 16.25 L4.6 7.75 Z'],
      pot: ['FM6 9.5 L18 9.5 Q20.5 15 17.5 20.5 L6.5 20.5 Q3.5 15 6 9.5 Z', 'FM7 6 L17 6 L17 9.5 L7 9.5 Z', 'LM8.6 13 Q10.4 16.4 12 13.4 Q13.4 16.2 15.4 13'],
      dipper: ['F' + E(8.5, 8.5, 4.5, 5), 'LM4.4 6.8 L12.6 6.8 M4 9 L13 9 M4.6 11.2 L12.4 11.2', 'LM11.6 12 L20.5 21'],
      daisy: ['F' + C(12, 5.6, 2.8), 'F' + C(17.5, 8.8, 2.8), 'F' + C(17.5, 15.2, 2.8), 'F' + C(12, 18.4, 2.8), 'F' + C(6.5, 15.2, 2.8), 'F' + C(6.5, 8.8, 2.8), 'D' + C(12, 12, 2.6)],
      drip: ['FM8 3 L16 3 Q16 9 14.6 12 Q15.6 16 12 20.5 Q8.4 16 9.4 12 Q8 9 8 3 Z'],
      clover: ['F' + C(12, 7.5, 3.4), 'F' + C(7.8, 12.6, 3.4), 'F' + C(16.2, 12.6, 3.4), 'LM12 12 Q12 18 15 21.5'],
    },
    stickers: [['pot', 'Honey pot', 'uncommon'], ['daisy', 'Daisy', 'common'], ['hive', 'Beehive', 'common', 10]],
    papers: [{ id: 'honeycomb', name: 'Honeycomb', rarity: 'epic', hue: 44, sat: 0.72, tile: ['hex', 'bee', 'hex', 'daisy', 'hex', 'dipper'], anim: 'drift' }],
    pencils: [{ n: 311, name: 'Honey drip', day: '#C98A0C', night: '#F5CE5E', rarity: 'epic', accent: '#FFE9A0', accentDay: '#F2C64B', line: { base: 'band', g: 'drip', every: 2.8, size: 1.2, side: 'hang', grow: true } }],
    wins: [
      { slot: 'trace', id: 'beeline', name: 'Beeline', rarity: 'rare', sound: 'vine', g: 'daisy', every: 2, size: 2.2, head: 'bee', cols: ['#FFFFFF', '#FFF2B8', '#FBD0DC'], line: ['#C98A0C', '#F5CE5E'] },
      { slot: 'fill', id: 'combs', name: 'Honeycombs', rarity: 'rare', sound: 'mosaic', g: 'hex', wash: 0.09, size: 0.42, each: 0.8 },
      { slot: 'show', id: 'busybees', name: 'Busy bees', rarity: 'legendary', sound: 'butterfly', gs: ['bee'], cols: ['#F2B01E', '#F7D26A', '#FFE9A0'], move: 'butterfly', count: 0.22, spread: 3000, size: 2.2, spin: 'sway', ms: 7500, still: 4200 },
    ],
    tasks: [['solve', 22], ['t_HEX', 8], ['clean', 7], ['MEDIUM', 8], ['HARD', 3], ['EASY', 6], ['big', 2], ['dailies', 7], ['noHints', 12], ['outline', 5]],
  },
  {
    key: 'summer27', id: 'summer-2027', kind: 'season', name: 'Summer', from: '2027-06-01', to: '2027-08-31',
    look: { at: [14, 46, 40], day: { bg: '#D6EEF2', name: '#1F7F96', a: '#F27A4B', b: '#3FA6B8', d: '#F2C24B' }, night: { bg: '#162C36', name: '#8FDCEC', a: '#F59A78', b: '#6FC6D6', d: '#F2D27A' } },
    scene: (c, k) => sun(290, 24, 13, c.d) + `<path d="M-2 78 Q40 70 80 78 T160 78 T240 78 T322 78 V120 H-2 Z" fill="url(#evh-b)"/>` + hill([112, 100, 96, 92], c.gold)
      + k.g('boat', 150, 34, 2, -4, c.snow) + k.g('castle', 222, 44, 2.3, 0, c.gold) + k.g('palm', 268, 26, 2.8, 4, c.green)
      + k.g('crab', 186, 86, 1.1, 0, c.a) + k.g('ball', 250, 84, 1.1, 0, c.a) + k.g('starfish', 300, 90, 0.9, 12, c.a) + k.g('gull', 212, 10, 1, 0, c.snow) + k.g('gull', 240, 20, 0.7, 0, c.snow),
    glyphs: {
      shell: ['FM12 20 Q2.5 15 4 9 Q7 3.5 12 3.5 Q17 3.5 20 9 Q21.5 15 12 20 Z', 'LM12 20 L12 4 M12 20 L7 5.4 M12 20 L17 5.4 M12 20 L4.4 9.6 M12 20 L19.6 9.6'],
      wave: ['LM2 14 Q5 8 9 11 Q12 13.4 10 15.4 Q8.6 16.4 8 14.6', 'LM10 15.4 Q15 8 19 11 Q22 13.4 20 15.4', 'LM2 19 Q7 17 12 19 T22 19'],
      castle: ['FM5 11 L5 7 L7.4 7 L7.4 9 L10.8 9 L10.8 7 L13.2 7 L13.2 9 L16.6 9 L16.6 7 L19 7 L19 11 L19 20.5 L5 20.5 Z', 'FM10 20.5 L10 16 Q12 13.6 14 16 L14 20.5 Z', 'LM12 7 L12 2.5 L15.6 4 L12 5.4'],
      icepop: ['FM7.5 9 Q7.5 3 12 3 Q16.5 3 16.5 9 L16.5 15.5 L7.5 15.5 Z', 'LM12 15.5 L12 21.5', 'LM10 6 L10 12'],
      crab: ['F' + E(12, 14, 6.5, 4.6), 'F' + C(4.6, 8, 2.4), 'F' + C(19.4, 8, 2.4), 'LM6.6 11.6 L5.2 10 M17.4 11.6 L18.8 10', 'LM7 17.6 L4.6 20 M10 18.6 L9 21 M14 18.6 L15 21 M17 17.6 L19.4 20', 'D' + C(10, 12.4, 0.8), 'D' + C(14, 12.4, 0.8)],
      starfish: ['F' + S(12, 12.5, 9), 'D' + C(12, 12.5, 0.8), 'D' + C(12, 8.6, 0.6), 'D' + C(15.6, 13.6, 0.6), 'D' + C(8.4, 13.6, 0.6)],
      flipflop: ['FM9 3.5 Q15.5 2.5 16 9 Q16.4 13 15 16 Q15 21 11.4 21 Q8 21 8.4 16 Q9 12 8 9 Q7.4 4.6 9 3.5 Z', 'LM12 7 Q8.6 10 9 13.4 M12 7 Q15.6 9.6 15.2 13'],
      ball: ['F' + C(12, 12, 8.5), 'LM12 3.5 Q7 12 12 20.5 M12 3.5 Q17 12 12 20.5 M4 9.5 Q12 13 20 9.5'],
      palm: ['LM12 21.5 Q11 15 12.6 9.5', 'FM12.6 9.5 Q7 5 2.6 9 Q8 8.6 12.6 9.5 Z', 'FM12.6 9.5 Q17.6 4.6 22 8.4 Q16.8 8.4 12.6 9.5 Z', 'FM12.6 9.5 Q11.6 4 6.4 3 Q10 6 12.6 9.5 Z', 'FM12.6 9.5 Q14.4 4.2 19 3.4 Q15.4 6.2 12.6 9.5 Z'],
      fish: ['FM3.5 12 Q9 5.5 16 12 Q9 18.5 3.5 12 Z', 'FM16 12 L21 8 L21 16 Z', 'D' + C(7.4, 11.2, 0.9)],
      boat: ['FM3 15 L21 15 L18 20 L6 20 Z', 'LM12 15 L12 3', 'FM12 3.5 L19 13 L12 13 Z', 'FM10.6 6 L10.6 13 L5.4 13 Z'],
      bubble: ['F' + C(12, 12, 7), 'LM8.4 9.6 Q9.4 7.6 11.4 7.2'],
      gull: ['FM2.5 13 Q6 5.5 11 11 Q12 9.8 13 11 Q18 5.5 21.5 13 Q17.5 9.6 13.6 13.6 Q12 16.6 10.4 13.6 Q6.5 9.6 2.5 13 Z', 'DM11.3 11.9 L12 13.4 L12.7 11.9 Z'], // a bird with a body and wings, not one thin line (Michael's pick q3, 2026-12-17)
      sunny: ['F' + C(12, 12, 5), 'LM12 2.5 L12 5 M12 19 L12 21.5 M2.5 12 L5 12 M19 12 L21.5 12 M5.3 5.3 L7 7 M17 17 L18.7 18.7 M5.3 18.7 L7 17 M17 7 L18.7 5.3'],
      curl: ['LM3 16 Q7 4 14 7 Q19 9.6 15.6 13 Q13 15 12 12'],
    },
    stickers: [['crab', 'Crab', 'rare'], ['icepop', 'Ice pop', 'uncommon'], ['sunny', 'Sunshine', 'uncommon'], ['flipflop', 'Flip-flop', 'common'], ['ball', 'Beach ball', 'common'], ['starfish', 'Starfish', 'common', 5], ['palm', 'Palm tree', 'common', 12]],
    papers: [
      { id: 'tidepool', name: 'Tide pool', rarity: 'legendary', hue: 186, sat: 0.4, tile: ['shell', 'bubble', 'starfish', 'bubble', 'wave', 'fish'],
        live: [{ g: 'bubble', n: 16000, deep: true, size: 9, vx: 3, vy: -34, sway: 12, cols: { day: ['#EAFBFF', '#6FB6C6'], night: ['#2E5A66', '#A6E2F0'] } },
          { g: 'fish', n: 60000, deep: true, size: 16, vx: -26, vy: 0, sway: 6, cols: { day: ['#F7B08A', '#C4623A'], night: ['#D98A66', '#FFD0B8'] } }] },
      { id: 'seaside', name: 'Seaside', rarity: 'epic', hue: 192, sat: 0.55, tile: ['shell', 'wave', 'starfish', 'boat', 'wave', 'crab'], anim: 'drift' },
      { id: 'beachtowel', name: 'Beach towel', rarity: 'rare', hue: 26, sat: 0.6, tile: ['flipflop', 'sunny', 'icepop', 'ball', 'sunny', 'flipflop'] },
      { id: 'seabreeze', name: 'Sea breeze', rarity: 'uncommon', hue: 168, sat: 0.36, tile: ['gull', 'wave', 'gull', 'boat', 'wave', 'gull'] },
    ],
    pencils: [
      { n: 312, name: 'Wave crest', day: '#1E8AA6', night: '#7FD6EC', rarity: 'epic', accent: '#E6FAFF', accentDay: '#BDEAF5', line: { base: 'wave', g: 'curl', every: 3.2, size: 1.3, side: 'top', grow: true } },
      { n: 313, name: 'Shell string', day: '#B8734A', night: '#F0BE9C', rarity: 'epic', accent: '#FFE9D8', accentDay: '#F7CDB0', line: { base: 'thin', g: 'shell', every: 3, size: 1.25, side: 'hang', grow: true } },
      { n: 314, name: 'Sailboats', day: '#2C5F9A', night: '#96BEEE', rarity: 'rare', accent: '#FFFFFF', accentDay: '#EAF2FB', line: { base: 'wave', g: 'boat', every: 5, size: 1.5, side: 'top' } },
      { n: 315, name: 'Starfish', day: '#E0663A', night: '#FFA680', rarity: 'rare', accent: '#FFD2B8', accentDay: '#F7A884', gift: 20, line: { base: 'dots', g: 'starfish', every: 4.2, size: 1.2, side: 'alt' } },
    ],
    wins: [
      { slot: 'trace', id: 'shells', name: 'Seashells', rarity: 'rare', sound: 'beads', g: 'shell', every: 1, size: 2.1, cols: ['#FFE9D8', '#F7CDB0', '#F2A98A', '#FFFFFF'], line: ['#B8734A', '#F0BE9C'] },
      { slot: 'fill', id: 'sandcastles', name: 'Sandcastles', rarity: 'epic', sound: 'sunbeam', g: 'castle', wash: 0.1, size: 0.42, each: 0.8 },
      { slot: 'show', id: 'beachballs', name: 'Beach balls', rarity: 'epic', sound: 'balloons', gs: ['ball'], cols: ['#F27A4B', '#F2C24B', '#3FA6B8', '#FFFFFF', '#E0679A'], count: 0.16, spread: 1100, size: 3, spin: 'turn', ms: 5600, still: 1700 },
      { slot: 'show', id: 'gulls', name: 'Seagulls', rarity: 'rare', sound: 'birds', gs: ['gull'], cols: ['#FFFFFF', '#E6F2F5', '#BFD6DC'], move: 'planes', count: 0.12, spread: 2600, size: 2.8, spin: 'still', ms: 6500, still: 3000 },
    ],
    pings: { id: 'crabs', name: 'Crabs', rarity: 'epic', own: 'shell',
      body: ['FM4.4 14 Q4.4 8.4 12 8.4 Q19.6 8.4 19.6 14 Q19.6 19.6 12 19.6 Q4.4 19.6 4.4 14 Z', 'F' + C(4.2, 6.4, 2.3), 'F' + C(19.8, 6.4, 2.3), 'LM6 10 L5 8.4 M18 10 L19 8.4', 'LM7 19 L5.4 21.4 M10 19.6 L9.4 22 M14 19.6 L14.6 22 M17 19 L18.6 21.4'],
      face: { lx: 9.4, rx: 14.6, ey: 12.6, mx: 12, my: 15.6, k: 0.88 }, arms: [[5, 15], [19, 15]] },
    tasks: [['solve', 75], ['EASY', 20], ['MEDIUM', 22], ['HARD', 10], ['clean', 25], ['noHints', 38], ['dailies', 28], ['t_HEX', 10], ['t_TRIANGLE', 10], ['t_CAIRO', 10],
      ['#shapes', 4], ['outline', 12], ['o_ROUND', 6], ['o_STAR', 6], ['o_RING', 5], ['o_DIAMOND', 5], ['o_PLUS', 5], ['big', 5], ['friends', 5], ['t_SQUARE', 15]],
  },
];
