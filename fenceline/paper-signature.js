// Each legendary paper's signature: a drawn strip along the top of the page (96 x 20, repeated), so the paper is its own
// even when nothing on it moves (Michael, 2026-12-08, cosmetics pace audit a2: still, the legendary papers looked alike).
// Plain SVG in the paper's own two doodle colours, [s] the line and [f] the fill; stationery.js draws it like an epic
// paper's edge. Keyed by the paper's motif; cosmetics.js gives every legendary paper without an edge its signature.
const c = (x, y, r, s, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f || 'none'}" stroke="${s}"/>`;
const p = (d, s, f) => `<path d="${d}" fill="${f || 'none'}" stroke="${s}"/>`;
const at = (xs, one) => xs.map((x, k) => one(x, k)).join('');
const star = (x, y, r, s, f) => p(`M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`, s, f);
const leaf = (x, y, a, L, s, f) => { const r = a * Math.PI / 180, dx = Math.cos(r) * L, dy = Math.sin(r) * L, nx = -dy * 0.35, ny = dx * 0.35;
  return p(`M${x} ${y} Q${(x + dx / 2 + nx).toFixed(1)} ${(y + dy / 2 + ny).toFixed(1)} ${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)} Q${(x + dx / 2 - nx).toFixed(1)} ${(y + dy / 2 - ny).toFixed(1)} ${x} ${y} Z`, s, f); };
const garland = s => p('M0 3 Q24 12 48 3 Q72 12 96 3', s);

