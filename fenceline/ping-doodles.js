// The pencil drawings for ping-art.js: every themed set draws the same seven feelings (cosmetics.js PING_SLOTS), so a
// ping means the same thing whichever set a friend brought. Each set has one character (a flower, a puppy, an octopus,
// a kitty, a frog, a ringed planet, a fox) that acts the feeling out: its own pose and arms for each, the feeling's face, and the feeling's
// mark drawn big beside it: a tick (Good), a cross (No), a heart (Love), a question mark (Huh?) in every set, and for Yay,
// Hmm and Oops the set's own things (Michael, 2026-12-04: the sets all drew the same symbols): the puppy throws bones,
// thinks of a bone and goes dizzy; the octopus blows bubbles, thinks of a fish and spills ink... (THEMES below). The pose
// and the face stay the same in every set, so a friend reads the feeling whichever set it came from, in any pencil colour, and without colour.
// Original drawings, plain SVG markup in a 24 x 24 box.

// Every drawing is in one pencil (the player's): C = the pencil line, T = a light shading of it, D = heavy shading,
// P = the paper colour (to clear a spot, like an eye).
import { EV_PING_WHO, EV_GLYPHS } from './event-packs.js';
import { glyphSvg } from './event-glyph.js';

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
  arms: [[5.4, 15], [18.6, 15]],
};
const puppy = {
  body: f('M6.2 8.6 Q12 4.6 17.8 8.6 Q20.4 13 18.6 17.4 Q16 21 12 21 Q8 21 5.4 17.4 Q3.6 13 6.2 8.6 Z', LIGHT) +
    f('M6.6 7.4 Q3 5.2 2 9 Q1.8 13.8 5 15 Q6.6 11.6 7.6 8.6 Z M17.4 7.4 Q21 5.2 22 9 Q22.2 13.8 19 15 Q17.4 11.6 16.4 8.6 Z', DARK) +
    f('M10.6 14.6 Q12 13.8 13.4 14.6 Q13.2 16 12 16.2 Q10.8 16 10.6 14.6 Z', DARK) + l('M12 16.2 L12 17.2'),
  face: { lx: 9.4, rx: 14.6, ey: 11.6, mx: 12, my: 18.3, k: 0.85 },
  arms: [[5.4, 16.4], [18.6, 16.4]],
};
const octopus = {
  body: f('M5.4 10.6 Q4.8 2.8 12 2.8 Q19.2 2.8 18.6 10.6 Q18.2 13.6 16 14 L8 14 Q5.8 13.6 5.4 10.6 Z', LIGHT) +
    ['M7.4 13.6 Q5 17 3.4 16.2', 'M9.6 14 Q9 19 6.4 20.6', 'M12 14 Q12.4 19.4 11 21.8', 'M14.4 14 Q15 19 17.6 20.6', 'M16.6 13.6 Q19 17 20.6 16.2'].map(d => l(d, 1.6)).join('') +
    o(7.6, 11.2, 0.9, LIGHT) + o(16.4, 11.2, 0.9, LIGHT),
  face: { lx: 9.4, rx: 14.6, ey: 8.4, mx: 12, my: 11.2, k: 0.85 },
  arms: [[5.8, 11.6], [18.2, 11.6]],
};
const kitty = {
  body: f('M4.8 12.4 L5.4 4.4 L9.6 7.9 Q12 7.2 14.4 7.9 L18.6 4.4 L19.2 12.4 Q19.6 19.8 12 19.8 Q4.4 19.8 4.8 12.4 Z', LIGHT) +
    f('M6.6 7 L7 9.4 L8.4 8.4 Z M17.4 7 L17 9.4 L15.6 8.4 Z', LIGHT) + l('M10.6 8.2 L11 10 M13.4 8.2 L13 10') +
    f('M11.1 14.3 L12.9 14.3 L12 15.3 Z', DARK) + l('M2.4 13.6 L6.6 14.2 M2.8 16.4 L6.6 15.2 M21.6 13.6 L17.4 14.2 M21.2 16.4 L17.4 15.2', 0.8),
  face: { lx: 9.2, rx: 14.8, ey: 12.2, mx: 12, my: 16.8, k: 0.85 },
  arms: [[5, 15.6], [19, 15.6]],
};
const frog = {
  body: f('M3.4 14 Q3.4 8.6 7 8 Q12 7.4 17 8 Q20.6 8.6 20.6 14 Q20.6 20.4 12 20.4 Q3.4 20.4 3.4 14 Z', LIGHT) +
    o(7.6, 7.4, 3.1, LIGHT) + o(16.4, 7.4, 3.1, LIGHT) + o(7.6, 7.3, 2, WHITE) + o(16.4, 7.3, 2, WHITE) +
    o(5.8, 16, 1.2, LIGHT) + o(18.2, 16, 1.2, LIGHT),
  face: { lx: 7.6, rx: 16.4, ey: 7.3, mx: 12, my: 14.4, k: 1.15, brow: 4.2 },
  arms: [[3.9, 15.4], [20.1, 15.4]],
};

