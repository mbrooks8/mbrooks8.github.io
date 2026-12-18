// Event packs, July to September 2028 and Autumn 2028 (docs/event-packs.md says what every field means).
// Pure data: each pack is one event with everything drawn for it. Only ever add packs at the end of a file, and
// never change a pack's ids or a pencil's number once it has shipped (players own them by id).
import { C, hill, sun, star } from './event-glyph.js';

export const PACKS_2028C = [
  {
    key: 'lights', id: 'lighthouses-2028', kind: 'month', name: 'Lighthouses', from: '2028-07-01', to: '2028-07-31',
    look: { at: [12, 42, 29], day: { bg: '#D4E4F0', name: '#1E4E7A', a: '#D9483F', b: '#3E7FA6', d: '#F2C24B' }, night: { bg: '#121E30', name: '#9CC8F2', a: '#F27A72', b: '#2E5E86', d: '#F7D86A' } },
    scene: (c, k) => `<path d="M232 30 L176 14 L176 42 Z" fill="${c.d}" fill-opacity=".35" stroke="none"/>` + `<path d="M-2 84 Q40 76 80 84 T160 84 T240 84 T322 84 V120 H-2 Z" fill="url(#evh-b)"/>`
      + `<path d="M196 104 Q232 74 270 104 Z" fill="${c.pale}"/>` + k.g('tower', 204, 10, 3.6, 0, 'url(#evh-a)') + k.g('ship', 280, 52, 1.7, 4, c.snow) + k.g('gull', 276, 14, 1, 0, c.snow) + k.g('gull', 300, 26, 0.7, 0, c.snow)
      + k.g('buoy', 156, 70, 1.2, -8, c.a) + star(300, 8, 2.4, c.d) + star(258, 6, 2, c.d),
    glyphs: {
      tower: ['FM9 8 L15 8 L17 21 L7 21 Z', 'FM9.6 4 L14.4 4 L14.4 8 L9.6 8 Z', 'LM8 4 L12 1.6 L16 4', 'LM8.4 12 L15.6 12 M7.8 16.4 L16.2 16.4', 'D' + C(12, 6, 1)],
      ship: ['FM2.5 14 L21.5 14 L18.6 20 L5.4 20 Z', 'LM12 14 L12 3.5', 'FM12 4 L18.6 12.4 L12 12.4 Z', 'LM7 14 L7 11 L10 11'],
      gull: ['FM2.5 13 Q6 5.5 11 11 Q12 9.8 13 11 Q18 5.5 21.5 13 Q17.5 9.6 13.6 13.6 Q12 16.6 10.4 13.6 Q6.5 9.6 2.5 13 Z', 'DM11.3 11.9 L12 13.4 L12.7 11.9 Z'],
      buoy: ['FM8 9 L16 9 L18 18 L6 18 Z', 'LM10 9 L10.6 5 L13.4 5 L14 9', 'D' + C(12, 3.4, 1.4), 'LM7 13.4 L17 13.4', 'LM3 19.6 Q7.6 17.6 12 19.6 T21 19.6'],
      anchor: ['F' + C(12, 5, 2), 'LM12 7 L12 20', 'LM8.4 10 L15.6 10', 'LM4.6 14.6 Q5.6 20 12 20 Q18.4 20 19.4 14.6 M4.6 14.6 L3 16.6 M4.6 14.6 L6.8 15.8 M19.4 14.6 L21 16.6 M19.4 14.6 L17.2 15.8'],
      ring: ['F' + C(12, 12, 8.5), 'F' + C(12, 12, 3.8), 'LM6 6 L9.2 9.2 M18 6 L14.8 9.2 M6 18 L9.2 14.8 M18 18 L14.8 14.8'],
      knot: ['LM2.5 12 Q7 5 12 12 Q17 19 21.5 12', 'LM2.5 12 Q7 19 12 12 Q17 5 21.5 12'],
      beam: ['FM12 12 L15 5.4 L19.4 8 Z', 'FM12 12 L15 18.6 L19.4 16 Z', 'F' + C(10, 12, 3)],
      crest: ['LM2 15 Q5 9 9 12 Q12 14.4 10 16.4 Q8.6 17.4 8 15.6', 'LM10 16.4 Q15 9 19 12 Q22 14.4 20 16.4'],
    },
    stickers: [['tower', 'Lighthouse', 'uncommon'], ['anchor', 'Anchor', 'common'], ['ring', 'Life ring', 'common', 10]],
    papers: [{ id: 'harbour', name: 'Harbour', rarity: 'epic', hue: 208, sat: 0.5, tile: ['tower', 'crest', 'ship', 'anchor', 'crest', 'ring'], anim: 'drift' }],
    pencils: [
      { n: 348, name: 'Mooring rope', day: '#2E5A86', night: '#94C0EC', rarity: 'epic', accent: '#F4E6C8', accentDay: '#D9C49A', line: { base: 'double', g: 'knot', every: 2.6, size: 1.15, side: 'on', grow: true } },
      { n: 349, name: 'Beacon', day: '#C23A34', night: '#FF8A82', rarity: 'legendary', accent: '#FFF2A8', accentDay: '#F2CE4B', line: { base: 'band', g: 'beam', every: 3.4, size: 1.35, side: 'on', move: 'twinkle', period: 1600 } },
    ],
    wins: [
      { slot: 'trace', id: 'liferings', name: 'Life rings', rarity: 'rare', sound: 'beads', g: 'ring', every: 2, size: 2.2, cols: ['#F27A72', '#FFFFFF', '#F2C24B'], line: ['#2E5A86', '#94C0EC'] },
      { slot: 'fill', id: 'whitecaps', name: 'White caps', rarity: 'rare', sound: 'pond', g: 'crest', wash: 0.1, size: 0.42, each: 0.75 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 6], ['MEDIUM', 8], ['HARD', 4], ['o_RING', 4], ['big', 3], ['dailies', 8], ['noHints', 12], ['outline', 6]],
  },
  {
    key: 'market', id: 'fruitmarket-2028', kind: 'month', name: 'Fruit market', from: '2028-08-01', to: '2028-08-31',
    look: { at: [12, 26, 24], day: { bg: '#FBEED4', name: '#B8461E', a: '#E0503F', b: '#6FA83E', d: '#F2A62E' }, night: { bg: '#30241A', name: '#FF9A6A', a: '#F28A7A', b: '#9CCB6A', d: '#F7BE5E' } },
    scene: (c, k) => `<path d="M176 34 L318 34 L318 46 Q306 54 294.3 46 Q282.5 54 270.7 46 Q259 54 247.3 46 Q235.5 54 223.7 46 Q212 54 200.3 46 Q188 54 176 46 Z" fill="url(#evh-a)"/><path d="M184 46 V104 M310 46 V104" fill="none" stroke-width="2"/>`
      + `<path d="M176 78 H318 V104 H176 Z" fill="${c.pale}"/>` + k.g('pear', 186, 52, 1.2, 0, c.b) + k.g('orange', 214, 54, 1.1, 0, c.d) + k.g('berry', 242, 54, 1.1, 0, c.a) + k.g('grapes', 268, 50, 1.2, 0, c.blue) + k.g('pear', 290, 52, 1.1, 8, c.d)
      + k.g('scale', 144, 60, 1.7, 0, c.snow) + k.g('crate', 228, 80, 1, 0, c.gold),
    glyphs: {
      pear: ['FM12 6 Q15 6 15.4 10 Q19 13 18.6 17 Q18 21 12 21 Q6 21 5.4 17 Q5 13 8.6 10 Q9 6 12 6 Z', 'LM12 6 Q12 4 13.6 2.6'],
      orange: ['F' + C(12, 12.6, 7.6), 'LM12 5 L12 3.4', 'FM12 4.6 Q15 2.6 17 4.6 Q14.6 6.4 12 4.6 Z', 'D' + C(10, 11, 0.5), 'D' + C(14, 13.6, 0.5), 'D' + C(11, 15.6, 0.5)],
      berry: ['FM12 21 Q4 15 5.6 9.6 Q7 6.6 12 7 Q17 6.6 18.4 9.6 Q20 15 12 21 Z', 'FM12 7 L8.6 4 L11 6 L12 3 L13 6 L15.4 4 Z', 'D' + C(9.6, 11, 0.6), 'D' + C(14, 11.6, 0.6), 'D' + C(11.6, 14.6, 0.6), 'D' + C(13.6, 17, 0.6)],
      grapes: ['F' + C(8.4, 9.6, 2.8), 'F' + C(13, 8.6, 2.8), 'F' + C(17, 10.6, 2.8), 'F' + C(10.4, 13.6, 2.8), 'F' + C(15, 14, 2.8), 'F' + C(12.6, 18, 2.8), 'LM12.6 6 Q12.6 3.6 15 2.6'],
      scale: ['LM12 4 L12 20 M8 21 L16 21 M4 7 L20 7', 'FM1.6 13 Q4 17 6.4 13 Z', 'FM17.6 13 Q20 17 22.4 13 Z', 'LM4 7 L1.6 13 M4 7 L6.4 13 M20 7 L17.6 13 M20 7 L22.4 13'],
      crate: ['FM3 8 L21 8 L19.6 20 L4.4 20 Z', 'LM3.6 12 L20.4 12 M4 16 L20 16 M9 8 L9.4 20 M15 8 L14.6 20'],
      slice: ['FM3 9 Q12 26 21 9 Z', 'LM12 9 L12 18 M12 9 L7.4 15.6 M12 9 L16.6 15.6', 'LM5.2 9.8 Q12 22 18.8 9.8'],
      banana: ['FM4 6 Q6 16 16 18.6 Q20 19 21 16.6 Q12 15 7 5 Q5 4.4 4 6 Z'],
      awning: ['FM3 6 L21 6 L21 12 Q18 15 15 12 Q12 15 9 12 Q6 15 3 12 Z', 'LM9 6 L9 12 M15 6 L15 12'],
    },
    stickers: [['pear', 'Pear', 'uncommon'], ['orange', 'Orange', 'common'], ['grapes', 'Grapes', 'common', 10]],
    papers: [{ id: 'marketstall', name: 'Market stall', rarity: 'epic', hue: 30, sat: 0.6, tile: ['pear', 'berry', 'orange', 'banana', 'grapes', 'slice'], anim: 'drift' }],
    pencils: [{ n: 350, name: 'Awning stripe', day: '#D24A32', night: '#FF9C86', rarity: 'epic', accent: '#FFF8EA', accentDay: '#FBE8CC', line: { base: 'band', g: 'awning', every: 2.6, size: 1.2, side: 'hang', grow: true } }],
    wins: [
      { slot: 'trace', id: 'fruitrow', name: 'Fruit row', rarity: 'rare', sound: 'beads', g: 'orange', every: 1, size: 2.1, cols: ['#F2A62E', '#E0503F', '#9CCB6A', '#F7D84B'], line: ['#8A6A42', '#D9BA84'] },
      { slot: 'fill', id: 'crates', name: 'Crates', rarity: 'rare', sound: 'cross', g: 'crate', wash: 0.08, size: 0.4, each: 0.7 },
      { slot: 'show', id: 'fruittumble', name: 'Fruit tumble', rarity: 'legendary', sound: 'confetti', gs: ['pear', 'orange', 'berry', 'banana', 'grapes'], cols: ['#F2A62E', '#E0503F', '#9CCB6A', '#F7D84B', '#9A76C6'], count: 0.45, spread: 1500, size: 2.3, spin: 'turn', ms: 6000, still: 1300 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 8], ['MEDIUM', 8], ['HARD', 4], ['t_HEX', 6], ['#shapes', 4], ['dailies', 8], ['noHints', 12], ['o_ROUND', 4]],
  },
  {
    key: 'orchard', id: 'orchard-2028', kind: 'month', name: 'Apple orchard', from: '2028-09-01', to: '2028-09-30',
    look: { at: [14, 42, 30], day: { bg: '#EEF2D6', name: '#A82E2E', a: '#D43A34', b: '#7FA63E', d: '#8A5A3C' }, night: { bg: '#242A18', name: '#FF8A7E', a: '#F27A6E', b: '#A2CC62', d: '#C99A78' } },
    scene: (c, k) => hill([100, 96, 102, 94], 'url(#evh-b)') + k.g('tree', 226, 0, 4, 0, c.green)
      + [[246, 20], [270, 14], [284, 36], [258, 40], [240, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.4" fill="${c.a}"/>`).join('')
      + k.g('ladder', 196, 36, 2.5, 8, c.d) + k.g('bucket', 150, 66, 1.6, 0, c.snow) + k.g('apple', 182, 84, 0.8, -10, c.a) + k.g('apple', 300, 86, 0.7, 14, c.a) + k.g('jug', 300, 50, 1.2, 0, c.gold),
    glyphs: {
      apple: ['FM12 8 Q7 5.6 5 10.4 Q4 16 8 20 Q10 21.4 12 20.2 Q14 21.4 16 20 Q20 16 19 10.4 Q17 5.6 12 8 Z', 'LM12 8 Q12 5 13.6 3.4', 'FM13.4 5 Q16.4 3 18 5 Q15.6 7 13.4 5 Z'],
      core: ['FM7 4 Q12 6 17 4 Q14 12 17 20 Q12 18 7 20 Q10 12 7 4 Z', 'LM12 5 L12 2.6', 'D' + C(11, 11, 0.8), 'D' + C(13, 13.6, 0.8)],
      tree: ['F' + C(12, 8.6, 7), 'F' + C(6.6, 11.6, 4.2), 'F' + C(17.4, 11.6, 4.2), 'LM12 14 L12 23 M12 18 L9 15.4 M12 16.4 L14.6 14'],
      ladder: ['LM8 3 L6 21 M16 3 L18 21', 'LM7.6 7 L16.4 7 M7.2 11 L16.8 11 M6.8 15 L17.2 15 M6.4 19 L17.6 19'],
      bucket: ['FM5 9 L19 9 L17.4 20.5 L6.6 20.5 Z', 'LM5 9 Q12 0 19 9', 'F' + C(9, 8.4, 2.4), 'F' + C(14.6, 8, 2.6)],
      jug: ['FM8 6 L16 6 L17.4 20.5 L6.6 20.5 Z', 'LM16 9 Q20.6 9.6 20 13.6 Q19.4 16 16.8 15.6', 'LM8 6 L6.4 4', 'LM8.4 11 L16.6 11'],
      blossom: ['F' + C(12, 6.6, 3.2), 'F' + C(17.1, 10.3, 3.2), 'F' + C(15.2, 16.4, 3.2), 'F' + C(8.8, 16.4, 3.2), 'F' + C(6.9, 10.3, 3.2), 'D' + C(12, 12, 1.7)],
      leaf: ['FM12 21 Q4 14 12 3 Q20 14 12 21 Z', 'LM12 20 L12 8'],
      worm: ['LM5 16 Q7 9 11 13 Q14 16 16.6 11.6', 'D' + C(17, 11, 1.3)],
    },
    stickers: [['bucket', 'Apple bucket', 'uncommon'], ['core', 'Apple core', 'common'], ['ladder', 'Ladder', 'common', 10]],
    papers: [
      { id: 'applerows', name: 'Apple rows', rarity: 'epic', hue: 78, sat: 0.45, tile: ['apple', 'leaf', 'tree', 'apple', 'bucket', 'core'], anim: 'fall' },
      { id: 'orchardbreeze', name: 'Orchard breeze', rarity: 'legendary', hue: 6, sat: 0.36, tile: ['tree', 'apple', 'ladder', 'jug', 'apple', 'tree'],
        live: [{ g: 'leaf', n: 26000, deep: true, size: 10, vx: 22, vy: 26, sway: 22, spin: 1.3, flip: 1.4, cols: { day: ['#C6E08A', '#6E962E'], night: ['#86AE4A', '#D6ECA6'] } },
          { g: 'apple', n: 150000, size: 13, vx: 0, vy: 70, sway: 2, spin: 0.4, cols: { day: ['#F28A7E', '#B02E2E'], night: ['#D0564E', '#FFB0A6'] } }] },
    ],
    pencils: [{ n: 351, name: 'Apple branch', day: '#7A4E2E', night: '#D6A884', rarity: 'epic', accent: '#F27A6E', accentDay: '#D43A34', line: { base: 'line', g: 'apple', every: 3.6, size: 1.15, side: 'hang', grow: true } }],
    wins: [
      { slot: 'trace', id: 'applepeel', name: 'Apple peel', rarity: 'rare', sound: 'ribbon', g: 'core', every: 2, size: 2.1, cols: ['#F27A6E', '#D43A34', '#C6E08A'], line: ['#D43A34', '#F27A6E'] },
      { slot: 'fill', id: 'windfalls', name: 'Windfalls', rarity: 'rare', sound: 'meadow', g: 'apple', wash: 0.09, size: 0.38, each: 0.75 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 6], ['MEDIUM', 8], ['HARD', 4], ['t_CAIRO', 5], ['o_HEART', 4], ['dailies', 8], ['noHints', 12], ['outline', 6]],
  },
  {
    key: 'autumn28', id: 'autumn-2028', kind: 'season', name: 'Autumn', from: '2028-09-01', to: '2028-11-30',
    look: { at: [14, 48, 42], day: { bg: '#E8DCC8', name: '#6E4A8A', a: '#C4762A', b: '#8A6EA8', d: '#D9A62E' }, night: { bg: '#2A2230', name: '#C6A6E6', a: '#E69A4E', b: '#6A5286', d: '#F2C65E' } },
    scene: (c, k) => sun(292, 26, 12, c.d, 0) + [[176, 20, 1.2], [200, 12, 1], [224, 20, 1.2], [262, 8, 0.9], [248, 30, 0.9]].map(([x, y, s]) => k.g('goose', x, y, s, 0, c.snow)).join('')
      + hill([98, 92, 100, 94], 'url(#evh-b)') + [[150, 62], [164, 66], [178, 62], [292, 62], [306, 66]].map(([x, y]) => k.g('wheat', x, y, 1.4, 0, c.d)).join('')
      + k.g('squirrel', 206, 50, 2, 0, c.a) + k.g('lamp', 258, 44, 1.6, 0, c.d) + k.g('nut', 250, 82, 0.9, 20, c.a),
    glyphs: {
      goose: ['FM2.5 13 Q6 5.5 11 11 Q12 9.8 13 11 Q18 5.5 21.5 13 Q17.5 9.6 13.6 13.6 Q12 18.4 10.4 13.6 Q6.5 9.6 2.5 13 Z', 'FM11.4 11.6 L14.6 8.2 Q16.4 7.2 16.6 9 L15.6 9.6 L12.8 12.6 Z', 'D' + C(15.6, 8.6, 0.5)],
      wheat: ['LM12 22 L12 8', 'FM12 8 Q9 6 12 3 Q15 6 12 8 Z', 'FM12 12 Q8 11 8.6 7.4 Q12 8 12 12 Z', 'FM12 12 Q16 11 15.4 7.4 Q12 8 12 12 Z', 'FM12 16 Q8 15 8.6 11.4 Q12 12 12 16 Z', 'FM12 16 Q16 15 15.4 11.4 Q12 12 12 16 Z'],
      squirrel: ['FM9 20.5 Q5 18 6 13 Q7 9 11 9.6 Q11 6 14 6 Q17 6.4 16.6 9.6 Q15.6 12 13.6 12.6 Q15.6 16 13.6 20.5 Z', 'FM9 20.5 Q2 20.5 3 13.6 Q3.6 9 7 8 Q5 12 6 15 Q6.6 18.6 9 20.5 Z', 'D' + C(14.4, 8.6, 0.7), 'LM13 6.2 L12.6 4 L14.4 5.6'],
      lamp: ['FM8 8 L16 8 L17 18 L7 18 Z', 'LM7 18 L6.4 20.5 L17.6 20.5 L17 18 M9 8 L9.6 5.6 L14.4 5.6 L15 8', 'LM9.6 5.6 Q12 0.6 14.4 5.6', 'FM12 10.6 Q14 13 12 15.4 Q10 13 12 10.6 Z'],
      nut: ['FM12 4 Q19.6 8 18.6 14.6 Q17 20.5 12 20.5 Q7 20.5 5.4 14.6 Q4.4 8 12 4 Z', 'LM8 17 Q12 14.6 16 17'],
      husk: ['F' + C(12, 12.5, 6.5), 'LM12 6 L12 3 M17 8 L19.4 5.6 M18.5 12.5 L21.5 12.5 M17 17 L19.4 19.4 M12 19 L12 22 M7 17 L4.6 19.4 M5.5 12.5 L2.5 12.5 M7 8 L4.6 5.6'],
      elm: ['FM12 21 Q3 15 12 3 Q21 15 12 21 Z', 'LM12 20 L12 6 M12 16 L8 13 M12 16 L16 13 M12 12 L9 9.6 M12 12 L15 9.6'],
      boot: ['FM8 5 L14 5 L14.6 12 Q20.5 13 20.5 17 L20.5 19 L8 19 Z', 'LM7 19 L21.5 19 L21.5 21 L7 21 Z', 'LM11.6 8 L14.2 8 M11.6 10.4 L14.4 10.4 M12.6 13 L15.6 12.4', 'LM9.6 5 Q10.6 2.6 12.4 5'],
      flask: ['FM8.6 7 L15.4 7 L15.4 21 L8.6 21 Z', 'FM9.6 3 L14.4 3 L14.4 7 L9.6 7 Z', 'LM8.6 11 L15.4 11', 'LM15.4 13 Q19.6 13.4 19 16.4 Q18.6 18 15.4 17.6'],
      plaid: ['FM4 4 L20 4 L20 20 L4 20 Z', 'LM9.4 4 L9.4 20 M14.6 4 L14.6 20 M4 9.4 L20 9.4 M4 14.6 L20 14.6'],
      fog: ['LM3 8 Q7 6 11 8 T19 8', 'LM5 13 Q9 11 13 13 T21 13', 'LM3 18 Q7 16 11 18 T19 18'],
      hay: ['FM4 8 Q4 5 8 5 L16 5 Q20 5 20 8 L20 17 Q20 20 16 20 L8 20 Q4 20 4 17 Z', 'LM4 10 L20 10 M4 15 L20 15', 'LM8 5 L7.4 3 M12 5 L12 2.6 M16 5 L16.6 3'],
      feather: ['FM5 20 Q4 9 14 4 Q21 3 19 9 Q17 17 5 20 Z', 'LM5 20 L17 6.6 M9 15.6 L8 11.6 M12 12.4 L11.6 8 M10.6 14 L15 13.6 M13.6 10.6 L18 9.6'],
    },
    stickers: [['squirrel', 'Squirrel', 'rare'], ['lamp', 'Lantern', 'uncommon'], ['husk', 'Chestnut husk', 'uncommon'], ['nut', 'Chestnut', 'common'], ['boot', 'Walking boot', 'common'], ['flask', 'Flask', 'common', 5], ['hay', 'Hay bale', 'common', 12]],
    papers: [
      { id: 'geeseflying', name: 'Geese flying south', rarity: 'legendary', hue: 268, sat: 0.26, tile: ['fog', 'wheat', 'feather', 'fog', 'elm', 'wheat'],
        live: [{ g: 'goose', n: 150000, size: 17, vx: 34, vy: -8, flock: 5, flip: 2.6, cols: { day: ['#FFFFFF', '#6E5A86'], night: ['#4A3E5E', '#D6C6EC'] } },
          { g: 'elm', n: 46000, size: 9, vx: 10, vy: 30, sway: 22, spin: 1.2, flip: 1.4, cols: { day: ['#E6B86A', '#A8742A'], night: ['#C4903E', '#F2D49A'] } }] },
      { id: 'wheatfield', name: 'Wheat field', rarity: 'epic', hue: 42, sat: 0.55, tile: ['wheat', 'hay', 'wheat', 'goose', 'wheat', 'hay'], anim: 'drift' },
      { id: 'conkers', name: 'Chestnuts', rarity: 'rare', hue: 18, sat: 0.42, tile: ['husk', 'nut', 'elm', 'nut', 'husk', 'elm'] },
      { id: 'picnicrug', name: 'Tartan rug', rarity: 'uncommon', hue: 280, sat: 0.26, tile: ['plaid', 'flask', 'plaid', 'boot', 'plaid', 'lamp'] },
    ],
    pencils: [
      { n: 352, name: 'Wheat ears', day: '#B88A1E', night: '#F2D06A', rarity: 'epic', accent: '#FBEBB8', accentDay: '#E6C86A', line: { base: 'line', g: 'wheat', every: 2.8, size: 1.3, side: 'top', grow: true } },
      { n: 353, name: 'Chestnut string', day: '#7E3E22', night: '#DE9A7A', rarity: 'epic', accent: '#F4D8C0', accentDay: '#C99A78', line: { base: 'thin', g: 'nut', every: 3, size: 1.15, side: 'hang', grow: true } },
      { n: 354, name: 'Flying south', day: '#6A5A8A', night: '#C6B8E6', rarity: 'rare', accent: '#FFFFFF', accentDay: '#EEEAF6', line: { base: 'dash', g: 'goose', every: 4.4, size: 1.3, side: 'top' } },
      { n: 355, name: 'Tartan', day: '#8E3E7A', night: '#EC9AD6', rarity: 'rare', accent: '#F2C65E', accentDay: '#D9A62E', gift: 20, line: { base: 'band', g: 'plaid', every: 2.4, size: 0.85, side: 'on' } },
    ],
    wins: [
      { slot: 'trace', id: 'conkertrail', name: 'Chestnut trail', rarity: 'rare', sound: 'mushroom', g: 'nut', every: 1, size: 2, cols: ['#A8562E', '#C4762A', '#7E3E22'], line: ['#6A5A8A', '#C6B8E6'] },
      { slot: 'fill', id: 'haybales', name: 'Hay bales', rarity: 'epic', sound: 'hatch', g: 'hay', wash: 0.1, size: 0.42, each: 0.85 },
      { slot: 'show', id: 'skein', name: 'Skein of geese', rarity: 'epic', sound: 'birds', gs: ['goose'], cols: ['#FFFFFF', '#E6DEF2', '#C6B8E6', '#A894CC'], move: 'planes', count: 0.2, spread: 3000, size: 2.6, spin: 'still', ms: 7000, still: 3400 },
      { slot: 'show', id: 'lanternwalk', name: 'Lantern walk', rarity: 'rare', sound: 'lanterns', gs: ['lamp'], cols: ['#F2C65E', '#E69A4E', '#F7DC8A'], move: 'lanterns', count: 0.12, spread: 2800, size: 2.4, spin: 'sway', ms: 6800, still: 3800 },
    ],
    pings: { id: 'squirrels', name: 'Squirrels', rarity: 'epic', own: 'nut',
      body: ['FM16 20 Q22.6 18 21.6 11 Q20.6 5 16 6 Q19 10 17 14 Z', 'FM4.6 13.6 Q4.6 7 11.4 7 Q18.2 7 18.2 13.6 Q18.2 20.4 11.4 20.4 Q4.6 20.4 4.6 13.6 Z', 'FM6.4 8.6 L6 4 L9.4 6.6 Z', 'FM16.4 8.6 L16.8 4 L13.4 6.6 Z'],
      face: { lx: 8.8, rx: 14, ey: 12, mx: 11.4, my: 15, k: 0.88 }, arms: [[5, 15.6], [17.8, 15.6]] },
    tasks: [['solve', 75], ['EASY', 20], ['MEDIUM', 22], ['HARD', 12], ['clean', 25], ['noHints', 38], ['dailies', 28], ['t_HEX', 10], ['t_TRIANGLE', 10], ['t_CAIRO', 12],
      ['#shapes', 4], ['outline', 12], ['o_PLUS', 6], ['o_DIAMOND', 6], ['o_STAR', 5], ['o_RING', 5], ['o_ROUND', 5], ['big', 5], ['friends', 5], ['t_SQUARE', 15]],
  },
];