export const SIGNATURE = {
  // jars of fireflies hanging from a string
  fireflies: (s, f) => garland(s) + at([16, 64], x => p(`M${x} 7 L${x} 9 M${x - 4} 9 L${x + 4} 9 L${x + 3.5} 18 L${x - 3.5} 18 Z`, s, f) + c(x - 1, 13, 0.9, s, s) + c(x + 1.5, 15.5, 0.7, s, s)),
  // lily pads with a lotus
  koi: (s, f) => at([[12, 10, 7], [62, 12, 6], [86, 7, 4.5]], ([x, y, r]) => p(`M${x} ${y} L${x + r} ${y - r * 0.35} A${r} ${r * 0.7} 0 1 0 ${x + r} ${y + r * 0.2} Z`, s, f)) +
    p('M33 14 Q35 6 38 13 Q40 4 42 13 Q45 6 47 14 Q40 18 33 14 Z', s, f),
  // a cherry branch in bloom
  petals: (s, f) => p('M0 4 Q30 10 48 6 Q70 2 96 4 M30 8 L36 14 M70 4 L76 11', s) + at([[36, 14], [76, 11], [14, 7]], ([x, y]) => at([0, 72, 144, 216, 288], a => c((x + Math.cos(a * Math.PI / 180) * 2.4).toFixed(1), (y + Math.sin(a * Math.PI / 180) * 2.4).toFixed(1), 1.6, s, f)) + c(x, y, 0.8, s, s)),
  // snow piled along the top, with icicles
  snowfall: (s, f) => p('M0 2 L96 2 L96 6 Q84 9 72 6 Q60 10 48 6 Q36 9 24 6 Q12 10 0 6 Z', s, f) + at([10, 30, 52, 78], (x, k) => p(`M${x - 2} 7 L${x} ${13 + (k % 2) * 4} L${x + 2} 7`, s, f)),
  // a string of paper lanterns
  lanterns: (s, f) => garland(s) + at([16, 48, 80], (x, k) => { const y = k === 1 ? 3 : 7.5; return p(`M${x} ${y} L${x} ${y + 2}`, s) + `<ellipse cx="${x}" cy="${y + 7}" rx="4.5" ry="5" fill="${f}" stroke="${s}"/>` + p(`M${x - 3} ${y + 2.2} L${x + 3} ${y + 2.2} M${x - 3} ${y + 11.8} L${x + 3} ${y + 11.8}`, s); }),
  // wax drips along a shelf
  candles: (s, f) => p('M0 2 L96 2', s) + p('M0 3 L96 3 L96 5 Q92 5 91 10 Q90 13 89 10 Q88 5 70 5 Q66 5 65 12 Q64 15 63 12 Q62 5 40 5 Q36 5 35 9 Q34 12 33 9 Q32 5 14 5 Q10 5 9 14 Q8 17 7 14 Q6 5 0 5 Z', s, f),
  // a planet on its orbit, and stars
  space: (s, f) => p('M0 10 Q48 2 96 10', s + '" stroke-dasharray="2 3') + c(30, 7.5, 4.5, s, f) + p('M23 9 Q30 5 37 6', s) + star(70, 9, 3.5, s, f) + star(88, 15, 2, s, f) + star(8, 15, 2, s, f),
  // a shelf of book spines
  'ev-readingnook': (s, f) => p('M0 18 L96 18', s) + at([[4, 5, 8], [12, 2, 6], [19, 7, 9], [30, 3, 7], [38, 6, 5], [48, 2, 8], [58, 5, 6], [66, 8, 9], [77, 3, 7], [86, 6, 6]], ([x, y, w], k) => p(`M${x} 18 L${x} ${y} L${x + w - 1} ${y} L${x + w - 1} 18`, s, k % 2 ? f : 'none') + p(`M${x + 1.5} ${y + 3} L${x + w - 2.5} ${y + 3}`, s)),
  // a rain cloud with drops
  'ev-springrain': (s, f) => p('M6 9 Q6 3 12 4 Q15 -1 21 3 Q27 2 27 8 Q28 11 23 11 L9 11 Q5 11 6 9 Z', s, f) + p('M54 8 Q54 3 59 4 Q62 0 67 3 Q72 3 71 8 Q72 10 68 10 L57 10 Q53 10 54 8 Z', s, f) + at([12, 18, 24, 58, 64], (x, k) => p(`M${x} ${14 + (k % 2) * 2} q-1 2 0 3 q1 -1 0 -3`, s, f)),
  // seedlings coming up in a row
  'ev-growinggarden': (s, f) => p('M0 18 Q48 15 96 18', s) + at([10, 34, 58, 82], (x, k) => p(`M${x} 17 L${x} ${8 + (k % 2) * 3}`, s) + leaf(x, 11 + (k % 2) * 3, -150, 6, s, f) + leaf(x, 10 + (k % 2) * 3, -30, 6, s, f)),
  // waves with shells
  'ev-tidepool': (s, f) => p('M0 6 Q12 1 24 6 T48 6 T72 6 T96 6', s) + p('M14 16 Q18 9 22 16 Z M16 16 L18 11 M20 16 L18 11', s, f) + c(46, 14, 2.4, s, f) + c(46, 14, 0.9, s) + star(76, 14, 3.5, s, f),
  // falling stars with tails
  'ev-meteorshower': (s, f) => at([[8, 2, 18], [40, 4, 16], [70, 1, 20]], ([x, y, L]) => p(`M${x} ${y} L${x + L} ${y + L * 0.5}`, s + '" stroke-dasharray="3 2') + star(x + L + 1, y + L * 0.5 + 0.5, 2.6, s, f)),
  // a branch letting go of its leaves
  'ev-leaffall': (s, f) => p('M0 3 Q40 8 96 3', s) + leaf(20, 6, 70, 9, s, f) + leaf(54, 6, 110, 8, s, f) + leaf(80, 4, 60, 7, s, f) + leaf(38, 14, 20, 5, s, f),
  // little ghosts on a line
  'ev-ghostparade': (s, f) => garland(s) + at([16, 48, 80], (x, k) => { const y = k === 1 ? 4 : 8; return p(`M${x - 4} ${y + 10} L${x - 4} ${y + 3} Q${x} ${y - 2} ${x + 4} ${y + 3} L${x + 4} ${y + 10} L${x + 2} ${y + 8.5} L${x} ${y + 10} L${x - 2} ${y + 8.5} Z`, s, f) + c(x - 1.5, y + 4.5, 0.6, s, s) + c(x + 1.5, y + 4.5, 0.6, s, s); }),
  // a string of stars with snow between
  // a checked blanket's edge with ants marching along it
  'ev-picnicblanket': (s, f) => p('M0 3 L96 3 M0 8 L96 8', s) + at([6, 18, 30, 42, 54, 66, 78, 90], x => p(`M${x - 3} 3 L${x + 3} 3 L${x + 3} 8 L${x - 3} 8 Z`, s, f)) +
    at([20, 28, 36, 70], x => c(x - 1.6, 14, 1.2, s, s) + c(x + 0.4, 14, 1, s, s) + c(x + 2.4, 13.6, 1.2, s, s)),
  // a winding lane with flowers by it
  'ev-bikeride': (s, f) => p('M0 14 Q24 8 48 14 T96 14', s + '" stroke-dasharray="3 2') + at([[14, 6], [44, 5], [74, 7]], ([x, y]) => at([0, 72, 144, 216, 288], a => c((x + Math.cos(a * Math.PI / 180) * 2.2).toFixed(1), (y + Math.sin(a * Math.PI / 180) * 2.2).toFixed(1), 1.4, s, f)) + c(x, y, 0.9, s, s)),
  'ev-starrysnow': (s, f) => garland(s) + at([16, 48, 80], (x, k) => star(x, k === 1 ? 9 : 13, 4, s, f)) + at([32, 64], x => p(`M${x - 2} 14 L${x + 2} 14 M${x} 12 L${x} 16`, s)),
  // a heavy cloud and long rain
  'ev-downpour': (s, f) => p('M0 3 Q12 9 24 4 Q36 10 48 4 Q60 10 72 4 Q84 9 96 3 L96 0 L0 0 Z', s, f) + at([6, 18, 30, 42, 54, 66, 78, 90], (x, k) => p(`M${x} ${9 + (k % 2) * 2} L${x - 2} ${16 + (k % 2) * 2}`, s)),
  // butterflies on a grass stem
  'ev-meadowwings': (s, f) => p('M0 17 Q48 12 96 17', s) + at([[22, 8], [70, 10]], ([x, y]) => p(`M${x} ${y} Q${x - 6} ${y - 6} ${x - 6} ${y + 1} Q${x - 5} ${y + 5} ${x} ${y} Q${x + 6} ${y - 6} ${x + 6} ${y + 1} Q${x + 5} ${y + 5} ${x} ${y} Z`, s, f) + p(`M${x} ${y - 3} L${x} ${y + 4} M${x} ${y - 3} L${x - 2} ${y - 6} M${x} ${y - 3} L${x + 2} ${y - 6}`, s)),
  // icing dripping, with sprinkles
  'ev-sprinkles': (s, f) => p('M0 0 L96 0 L96 5 Q90 5 89 11 Q88 14 87 11 Q86 6 60 6 Q55 6 54 13 Q53 16 52 13 Q51 6 28 6 Q22 6 21 10 Q20 13 19 10 Q18 5 0 5 Z', s, f) + at([[8, 2, 0], [36, 3, 60], [70, 2, -40], [80, 3, 20]], ([x, y, a]) => p(`M${x} ${y} l${(Math.cos(a * Math.PI / 180) * 3).toFixed(1)} ${(Math.sin(a * Math.PI / 180) * 3).toFixed(1)}`, s)),
  // a thin moon and fireflies over the reeds
  'ev-fireflydusk': (s, f) => p('M14 3 A6 6 0 1 0 20 13 A5 5 0 1 1 14 3 Z', s, f) + at([40, 50, 82], x => p(`M${x} 19 Q${x + 1} 11 ${x + 3} 7`, s)) + at([[60, 8], [70, 12], [90, 6], [32, 10]], ([x, y]) => c(x, y, 1.6, s, f)),
  // an apple branch
  'ev-orchardbreeze': (s, f) => p('M0 3 Q48 9 96 3', s) + at([[18, 6], [60, 7]], ([x, y]) => p(`M${x} ${y} L${x} ${y + 3}`, s) + c(x, y + 7, 4, s, f) + leaf(x, y + 1, -20, 6, s, f)) + leaf(84, 4, 40, 7, s, f),
  // geese in a V
  'ev-geeseflying': (s, f) => at([[48, 6], [40, 10], [32, 14], [56, 10], [64, 14]], ([x, y]) => p(`M${x - 3.5} ${y} Q${x - 1.5} ${y - 2.5} ${x} ${y} Q${x + 1.5} ${y - 2.5} ${x + 3.5} ${y}`, s)),
  // owls on a branch
  'ev-moonlitowls': (s, f) => p('M0 17 Q48 13 96 17', s) + at([24, 72], x => p(`M${x - 5} 16 Q${x - 6} 5 ${x - 4} 3 L${x - 2} 5 Q${x} 4 ${x + 2} 5 L${x + 4} 3 Q${x + 6} 5 ${x + 5} 16 Z`, s, f) + c(x - 2, 8, 1.6, s) + c(x + 2, 8, 1.6, s) + c(x - 2, 8, 0.5, s, s) + c(x + 2, 8, 0.5, s, s)),
  // ribbons of the aurora
  'ev-northernlights': (s, f) => p('M0 6 Q16 1 32 7 T64 7 T96 6 L96 11 Q80 15 64 12 T32 12 T0 11 Z', s, f) + p('M0 15 Q24 11 48 16 T96 15', s + '" stroke-dasharray="1 3'),
  // a twig along the top, its last leaves hanging on (Fallen leaves, pile-draw.js)
  leafpile: (s, f) => p('M0 4 Q28 8 50 4 Q74 0 96 5 M24 6 L30 11 M62 3 L66 9', s) + leaf(30, 11, 70, 7, s, f) + leaf(66, 9, 110, 7, s, f) + leaf(12, 6, 60, 6, s, f) + leaf(84, 4, 100, 6, s, f),
  // snowflakes hung on threads from a line (Snowdrift)
  snowdrift: (s, f) => p('M0 2 L96 2', s) + at([[14, 10], [40, 14], [66, 9], [88, 13]], ([x, y]) => p(`M${x} 2 L${x} ${y - 4} M${x} ${y - 4} L${x} ${y + 4} M${x - 3.5} ${y - 2} L${x + 3.5} ${y + 2} M${x - 3.5} ${y + 2} L${x + 3.5} ${y - 2}`, s)),
  // jars of sprinkles on a shelf (Sprinkle jar)
  sprinklejar: (s, f) => p('M0 18 L96 18', s) + at([14, 48, 82], (x, k) => p(`M${x - 5} 18 L${x - 5} ${8 + k % 2} Q${x} ${6 + k % 2} ${x + 5} ${8 + k % 2} L${x + 5} 18 Z`, s, f) +
    p(`M${x - 5.5} ${6 + k % 2} L${x + 5.5} ${6 + k % 2}`, s) + at([[-2.5, 12, 30], [1.5, 14, -40], [0, 10.5, 70]], ([dx, y, a]) => p(`M${x + dx} ${y} l${(2.4 * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(2.4 * Math.sin(a * Math.PI / 180)).toFixed(1)}`, s))),
};