const planet = {
  body: l('M3 16.2 Q1.2 13.2 6 11.6 M18 9.8 Q23.4 9.4 21.2 12.8') + o(12, 12.5, 6.8, WHITE) + o(12, 12.5, 6.8, LIGHT) +
    l('M3 16.2 Q11 20.8 21.2 12.8', 1.9) + l('M7.4 8.6 Q9.4 7 11.6 7.2 M14.4 17.6 Q16.2 17 17.2 15.6', 0.9) + dot(18.6, 4.2, 0.7) + dot(4.4, 6, 0.55),
  face: { lx: 9.6, rx: 14.4, ey: 11, mx: 12, my: 14, k: 0.82 },
  arms: [[5.4, 13.6], [18.6, 13.6]],
};
const fox = {
  body: f('M18.4 17.4 Q23.6 15.4 22.6 9.4 Q20.6 12.8 18.8 13.4 Z', DARK) +
    f('M3.8 5 L8.8 8.6 Q12 7.6 15.2 8.6 L20.2 5 L19.6 13 Q18 19.8 12 20.8 Q6 19.8 4.4 13 Z', LIGHT) +
    f('M5.6 7.6 L6.2 10.2 L8 9.2 Z M18.4 7.6 L17.8 10.2 L16 9.2 Z', DARK) +
    f('M4.8 13.8 Q8.4 14.2 12 17 Q15.6 14.2 19.2 13.8 Q17.8 19.6 12 20.8 Q6.2 19.6 4.8 13.8 Z', WHITE) +
    f('M10.9 15.4 L13.1 15.4 L12 16.7 Z', DARK),
  face: { lx: 9.1, rx: 14.9, ey: 12.2, mx: 12, my: 18.3, k: 0.75 },
  arms: [[5, 16], [19, 16]],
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

// The character fills most of the square, as an emoji fills its own (Michael, 2026-12-04: beside the emoji the drawings
// looked smaller); the mark sits over its corner on a rim of paper.
// ---- Poses (2026-12-02, Michael: the sets were one face seven times with a small badge) ----
// Every feeling is its own pose: the character leans, jumps, ducks or tilts ([t], a transform in the 24-unit box), moves
// its arms ([arms]: what the left and the right one do), and the feeling's mark is drawn big beside it ([mark]) with a
// rim of paper so it reads over the character. The silhouette alone says which feeling it is.

/** A big mark: the line [d] in pencil, over a wider rim of paper. */
const big = (d, w = 1.9) => `<path d="${d}" fill="none" stroke="P" stroke-width="${w + 2.2}"/><path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}"/>`;
const drop = (x, y, s) => f(`M${x} ${n(y - 2.8 * s)} Q${n(x + 2.2 * s)} ${n(y + 0.1 * s)} ${n(x + 1.8 * s)} ${n(y + 1.2 * s)} Q${n(x + 1.3 * s)} ${n(y + 2.8 * s)} ${x} ${n(y + 2.8 * s)} ` +
  `Q${n(x - 1.3 * s)} ${n(y + 2.8 * s)} ${n(x - 1.8 * s)} ${n(y + 1.2 * s)} Q${n(x - 2.2 * s)} ${n(y + 0.1 * s)} ${x} ${n(y - 2.8 * s)} Z`, LIGHT);
const star = (x, y, s) => f([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(q => { const a = q * 0.6283 - 1.5708, r = q % 2 ? s * 0.45 : s; return `${q ? 'L' : 'M'}${n(x + Math.cos(a) * r)} ${n(y + Math.sin(a) * r)}`; }).join(' ') + ' Z', LIGHT);

/** One arm from the shoulder [x, y] on [side] (-1 left, 1 right), doing [what]; [face] for the chin. */
function arm(side, [x, y], what, face) {
  const to = what === 'up' ? [x + side * 3.4, y - 6.2] : what === 'out' ? [x + side * 4.6, y - 2.2] : what === 'in' ? [x - side * 4.4, y + 3.4]
    : what === 'head' ? [x - side * 0.6, y - 8.2] : what === 'chin' ? [face.mx + side * 2.6, face.my + 1.4] : null;
  if (!to) return '';
  const cx = (x + to[0]) / 2 + side * 1.6, cy = (y + to[1]) / 2 + (what === 'in' ? 1.6 : 0.4);
  return l(`M${n(x)} ${n(y)} Q${n(cx)} ${n(cy)} ${n(to[0])} ${n(to[1])}`, 1.7) + o(n(to[0]), n(to[1]), 1.25, LIGHT);
}

const POSES = {
  // Good: leaning in with one arm up, under a big tick.
  thumbs: { t: 'translate(-0.67 4.64) rotate(-6 12 14) scale(0.84)', arms: ['', 'up'], mark: big('M14.2 5 L17.2 8.4 L22.4 1.8') },
  // No: leaning away, one arm held out flat, a big cross and two shake lines.
  no: { t: 'translate(4.27 4.34) rotate(8 12 14) scale(0.84)', arms: ['out', ''], mark: big('M1.8 2 L7.6 7.8 M7.6 2 L1.8 7.8') + l('M1.6 12.6 Q0.8 14.2 1.6 15.8 M22.6 10.4 Q23.4 12 22.6 13.6', 1) },
  // Love it: hugging a big heart, little hearts floating off.
  heart: { t: 'translate(1.62 -0.73) scale(0.87)', arms: ['in', 'in'], mark: `<g stroke-width="1.7">${heart(12, 18.6, 2.3, ['P', 'P'])}${heart(12, 18.6, 2.3, DARK)}</g>` + heart(3.6, 4.4, 0.8, LIGHT) + heart(20.6, 3.6, 1.05, LIGHT) },
  // Yay: jumping off the ground, both arms up, stars either side.
  cheer: { t: 'translate(1.86 0.31) scale(0.84)', arms: ['up', 'up'], mark: l('M7.6 22.6 L16.4 22.6 M4.2 19.4 L3 21 M19.8 19.4 L21 21', 1) + star(2.9, 3.4, 2.4) + star(21.2, 2.9, 2) + dot(1.8, 10.4, 0.6) + dot(22.4, 9.2, 0.6) },
  // Hmm: leaning back, a hand on the chin, thought bubbles climbing away.
  think: { t: 'translate(-0.5 4.92) rotate(-9 12 14) scale(0.84)', arms: ['', 'chin'], mark: o(15.6, 8.6, 0.9, WHITE) + o(17.9, 6.2, 1.5, WHITE) + o(20.8, 3.4, 2.4, WHITE) },
  // Huh?: head on one side, scratching it, beside a big question mark.
  question: { t: 'translate(-1.78 4.27) rotate(12 12 14) scale(0.84)', arms: ['head', ''], mark: big('M16.4 5.4 Q16.5 1.7 19.6 1.7 Q22.7 1.7 22.4 4.8 Q22.2 6.8 19.7 7.8 L19.7 9.8') + dot(19.7, 12.6, 1.15, 'P') + dot(19.7, 12.6, 0.85) },
  // Oops: ducked down small with both hands on its head, sweat flying.
  oops: { t: 'translate(1.29 6.85) scale(0.89 0.75)', arms: ['head', 'head'], mark: drop(19.6, 4.4, 1.05) + drop(4.2, 6.2, 0.7) + l('M1.6 22.8 L22.4 22.8', 1) },
};

// ---- Each set's own things (2026-12-04) ----
/** Something small drawn around 0, 0, moved to x, y and turned [rot] degrees. Its lines are thinner than the character's. */
const at = (x, y, rot, inner) => `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''}" stroke-width="0.9">${inner}</g>`;
const leaf = (x, y, s, rot = 0) => at(x, y, rot, f(`M0 ${n(-1.25 * s)} Q${n(1.05 * s)} 0 0 ${n(1.25 * s)} Q${n(-1.05 * s)} 0 0 ${n(-1.25 * s)} Z`, LIGHT) + l(`M0 ${n(-0.7 * s)} L0 ${n(1.25 * s)}`, 0.8));
const blossom = (x, y, s) => at(x, y, 0, [0, 72, 144, 216, 288].map(a => o(n(0.72 * s * Math.sin(a * Math.PI / 180)), n(-0.72 * s * Math.cos(a * Math.PI / 180)), n(0.5 * s), LIGHT)).join('') + dot(0, 0, n(0.36 * s)));
const bone = (x, y, s, rot = 0) => at(x, y, rot, l(`M${n(-0.8 * s)} 0 L${n(0.8 * s)} 0`, n(0.62 * s)) + [-1, 1].map(e => dot(n(e * s), n(-0.42 * s), n(0.48 * s)) + dot(n(e * s), n(0.42 * s), n(0.48 * s))).join(''));
const bubble = (x, y, r) => o(x, y, r, WHITE) + (r > 1 ? l(`M${n(x - 0.5 * r)} ${n(y - 0.1 * r)} Q${n(x - 0.45 * r)} ${n(y - 0.5 * r)} ${n(x - 0.05 * r)} ${n(y - 0.55 * r)}`, 0.8) : '');
const fish = (x, y, s, rot = 0) => at(x, y, rot, f(`M${n(-0.5 * s)} 0 L${n(-1.3 * s)} ${n(-0.7 * s)} L${n(-1.3 * s)} ${n(0.7 * s)} Z`, DARK) +
  f(`M${n(-0.7 * s)} 0 Q${n(0.2 * s)} ${n(-1.1 * s)} ${n(1.2 * s)} 0 Q${n(0.2 * s)} ${n(1.1 * s)} ${n(-0.7 * s)} 0 Z`, LIGHT) + dot(n(0.55 * s), n(-0.12 * s), n(0.22 * s)));
const yarn = (x, y, s) => at(x, y, 0, o(0, 0, s, LIGHT) + l(`M${n(-0.8 * s)} ${n(-0.4 * s)} Q0 ${n(-0.1 * s)} ${n(0.6 * s)} ${n(-0.8 * s)} M${n(-0.9 * s)} ${n(0.3 * s)} Q0 ${n(0.5 * s)} ${n(0.95 * s)} ${n(-0.2 * s)} M${n(0.4 * s)} ${n(0.9 * s)} Q${n(1.5 * s)} ${n(1.5 * s)} ${n(1.3 * s)} ${n(0.5 * s)}`, 0.8));
const fly = (x, y, s) => at(x, y, 0, o(n(-0.5 * s), n(-0.55 * s), n(0.55 * s), WHITE) + o(n(0.5 * s), n(-0.55 * s), n(0.55 * s), WHITE) + dot(0, n(0.2 * s), n(0.6 * s)));
const note = (x, y, s, rot = 0) => at(x, y, rot, l(`M${n(-0.2 * s)} ${n(0.8 * s)} L${n(-0.2 * s)} ${n(-1.2 * s)} L${n(0.9 * s)} ${n(-0.8 * s)}`, n(0.45 * s)) + dot(n(-0.7 * s), n(0.8 * s), n(0.55 * s)));
const moon = (x, y, s) => at(x, y, 0, f(`M${n(0.5 * s)} ${n(-1.1 * s)} Q${n(-1.2 * s)} ${n(-0.9 * s)} ${n(-1.1 * s)} ${n(0.2 * s)} Q${n(-0.8 * s)} ${n(1.3 * s)} ${n(0.8 * s)} ${n(0.9 * s)} Q${n(-0.3 * s)} ${n(0.4 * s)} ${n(0.5 * s)} ${n(-1.1 * s)} Z`, DARK));
const acorn = (x, y, s) => at(x, y, 0, f(`M${n(-0.75 * s)} ${n(-0.1 * s)} Q${n(-0.7 * s)} ${n(1.1 * s)} 0 ${n(1.3 * s)} Q${n(0.7 * s)} ${n(1.1 * s)} ${n(0.75 * s)} ${n(-0.1 * s)} Z`, LIGHT) +
  f(`M${-s} ${n(-0.1 * s)} Q0 ${n(-1.5 * s)} ${s} ${n(-0.1 * s)} Z`, DARK) + l(`M0 ${n(-0.9 * s)} L${n(0.3 * s)} ${n(-1.4 * s)}`, 0.8));

/** Yay: the set's own things thrown in the air, a big one top left and top right ([a], [b]: (x, y, size) => drawing). */
const toss = (a, b = a) => l('M7.6 22.6 L16.4 22.6 M4.2 19.4 L3 21 M19.8 19.4 L21 21', 1) + a(3.2, 3.6, 2.7, -1) + b(20.8, 3.4, 2.5, 1) + dot(1.8, 10.4, 0.6) + dot(22.4, 9.2, 0.6);
/** Hmm: thought bubbles climbing away, the set's own thing in the big one. */
const thought = thing => o(15.3, 10, 0.8, WHITE) + o(16.6, 8, 1.2, WHITE) + o(19.7, 4.2, 3.5, WHITE) + thing(19.7, 4.2);
const GROUND = l('M1.6 22.8 L22.4 22.8', 1);

// What each set draws for Yay, Hmm and Oops (anything left out is the plain mark in POSES).
const THEMES = {
  // The flower: blossoms pop, it thinks of a leaf, its petals fall.
  garden: {
    cheer: toss((x, y, s) => blossom(x, y, s)),
    think: thought((x, y) => leaf(x, y, 1.9, 25)),
    oops: leaf(19.4, 3.6, 1.7, 55) + leaf(4.4, 5.4, 1.4, -50) + leaf(20.8, 9.2, 1.1, 110) + l('M17.2 1.2 L16.2 2.6 M6.4 2.6 L7.2 4', 0.9) + GROUND,
  },
  // The puppy: bones fly, it thinks of a bone, it goes dizzy.
  critters: {
    cheer: toss((x, y, s, side) => bone(x, y, n(s * 0.8), side * 35)),
    think: thought((x, y) => bone(x, y, 1.75, -30)),
    oops: big('M19.4 4.9 Q20.5 4.7 20.3 3.7 Q19.9 2.4 18.4 2.8 Q16.6 3.6 17.2 5.6 Q18 7.6 20.4 7 Q22.8 6 22.2 3.2', 1.5) + drop(4.2, 6.2, 0.7) + GROUND,
  },
  // The octopus: bubbles rise, it thinks of a fish, it spills its ink.
  sea: {
    cheer: toss((x, y, s, side) => bubble(x, y, n(s * 0.95)) + bubble(n(x - side * 0.4), n(y + 4.4), n(s * 0.45)) + bubble(n(x + side * 1.5), n(y + 3.4), n(s * 0.28))),
    think: thought((x, y) => fish(x, y, 1.75)),
    oops: f('M16.6 4 Q17 1.4 19.4 2.2 Q21.4 0.8 22.2 3 Q23.6 4.6 22.2 6 Q22 8 20 7.2 Q18 8.2 17.2 6.4 Q15.8 5.4 16.6 4 Z', DARK) + dot(18.4, 10, 0.75) + dot(21.6, 10.4, 0.55) + dot(4.4, 5.8, 1) + dot(2.6, 8.2, 0.6) + GROUND,
  },
  // The kitty: a ball of yarn and a fish, it thinks of the yarn, its fur stands on end.
  kitties: {
    cheer: toss((x, y, s) => yarn(x, y, n(s * 0.8)), (x, y, s) => fish(x, y, n(s * 0.85), -20)),
    think: thought((x, y) => yarn(n(x - 0.3), n(y - 0.2), 1.75)),
    oops: big('M18.6 1.4 L21.2 3.8 L19 4.6 L21.8 7.4', 1.6) + big('M5.6 2.6 L3.4 4.6 L5.4 5.4 L3 7.8', 1.4) + GROUND,
  },
  // The frog: it sings, it thinks of a fly, it lands with a splash.
  pond: {
    cheer: toss((x, y, s, side) => note(x, y, n(s * 0.85), side * 10)),
    think: thought((x, y) => fly(x, n(y + 0.3), 1.9) + l(`M${n(x - 2.4)} ${n(y + 1.6)} Q${n(x - 1.6)} ${n(y + 2.4)} ${n(x - 0.8)} ${n(y + 1.9)}`, 0.7)),
    oops: drop(19.6, 4.4, 1.05) + drop(4.2, 6.2, 0.7) + drop(21.6, 10.6, 0.55) + l('M3.4 22.2 Q12 20.4 20.6 22.2 M1.2 23.3 Q12 21.4 22.8 23.3', 1),
  },
  // The planet: stars and a shooting star, it thinks of the moon, a comet comes down.
  cosmos: {
    cheer: toss((x, y, s) => star(x, y, n(s * 1.05)), (x, y, s) => star(n(x - 0.6), n(y + 0.6), s) + l(`M${n(x + 0.9)} ${n(y - 1)} L${n(x + 2.6)} ${n(y - 2.8)} M${n(x + 1.6)} ${n(y + 0.2)} L${n(x + 3)} ${n(y - 1.2)}`, 0.9)),
    think: thought((x, y) => moon(x, y, 1.9)),
    oops: star(18.2, 6, 2.3) + l('M19.8 4.2 L22.8 1 M20.8 5.8 L23.2 3.4 M18.2 3.2 L20.4 0.8', 1) + dot(4.4, 5.6, 0.7) + dot(2.6, 8.4, 0.5) + GROUND,
  },
  // The fox: leaves fly, it thinks of an acorn, the leaves come down on it.
  woods: {
    cheer: toss((x, y, s, side) => leaf(x, y, n(s * 0.85), side * 40)),
    think: thought((x, y) => acorn(x, n(y + 0.1), 1.75)),
    oops: acorn(19.4, 5, 2.1) + l('M19.4 0.6 L19.4 1.6 M16.6 1.6 L17.3 2.6 M22.2 1.6 L21.5 2.6', 0.9) + drop(4.2, 6.2, 0.7) + GROUND,
  },
};

/** A whole drawing: the character in the feeling's pose (body, face, arms), then the big mark: the set's own, or the plain one. */
const draw = (who, key, own) => {
  const P = POSES[key];
  return `<g transform="${P.t}" stroke-width="1.3">${who.body}${FACES[key](who.face)}${arm(-1, who.arms[0], P.arms[0], who.face)}${arm(1, who.arms[1], P.arms[1], who.face)}</g>` + (own && own[key] || P.mark);
};

const SETS = { garden: flower, critters: puppy, sea: octopus, kitties: kitty, pond: frog, cosmos: planet, woods: fox };

// The season events' own sets (event-packs.js): a character drawn as a list of parts (F: lightly shaded, K: heavily,
// W: paper, L: a line), and for Yay and Hmm one of the event's own little drawings ([own]) in place of the plain marks.
const evPart = p => (p[0] === 'L' ? l(p.slice(1)) : f(p.slice(1), p[0] === 'K' ? DARK : p[0] === 'W' ? WHITE : LIGHT));
for (const [id, w] of Object.entries(EV_PING_WHO)) {
  SETS[id] = { body: w.body.map(evPart).join(''), face: w.face, arms: w.arms };
  const own = w.own && EV_GLYPHS[`${w.key}_${w.own}`];
  if (own) { const thing = (x, y, s, rot = 0) => at(x, y, rot, `<g transform="scale(${n(s / 9)}) translate(-12 -12)">${glyphSvg(own, INK, 'T')}</g>`); THEMES[id] = { cheer: toss((x, y, s, side) => thing(x, y, s, side * 20)), think: thought((x, y) => thing(x, y, 2.3)), oops: thing(19.2, 5, 2.9, 35) + l('M16.4 1.4 L15.6 2.8 M21.6 0.8 L21.4 2.2', 0.9) + drop(4.2, 6.2, 0.7) + GROUND }; }
}

/** ART[set][feeling] = SVG markup for ping-art.js. */
export const ART = Object.fromEntries(Object.entries(SETS).map(([id, who]) => [id, Object.fromEntries(Object.keys(POSES).map(k => [k, draw(who, k, THEMES[id])]))]));
