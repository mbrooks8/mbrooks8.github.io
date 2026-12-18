// Event packs, April to June 2028 and Summer 2028 (docs/event-packs.md says what every field means).
// Pure data: each pack is one event with everything drawn for it. Only ever add packs at the end of a file, and
// never change a pack's ids or a pencil's number once it has shipped (players own them by id).
import { C, E, hill, cloud, sun, star } from './event-glyph.js';

export const PACKS_2028B = [
  {
    key: 'birds', id: 'birdsong-2028', kind: 'month', name: 'Birdsong', from: '2028-04-01', to: '2028-04-30',
    look: { at: [14, 42, 33], day: { bg: '#E4F0EC', name: '#2E7A72', a: '#E0563A', b: '#4E9A8E', d: '#F2B63A' }, night: { bg: '#18282A', name: '#8EDCD0', a: '#F58A72', b: '#6FC2B4', d: '#F2CB66' } },
    scene: (c, k) => `<path d="M138 70 Q200 58 322 66" fill="none" stroke-width="2.4"/><path d="M250 64 Q262 40 286 34 M276 37 Q290 30 300 14" fill="none"/>`
      + k.g('robin', 172, 30, 1.9, 0, c.a) + k.g('robin', 214, 34, 1.5, 0, c.d) + k.g('house', 266, 62, 1.9, 0, 'url(#evh-b)')
      + k.g('note', 152, 6, 1.1, -10, c.snow) + k.g('note', 232, 8, 0.9, 14, c.snow) + k.g('note', 196, 2, 0.8, 0, c.snow) + k.g('leaf', 288, 16, 0.9, 40, c.green) + k.g('leaf', 300, 30, 0.8, 110, c.green) + k.g('feather', 150, 74, 1.4, 30, c.snow),
    glyphs: {
      robin: ['FM4 12 Q4 6 10 6 Q16 6 17 12 L21 15 L16.4 16 Q14 19.6 10 19.6 Q4 19.6 4 12 Z', 'FM4 12 L1.6 12.8 L4.2 14 Z', 'D' + C(7.6, 10, 0.9), 'LM9 13 Q12 15.6 15 13', 'LM9 19.6 L8.6 22 M12 19.4 L12.4 22'],
      note: ['F' + E(8.4, 17.4, 3.2, 2.4), 'LM11.6 17.4 L11.6 4 L18 6 L18 9.6 L11.6 7.6'],
      house: ['FM6 9 L12 3 L18 9 L18 20 L6 20 Z', 'D' + C(12, 11.6, 2.2), 'LM12 15.4 L12 17.6 M4.6 10 L12 3 L19.4 10'],
      feather: ['FM5 20 Q4 9 14 4 Q21 3 19 9 Q17 17 5 20 Z', 'LM5 20 L17 6.6 M9 15.6 L8 11.6 M12 12.4 L11.6 8 M10.6 14 L15 13.6 M13.6 10.6 L18 9.6'],
      leaf: ['FM12 21 Q4 14 12 3 Q20 14 12 21 Z', 'LM12 20 L12 8'],
      egg: ['FM12 3.5 Q18 9 18 14.5 Q18 20.5 12 20.5 Q6 20.5 6 14.5 Q6 9 12 3.5 Z', 'D' + C(10, 11, 0.8), 'D' + C(14, 14, 0.8), 'D' + C(11, 16.6, 0.8)],
      bath: ['FM3 8 L21 8 Q19.6 13 12 13 Q4.4 13 3 8 Z', 'LM12 13 L12 19', 'FM8 19 L16 19 L17 21.5 L7 21.5 Z'],
      wave: ['LM3 12 Q6 6 9 12 Q12 18 15 12 Q18 6 21 12'],
    },
    stickers: [['robin', 'Robin', 'uncommon'], ['feather', 'Feather', 'common'], ['house', 'Birdhouse', 'common', 10]],
    papers: [{ id: 'dawnchorus', name: 'Dawn chorus', rarity: 'epic', hue: 168, sat: 0.4, tile: ['robin', 'note', 'feather', 'house', 'note', 'egg'], anim: 'rise' }],
    pencils: [{ n: 340, name: 'Sheet music', day: '#2E6E68', night: '#8AD6CA', rarity: 'epic', accent: '#3A2E28', accentDay: '#2E2420', line: { base: 'double', g: 'note', every: 3, size: 1.25, side: 'top', grow: true } }],
    wins: [
      { slot: 'trace', id: 'feathers', name: 'Feather trail', rarity: 'rare', sound: 'ribbon', g: 'feather', every: 2, size: 2.3, cols: ['#FFFFFF', '#F7C8B8', '#BFE6DC', '#FBE6A8'], line: ['#2E6E68', '#8AD6CA'] },
      { slot: 'fill', id: 'speckled', name: 'Speckled eggs', rarity: 'rare', sound: 'dots', g: 'egg', wash: 0.08, size: 0.38, each: 0.75 },
      { slot: 'show', id: 'chorus', name: 'Morning song', rarity: 'legendary', sound: 'birds', gs: ['note', 'robin', 'note'], cols: ['#E0563A', '#4E9A8E', '#F2B63A', '#FFFFFF', '#5B8FD9'], move: 'lanterns', count: 0.26, spread: 3400, size: 2.1, spin: 'sway', ms: 7500, still: 4400 },
    ],
    tasks: [['solve', 22], ['clean', 7], ['EASY', 6], ['MEDIUM', 8], ['HARD', 3], ['t_HEX', 5], ['o_HEART', 3], ['dailies', 7], ['noHints', 12], ['outline', 5]],
  },
  {
    key: 'bikes', id: 'bicycles-2028', kind: 'month', name: 'Bicycles', from: '2028-05-01', to: '2028-05-31',
    look: { at: [14, 44, 40], day: { bg: '#E8F0DC', name: '#C2462E', a: '#D9503F', b: '#7FA650', d: '#3E7FA6' }, night: { bg: '#20281C', name: '#FF9A84', a: '#F28A7A', b: '#A6CC7A', d: '#8EC6E6' } },
    scene: (c, k) => hill([100, 98, 102, 94], 'url(#evh-b)') + k.g('bike', 186, 28, 3.3, -3, c.a) + k.g('helmet', 280, 62, 1.5, 0, c.d) + k.g('sign', 272, 8, 1.9, 0, c.snow)
      + k.g('flower', 150, 70, 1.1, 0, c.gold) + k.g('flower', 268, 84, 0.8, 0, c.snow) + cloud(236, 30, 36, c.snow) + `<path d="M150 98 Q200 92 250 98" fill="none" stroke-dasharray="6 5" stroke="${c.snow}"/>`,
    glyphs: {
      bike: ['F' + C(6, 16, 4.2), 'F' + C(18, 16, 4.2), 'LM6 16 L10 9 L16 9 L18 16 M10 9 L12.6 16 L16 9 M12.6 16 L6 16', 'LM9 7 L11.4 7 M15.4 6.4 L17.6 6.4 L16 9'],
      wheel: ['F' + C(12, 12, 8.5), 'LM12 3.5 L12 20.5 M3.5 12 L20.5 12 M6 6 L18 18 M18 6 L6 18', 'D' + C(12, 12, 1.5)],
      bell: ['FM4 15 Q4 6 12 6 Q20 6 20 15 Z', 'LM3 15 L21 15', 'D' + C(12, 4.4, 1.3), 'LM8 18 L16 18'],
      helmet: ['FM3 15 Q3 5 12 5 Q21 5 21 15 Z', 'LM3 15 L22.4 15', 'LM8 6.6 Q7 10.6 7.6 15 M12 5 L12 15 M16 6.6 Q17 10.6 16.4 15'],
      sign: ['FM12 3 L20.5 17 L3.5 17 Z', 'LM12 17 L12 22', 'LM12 8 L12 12.6', 'D' + C(12, 14.6, 0.8)],
      flower: ['F' + C(12, 6.4, 3), 'F' + C(17.2, 10.2, 3), 'F' + C(15.2, 16.4, 3), 'F' + C(8.8, 16.4, 3), 'F' + C(6.8, 10.2, 3), 'D' + C(12, 12, 2)],
      pump: ['FM10 8 L14 8 L14 19 L10 19 Z', 'LM7 5 L17 5 M12 5 L12 8', 'LM7.6 21.5 L16.4 21.5 M12 19 L12 21.5', 'LM14 16 Q19 16 19 20'],
      link: ['F' + E(12, 12, 6.5, 3.2), 'D' + C(8.4, 12, 1), 'D' + C(15.6, 12, 1)],
      basket: ['FM5 9 L19 9 L17.4 19 L6.6 19 Z', 'LM6 12.4 L18 12.4 M6.4 15.6 L17.6 15.6 M10 9 L10.4 19 M14 9 L13.6 19', 'F' + C(9, 6.4, 2.2), 'F' + C(14.6, 6, 2.4)],
    },
    stickers: [['bike', 'Bicycle', 'uncommon'], ['bell', 'Bike bell', 'common'], ['helmet', 'Helmet', 'common', 10]],
    // Bike ride is the legendary since Freewheel was dropped (Michael, 2026-12-08): flowers blow across it.
    papers: [{ id: 'bikeride', name: 'Bike ride', rarity: 'legendary', hue: 88, sat: 0.42, tile: ['bike', 'flower', 'wheel', 'sign', 'basket', 'bell'],
      live: [{ g: 'flower', n: 26000, deep: true, size: 9, vx: 22, vy: 16, sway: 20, spin: 1.1, flip: 1.3, cols: { day: ['#F7C6D4', '#C2417A'], night: ['#D9708E', '#FFC6D8'] } }] }],
    pencils: [
      { n: 341, name: 'Bike chain', day: '#5A6672', night: '#C2CCD6', rarity: 'epic', accent: '#E6ECF2', accentDay: '#A6B2BE', line: { base: 'thin', g: 'link', every: 2, size: 1.1, side: 'on', grow: true } },
      // (Freewheel, 342, was dropped before it went on sale, Michael 2026-12-08; the paper Bike ride is the legendary now. Its number is never reused.)
    ],
    wins: [
      { slot: 'trace', id: 'tyretrack', name: 'Tyre track', rarity: 'rare', sound: 'train', g: 'wheel', every: 2, size: 2.2, cols: ['#F2B6A6', '#BFDCEE', '#DCEBC0', '#FFFFFF'], line: ['#5A6672', '#C2CCD6'] },
      { slot: 'fill', id: 'baskets', name: 'Flower baskets', rarity: 'rare', sound: 'bloom', g: 'basket', wash: 0.08, size: 0.42, each: 0.7 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 6], ['MEDIUM', 8], ['HARD', 4], ['o_ROUND', 4], ['o_RING', 4], ['dailies', 8], ['noHints', 12], ['big', 2]],
  },
  {
    key: 'icecream', id: 'icecream-2028', kind: 'month', name: 'Ice cream', from: '2028-06-01', to: '2028-06-30',
    look: { at: [14, 46, 40], day: { bg: '#FCE8EE', name: '#C2417A', a: '#F2869E', b: '#7FCFC0', d: '#E0A85E' }, night: { bg: '#301E28', name: '#FF9CC0', a: '#F2A0B4', b: '#8EDCD0', d: '#F0C68A' } },
    scene: (c, k) => `<path d="M140 100 H322" fill="none" stroke-width="2"/>` + k.g('cone', 188, 10, 3.6, -6, c.a) + k.g('sundae', 252, 34, 2.7, 0, c.b) + k.g('lolly', 152, 52, 1.8, -14, c.b)
      + k.g('cherry', 298, 20, 1.2, 0, c.red) + k.g('wafer', 300, 70, 1.2, 20, c.d)
      + [[236, 14, c.a], [246, 22, c.b], [170, 16, c.d], [312, 54, c.a], [228, 90, c.b], [160, 92, c.d]].map(([x, y, f], i) => `<path d="M${x} ${y} l${i % 2 ? 5 : -4} ${i % 3 ? 4 : -4}" fill="none" stroke="${f}" stroke-width="2.6"/>`).join(''),
    glyphs: {
      cone: ['FM7 11 L17 11 L12 22 Z', 'F' + C(12, 7.6, 5), 'LM8.6 13.6 L14 16.4 M10 17.4 L15.6 13 M10.6 13 L13.6 18.6', 'LM9.6 6 Q10.6 4.4 12.6 4.2'],
      sundae: ['FM4 10 L20 10 Q19 16 12 16 Q5 16 4 10 Z', 'LM12 16 L12 19.6 M8 21 L16 21 L12 19.6 Z', 'F' + C(8.6, 7.4, 3), 'F' + C(15.4, 7.4, 3), 'F' + C(12, 5, 3)],
      lolly: ['FM7.5 9 Q7.5 3 12 3 Q16.5 3 16.5 9 L16.5 15.5 L7.5 15.5 Z', 'LM12 15.5 L12 21.5', 'LM7.5 9 L16.5 9'],
      cherry: ['F' + C(12, 15, 5), 'LM12 10 Q12 5 16 3', 'LM10 13 Q10.6 11.6 12 11.4'],
      wafer: ['FM5 5 L19 5 L19 19 L5 19 Z', 'LM5 9.6 L19 9.6 M5 14.4 L19 14.4 M9.6 5 L9.6 19 M14.4 5 L14.4 19'],
      scoop: ['F' + C(12, 12, 7.5), 'LM7.6 9.6 Q9 7 12 6.6', 'LM6 15 Q8 17.4 10 15.6 Q12 17.6 14 15.6 Q16 17.4 18 15'],
      sprinkle: ['FM8 10 L16 10 Q18 12 16 14 L8 14 Q6 12 8 10 Z'],
      spoon: ['F' + E(12, 7, 4, 5), 'LM12 12 L12 21.5'],
    },
    stickers: [['cone', 'Ice cream cone', 'uncommon'], ['lolly', 'Ice lolly', 'common'], ['sundae', 'Sundae', 'common', 10]],
    papers: [
      { id: 'parlour', name: 'Ice cream parlour', rarity: 'epic', hue: 340, sat: 0.6, tile: ['cone', 'wafer', 'sundae', 'cherry', 'lolly', 'spoon'], anim: 'drift' },
      { id: 'sprinkles', name: 'Sprinkles', rarity: 'legendary', hue: 168, sat: 0.4, tile: ['scoop', 'sprinkle', 'cherry', 'sprinkle', 'scoop', 'wafer'],
        live: [{ g: 'sprinkle', n: 9000, size: 8, vx: 4, vy: 60, sway: 8, spin: 2.4, cols: { day: ['#F7A6BE', '#C2417A'], night: ['#D9708E', '#FFC6D8'] } },
          { g: 'sprinkle', n: 12000, size: 7, vx: -6, vy: 48, sway: 10, spin: 2, cols: { day: ['#FBE08A', '#B88A1E'], night: ['#D9B03A', '#FBEAA8'] } },
          { g: 'sprinkle', n: 15000, size: 7, vx: 8, vy: 54, sway: 6, spin: 2.8, cols: { day: ['#A6DCF2', '#3E86A6'], night: ['#5EA6C6', '#C6ECFA'] } }] },
    ],
    pencils: [{ n: 343, name: 'Melting scoop', day: '#D9588A', night: '#FF9EC2', rarity: 'epic', accent: '#FFF2E0', accentDay: '#F7DCB8', line: { base: 'band', g: 'scoop', every: 3, size: 1.15, side: 'top', grow: true } }],
    wins: [
      { slot: 'trace', id: 'scoops', name: 'Scoops', rarity: 'rare', sound: 'beads', g: 'scoop', every: 1, size: 2.1, cols: ['#F7A6BE', '#BFEADF', '#FBE8B8', '#C9A27A'], line: ['#E0A85E', '#F0C68A'] },
      { slot: 'fill', id: 'wafers', name: 'Wafers', rarity: 'rare', sound: 'cross', g: 'wafer', wash: 0.08, size: 0.36, each: 0.7 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 8], ['MEDIUM', 8], ['HARD', 4], ['t_TRIANGLE', 6], ['friends', 3], ['dailies', 8], ['noHints', 12], ['outline', 6]],
  },
  {
    key: 'summer28', id: 'summer-2028', kind: 'season', name: 'Summer', from: '2028-06-01', to: '2028-08-31',
    look: { at: [14, 46, 40], day: { bg: '#F7EFC2', name: '#B86A0E', a: '#F2B01E', b: '#6FA83E', d: '#4E9AB8' }, night: { bg: '#22281A', name: '#F7CD6A', a: '#F2C24B', b: '#8FC25E', d: '#8ECDE6' } },
    scene: (c, k) => sun(160, 76, 9, c.a, 0) + hill([94, 100, 96, 102], 'url(#evh-b)') + [[190, 30, 2.6, -4], [236, 22, 3, 3], [284, 34, 2.4, -2]].map(([x, y, s, t]) => k.g('sunflower', x, y, s, t, c.a)).join('')
      + k.g('dragonfly', 178, 0, 1.2, -16, c.d) + k.g('dragonfly', 266, 6, 1, 14, c.d) + k.g('jar', 148, 60, 1.4, 0, c.snow) + k.g('can', 216, 78, 1, 0, c.d) + star(304, 16, 2.6, c.a) + star(214, 10, 2, c.a),
    glyphs: {
      sunflower: ['F' + C(12, 4, 2.6), 'F' + C(16.4, 5.6, 2.6), 'F' + C(18, 10, 2.6), 'F' + C(16.4, 14.4, 2.6), 'F' + C(12, 16, 2.6), 'F' + C(7.6, 14.4, 2.6), 'F' + C(6, 10, 2.6), 'F' + C(7.6, 5.6, 2.6), 'D' + C(12, 10, 3.4), 'LM12 16 L12 23'],
      dragonfly: ['LM12 5 L12 21', 'F' + E(7, 9, 5, 1.8), 'F' + E(17, 9, 5, 1.8), 'F' + E(7.6, 12.6, 4.2, 1.5), 'F' + E(16.4, 12.6, 4.2, 1.5), 'D' + C(12, 4.6, 1.4)],
      jar: ['FM7 8 L17 8 Q19 9 19 11 L19 19 Q19 21 17 21 L7 21 Q5 21 5 19 L5 11 Q5 9 7 8 Z', 'FM7.6 4.6 L16.4 4.6 L16.4 8 L7.6 8 Z', 'D' + C(10, 13, 1), 'D' + C(14.6, 16, 1), 'D' + C(12, 18, 0.8)],
      can: ['FM6 9 L16 9 L16 19.5 L6 19.5 Z', 'LM16 12 L21.5 7.5 M20 6.4 L22.6 9', 'LM6 11 Q1.6 11.5 2.2 15 Q2.8 17.6 6 17', 'LM8 9 Q11 5.4 14 9'],
      lemon: ['FM3.5 12 Q7 5 12 5 Q17 5 20.5 12 Q17 19 12 19 Q7 19 3.5 12 Z', 'LM9 9.6 Q10.4 8 12.6 8'],
      hat: ['FM7 14 Q7 6 12 6 Q17 6 17 14 Z', 'FM2.5 15.6 Q12 11 21.5 15.6 Q12 20 2.5 15.6 Z', 'LM7.4 12 L16.6 12'],
      tomato: ['F' + C(12, 13.4, 7), 'FM12 7 L9 4.6 L11 7.6 L7.4 8 L11 9 L12 11.6 L13 9 L16.6 8 L13 7.6 L15 4.6 Z'],
      firefly: ['F' + E(12, 14, 3, 5), 'F' + E(8, 9.6, 3.4, 2), 'F' + E(16, 9.6, 3.4, 2), 'D' + C(12, 7.6, 1.5)],
      glow: ['F' + C(12, 12, 4.5)],
      hammock: ['LM2.5 6 Q12 22 21.5 6', 'FM4.6 9.6 Q12 20 19.4 9.6 Q12 13 4.6 9.6 Z'],
      pea: ['FM3 10 Q12 6 21 10 Q12 20 3 10 Z', 'D' + C(8, 11.4, 1.5), 'D' + C(12, 12.4, 1.7), 'D' + C(16, 11.4, 1.5)],
      snail: ['F' + C(13.5, 12, 5.5), 'LM13.5 12 Q15.5 11 15 13 Q14 15 12 14 Q10 12 12 9.8 Q15 8.4 17 11', 'LM2.5 18.5 L20 18.5 Q21.5 18.5 20.5 17', 'LM5 18.5 Q4 14 6.5 13.5 M5.2 13 L4.2 10.5 M7 13 L7.6 10.6'],
      petal: ['FM12 4 Q18 10 12 20 Q6 10 12 4 Z'],
    },
    stickers: [['dragonfly', 'Dragonfly', 'rare'], ['sunflower', 'Sunflower', 'uncommon'], ['lemon', 'Lemon', 'uncommon'], ['tomato', 'Tomato', 'common'], ['hat', 'Sun hat', 'common'], ['jar', 'Firefly jar', 'common', 5], ['pea', 'Pea pod', 'common', 12]],
    papers: [
      { id: 'fireflydusk', name: 'Firefly dusk', rarity: 'legendary', hue: 236, dark: { paper: '#222A44', paperShade: '#2A3350', card: '#2F3856', ruling: 'rgba(180,190,240,0.13)' }, tile: ['jar', 'firefly', 'sunflower', 'firefly', 'hammock', 'firefly'],
        live: [{ g: 'glow', n: 14000, size: 6, vx: 6, vy: -8, sway: 26, a: 0.9, light: true, bare: true, deep: true, cols: { day: ['#FBF2A0', '#E6D05E'], night: ['#FBF2A0', '#E6D05E'] } },
          { g: 'firefly', n: 60000, size: 11, light: true, vx: -12, vy: -4, sway: 18, cols: { day: ['#F7E08A', '#8A8EC6'], night: ['#F7E08A', '#8A8EC6'] } }] },
      { id: 'sunflowerfield', name: 'Sunflower field', rarity: 'epic', hue: 48, sat: 0.7, tile: ['sunflower', 'petal', 'sunflower', 'dragonfly', 'petal', 'sunflower'], anim: 'fall' },
      { id: 'veggiepatch', name: 'Veggie patch', rarity: 'rare', hue: 100, sat: 0.42, tile: ['tomato', 'pea', 'can', 'tomato', 'snail', 'pea'] },
      { id: 'lemonade', name: 'Lemonade', rarity: 'uncommon', hue: 58, sat: 0.55, tile: ['lemon', 'hat', 'lemon', 'jar', 'lemon', 'hat'] },
    ],
    pencils: [
      { n: 344, name: 'Sunflower row', day: '#D99A0C', night: '#F7D05E', rarity: 'epic', accent: '#6E4A1E', accentDay: '#5A3A14', line: { base: 'line', g: 'sunflower', every: 3.6, size: 1.4, side: 'top', grow: true } },
      { n: 345, name: 'Pea vine', day: '#4E962E', night: '#A2E080', rarity: 'epic', accent: '#DCF2B0', accentDay: '#A6CC5E', line: { base: 'wave', g: 'pea', every: 3.4, size: 1.2, side: 'hang', grow: true } },
      { n: 346, name: 'Dragonfly dash', day: '#2E8AA8', night: '#86D6F0', rarity: 'rare', accent: '#E0F6FF', accentDay: '#A6DCEE', line: { base: 'dash', g: 'dragonfly', every: 4.6, size: 1.3, side: 'on' } },
      { n: 347, name: 'Lemon slices', day: '#B8A00C', night: '#F2E46A', rarity: 'rare', accent: '#FFFBD0', accentDay: '#F2E88A', gift: 20, line: { base: 'dots', g: 'lemon', every: 4, size: 1.15, side: 'on' } },
    ],
    wins: [
      { slot: 'trace', id: 'glowtrail', name: 'Glow trail', rarity: 'rare', sound: 'glow', g: 'glow', every: 1, size: 1.6, cols: ['#FBF2A0', '#F7E08A', '#FFFFFF'], line: ['#B8A00C', '#F2E46A'] },
      { slot: 'fill', id: 'sunflowers', name: 'Sunflowers', rarity: 'epic', sound: 'sunbeam', g: 'sunflower', wash: 0.1, size: 0.42, each: 0.85 },
      { slot: 'show', id: 'fireflyjar', name: 'Open the jar', rarity: 'epic', sound: 'fireflies', gs: ['glow', 'firefly'], cols: ['#FBF2A0', '#F7E08A', '#F2C24B', '#FFFFFF'], move: 'lanterns', count: 0.4, spread: 3200, size: 1.3, spin: 'sway', ms: 7200, still: 4200 },
      { slot: 'show', id: 'dragonflies', name: 'Dragonflies', rarity: 'rare', sound: 'butterfly', gs: ['dragonfly'], cols: ['#4E9AB8', '#6FA83E', '#B58BD9', '#F2B01E'], move: 'butterfly', count: 0.14, spread: 2600, size: 2.4, spin: 'sway', ms: 6500, still: 3200 },
    ],
    pings: { id: 'sunflowers', name: 'Sunflowers', rarity: 'epic', own: 'lemon',
      body: [...[0, 40, 80, 120, 160, 200, 240, 280, 320].map(a => 'F' + C(+(12 + 7.6 * Math.cos(a * Math.PI / 180)).toFixed(1), +(12.5 + 7.6 * Math.sin(a * Math.PI / 180)).toFixed(1), 2.7)), 'W' + C(12, 12.5, 6.2)],
      face: { lx: 9.7, rx: 14.3, ey: 11.4, mx: 12, my: 14.6, k: 0.95 }, arms: [[5.4, 15], [18.6, 15]] },
    tasks: [['solve', 75], ['EASY', 20], ['MEDIUM', 22], ['HARD', 12], ['clean', 25], ['noHints', 38], ['dailies', 28], ['t_HEX', 10], ['t_TRIANGLE', 12], ['t_CAIRO', 10],
      ['#shapes', 4], ['outline', 12], ['o_ROUND', 6], ['o_STAR', 6], ['o_PLUS', 5], ['o_RING', 5], ['o_HEART', 5], ['big', 5], ['friends', 5], ['t_SQUARE', 15]],
  },
];
