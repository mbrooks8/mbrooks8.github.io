// Event packs, October to December 2028 and Winter 2028 (docs/event-packs.md says what every field means).
// Pure data: each pack is one event with everything drawn for it. Only ever add packs at the end of a file, and
// never change a pack's ids or a pencil's number once it has shipped (players own them by id).
import { C, E, S, hill, flake, star } from './event-glyph.js';

export const PACKS_2028D = [
  {
    key: 'shrooms', id: 'mushrooms-2028', kind: 'month', name: 'Mushroom forest', from: '2028-10-01', to: '2028-10-31',
    look: { at: [14, 40, 26], day: { bg: '#E2E8D2', name: '#7A3A2A', a: '#C8483A', b: '#5E8A5A', d: '#C99A5E' }, night: { bg: '#1E2620', name: '#F29A86', a: '#F2786A', b: '#4A7250', d: '#E6C08A' } },
    scene: (c, k) => hill([98, 102, 96, 100], 'url(#evh-b)') + k.g('cap', 196, 22, 3.4, 0, 'url(#evh-a)') + k.g('cap', 252, 46, 2.2, 6, c.a) + k.g('tall', 286, 40, 2.4, 0, c.d) + k.g('tall', 160, 54, 1.7, -4, c.d)
      + k.g('fern', 228, 70, 1.3, 20, c.green) + k.g('fern', 140, 74, 1.1, -20, c.green) + k.g('snail', 300, 82, 0.9, 0, c.snow) + star(240, 22, 2, c.gold) + star(276, 14, 2.6, c.gold) + star(304, 20, 2, c.gold),
    glyphs: {
      cap: ['FM2.5 12.6 Q3 3.5 12 3.5 Q21 3.5 21.5 12.6 Q12 10.6 2.5 12.6 Z', 'FM9.4 11.6 L14.6 11.6 Q14 16 15.6 20.5 L8.4 20.5 Q10 16 9.4 11.6 Z', 'F' + C(8, 8, 1.5), 'F' + C(13, 6.4, 1.8), 'F' + C(17, 9.4, 1.3), 'LM9.6 14.6 Q12 15.6 14.4 14.6'],
      tall: ['FM6 9 Q12 0.6 18 9 Z', 'FM10.6 9 L13.4 9 L14 21 L10 21 Z', 'LM8 9 L8.6 10.6 M11 9 L11 10.6 M13.6 9 L13.4 10.6 M16 9 L15.4 10.6'],
      puff: ['F' + C(12, 11, 6.5), 'FM10 17 L14 17 L14.6 21 L9.4 21 Z', 'D' + C(10, 9, 0.7), 'D' + C(14, 10.6, 0.7), 'D' + C(11.6, 13, 0.7)],
      fern: ['LM12 22 Q12 12 14 3', 'LM12.2 18 L7 15.6 M12.4 14.6 L7.6 11.6 M12.8 11 L9 8 M13.2 7.6 L10.6 5 M12.2 18 L17 16.6 M12.6 14.6 L17.4 12.6 M13 11 L17 9 M13.4 7.6 L16.4 6'],
      snail: ['F' + C(13.5, 12, 5.5), 'LM13.5 12 Q15.5 11 15 13 Q14 15 12 14 Q10 12 12 9.8 Q15 8.4 17 11', 'LM2.5 18.5 L20 18.5 Q21.5 18.5 20.5 17', 'LM5 18.5 Q4 14 6.5 13.5 M5.2 13 L4.2 10.5 M7 13 L7.6 10.6'],
      moss: ['FM3 18 Q4 12 8 13 Q9 8.6 13 10 Q16 7 18.6 11 Q21.6 12 21 18 Z'],
      spore: ['F' + C(12, 12, 4.4)],
      glowcap: ['FM5 13 Q5 5 12 5 Q19 5 19 13 Z', 'LM12 13 L12 20.5', 'LM8 13 L8 14.6 M16 13 L16 14.6'],
      basket: ['FM4 11 L20 11 L18 20 L6 20 Z', 'LM6 11 Q12 0.5 18 11', 'LM5 14 L19 14 M5.6 17 L18.4 17'],
    },
    stickers: [['cap', 'Red cap', 'uncommon'], ['puff', 'Puffball', 'common'], ['fern', 'Fern', 'common', 10]],
    papers: [{ id: 'mossyfloor', name: 'Mossy floor', rarity: 'epic', hue: 112, sat: 0.34, tile: ['cap', 'fern', 'tall', 'moss', 'puff', 'snail'], anim: 'rise' }],
    pencils: [
      { n: 356, name: 'Fairy ring', day: '#B8443A', night: '#F5948A', rarity: 'epic', accent: '#FFF2E6', accentDay: '#F2D6C4', line: { base: 'dots', g: 'tall', every: 3, size: 1.3, side: 'top', grow: true } },
      { n: 357, name: 'Glow caps', day: '#3E8A7A', night: '#86E6D0', rarity: 'legendary', accent: '#D6FFF4', accentDay: '#8EE0CC', line: { base: 'thin', g: 'glowcap', every: 3, size: 1.3, side: 'top', move: 'twinkle', period: 2200 } },
    ],
    wins: [
      { slot: 'trace', id: 'spores', name: 'Spores', rarity: 'rare', sound: 'mushroom', g: 'spore', every: 1, size: 1.5, cols: ['#D6FFF4', '#F2D6C4', '#FFFFFF', '#E6C08A'], line: ['#5E8A5A', '#9CCB98'] },
      { slot: 'fill', id: 'mosspatch', name: 'Moss patches', rarity: 'rare', sound: 'meadow', g: 'moss', wash: 0.1, size: 0.44, each: 0.75 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 6], ['MEDIUM', 8], ['HARD', 4], ['o_ROUND', 4], ['t_CAIRO', 5], ['dailies', 8], ['noHints', 12], ['outline', 6]],
  },
  {
    key: 'owls', id: 'owls-2028', kind: 'month', name: 'Owls', from: '2028-11-01', to: '2028-11-30',
    look: { at: [18, 62, 52], day: { bg: '#34304E', name: '#F2DCA0', a: '#C99A5E', b: '#4A446E', d: '#F2E6B8' }, night: { bg: '#1C1A30', name: '#F7E6B4', a: '#DDB07E', b: '#38345A', d: '#FBF2D0' } },
    scene: (c, k) => `<circle cx="282" cy="28" r="17" fill="${c.d}"/>` + `<path d="M140 74 Q220 62 322 72" fill="none" stroke="${c.a}" stroke-width="4"/><path d="M246 68 Q262 52 256 36" fill="none" stroke="${c.a}" stroke-width="2.4"/>`
      + k.g('owl', 170, 22, 2.4, 0, c.a) + k.g('owl', 222, 34, 1.7, 0, c.snow) + k.g('owlet', 290, 46, 1.1, 0, c.a) + k.g('plume', 150, 80, 1.1, 40, c.snow) + k.g('plume', 310, 84, 0.8, -30, c.snow)
      + star(204, 12, 2.2, c.d) + star(244, 14, 2.6, c.d) + star(312, 60, 2, c.d) + hill([110, 106, 110, 104], 'url(#evh-b)'),
    glyphs: {
      owl: ['FM5 6 L8.6 8 Q12 6.4 15.4 8 L19 6 Q20 14 18 18 Q15.6 21 12 21 Q8.4 21 6 18 Q4 14 5 6 Z', 'F' + C(9, 11.4, 2.8), 'F' + C(15, 11.4, 2.8), 'D' + C(9, 11.4, 1), 'D' + C(15, 11.4, 1), 'DM11 13.6 L13 13.6 L12 15.6 Z', 'LM9.6 17.4 Q10.6 18.6 11.6 17.4 M12.4 17.4 Q13.4 18.6 14.4 17.4'],
      owlet: ['F' + C(12, 13, 7.5), 'F' + C(9.4, 11.6, 2.2), 'F' + C(14.6, 11.6, 2.2), 'D' + C(9.4, 11.6, 0.9), 'D' + C(14.6, 11.6, 0.9), 'DM11.2 13.6 L12.8 13.6 L12 15 Z'],
      plume: ['FM12 2.5 Q18 8 16 15 Q14.6 19 12 20 Q9.4 19 8 15 Q6 8 12 2.5 Z', 'LM12 22.5 L12 5', 'LM8 9.6 Q12 12 16 9.6 M7.6 13 Q12 15.4 16.4 13 M8.6 16.4 Q12 18.4 15.4 16.4'],
      crescent: ['FM15.5 3.5 Q7 5 7 12.5 Q7 20 15.5 21 Q10.6 17.6 10.6 12.4 Q10.6 7 15.5 3.5 Z'],
      hollow: ['FM5 21 L5 9 Q5 3 12 3 Q19 3 19 9 L19 21 Z', 'F' + E(12, 11, 3.6, 4.6), 'LM7 16 L8.6 17.6 M16 6 L17 8'],
      twinkle: ['FM12 4 L13.6 10.4 L20 12 L13.6 13.6 L12 20 L10.4 13.6 L4 12 L10.4 10.4 Z'],
      eyes: ['F' + C(7.6, 12, 4.4), 'F' + C(16.4, 12, 4.4), 'D' + C(7.6, 12, 1.7), 'D' + C(16.4, 12, 1.7)],
      mouse: ['FM4 16 Q4 10 11 10 Q17 10 20 15.6 Q16 19 9 19 Q4 19 4 16 Z', 'F' + C(9, 9.6, 2.4), 'D' + C(16.6, 14.6, 0.7), 'LM4.4 17 Q1.6 18 2.6 21'],
    },
    stickers: [['owl', 'Owl', 'uncommon'], ['plume', 'Owl feather', 'common'], ['owlet', 'Owlet', 'common', 10]],
    papers: [
      { id: 'hootwood', name: 'Hoot wood', rarity: 'epic', hue: 248, dark: { paper: '#26223E', paperShade: '#2E2A4A', card: '#332E50', ruling: 'rgba(190,180,240,0.13)' }, tile: ['owl', 'crescent', 'hollow', 'twinkle', 'owlet', 'plume'], anim: 'drift' },
      { id: 'moonlitowls', name: 'Moonlit owls', rarity: 'legendary', hue: 232, dark: { paper: '#1E2238', paperShade: '#262A44', card: '#2A2F4A', ruling: 'rgba(180,186,240,0.13)' }, tile: ['crescent', 'hollow', 'twinkle', 'eyes', 'twinkle', 'mouse'],
        live: [{ g: 'plume', n: 46000, size: 13, vx: -8, vy: 22, sway: 26, spin: 0.9, flip: 1.2, cols: { day: ['#F4EAD0', '#B89A6A'], night: ['#F4EAD0', '#B89A6A'] } },
          { g: 'eyes', n: 150000, size: 12, vx: 0, vy: 0, sway: 1, a: 0.85, cols: { day: ['#FBF2B8', '#C9B466'], night: ['#FBF2B8', '#C9B466'] } }] },
    ],
    pencils: [{ n: 358, name: 'Night watch', day: '#5A4E86', night: '#B8ACE6', rarity: 'epic', accent: '#FBF2B8', accentDay: '#E6CE5E', line: { base: 'line', g: 'eyes', every: 3.6, size: 1.15, side: 'on', grow: true } }],
    wins: [
      { slot: 'trace', id: 'plumes', name: 'Soft feathers', rarity: 'rare', sound: 'ribbon', g: 'plume', every: 2, size: 2.3, cols: ['#F4EAD0', '#DDB07E', '#FFFFFF', '#C9B8E6'], line: ['#5A4E86', '#B8ACE6'] },
      { slot: 'fill', id: 'owleyes', name: 'Owl eyes', rarity: 'rare', sound: 'nightsky', g: 'eyes', wash: 0.1, size: 0.4, each: 0.7 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 6], ['MEDIUM', 8], ['HARD', 5], ['o_RING', 4], ['t_HEX', 5], ['dailies', 8], ['noHints', 14], ['big', 2]],
  },
  {
    key: 'toys', id: 'toyshop-2028', kind: 'month', name: 'Toy shop', from: '2028-12-01', to: '2028-12-31',
    look: { at: [14, 46, 40], day: { bg: '#FCE9D2', name: '#2E6EB0', a: '#E0483F', b: '#3E8FC6', d: '#F2B62E' }, night: { bg: '#2C2018', name: '#8EC2F7', a: '#F27A72', b: '#6FB6E6', d: '#F7CD5E' } },
    scene: (c, k) => `<path d="M138 102 H322" fill="none" stroke-width="2.4"/>` + k.g('bear', 196, 30, 3, 0, c.gold) + k.g('train', 250, 62, 1.8, 0, 'url(#evh-a)') + k.g('block', 176, 76, 1.1, -6, 'url(#evh-b)') + k.g('block', 232, 80, 0.9, 8, c.d)
      + k.g('top', 296, 30, 1.5, 14, 'url(#evh-b)') + k.g('ball', 268, 22, 1, 0, c.a) + k.g('robot', 144, 66, 1.4, 0, c.snow) + star(234, 14, 2.6, c.d) + star(312, 16, 2, c.d),
    glyphs: {
      bear: ['F' + C(12, 14.6, 6.4), 'F' + C(12, 7, 4.4), 'F' + C(8, 3.8, 1.8), 'F' + C(16, 3.8, 1.8), 'D' + C(10.4, 6.6, 0.6), 'D' + C(13.6, 6.6, 0.6), 'D' + C(12, 8.4, 0.8), 'F' + C(6, 13, 2.2), 'F' + C(18, 13, 2.2), 'F' + C(8.6, 20, 2.2), 'F' + C(15.4, 20, 2.2)],
      train: ['FM3 9 L12 9 L12 5 L18 5 L18 9 L21 9 L21 17 L3 17 Z', 'F' + C(7, 18, 2.6), 'F' + C(16, 18, 2.6), 'LM5 9 L5 6 L8 6 L8 9', 'LM14 7.4 L16 7.4 L16 10 L14 10 Z'],
      block: ['FM4 4 L20 4 L20 20 L4 20 Z', 'LM9 16 L12 8 L15 16 M10.2 13 L13.8 13'],
      top: ['FM3 9 L21 9 L12 21 Z', 'LM12 9 L12 3.5', 'D' + C(12, 3, 1.4), 'LM6.4 13 L17.6 13'],
      ball: ['F' + C(12, 12, 8.5), 'LM4 9 Q12 13 20 9 M4 15 Q12 11 20 15'],
      robot: ['FM6 9 L18 9 L18 19 L6 19 Z', 'FM8 3.6 L16 3.6 L16 9 L8 9 Z', 'D' + C(10.4, 6.2, 0.8), 'D' + C(13.6, 6.2, 0.8), 'LM12 3.6 L12 1.6 M6 12 L3 14.6 M18 12 L21 14.6 M9.6 19 L9.6 22 M14.4 19 L14.4 22', 'LM9 13 L15 13 M9 16 L15 16'],
      yoyo: ['F' + C(12, 14.6, 6.5), 'F' + C(12, 14.6, 2), 'LM12 8 L12 2.6'],
      duckie: ['FM4 14 Q4 20 11 20 L16 20 Q20.5 20 20.5 15.6 L15.6 15.6 Q15.6 13.6 13 13.6 Z', 'F' + C(15.6, 9.4, 3.6), 'FM19 9 L22.4 10 L19 11.4 Z', 'D' + C(16.4, 8.6, 0.7)],
      keywind: ['F' + C(8, 12, 4), 'F' + C(8, 12, 1.5), 'LM12 12 L21 12 M17 12 L17 15.4 M20 12 L20 14.6'],
      peg: ['F' + C(12, 7, 3.6), 'FM8.6 11 L15.4 11 L16.6 21 L7.4 21 Z'],
    },
    stickers: [['bear', 'Teddy bear', 'uncommon'], ['top', 'Spinning top', 'common'], ['robot', 'Tin robot', 'common', 10]],
    papers: [{ id: 'toybox', name: 'Toy box', rarity: 'epic', hue: 208, sat: 0.55, tile: ['bear', 'block', 'train', 'ball', 'top', 'duckie'], anim: 'drift' }],
    pencils: [{ n: 359, name: 'Train track', day: '#6E4A32', night: '#D8AC8C', rarity: 'epic', accent: '#F2B62E', accentDay: '#E09A1E', line: { base: 'double', g: 'train', every: 5, size: 1.6, side: 'top', grow: true } }],
    wins: [
      { slot: 'trace', id: 'blocks', name: 'Building blocks', rarity: 'rare', sound: 'train', g: 'block', every: 2, size: 2.1, cols: ['#F2B62E', '#E0483F', '#3E8FC6', '#6FB66A'], line: ['#6E4A32', '#D8AC8C'] },
      { slot: 'fill', id: 'pegs', name: 'Peg people', rarity: 'rare', sound: 'dots', g: 'peg', wash: 0.08, size: 0.4, each: 0.75 },
      { slot: 'show', id: 'toyparade', name: 'Toy parade', rarity: 'legendary', sound: 'balloons', gs: ['bear', 'robot', 'duckie', 'top', 'ball'], cols: ['#F2B62E', '#E0483F', '#3E8FC6', '#6FB66A', '#FFFFFF'], move: 'balloons', count: 0.2, spread: 3000, size: 2.5, spin: 'sway', ms: 7200, still: 3400 },
    ],
    tasks: [['solve', 24], ['clean', 8], ['EASY', 8], ['MEDIUM', 8], ['HARD', 4], ['friends', 4], ['#shapes', 4], ['dailies', 8], ['noHints', 12], ['o_STAR', 4]],
  },
  {
    key: 'winter28', id: 'winter-2028', kind: 'season', name: 'Winter', from: '2028-12-01', to: '2029-02-28',
    look: { at: [14, 46, 42], day: { bg: '#243A5A', name: '#B8F2DC', a: '#6EE0B8', b: '#3A5A86', d: '#C89AF2' }, night: { bg: '#121E36', name: '#C6F7E4', a: '#7FE6C2', b: '#2C466E', d: '#D2AEF5' } },
    scene: (c, k) => `<path d="M130 34 Q180 4 230 26 T322 14" fill="none" stroke="${c.a}" stroke-width="7" stroke-opacity=".55"/><path d="M130 48 Q190 20 240 40 T322 30" fill="none" stroke="${c.d}" stroke-width="5" stroke-opacity=".5"/>`
      + hill([94, 100, 92, 98], c.snow) + k.g('deer', 184, 40, 2.6, 0, c.gold) + k.g('hut', 252, 54, 1.9, 0, 'url(#evh-b)') + k.g('fir', 296, 44, 2.2, 0, c.green) + k.g('fir', 146, 60, 1.5, 0, c.green)
      + k.g('globe', 224, 78, 1, 0, c.snow) + flake(244, 6, 3, c.snow) + flake(280, 8, 3.4, c.snow) + star(210, 10, 2, c.snow) + star(310, 30, 2, c.snow),
    glyphs: {
      deer: ['FM7 12 Q7 9 12 9 Q17 9 17 12 Q17.6 17 15 20 Q12 22 9 20 Q6.4 17 7 12 Z', 'LM9 9.4 L7 3 M8 6 L5 5 M8.4 7.6 L10 5.6 M15 9.4 L17 3 M16 6 L19 5 M15.6 7.6 L14 5.6', 'D' + C(10, 13.6, 0.8), 'D' + C(14, 13.6, 0.8), 'D' + C(12, 18, 1.5), 'FM7 12 L3.6 11 L6.6 14.4 Z', 'FM17 12 L20.4 11 L17.4 14.4 Z'],
      hut: ['FM4 11 L20 11 L20 20.5 L4 20.5 Z', 'FM2.5 11 L12 3.5 L21.5 11 Z', 'FM10 20.5 L10 15 L14 15 L14 20.5 Z', 'LM16.6 6 L16.6 3 L18.6 3 L18.6 8'],
      fir: ['FM12 2.5 L16.6 9 L14.4 9 L18.4 14.6 L15.6 14.6 L19.6 19.6 L4.4 19.6 L8.4 14.6 L5.6 14.6 L9.6 9 L7.4 9 Z', 'LM12 19.6 L12 22.6'],
      globe: ['F' + C(12, 10.6, 7.6), 'FM6 17 L18 17 L19.6 21 L4.4 21 Z', 'FM12 7 L15 12.6 L9 12.6 Z', 'LM12 12.6 L12 14.6', 'D' + C(8.6, 8, 0.6), 'D' + C(15.6, 7, 0.6), 'D' + C(16, 11.6, 0.6)],
      mitt: ['FM7 4 L15 4 L15 9 Q19.6 9 19.6 13 Q19.6 20.5 12 20.5 Q5 20.5 5 13 Q5 10 7 9 Z', 'LM7 6.6 L15 6.6', 'LM15 11 Q13 12 13.6 14.6'],
      icefish: ['FM3.5 12 Q9 5.5 16 12 Q9 18.5 3.5 12 Z', 'FM16 12 L21 8 L21 16 Z', 'D' + C(7.4, 11.2, 0.9)],
      hole: ['F' + E(12, 15, 8.5, 3.6), 'LM12 15 L12 3 M12 3 L17 6'],
      bauble: ['F' + C(12, 14, 6.5), 'FM10.4 5 L13.6 5 L13.6 7.6 L10.4 7.6 Z', 'LM12 5 L12 2.6', 'LM6 13 Q12 16 18 13'],
      crystal: ['LM12 3 L12 21 M4.2 7.5 L19.8 16.5 M19.8 7.5 L4.2 16.5', 'LM10 5 L12 6.6 L14 5 M10 19 L12 17.4 M14 19'],
      ribbon: ['LM2 14 Q7 4 12 12 Q17 20 22 10'],
      hare: ['F' + C(12, 15, 5.6), 'F' + E(9.6, 6, 1.7, 4.4), 'F' + E(14.4, 6, 1.7, 4.4), 'D' + C(10.2, 14, 0.7), 'D' + C(13.8, 14, 0.7), 'D' + C(12, 16.4, 0.8)],
      candle: ['FM9 10 L15 10 L15 20.5 L9 20.5 Z', 'FM12 3 Q14.6 6.4 12 8.6 Q9.4 6.4 12 3 Z', 'LM12 8.6 L12 10'],
      glint: ['F' + S(12, 12.5, 7)],
    },
    stickers: [['deer', 'Reindeer', 'rare'], ['globe', 'Snow globe', 'uncommon'], ['hare', 'Snow hare', 'uncommon'], ['mitt', 'Woolly mitt', 'common'], ['bauble', 'Bauble', 'common'], ['hut', 'Fishing hut', 'common', 5], ['candle', 'Candle', 'common', 12]],
    papers: [
      { id: 'northernlights', name: 'Northern lights', rarity: 'legendary', hue: 160, dark: { paper: '#14263A', paperShade: '#1C3046', card: '#20364E', ruling: 'rgba(150,230,210,0.13)' }, tile: ['fir', 'glint', 'crystal', 'hut', 'glint', 'fir'],
        live: [{ g: 'ribbon', n: 60000, size: 30, vx: 10, vy: -2, sway: 14, a: 0.55, cols: { day: ['#7FE6C2', '#7FE6C2'], night: ['#7FE6C2', '#7FE6C2'] } },
          { g: 'ribbon', n: 90000, size: 24, vx: -7, vy: -1, sway: 10, a: 0.5, cols: { day: ['#C89AF2', '#C89AF2'], night: ['#C89AF2', '#C89AF2'] } },
          { g: 'crystal', n: 14000, size: 7, vx: 5, vy: 32, sway: 14, spin: 0.8, cols: { day: ['#FFFFFF', '#DCE8FF'], night: ['#FFFFFF', '#DCE8FF'] } }] },
      { id: 'reindeertrail', name: 'Reindeer trail', rarity: 'epic', hue: 200, sat: 0.45, tile: ['deer', 'fir', 'crystal', 'hare', 'fir', 'deer'], anim: 'fall' },
      { id: 'icefishing', name: 'Ice fishing', rarity: 'rare', hue: 184, sat: 0.4, tile: ['hole', 'icefish', 'hut', 'icefish', 'hole', 'crystal'] },
      { id: 'candleglow', name: 'Candle glow', rarity: 'uncommon', hue: 36, sat: 0.5, tile: ['candle', 'bauble', 'candle', 'mitt', 'candle', 'globe'] },
    ],
    pencils: [
      { n: 360, name: 'Polar lights', day: '#1E9A7E', night: '#7FE6C2', rarity: 'epic', accent: '#D2AEF5', accentDay: '#A87AE0', line: { base: 'wave', g: 'glint', every: 3.4, size: 1.05, side: 'on', grow: true } },
      { n: 361, name: 'Bauble string', day: '#A8324E', night: '#F78AA6', rarity: 'epic', accent: '#F2CB66', accentDay: '#E0B03A', line: { base: 'thin', g: 'bauble', every: 3, size: 1.25, side: 'hang', grow: true } },
      { n: 362, name: 'Hoof prints', day: '#5E6E86', night: '#BCCCE4', rarity: 'rare', accent: '#FFFFFF', accentDay: '#EEF2F8', line: { base: 'dots', g: 'deer', every: 5, size: 1.5, side: 'top' } },
      { n: 363, name: 'Candle row', day: '#C8861E', night: '#F7C86A', rarity: 'rare', accent: '#FFF2B8', accentDay: '#F7DC7A', gift: 20, line: { base: 'line', g: 'candle', every: 3.6, size: 1.3, side: 'top' } },
    ],
    wins: [
      { slot: 'trace', id: 'baubles', name: 'Baubles', rarity: 'rare', sound: 'beads', g: 'bauble', every: 2, size: 2.2, cols: ['#F27A72', '#F2CB66', '#7FE6C2', '#C89AF2'], line: ['#5E6E86', '#BCCCE4'] },
      { slot: 'fill', id: 'snowglobes', name: 'Snow globes', rarity: 'epic', sound: 'wash', g: 'globe', wash: 0.1, size: 0.44, each: 0.8 },
      { slot: 'show', id: 'aurora', name: 'Aurora', rarity: 'epic', sound: 'rainbow', gs: ['ribbon', 'glint'], cols: ['#7FE6C2', '#C89AF2', '#8EC2F7', '#B8F2DC'], move: 'lanterns', count: 0.24, spread: 3200, size: 3, spin: 'sway', ms: 7200, still: 4200 },
      { slot: 'show', id: 'hares', name: 'Snow hares', rarity: 'rare', sound: 'snow', gs: ['hare'], cols: ['#FFFFFF', '#EEF2F8', '#DCE8FF'], move: 'balloons', count: 0.1, spread: 2600, size: 2.4, spin: 'sway', ms: 6500, still: 3000 },
    ],
    pings: { id: 'reindeer', name: 'Reindeer', rarity: 'epic', own: 'bauble',
      body: ['FM5.4 13.6 Q5.4 7.6 12 7.6 Q18.6 7.6 18.6 13.6 Q18.6 20.4 12 20.4 Q5.4 20.4 5.4 13.6 Z', 'LM8.6 8.4 L7 2.6 M7.8 5.6 L5 4.6 M8.2 7 L10 5 M15.4 8.4 L17 2.6 M16.2 5.6 L19 4.6 M15.8 7 L14 5', 'FM5.6 11.6 L2.6 10.6 L5.2 14 Z', 'FM18.4 11.6 L21.4 10.6 L18.8 14 Z'],
      face: { lx: 9.6, rx: 14.4, ey: 12.6, mx: 12, my: 16, k: 0.88 }, arms: [[5.8, 16], [18.2, 16]] },
    tasks: [['solve', 75], ['EASY', 22], ['MEDIUM', 22], ['HARD', 12], ['clean', 25], ['noHints', 38], ['dailies', 30], ['t_HEX', 10], ['t_TRIANGLE', 10], ['t_CAIRO', 10],
      ['#shapes', 4], ['outline', 12], ['o_STAR', 6], ['o_RING', 6], ['o_HEART', 5], ['o_ROUND', 5], ['o_PLUS', 5], ['big', 5], ['friends', 6], ['t_SQUARE', 15]],
  },
];
