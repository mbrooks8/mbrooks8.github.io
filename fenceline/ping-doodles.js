// The pencil drawings for ping-art.js: every themed set draws the same seven feelings (cosmetics.js PING_SLOTS), so a
// ping means the same thing whichever set a friend brought. Each set has one character (a flower, a puppy, an octopus,
// a kitty, a frog) that pulls the feeling's face, with the feeling's mark in a little bubble at the top right:
// a tick (Good), a cross (No), a heart (Love), a star (Yay), three dots (Hmm), a question mark (Huh?), a drop (Oops).
// The face and the mark both say it, so it reads small, in any pencil colour, and without colour at all.
// Original drawings, plain SVG markup in a 24 x 24 box.

// Every drawing is in one pencil (the player's): C = the pencil line, T = a light shading of it, D = heavy shading,
// P = the paper colour (to clear a spot, like an eye).
const LIGHT = ['C', 'T'], DARK = ['C', 'D'], WHITE = ['C', 'P'];
const INK = 'C';

/** A filled shape: [d] path data in pencil [c]. */
const f = (d, c) => `<path d="${d}" fill="${c[1]}" stroke="${c[0]}"/>`;
/** Just a line. */
const l = (d, w) => `<path d="${d}" fill="none" stroke="${INK}"${w ? ` stroke-width="${w}"` : ''}/>`;
/** A filled circle, and a solid dot (eyes, spots). */
const o = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c[1]}" stroke="${c[0]}"/>`;
const dot = (x, y, r = 0.85, c = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="none"/>`;
/** A small heart centred on x, y. */
const heart = (x, y, s, c) => f(`M${x} ${y + 1.6 * s} Q${x - 2.4 * s} ${y} ${x - 1.6 * s} ${y - 1.2 * s} Q${x - 0.6 * s} ${y - 1.8 * s} ${x} ${y - 0.6 * s} ` +
  `Q${x + 0.6 * s} ${y - 1.8 * s} ${x + 1.6 * s} ${y - 1.2 * s} Q${x + 2.4 * s} ${y} ${x} ${y + 1.6 * s} Z`, c);
const n = v => +v.toFixed(2);

// The characters, without a face. [face]: where the eyes (lx, rx at height ey) and the mouth (mx, my) go, and how big (k).
const flower = {
  body: [0, 45, 90, 135, 180, 225, 270, 315].map(a => o(n(12 + 7.4 * Math.cos(a * Math.PI / 180)), n(12.5 + 7.4 * Math.sin(a * Math.PI / 180)), 2.9, LIGHT)).join('') +
    o(12, 12.5, 6.2, WHITE),
  face: { lx: 9.7, rx: 14.3, ey: 11.4, mx: 12, my: 14.6, k: 0.95 },
};
const puppy = {
  body: f('M6.2 8.6 Q12 4.6 17.8 8.6 Q20.4 13 18.6 17.4 Q16 21 12 21 Q8 21 5.4 17.4 Q3.6 13 6.2 8.6 Z', LIGHT) +
    f('M6.6 7.4 Q3 5.2 2 9 Q1.8 13.8 5 15 Q6.6 11.6 7.6 8.6 Z M17.4 7.4 Q21 5.2 22 9 Q22.2 13.8 19 15 Q17.4 11.6 16.4 8.6 Z', DARK) +
    f('M10.6 14.6 Q12 13.8 13.4 14.6 Q13.2 16 12 16.2 Q10.8 16 10.6 14.6 Z', DARK) + l('M12 16.2 L12 17.2'),
  face: { lx: 9.4, rx: 14.6, ey: 11.6, mx: 12, my: 18.3, k: 0.85 },
};
const octopus = {
  body: f('M5.4 10.6 Q4.8 2.8 12 2.8 Q19.2 2.8 18.6 10.6 Q18.2 13.6 16 14 L8 14 Q5.8 13.6 5.4 10.6 Z', LIGHT) +
    ['M7.4 13.6 Q5 17 3.4 16.2', 'M9.6 14 Q9 19 6.4 20.6', 'M12 14 Q12.4 19.4 11 21.8', 'M14.4 14 Q15 19 17.6 20.6', 'M16.6 13.6 Q19 17 20.6 16.2'].map(d => l(d, 1.9)).join('') +
    o(7.6, 11.2, 0.9, LIGHT) + o(16.4, 11.2, 0.9, LIGHT),
  face: { lx: 9.4, rx: 14.6, ey: 8.4, mx: 12, my: 11.2, k: 0.85 },
};
const kitty = {
  body: f('M4.8 12.4 L5.4 4.4 L9.6 7.9 Q12 7.2 14.4 7.9 L18.6 4.4 L19.2 12.4 Q19.6 19.8 12 19.8 Q4.4 19.8 4.8 12.4 Z', LIGHT) +
    f('M6.6 7 L7 9.4 L8.4 8.4 Z M17.4 7 L17 9.4 L15.6 8.4 Z', LIGHT) + l('M10.6 8.2 L11 10 M13.4 8.2 L13 10') +
    f('M11.1 14.3 L12.9 14.3 L12 15.3 Z', DARK) + l('M2.4 13.6 L6.6 14.2 M2.8 16.4 L6.6 15.2 M21.6 13.6 L17.4 14.2 M21.2 16.4 L17.4 15.2', 0.8),
  face: { lx: 9.2, rx: 14.8, ey: 12.2, mx: 12, my: 16.8, k: 0.85 },
};
const frog = {
  body: f('M3.4 14 Q3.4 8.6 7 8 Q12 7.4 17 8 Q20.6 8.6 20.6 14 Q20.6 20.4 12 20.4 Q3.4 20.4 3.4 14 Z', LIGHT) +
    o(7.6, 7.4, 3.1, LIGHT) + o(16.4, 7.4, 3.1, LIGHT) + o(7.6, 7.3, 2, WHITE) + o(16.4, 7.3, 2, WHITE) +
    o(5.8, 16, 1.2, LIGHT) + o(18.2, 16, 1.2, LIGHT),
  face: { lx: 7.6, rx: 16.4, ey: 7.3, mx: 12, my: 14.4, k: 1.15, brow: 4.2 },
};

// The seven faces: eyes and a mouth (with a brow or a drop where it helps), placed on the character's [face].
const FACES = {
  thumbs: ({ lx, rx, ey, mx, my, k }) => [lx, rx].map(x => l(`M${n(x - 1.2 * k)} ${n(ey + 0.5 * k)} Q${x} ${n(ey - 1.2 * k)} ${n(x + 1.2 * k)} ${n(ey + 0.5 * k)}`)).join('') +
    l(`M${n(mx - 2.1 * k)} ${n(my - 0.5 * k)} Q${mx} ${n(my + 2.1 * k)} ${n(mx + 2.1 * k)} ${n(my - 0.5 * k)}`),
  no: ({ lx, rx, ey, mx, my, k }) => [lx, rx].map(x => l(`M${n(x - 1.2 * k)} ${ey} L${n(x + 1.2 * k)} ${ey}`)).join('') +
    l(`M${n(mx - 1.9 * k)} ${n(my + 0.9 * k)} Q${mx} ${n(my - 1.1 * k)} ${n(mx + 1.9 * k)} ${n(my + 0.9 * k)}`),
  heart: ({ lx, rx, ey, mx, my, k }) => heart(lx, ey, n(0.72 * k), DARK) + heart(rx, ey, n(0.72 * k), DARK) +
    l(`M${n(mx - 1.8 * k)} ${n(my - 0.4 * k)} Q${mx} ${n(my + 1.8 * k)} ${n(mx + 1.8 * k)} ${n(my - 0.4 * k)}`),
  cheer: ({ lx, rx, ey, mx, my, k }) => [lx, rx].map(x => l(`M${n(x - 1.2 * k)} ${n(ey + 0.5 * k)} Q${x} ${n(ey - 1.2 * k)} ${n(x + 1.2 * k)} ${n(ey + 0.5 * k)}`)).join('') +
    f(`M${n(mx - 2.2 * k)} ${n(my - 0.7 * k)} Q${mx} ${n(my - 0.2 * k)} ${n(mx + 2.2 * k)} ${n(my - 0.7 * k)} Q${n(mx + 1.8 * k)} ${n(my + 2.4 * k)} ${mx} ${n(my + 2.4 * k)} ` +
      `Q${n(mx - 1.8 * k)} ${n(my + 2.4 * k)} ${n(mx - 2.2 * k)} ${n(my - 0.7 * k)} Z`, DARK),
  think: ({ lx, rx, ey, mx, my, k, brow = 2 }) => dot(n(lx + 0.5 * k), ey, n(0.9 * k)) + dot(n(rx + 0.5 * k), ey, n(0.9 * k)) +
    l(`M${n(rx - 1.1 * k)} ${n(ey - brow * k)} L${n(rx + 1.3 * k)} ${n(ey - (brow + 0.7) * k)}`) +
    l(`M${n(mx - 1.6 * k)} ${n(my + 0.4 * k)} L${n(mx + 1.6 * k)} ${n(my - 0.2 * k)}`),
  question: ({ lx, rx, ey, mx, my, k, brow = 2 }) => dot(lx, ey, n(0.95 * k)) + dot(rx, ey, n(0.95 * k)) +
    [lx, rx].map(x => l(`M${n(x - 1.2 * k)} ${n(ey - brow * k)} Q${x} ${n(ey - (brow + 1) * k)} ${n(x + 1.2 * k)} ${n(ey - brow * k)}`)).join('') +
    o(mx, n(my + 0.4 * k), n(0.9 * k), DARK),
  oops: ({ lx, rx, ey, mx, my, k }) => [lx, rx].map(x => o(x, ey, n(1.4 * k), WHITE) + dot(x, ey, n(0.55 * k))).join('') +
    l(`M${n(mx - 2 * k)} ${my} L${n(mx - 1 * k)} ${n(my - 0.7 * k)} L${mx} ${my} L${n(mx + 1 * k)} ${n(my - 0.7 * k)} L${n(mx + 2 * k)} ${my}`),
};

// The mark in the bubble, in the full box (the bubble sits at the top right, over the character's corner).
const B = { x: 19.7, y: 4.5 };
const MARKS = {
  thumbs: l('M17.8 4.7 L19.3 6.3 L21.8 2.9', 1.8),
  no: l('M18.2 3 L21.2 6 M21.2 3 L18.2 6', 1.8),
  heart: heart(19.7, 4.7, 0.95, LIGHT),
  cheer: f('M19.7 1.6 L20.5 3.6 L22.6 3.7 L21 5 L21.5 7.1 L19.7 5.9 L17.9 7.1 L18.4 5 L16.8 3.7 L18.9 3.6 Z', LIGHT),
  think: dot(18, 4.6, 0.62) + dot(19.7, 4.6, 0.62) + dot(21.4, 4.6, 0.62),
  question: l('M18.3 3.5 Q18.4 1.8 19.8 1.8 Q21.3 1.8 21.2 3.3 Q21.1 4.3 19.8 4.8 L19.8 5.6', 1.5) + dot(19.8, 7.1, 0.62),
  oops: f('M19.7 1.7 Q21.9 4.6 21.5 5.7 Q21 7.3 19.7 7.3 Q18.4 7.3 17.9 5.7 Q17.5 4.6 19.7 1.7 Z', LIGHT),
};
const bubble = key => o(B.x, B.y, 3.9, WHITE) + o(15.7, 9, 0.8, WHITE) + MARKS[key];

/** A whole drawing: the character with its face, a little smaller and to the lower left, then the bubble. */
const draw = (who, key) => `<g transform="translate(-0.2 3) scale(.84)" stroke-width="1.72">${who.body}${FACES[key](who.face)}</g>` + bubble(key);

const SETS = { garden: flower, critters: puppy, sea: octopus, kitties: kitty, pond: frog };

/** ART[set][feeling] = SVG markup for ping-art.js. */
export const ART = Object.fromEntries(Object.entries(SETS).map(([id, who]) => [id, Object.fromEntries(Object.keys(MARKS).map(k => [k, draw(who, k)]))]));
