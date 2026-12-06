// Event packs, January to March 2027 and Spring 2027 (docs/event-packs.md says what every field means).
// Pure data: each pack is one event with everything drawn for it. Only ever add packs at the end of a file, and
// never change a pack's ids or a pencil's number once it has shipped (players own them by id).
import { C, E, H, hill, cloud, sun, star } from './event-glyph.js';

export const PACKS_2027A = [
  {
    key: 'tea', id: 'tea-2027', kind: 'month', name: 'Tea and books', from: '2027-01-01', to: '2027-01-31',
    look: { at: [16, 52, 30], day: { bg: '#F3E6CF', name: '#8A4B2A', a: '#B5533C', b: '#5E8A6E', d: '#D9A441' }, night: { bg: '#33291F', name: '#F0B48A', a: '#E08A6E', b: '#8FC2A0', d: '#F0C870' } },
    scene: (c, k) => `<path d="M150 104 H322" fill="none" stroke-width="2"/>`
      + `<rect x="196" y="86" width="92" height="18" rx="2" fill="url(#evh-a)"/><rect x="204" y="70" width="76" height="16" rx="2" fill="url(#evh-b)"/><rect x="190" y="56" width="84" height="14" rx="2" fill="url(#evh-d)"/>`
      + `<path d="M206 86 V104 M214 70 V86 M200 56 V70 M266 60 H270 M262 63 H270" fill="none"/>`
      + k.g('teacup', 205, 4, 2.3, 0, c.snow) + k.g('teabag', 292, 64, 1.5, 12, c.pale)
      + k.g('page', 150, 62, 1.5, -14, c.snow) + star(170, 30, 4, c.d) + star(296, 24, 5, c.d) + star(304, 50, 3, c.d),
    glyphs: {
      teacup: ['FM4.5 9.5 L18 9.5 Q18 18.5 11.2 18.5 Q4.5 18.5 4.5 9.5 Z', 'LM18 11 Q22.2 10.8 21.6 14 Q20.8 16.4 17 15.6', 'LM3.5 21 L19.5 21', 'LM8.5 6.5 Q7.5 5 9 3.2 M12.5 6.5 Q11.5 5 13 3.2'],
      book: ['FM5 4.5 L17.5 4.5 Q19 4.5 19 6 L19 19.5 L6.5 19.5 Q5 19.5 5 18 Z', 'LM5 17.2 Q5 16 6.5 16 L19 16', 'LM8 4.5 L8 16', 'LM11 8 L16 8 M11 10.5 L15 10.5'],
      teapot: ['FM6 10 Q6 7.5 12 7.5 Q18 7.5 18 10 Q20 14 18 18 Q12 20.5 6 18 Q4 14 6 10 Z', 'LM18.4 12 Q21 11.5 22 8.5', 'LM5.4 11 Q1.8 11.5 2.4 14.5 Q3 16.8 5.4 16.4', 'LM9 7.6 Q12 4.6 15 7.6', 'D' + C(12, 4.8, 0.9)],
      teabag: ['FM8 9 L16 9 L16.8 19.5 L7.2 19.5 Z', 'LM12 9 L12 2.5', 'LM10 13 L14 13 M10 16 L14 16'],
      steam: ['LM9 20 Q5 16 9 12 Q13 8 9 4', 'LM15 20 Q11 16 15 12 Q19 8 15 4'],
      drop: ['FM12 3.5 Q18 12 17 15.5 Q16 20.5 12 20.5 Q8 20.5 7 15.5 Q6 12 12 3.5 Z'],
      page: ['FM6 3.5 L15 3.5 L19 7.5 L19 20.5 L6 20.5 Z', 'LM15 3.5 L15 7.5 L19 7.5', 'LM9 11 L16 11 M9 14 L16 14 M9 17 L13.5 17'],
    },
    stickers: [['teacup', 'Teacup', 'uncommon'], ['book', 'Book', 'common'], ['teapot', 'Teapot', 'common', 10]],
    papers: [
      { id: 'library', name: 'Library', rarity: 'epic', hue: 32, sat: 0.55, tile: ['book', 'teacup', 'page', 'book', 'teabag', 'teacup'], anim: 'drift' },
      { id: 'readingnook', name: 'Rainy reading nook', rarity: 'legendary', hue: 205, sat: 0.3, tile: ['drop', 'book', 'drop', 'teacup', 'drop', 'page'],
        live: [{ g: 'drop', n: 7000, size: 9, vx: -18, vy: 150, cols: { day: ['#BFD6E8', '#5E88AE'], night: ['#6F94B8', '#BFDDF5'] } },
          { g: 'steam', n: 90000, size: 16, vx: 4, vy: -12, sway: 14, a: 0.5, cols: { day: ['#FFFFFF', '#A9B8C6'], night: ['#5A5248', '#8FA2B4'] } }] },
    ],
    pencils: [{ n: 300, name: 'Teabag', day: '#9A5B34', night: '#E3B48C', rarity: 'epic', accent: '#F4E3C4', accentDay: '#E9D2A8', line: { base: 'thin', g: 'teabag', every: 3.4, size: 1.9, side: 'hang', grow: true } }],
    wins: [
      { slot: 'fill', id: 'steam', name: 'Steam', rarity: 'rare', sound: 'wash', g: 'steam', wash: 0.1, size: 0.4, each: 0.7 },
      { slot: 'trace', id: 'pages', name: 'Turning pages', rarity: 'rare', sound: 'ribbon', g: 'page', every: 2, cols: ['#FFF8EA', '#F4E3C4', '#E9D2A8'], line: ['#9A5B34', '#E3B48C'] },
    ],
    tasks: [['solve', 20], ['clean', 6], ['EASY', 6], ['MEDIUM', 6], ['HARD', 2], ['o_ROUND', 3], ['t_SQUARE', 6], ['dailies', 6], ['noHints', 10], ['outline', 4]],
  },
  {
    key: 'hearts', id: 'hearts-2027', kind: 'month', name: 'Hearts', from: '2027-02-01', to: '2027-02-28',
    look: { at: [18, 66, 46], day: { bg: '#F8DFE2', name: '#B8325C', a: '#D63050', b: '#C467A6', d: '#E8A23A' }, night: { bg: '#3A2228', name: '#FF9CB5', a: '#F27A93', b: '#E3A0CC', d: '#F2C45A' } },
    scene: (c, k) => k.g('envelope', 186, 22, 3.6, -6, c.snow) + `<path d="${H(229, 78, 9)}" fill="${c.a}"/>`
      + k.g('rose', 268, 46, 2.3, 10, c.a) + k.g('key', 150, 76, 1.4, -30, c.d)
      + [[168, 22, 6, c.a], [286, 26, 7, c.b], [306, 60, 4, c.a], [148, 48, 4, c.b], [252, 16, 4, c.d]].map(([x, y, r, f]) => `<path d="${H(x, y, r)}" fill="${f}"/>`).join(''),
    glyphs: {
      envelope: ['FM3.5 7 L20.5 7 L20.5 18.5 L3.5 18.5 Z', 'LM3.5 7 L12 13.5 L20.5 7', 'LM3.5 18.5 L9.5 12 M20.5 18.5 L14.5 12'],
      heart: ['F' + H(12, 12.5, 6)],
      rose: ['F' + C(12, 9, 5.5), 'LM12 9 Q10 7 12 6 Q15 6.5 14.5 9.5 Q13.5 12 10.5 11.5 Q8 10.5 8.5 7.5', 'LM12 14.5 L12 21.5 M12 18 Q8.5 17.5 8 14.8 M12 19.5 Q15.5 19 16 16.2'],
      stamp: ['FM5 5 L19 5 L19 19 L5 19 Z', 'F' + H(12, 12.5, 3.4), 'LM3.6 8 L5 8 M3.6 12 L5 12 M3.6 16 L5 16 M19 8 L20.4 8 M19 12 L20.4 12 M19 16 L20.4 16 M8 3.6 L8 5 M12 3.6 L12 5 M16 3.6 L16 5 M8 19 L8 20.4 M12 19 L12 20.4 M16 19 L16 20.4'],
      key: ['F' + C(7.5, 12, 3.6), 'LM11 12 L20.5 12 M17 12 L17 15 M20 12 L20 14.5', 'D' + C(7.5, 12, 1)],
      scallop: ['FM4 15 Q4 6 12 6 Q20 6 20 15 Z', 'D' + C(12, 11, 1.3), 'D' + C(7.8, 12.6, 0.7), 'D' + C(16.2, 12.6, 0.7)],
    },
    stickers: [['envelope', 'Envelope', 'uncommon'], ['rose', 'Rose', 'common'], ['stamp', 'Heart stamp', 'common', 10]],
    papers: [{ id: 'loveletter', name: 'Love letter', rarity: 'epic', hue: 348, sat: 0.6, tile: ['envelope', 'heart', 'rose', 'heart', 'key', 'stamp'], anim: 'rise' }],
    pencils: [
      { n: 301, name: 'Lace', day: '#A83268', night: '#F2A0C8', rarity: 'epic', accent: '#FFF4F7', accentDay: '#FBE3EA', line: { base: 'thin', g: 'scallop', every: 2.3, size: 1.25, side: 'alt', grow: true } },
      { n: 302, name: 'Floating hearts', day: '#C92A4B', night: '#FF8FA6', rarity: 'legendary', accent: '#FF9DB2', accentDay: '#F0667F', line: { base: 'line', g: 'heart', every: 3.2, size: 1.1, side: 'on', move: 'float', period: 2600 } },
    ],
    wins: [
      { slot: 'show', id: 'heartchain', name: 'Heart chain', rarity: 'rare', sound: 'hearts', gs: ['heart', 'envelope'], cols: ['#E26D5A', '#F08FB0', '#D94F6B', '#FFF4F7'], move: 'balloons', count: 0.16, spread: 2600, size: 2.1, spin: 'sway', ms: 6500, still: 3000 },
      { slot: 'fill', id: 'lovenotes', name: 'Love notes', rarity: 'rare', sound: 'bloom', g: 'envelope', wash: 0.08, size: 0.36, each: 0.6 },
    ],
    tasks: [['solve', 20], ['o_HEART', 4], ['clean', 6], ['EASY', 6], ['MEDIUM', 6], ['HARD', 2], ['friends', 2], ['dailies', 6], ['noHints', 10], ['outline', 6]],
  },
  {
    key: 'kites', id: 'kites-2027', kind: 'month', name: 'Kites', from: '2027-03-01', to: '2027-03-31',
    look: { at: [16, 46, 46], day: { bg: '#DDEBF5', name: '#2F5E9E', a: '#D9503F', b: '#5E9A5A', d: '#E8A23A' }, night: { bg: '#1D2A3A', name: '#A9CCF0', a: '#F08A7A', b: '#8FC28A', d: '#F2C45A' } },
    scene: (c, k) => cloud(56, 92, 46, c.snow) + cloud(300, 40, 38, c.snow) + hill([96, 104, 92, 100], 'url(#evh-b)')
      + `<path d="M232 62 Q238 84 226 102 M286 60 Q280 82 262 96 M180 54 Q190 80 206 100" fill="none" stroke-opacity=".7"/>`
      + k.g('kite', 198, 2, 2.6, 18, 'url(#evh-a)') + k.g('kite', 262, 14, 2, -14, 'url(#evh-d)') + k.g('kite', 160, 20, 1.5, 8, c.snow)
      + k.g('pinwheel', 126, 62, 1.7, 0, c.d) + k.g('bow', 300, 78, 1, 20, c.a),
    glyphs: {
      kite: ['FM12 2.5 L18.5 10 L12 19 L5.5 10 Z', 'LM12 2.5 L12 19 M5.5 10 L18.5 10', 'LM12 19 Q10 20.5 12 21.5 Q14 22.5 12.5 23.5'],
      pinwheel: ['FM12 12 L12 4 L17 7 Z', 'FM12 12 L20 12 L17 17 Z', 'FM12 12 L12 20 L7 17 Z', 'FM12 12 L4 12 L7 7 Z', 'D' + C(12, 12, 1.1), 'LM12 13.5 L12 23'],
      windsock: ['FM5 6 L18 8.5 L18 13.5 L5 16 Z', 'LM9 6.8 L9 15.2 M13.5 7.6 L13.5 14.4', 'LM5 4 L5 22', 'LM18 9.5 L21.5 9 M18 11 L22 11 M18 12.5 L21.5 13'],
      cloud: ['FM6.5 17 Q3 17 3.5 13.8 Q4 11 7 11.4 Q7.6 7.4 11.6 7.6 Q15 7.8 15.8 10.6 Q19.6 10 20.4 13.4 Q21 17 17.5 17 Z'],
      bow: ['FM12 12 L5 8 L5 16 Z', 'FM12 12 L19 8 L19 16 Z', 'D' + C(12, 12, 1.3)],
      swirl: ['LM3 9 Q11 5 15 8 Q18 10.5 15.5 12.5 Q13 14 12.2 11.6', 'LM5 16 Q12 13.5 19 16.5'],
    },
    stickers: [['pinwheel', 'Pinwheel', 'uncommon'], ['kite', 'Kite', 'common'], ['windsock', 'Windsock', 'common', 10]],
    papers: [{ id: 'windyday', name: 'Windy day', rarity: 'epic', hue: 204, sat: 0.55, tile: ['kite', 'cloud', 'swirl', 'pinwheel', 'cloud', 'kite'], anim: 'drift' }],
    pencils: [{ n: 303, name: 'Kite string', day: '#3A6EA8', night: '#9CC4F2', rarity: 'epic', accent: '#F2B134', accentDay: '#E0892B', line: { base: 'wave', g: 'bow', every: 4.2, size: 1.7, side: 'on', grow: true } }],
    wins: [
      { slot: 'trace', id: 'kitetail', name: 'Kite tail', rarity: 'rare', sound: 'ribbon', g: 'bow', every: 1, size: 2.4, head: 'kite', cols: ['#D9503F', '#F2B134', '#5B8FD9', '#6FA36A'], line: ['#6B7E96', '#B9C9DC'] },
      { slot: 'fill', id: 'breeze', name: 'Breeze', rarity: 'rare', sound: 'wash', g: 'swirl', wash: 0.07, size: 0.42, each: 0.75 },
      { slot: 'show', id: 'kiteflock', name: 'Kite flock', rarity: 'legendary', sound: 'planes', gs: ['kite'], cols: ['#D9503F', '#F2B134', '#5B8FD9', '#6FA36A', '#B58BD9'], move: 'lanterns', count: 0.2, spread: 3600, size: 3.2, spin: 'sway', ms: 7500, still: 5600 },
    ],
    tasks: [['solve', 22], ['o_DIAMOND', 4], ['clean', 6], ['MEDIUM', 8], ['HARD', 3], ['t_TRIANGLE', 4], ['big', 2], ['dailies', 7], ['noHints', 12], ['outline', 6]],
  },
  {
    key: 'spring27', id: 'spring-2027', kind: 'season', name: 'Spring', from: '2027-03-01', to: '2027-05-31',
    look: { at: [16, 50, 46], day: { bg: '#E9F2D8', name: '#4F8A3A', a: '#E0679A', b: '#5E9A5A', d: '#E8B93A' }, night: { bg: '#222E20', name: '#A6D98E', a: '#F2A0C0', b: '#8FC28A', d: '#F2D06A' } },
    scene: (c, k) => sun(288, 24, 12, c.d) + cloud(250, 40, 44, c.snow) + hill([100, 92, 98, 88], 'url(#evh-b)')
      + [[150, 58, 1.5, -6], [182, 64, 1.9, 4], [222, 58, 1.6, -4], [258, 62, 2, 6], [294, 56, 1.5, -8]].map(([x, y, s, t], i) => k.g('tulip', x, y, s, t, i % 2 ? c.d : c.a)).join('')
      + k.g('umbrella', 104, 56, 1.7, -14, 'url(#evh-a)') + k.g('bee', 196, 20, 1.2, -10, c.d) + k.g('blossom', 148, 14, 1.1, 0, c.a) + k.g('blossom', 226, 8, 0.8, 0, c.snow)
      + [[236, 54], [246, 62], [270, 50]].map(([x, y]) => `<path d="M${x} ${y} l-2 6" fill="none" stroke="${c.blue}"/>`).join(''),
    glyphs: {
      blossom: ['F' + C(12, 6.6, 3.2), 'F' + C(17.1, 10.3, 3.2), 'F' + C(15.2, 16.4, 3.2), 'F' + C(8.8, 16.4, 3.2), 'F' + C(6.9, 10.3, 3.2), 'D' + C(12, 12, 1.7)],
      drop: ['FM12 3.5 Q18 12 17 15.5 Q16 20.5 12 20.5 Q8 20.5 7 15.5 Q6 12 12 3.5 Z', 'LM9.6 15 Q9.8 17.4 11.6 18'],
      umbrella: ['FM3 12 Q4 4.5 12 4.5 Q20 4.5 21 12 Q18.8 10.4 16.5 12 Q14.2 10.4 12 12 Q9.8 10.4 7.5 12 Q5.2 10.4 3 12 Z', 'LM12 12 L12 19.5 Q12 21.6 10 21.6 Q8.4 21.6 8.4 20', 'LM12 4.5 L12 3'],
      bee: ['F' + E(12, 13.5, 6, 4.4), 'LM10 9.6 L10 17.4 M13.5 9.4 L13.5 17.6', 'F' + E(9.5, 7.2, 2.6, 3.2), 'F' + E(14.5, 7.2, 2.6, 3.2), 'D' + C(16.2, 12.6, 0.8), 'LM18 13.5 L20.5 13.5'],
      tulip: ['FM7.5 4.5 L9.8 7.5 L12 4 L14.2 7.5 L16.5 4.5 Q17.5 12.5 12 12.5 Q6.5 12.5 7.5 4.5 Z', 'LM12 12.5 L12 22', 'LM12 19 Q7.5 18.5 7 14.5 M12 17 Q16.5 16.5 17 12.8'],
      egg: ['FM12 3.5 Q18 9 18 14.5 Q18 20.5 12 20.5 Q6 20.5 6 14.5 Q6 9 12 3.5 Z', 'LM6.6 12 L9 10 L11 12.4 L13 10 L15 12.4 L17.4 10.4'],
      snail: ['F' + C(13.5, 12, 5.5), 'LM13.5 12 Q15.5 11 15 13 Q14 15 12 14 Q10 12 12 9.8 Q15 8.4 17 11', 'LM2.5 18.5 L20 18.5 Q21.5 18.5 20.5 17', 'LM5 18.5 Q4 14 6.5 13.5 M5.2 13 L4.2 10.5 M7 13 L7.6 10.6'],
      chick: ['F' + C(12, 13.5, 6.5), 'D' + C(9.8, 11.5, 0.9), 'LM5.6 13 L3.4 13.8 L5.8 14.8', 'LM10.5 20 L10 22.5 M13.5 20 L14 22.5', 'LM13 13.5 Q16.5 13.5 16 16.5', 'LM12 7 Q11.5 5 13 4.5'],
      nest: ['FM3.5 12.5 Q12 22.5 20.5 12.5 Z', 'F' + E(9, 11, 2.2, 2.8), 'F' + E(14.5, 11, 2.2, 2.8), 'LM5 14.5 L10 16.5 M12 14 L18 16 M8 18 L15 17.4'],
      sprout: ['FM12 14.5 Q6.5 14 5.5 8 Q11 8 12 14 Z', 'FM12 12.5 Q12.8 6.5 18.5 5.6 Q18.6 11.4 12 12.5 Z', 'LM12 21.5 L12 12.5'],
      petal: ['FM12 4 Q18 10 12 20 Q6 10 12 4 Z'],
      leaf: ['FM12 21 Q4 14 12 3 Q20 14 12 21 Z', 'LM12 20 L12 8'],
    },
    stickers: [['bee', 'Bee', 'rare'], ['umbrella', 'Umbrella', 'uncommon'], ['tulip', 'Tulip', 'uncommon'], ['egg', 'Egg', 'common'], ['snail', 'Snail', 'common'], ['chick', 'Chick', 'common', 5], ['nest', 'Nest', 'common', 12]],
    papers: [
      { id: 'springrain', name: 'Spring rain', rarity: 'legendary', hue: 150, sat: 0.32, tile: ['drop', 'blossom', 'drop', 'umbrella', 'drop', 'sprout'],
        live: [{ g: 'drop', n: 6500, size: 8, vx: -22, vy: 170, cols: { day: ['#C6DFEA', '#5E93B0'], night: ['#5E8AA6', '#BFE0F2'] } },
          { g: 'petal', n: 26000, size: 9, vx: 16, vy: 34, sway: 22, spin: 1.6, flip: 1.4, cols: { day: ['#F6B8C8', '#C86E88'], night: ['#E9A3B8', '#FFD2DE'] } }] },
      { id: 'blossomlane', name: 'Blossom lane', rarity: 'epic', hue: 338, sat: 0.5, tile: ['blossom', 'petal', 'blossom', 'bee', 'petal', 'blossom'], anim: 'fall' },
      { id: 'puddles', name: 'Puddles', rarity: 'rare', hue: 196, sat: 0.42, tile: ['umbrella', 'drop', 'snail', 'drop', 'umbrella', 'drop'] },
      { id: 'newleaves', name: 'New leaves', rarity: 'uncommon', hue: 96, sat: 0.42, tile: ['sprout', 'leaf', 'sprout', 'leaf', 'egg', 'sprout'] },
    ],
    pencils: [
      { n: 304, name: 'Sprout', day: '#4E8A32', night: '#A2DC84', rarity: 'epic', accent: '#C9E8A8', accentDay: '#9CCB70', line: { base: 'line', g: 'sprout', every: 3.4, size: 1.35, side: 'top', grow: true } },
      { n: 305, name: 'Raindrops', day: '#3E7FA6', night: '#9BD0EE', rarity: 'epic', accent: '#D4EEFA', accentDay: '#A9D8EE', line: { base: 'thin', g: 'drop', every: 2.6, size: 1, side: 'hang', grow: true } },
      { n: 306, name: 'Tulip row', day: '#C2417A', night: '#F5A0C4', rarity: 'rare', accent: '#F7B8D2', accentDay: '#F08FB8', line: { base: 'dash', g: 'tulip', every: 4.6, size: 1.5, side: 'top' } },
      { n: 307, name: 'Cherry branch', day: '#7A4A3A', night: '#D9A998', rarity: 'rare', accent: '#FBD0DC', accentDay: '#F4A9BE', gift: 20, line: { base: 'line', g: 'blossom', every: 4, size: 1.1, side: 'alt' } },
    ],
    wins: [
      { slot: 'trace', id: 'raindrop', name: 'Raindrops', rarity: 'rare', sound: 'fish', g: 'drop', every: 1, size: 2, cols: ['#BFE0F2', '#8EC9EE', '#E6F6FF'], line: ['#5E93B0', '#9BD0EE'] },
      { slot: 'fill', id: 'blossoms', name: 'Blossoms', rarity: 'epic', sound: 'meadow', g: 'blossom', wash: 0.09, size: 0.38, each: 0.85 },
      { slot: 'show', id: 'petalshower', name: 'Petal shower', rarity: 'epic', sound: 'leaves', gs: ['petal', 'blossom'], cols: ['#F6B8C8', '#F08FB0', '#FFFFFF', '#F4A3A8'], move: 'leaves', count: 0.34, spread: 3200, size: 1.5, spin: 'flip', ms: 6500, still: 3200 },
      { slot: 'show', id: 'umbrellas', name: 'Umbrellas', rarity: 'rare', sound: 'balloons', gs: ['umbrella'], cols: ['#E26D5A', '#F2C84B', '#5B8FD9', '#6FA36A', '#B58BD9'], move: 'balloons', count: 0.1, spread: 2600, size: 2.8, spin: 'sway', ms: 6500, still: 3000 },
    ],
    pings: { id: 'songbirds', name: 'Songbirds', rarity: 'epic', own: 'egg',
      body: ['FM4.6 13 Q4.6 6 12 6 Q19.4 6 19.4 13 Q19.4 20.4 12 20.4 Q4.6 20.4 4.6 13 Z', 'WM8.2 15.6 Q12 12.4 15.8 15.6 Q14.6 19.6 12 19.6 Q9.4 19.6 8.2 15.6 Z', 'LM11 6 Q10.4 3.6 12.6 3.2 M12.6 6 Q13 4.4 14.8 4.4'],
      face: { lx: 9.3, rx: 14.7, ey: 10.6, mx: 12, my: 13.4, k: 0.88 }, arms: [[5.2, 14.4], [18.8, 14.4]] },
    tasks: [['solve', 70], ['EASY', 20], ['MEDIUM', 20], ['HARD', 10], ['clean', 25], ['noHints', 35], ['dailies', 25], ['t_HEX', 10], ['t_TRIANGLE', 10], ['t_CAIRO', 10],
      ['#shapes', 4], ['outline', 12], ['o_PLUS', 5], ['o_ROUND', 5], ['o_HEART', 5], ['o_DIAMOND', 5], ['o_RING', 5], ['o_STAR', 5], ['big', 4], ['friends', 4]],
  },
];
