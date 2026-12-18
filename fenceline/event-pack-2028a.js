// Event packs, January to March 2028 and Spring 2028 (docs/event-packs.md says what every field means).
// Pure data: each pack is one event with everything drawn for it. Only ever add packs at the end of a file, and
// never change a pack's ids or a pencil's number once it has shipped (players own them by id).
import { C, E, hill, cloud, sun, flake } from './event-glyph.js';

export const PACKS_2028A = [
  {
    key: 'cocoa', id: 'cocoa-2028', kind: 'month', name: 'Hot cocoa', from: '2028-01-01', to: '2028-01-31',
    look: { at: [16, 50, 42], day: { bg: '#EFE0D2', name: '#6E3A22', a: '#8A4A2E', b: '#C8485A', d: '#E8C89A' }, night: { bg: '#2E201A', name: '#E8B08A', a: '#C98A66', b: '#F28A96', d: '#F4DEB8' } },
    scene: (c, k) => `<path d="M140 102 H322" fill="none" stroke-width="2"/>` + k.g('cup', 196, 26, 3.2, 0, 'url(#evh-b)') + k.g('steam', 208, 0, 1.6, 0, c.snow)
      + k.g('whisk', 280, 34, 2.2, 16, c.snow) + k.g('mallow', 156, 76, 1.1, -12, c.snow) + k.g('mallow', 174, 84, 0.8, 20, c.snow) + k.g('cookie', 266, 78, 1.1, 0, c.d)
      + k.g('stick', 292, 62, 1.3, -24, c.a) + flake(300, 20, 4, c.snow) + flake(250, 14, 3, c.snow),
    glyphs: {
      cup: ['FM4.5 8 L17 8 Q17 20.5 10.8 20.5 Q4.5 20.5 4.5 8 Z', 'LM17 10.4 Q21.6 10 21 13.6 Q20.4 16.4 16.4 16', 'F' + C(8.4, 8, 1.9), 'F' + C(12.6, 7.6, 1.9), 'LM7.6 13 L9 14.6 L10.6 13 L12.2 14.6 L13.8 13'],
      steam: ['LM9 20 Q5 16 9 12 Q13 8 9 4', 'LM15 20 Q11 16 15 12 Q19 8 15 4'],
      mallow: ['FM6 8 Q12 5.6 18 8 L18 16 Q12 18.4 6 16 Z', 'LM6 8 Q12 10.4 18 8'],
      whisk: ['FM12 12 Q5.6 8 7.6 4 Q12 1.6 16.4 4 Q18.4 8 12 12 Z', 'LM12 12 Q9.6 7 12 3 Q14.4 7 12 12', 'LM12 12 L12 21.5'],
      cookie: ['F' + C(12, 12, 8), 'D' + C(9, 9.4, 1.1), 'D' + C(14.6, 9, 1.1), 'D' + C(12, 13.4, 1.1), 'D' + C(8.4, 15, 1.1), 'D' + C(15.6, 14.6, 1.1)],
      stick: ['FM10 3 L14 3 L14 21 L10 21 Z', 'LM10 6 L14 8 M10 10 L14 12 M10 14 L14 16 M10 18 L14 20'],
      bean: ['F' + E(12, 12, 4.6, 7), 'LM12 5.6 Q9.6 12 12 18.4'],
    },
    stickers: [['cup', 'Cocoa cup', 'uncommon'], ['cookie', 'Cookie', 'common'], ['whisk', 'Whisk', 'common', 10]],
    papers: [{ id: 'cocoaswirl', name: 'Cocoa swirl', rarity: 'epic', hue: 22, sat: 0.42, tile: ['cup', 'mallow', 'bean', 'cookie', 'stick', 'mallow'], anim: 'rise' }],
    pencils: [
      { n: 332, name: 'Cinnamon stick', day: '#8C4A22', night: '#E0A074', rarity: 'epic', accent: '#F4DEB8', accentDay: '#D9B68A', line: { base: 'band', g: 'mallow', every: 3.4, size: 1.05, side: 'on', grow: true } },
      { n: 333, name: 'Rising steam', day: '#7E6A62', night: '#E6D6CC', rarity: 'legendary', accent: '#FFFFFF', accentDay: '#C9B8AE', line: { base: 'line', g: 'steam', every: 3.6, size: 1.3, side: 'on', move: 'float', period: 3000 } },
    ],
    wins: [
      { slot: 'trace', id: 'mallowtrail', name: 'Marshmallow trail', rarity: 'rare', sound: 'beads', g: 'mallow', every: 1, size: 2, cols: ['#FFFFFF', '#FBE6EA', '#F4DEB8'], line: ['#8C4A22', '#E0A074'] },
      { slot: 'fill', id: 'cocoabeans', name: 'Cocoa beans', rarity: 'rare', sound: 'dots', g: 'bean', wash: 0.1, size: 0.36, each: 0.8 },
    ],
    tasks: [['solve', 22], ['clean', 7], ['EASY', 8], ['MEDIUM', 8], ['HARD', 3], ['o_ROUND', 4], ['t_SQUARE', 6], ['dailies', 7], ['noHints', 12], ['outline', 5]],
  },
  {
    key: 'crafts', id: 'crafts-2028', kind: 'month', name: 'Paper crafts', from: '2028-02-01', to: '2028-02-29',
    look: { at: [14, 44, 34], day: { bg: '#F5E8F0', name: '#7A3E9A', a: '#E05A8A', b: '#4EA6A6', d: '#F2B63A' }, night: { bg: '#2A1E30', name: '#D6A0F2', a: '#F28AB0', b: '#7FD0CC', d: '#F2CB66' } },
    scene: (c, k) => k.g('crane', 198, 16, 3, -8, c.snow) + k.g('crane', 262, 8, 1.8, 10, 'url(#evh-b)') + k.g('fan', 150, 60, 1.7, 0, 'url(#evh-a)')
      + k.g('snip', 232, 64, 1.7, 30, c.snow) + k.g('pboat', 276, 68, 1.6, 0, c.d) + k.g('glue', 292, 50, 1.1, 8, c.b)
      + `<path d="M140 104 Q180 96 220 104 T322 100" fill="none" stroke="${c.a}" stroke-dasharray="5 4"/>`,
    glyphs: {
      crane: ['FM2.5 8 L9 12 L12 4.5 L15 12 L21.5 9 L16 17.4 L8.6 17.4 Z', 'LM9 12 L15 12 M12 4.5 L12 12', 'LM8.6 17.4 L5 21 M2.5 8 L4.4 6.4'],
      fan: ['FM12 20 L3 10 Q7 4.4 12 4.4 Q17 4.4 21 10 Z', 'LM12 20 L7 5.6 M12 20 L12 4.4 M12 20 L17 5.6'],
      snip: ['F' + C(7, 17.4, 2.8), 'F' + C(17, 17.4, 2.8), 'LM8.6 15 L16.6 3.4 M15.4 15 L7.4 3.4'],
      pboat: ['FM2.5 13 L21.5 13 L17 19.6 L7 19.6 Z', 'FM12 4 L17.6 13 L6.4 13 Z', 'LM12 4 L12 13'],
      glue: ['FM8 9 L16 9 L16 21 L8 21 Z', 'FM9.6 5 L14.4 5 L14.4 9 L9.6 9 Z', 'LM12 5 L12 2.6', 'LM10 13 L14 13 M10 16 L14 16'],
      chain: ['F' + E(8, 12, 5, 3.4), 'F' + E(16, 12, 5, 3.4)],
      snowcut: ['FM12 2.5 L14 8.6 L19.6 5.4 L16.4 11 L21.5 12 L16.4 13 L19.6 18.6 L14 15.4 L12 21.5 L10 15.4 L4.4 18.6 L7.6 13 L2.5 12 L7.6 11 L4.4 5.4 L10 8.6 Z', 'D' + C(12, 12, 1.4)],
      fold: ['FM4 6 L20 6 L16 12 L20 18 L4 18 L8 12 Z', 'LM8 12 L16 12'],
    },
    stickers: [['crane', 'Paper crane', 'uncommon'], ['pboat', 'Paper boat', 'common'], ['fan', 'Paper fan', 'common', 10]],
    papers: [{ id: 'origami', name: 'Origami', rarity: 'epic', hue: 300, sat: 0.4, tile: ['crane', 'fold', 'fan', 'snowcut', 'pboat', 'crane'], anim: 'drift' }],
    pencils: [{ n: 334, name: 'Paper chain', day: '#8A4AA8', night: '#DCA6F5', rarity: 'epic', accent: '#F7D0E0', accentDay: '#F2A6C4', line: { base: 'thin', g: 'chain', every: 2.2, size: 1.3, side: 'on', grow: true } }],
    wins: [
      { slot: 'trace', id: 'cutouts', name: 'Cut-outs', rarity: 'rare', sound: 'stitch', g: 'snowcut', every: 2, size: 2.4, cols: ['#FFFFFF', '#F7D0E0', '#BFEAE6', '#FBE6A8'], line: ['#8A4AA8', '#DCA6F5'] },
      { slot: 'fill', id: 'folds', name: 'Folds', rarity: 'rare', sound: 'mosaic', g: 'fold', wash: 0.08, size: 0.4, each: 0.8 },
      { slot: 'show', id: 'cranes', name: 'A thousand cranes', rarity: 'legendary', sound: 'birds', gs: ['crane'], cols: ['#E05A8A', '#4EA6A6', '#F2B63A', '#FFFFFF', '#B58BD9'], move: 'planes', count: 0.24, spread: 3400, size: 2.4, spin: 'sway', ms: 7500, still: 3800 },
    ],
    tasks: [['solve', 22], ['clean', 7], ['EASY', 6], ['MEDIUM', 8], ['HARD', 3], ['o_DIAMOND', 4], ['t_TRIANGLE', 5], ['dailies', 7], ['noHints', 12], ['#shapes', 3]],
  },
  {
    key: 'rain', id: 'rainydays-2028', kind: 'month', name: 'Rainy days', from: '2028-03-01', to: '2028-03-31',
    look: { at: [14, 42, 31], day: { bg: '#DDE4EC', name: '#3E5A7A', a: '#F2C02E', b: '#6E8EAE', d: '#D9503F' }, night: { bg: '#1C2430', name: '#A6C2E0', a: '#F7D25E', b: '#56708E', d: '#F08A7A' } },
    scene: (c, k) => cloud(196, 30, 62, c.snow) + cloud(288, 26, 46, c.snow) + hill([104, 100, 104, 98], 'url(#evh-b)')
      + [[176, 34], [190, 44], [206, 36], [224, 46], [272, 32], [290, 42], [306, 34], [240, 30]].map(([x, y]) => `<path d="M${x} ${y} l-3 9" fill="none" stroke="${c.blue}"/>`).join('')
      + k.g('boot', 176, 62, 1.8, 0, c.a) + k.g('boot', 200, 64, 1.8, 0, c.a) + k.g('brolly', 234, 38, 2.4, 10, 'url(#evh-a)') + k.g('frog', 286, 72, 1.3, 0, c.green) + k.g('puddle', 140, 86, 1.4, 0, c.blue),
    glyphs: {
      boot: ['FM8 3 L14.6 3 L14.6 13 Q20.5 14 20.5 18 L20.5 20.5 L8 20.5 Z', 'LM8 6 L14.6 6', 'LM8 18 L20.5 18'],
      brolly: ['FM3 12 Q4 4.5 12 4.5 Q20 4.5 21 12 Q18.8 10.4 16.5 12 Q14.2 10.4 12 12 Q9.8 10.4 7.5 12 Q5.2 10.4 3 12 Z', 'LM12 12 L12 19.5 Q12 21.6 10 21.6 Q8.4 21.6 8.4 20', 'LM12 4.5 L12 3'],
      frog: ['FM4 14 Q4 8.6 12 8.6 Q20 8.6 20 14 Q20 19.6 12 19.6 Q4 19.6 4 14 Z', 'F' + C(7.6, 7.6, 2.5), 'F' + C(16.4, 7.6, 2.5), 'D' + C(7.6, 7.4, 0.9), 'D' + C(16.4, 7.4, 0.9), 'LM8 14.6 Q12 17.4 16 14.6'],
      puddle: ['F' + E(12, 14, 9.5, 4), 'LM7 14 Q9.6 12.4 12 14 M13.6 15.4 Q15.6 14.4 17.4 15.4'],
      drop: ['FM12 3.5 Q18 12 17 15.5 Q16 20.5 12 20.5 Q8 20.5 7 15.5 Q6 12 12 3.5 Z', 'LM9.6 15 Q9.8 17.4 11.6 18'],
      raincloud: ['FM6.5 14 Q3 14 3.5 10.8 Q4 8 7 8.4 Q7.6 4.4 11.6 4.6 Q15 4.8 15.8 7.6 Q19.6 7 20.4 10.4 Q21 14 17.5 14 Z', 'LM8 16.6 L7 20 M12 16.6 L11 20 M16 16.6 L15 20'],
      lboat: ['FM3 14 L21 14 L17 19.6 L7 19.6 Z', 'FM12 5 Q17 9 12 14 Q9 10 12 5 Z', 'LM12 5 L12 14'],
      ripple: ['LM5 12 Q12 7 19 12', 'LM8 16 Q12 13 16 16', 'D' + C(12, 18.6, 0.9)],
    },
    stickers: [['boot', 'Rain boot', 'uncommon'], ['frog', 'Frog', 'common'], ['raincloud', 'Rain cloud', 'common', 10]],
    papers: [
      { id: 'wellies', name: 'Wellies', rarity: 'epic', hue: 46, sat: 0.6, tile: ['boot', 'drop', 'brolly', 'puddle', 'frog', 'drop'], anim: 'fall' },
      { id: 'downpour', name: 'Downpour', rarity: 'legendary', hue: 212, sat: 0.28, tile: ['raincloud', 'ripple', 'drop', 'puddle', 'ripple', 'raincloud'],
        live: [{ g: 'drop', n: 4200, size: 8, vx: -30, vy: 210, cols: { day: ['#C4D6E8', '#5E7FA6'], night: ['#5E7FA6', '#C4DCF2'] } },
          { g: 'lboat', n: 120000, size: 15, vx: 14, vy: 2, sway: 5, cols: { day: ['#F7D25E', '#B88A1E'], night: ['#D9B03A', '#FBE6A0'] } }] },
    ],
    pencils: [{ n: 335, name: 'Puddle hop', day: '#4A6E96', night: '#A8C8EC', rarity: 'epic', accent: '#F7D25E', accentDay: '#E0B02A', line: { base: 'dash', g: 'boot', every: 4, size: 1.3, side: 'top', grow: true } }],
    wins: [
      { slot: 'trace', id: 'ripples', name: 'Ripples', rarity: 'rare', sound: 'fish', g: 'ripple', every: 1, size: 2.2, cols: ['#C4DCF2', '#8EB6DC', '#E6F2FF'], line: ['#4A6E96', '#A8C8EC'] },
      { slot: 'fill', id: 'puddles', name: 'Puddle jumping', rarity: 'rare', sound: 'pond', g: 'puddle', wash: 0.1, size: 0.44, each: 0.7 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 6], ['MEDIUM', 8], ['HARD', 4], ['o_RING', 4], ['t_CAIRO', 5], ['dailies', 8], ['noHints', 12], ['outline', 6]],
  },
  {
    key: 'spring28', id: 'spring-2028', kind: 'season', name: 'Spring', from: '2028-03-01', to: '2028-05-31',
    look: { at: [14, 48, 44], day: { bg: '#F2EECF', name: '#6E8A1E', a: '#F2A02E', b: '#8FB84E', d: '#B58BD9' }, night: { bg: '#262A16', name: '#C6DC7A', a: '#F7B85E', b: '#A6CC6E', d: '#CDB0F0' } },
    scene: (c, k) => sun(292, 22, 11, c.a) + hill([96, 102, 92, 100], 'url(#evh-b)') + k.g('duck', 180, 54, 2, 0, c.gold) + k.g('duckling', 216, 70, 1, 0, c.gold) + k.g('duckling', 236, 72, 1, 0, c.gold)
      + k.g('fly', 150, 12, 1.5, -14, c.d) + k.g('fly', 246, 14, 1.1, 12, c.a) + k.g('crocus', 268, 62, 1.6, -4, c.d) + k.g('crocus', 292, 66, 1.3, 6, c.d) + k.g('lamb', 140, 66, 1.3, 0, c.snow) + cloud(232, 46, 30, c.snow),
    glyphs: {
      fly: ['FM12 12 Q5 3 3.5 8.6 Q3 13 12 12 Z', 'FM12 12 Q19 3 20.5 8.6 Q21 13 12 12 Z', 'FM12 12 Q6 13 6.6 17.6 Q9.6 20 12 12 Z', 'FM12 12 Q18 13 17.4 17.6 Q14.4 20 12 12 Z', 'LM12 7 L12 18 M12 7 L10.4 4.4 M12 7 L13.6 4.4'],
      duck: ['FM4 13 Q4 19.6 11 19.6 L17 19.6 Q21 19.6 21 15 L15.6 15 Q15.6 13 13 13 Z', 'F' + C(15.6, 8.6, 3.8), 'FM19 8 L22.4 9 L19 10.4 Z', 'D' + C(16.4, 7.8, 0.7), 'LM8 15.6 Q10.6 17.6 13 15.6'],
      duckling: ['F' + C(11, 15, 5), 'F' + C(15.6, 9, 3.2), 'FM18.4 8.6 L21.4 9.4 L18.4 10.6 Z', 'D' + C(16.2, 8.4, 0.6)],
      crocus: ['FM12 3 Q16 7 15 12 Q14 14 12 14 Q10 14 9 12 Q8 7 12 3 Z', 'LM12 5.6 L12 14', 'LM12 14 L12 22', 'LM12 20 Q8 18 7 13.4 M12 19 Q16 17 17 12.6'],
      lamb: ['F' + C(8, 10.4, 3.2), 'F' + C(12, 8.6, 3.4), 'F' + C(16, 10.4, 3.2), 'F' + C(9, 14.4, 3.2), 'F' + C(15, 14.4, 3.2), 'F' + E(5.4, 12.6, 2.4, 2.9), 'LM9.6 17.4 L9.6 21 M14.6 17.4 L14.6 21', 'D' + C(4.8, 12, 0.6)],
      clover: ['F' + C(12, 7.5, 3.4), 'F' + C(7.8, 12.6, 3.4), 'F' + C(16.2, 12.6, 3.4), 'LM12 12 Q12 18 15 21.5'],
      bug: ['F' + C(12, 13, 6.5), 'LM12 6.5 L12 19.5', 'D' + C(9, 11, 1.1), 'D' + C(15, 11, 1.1), 'D' + C(9.6, 15.6, 1.1), 'D' + C(14.4, 15.6, 1.1), 'LM10 6.8 L8.6 4 M14 6.8 L15.4 4'],
      wand: ['F' + C(15, 9, 5.5), 'LM11 13 L3.5 20.5', 'LM13 7 Q14 5.6 16 5.6'],
      seedhead: ['LM12 21.5 L12 11', 'LM12 11 L12 3.5 M12 11 L6 5.4 M12 11 L18 5.4 M12 11 L4 10 M12 11 L20 10', 'D' + C(12, 3.5, 1), 'D' + C(6, 5.4, 1), 'D' + C(18, 5.4, 1), 'D' + C(4, 10, 1), 'D' + C(20, 10, 1)],
      rainbow: ['LM3 18 Q3 6 12 6 Q21 6 21 18', 'LM6.4 18 Q6.4 9.4 12 9.4 Q17.6 9.4 17.6 18', 'LM9.8 18 Q9.8 12.8 12 12.8 Q14.2 12.8 14.2 18'],
      wing: ['FM3 14 Q10 2 21 6 Q16 16 3 14 Z', 'LM3 14 Q12 9 21 6'],
      wheat: ['LM12 22 L12 8', 'FM12 8 Q9 6 12 3 Q15 6 12 8 Z', 'FM12 12 Q8 11 8.6 7.4 Q12 8 12 12 Z', 'FM12 12 Q16 11 15.4 7.4 Q12 8 12 12 Z', 'FM12 16 Q8 15 8.6 11.4 Q12 12 12 16 Z', 'FM12 16 Q16 15 15.4 11.4 Q12 12 12 16 Z'],
    },
    stickers: [['fly', 'Butterfly', 'rare'], ['duck', 'Duck', 'uncommon'], ['lamb', 'Lamb', 'uncommon'], ['bug', 'Ladybird', 'common'], ['clover', 'Clover', 'common'], ['crocus', 'Crocus', 'common', 5], ['rainbow', 'Rainbow', 'common', 12]],
    papers: [
      { id: 'meadowwings', name: 'Meadow wings', rarity: 'legendary', hue: 70, sat: 0.4, tile: ['clover', 'seedhead', 'crocus', 'clover', 'bug', 'seedhead'],
        live: [{ g: 'fly', n: 38000, deep: true, size: 13, vx: 20, vy: -10, sway: 26, bob: 14, flip: 3, flipX: true, cols: { day: ['#E2C8F7', '#8A5EB8'], night: ['#9A76C6', '#E8D2FA'] } },
          { g: 'fly', n: 52000, deep: true, size: 10, vx: -16, vy: -6, sway: 22, bob: 11, flip: 3.4, flipX: true, cols: { day: ['#FBD08A', '#C4821E'], night: ['#D99A3A', '#FCE2B0'] } }] },
      { id: 'duckpond', name: 'Duck pond', rarity: 'epic', hue: 178, sat: 0.42, tile: ['duck', 'duckling', 'wing', 'duckling', 'clover', 'duck'], anim: 'swim' },
      { id: 'crocuses', name: 'Crocuses', rarity: 'rare', hue: 276, sat: 0.4, tile: ['crocus', 'bug', 'crocus', 'clover', 'crocus', 'fly'] },
      { id: 'dandelionclock', name: 'Dandelion clock', rarity: 'uncommon', hue: 58, sat: 0.4, tile: ['seedhead', 'wing', 'seedhead', 'wheat', 'seedhead', 'wing'] },
    ],
    pencils: [
      { n: 336, name: 'Clover chain', day: '#5A8A1E', night: '#B6E07A', rarity: 'epic', accent: '#DCF2B0', accentDay: '#A6CC5E', line: { base: 'line', g: 'clover', every: 3, size: 1.2, side: 'alt', grow: true } },
      { n: 337, name: 'Ladybird walk', day: '#C8322E', night: '#FF8E86', rarity: 'epic', accent: '#3A2E28', accentDay: '#2E2420', line: { base: 'thin', g: 'bug', every: 3.6, size: 1.15, side: 'on', grow: true } },
      { n: 338, name: 'Crocus bed', day: '#7E52B8', night: '#C6A6F5', rarity: 'rare', accent: '#F7D25E', accentDay: '#E0B02A', line: { base: 'dash', g: 'crocus', every: 4.4, size: 1.5, side: 'top' } },
      { n: 339, name: 'Duck line', day: '#D9A01E', night: '#F7D46E', rarity: 'rare', accent: '#F28A2E', accentDay: '#E0701E', gift: 20, line: { base: 'wave', g: 'duckling', every: 4, size: 1.3, side: 'top' } },
    ],
    wins: [
      { slot: 'trace', id: 'seedheads', name: 'Dandelion seeds', rarity: 'rare', sound: 'vine', g: 'seedhead', every: 2, size: 2.3, cols: ['#FFFFFF', '#F4F0D8', '#E6E0B8'], line: ['#5A8A1E', '#B6E07A'] },
      { slot: 'fill', id: 'cloverfield', name: 'Clover field', rarity: 'epic', sound: 'meadow', g: 'clover', wash: 0.1, size: 0.4, each: 0.9 },
      { slot: 'show', id: 'flutter', name: 'Flutter by', rarity: 'epic', sound: 'butterfly', gs: ['fly'], cols: ['#B58BD9', '#F2A02E', '#E0679A', '#5B8FD9', '#FFFFFF'], move: 'butterfly', count: 0.22, spread: 3000, size: 2.3, spin: 'flip', ms: 7000, still: 3600 },
      { slot: 'show', id: 'soapbubbles', name: 'Soap bubbles', rarity: 'rare', sound: 'bubbles', gs: ['wand'], cols: ['#BFE6F2', '#E2C8F7', '#FBD0DC', '#FFFFFF'], move: 'bubbles', count: 0.12, spread: 2600, size: 2.2, spin: 'sway', ms: 6500, still: 3000 },
    ],
    pings: { id: 'ducklings', name: 'Ducklings', rarity: 'epic', own: 'clover',
      body: ['FM4.6 13 Q4.6 5.6 12 5.6 Q19.4 5.6 19.4 13 Q19.4 20.4 12 20.4 Q4.6 20.4 4.6 13 Z', 'LM11 5.6 Q10 3.4 12 2.6 M12.6 5.6 Q13.4 4 15 4.4'],
      face: { lx: 9.3, rx: 14.7, ey: 11, mx: 12, my: 14.2, k: 0.9 }, arms: [[5.2, 14.6], [18.8, 14.6]] },
    tasks: [['solve', 75], ['EASY', 20], ['MEDIUM', 22], ['HARD', 12], ['clean', 25], ['noHints', 38], ['dailies', 28], ['t_HEX', 12], ['t_TRIANGLE', 10], ['t_CAIRO', 10],
      ['#shapes', 4], ['outline', 12], ['o_HEART', 6], ['o_PLUS', 6], ['o_ROUND', 5], ['o_DIAMOND', 5], ['o_STAR', 5], ['big', 5], ['friends', 5], ['t_SQUARE', 15]],
  },
];
