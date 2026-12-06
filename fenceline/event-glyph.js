// Small drawing helpers for the events' own art (the event-pack-*.js files, docs/event-packs.md). Pure text, no imports.
// A glyph is one small pencil drawing in a 24 x 24 box, written once and used everywhere an event shows it: as a
// sticker, on its paper, along its pencil, in its win animations, on its living paper and in its scene. It is a list
// of parts, each a path with a letter in front that says how it is drawn:
//   F: filled softly and outlined (the first part is the drawing's outline: the animations cut it from paper),
//   L: a line only,
//   D: filled solid in the line's colour (an eye, a seed).

/** A circle as path data. */
export const C = (x, y, r) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
/** An oval as path data. */
export const E = (x, y, rx, ry) => `M${x - rx} ${y} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`;
/** A five-pointed star as path data. */
export const S = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; d += `${i ? 'L' : 'M'}${+(x + Math.cos(a) * q).toFixed(1)} ${+(y + Math.sin(a) * q).toFixed(1)} `; } return d + 'Z'; };
/** A heart as path data, [r] about half its width. */
export const H = (x, y, r) => `M${x} ${y + r} Q${x - 1.7 * r} ${y - 0.1 * r} ${x - 1.1 * r} ${y - 0.8 * r} Q${x - 0.4 * r} ${y - 1.3 * r} ${x} ${y - 0.5 * r} Q${x + 0.4 * r} ${y - 1.3 * r} ${x + 1.1 * r} ${y - 0.8 * r} Q${x + 1.7 * r} ${y - 0.1 * r} ${x} ${y + r} Z`;

/** A glyph as SVG markup in stroke colour [s] and soft fill [f] (the shape doodles.js draws in). */
export const glyphSvg = (parts, s, f) => parts.map(p => {
  const k = p[0], d = p.slice(1);
  return k === 'F' ? `<path d="${d}" fill="${f}" stroke="${s}"/>` : k === 'D' ? `<path d="${d}" fill="${s}" stroke="none"/>` : `<path d="${d}" fill="none" stroke="${s}"/>`;
}).join('');

/** A glyph placed in a bigger picture: its box's corner at (x, y), [k] times its size, turned [turn] degrees. */
export const put = (parts, x, y, k, turn, s, f) => `<g transform="translate(${x} ${y}) scale(${k})${turn ? ` rotate(${turn} 12 12)` : ''}">${glyphSvg(parts, s, f)}</g>`;

/** A colour from hue (degrees), strength and lightness (both 0..1), as #rrggbb. */
export const hsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
const rgba = (hex, al) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${al})`;

// How well two colours tell apart (the usual contrast ratio, 1 to 21), for keeping numbers readable on event papers.
const lum = hex => { const l = [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
const apart = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const over = (c, paper, al) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * al + parseInt(paper.slice(i, i + 2), 16) * (1 - al)).toString(16).padStart(2, '0')).join('');
/** The game's own ink by day and by night (sketch.js DAY and NIGHT), and how strong a paper's doodles can get (stationery.js ALPHA, two strokes deep). */
const SOFT_NIGHT = '#AEA598'; // sketch.js NIGHT.inkSoft
const INK = { day: '#4A4641', night: '#E8DFD0' }, DEEP = { day: 0.27 * 1.45, night: 0.23 * 1.45 };

/**
 * A paper's four colours from one hue and how strong it is (0..1), in the shape cosmetics.js BACKGROUNDS uses:
 * { day, night }, each { paper, paperShade, card, ruling }. The same lightness steps as the Shop's tints; a hue that
 * would dim the numbers (a strong blue) is made a touch lighter until they read as well as on any paper.
 */
export function paperOf(hue, sat = 0.5) {
  let l = 0.915;
  while (l < 0.95 && apart(INK.day, hsl(hue, sat, l)) < 7.1) l += 0.005;
  // A night card in a bright hue (yellow) is a touch darker, so the soft grey words on it still read.
  let c = 0.21;
  while (c > 0.17 && apart(SOFT_NIGHT, hsl(hue, sat * 0.42, c)) < 4.6) c -= 0.005;
  return {
    day: { paper: hsl(hue, sat, l), paperShade: hsl(hue, sat, l - 0.05), card: hsl(hue, sat, Math.min(0.97, l + 0.04)), ruling: rgba(hsl(hue, 0.42, 0.45), 0.17) },
    night: { paper: hsl(hue, sat * 0.42, 0.155), paperShade: hsl(hue, sat * 0.42, Math.min(0.19, c - 0.015)), card: hsl(hue, sat * 0.42, c), ruling: rgba(hsl(hue, 0.4, 0.7), 0.13) },
  };
}
/**
 * The [stroke, fill] a paper's doodles are drawn in, day and night, in hue [hue] on [paper] (from paperOf, or a dark
 * paper's own colours): as strong as they can be while a number on top of one still reads, and never loud.
 */
export function inkOf(hue, paper) {
  const ok = (c, mode) => { const m = over(c, paper[mode].paper, DEEP[mode]); return apart(INK[mode], m) >= 4.7 && apart(m, paper[mode].paper) <= 2.2; };
  const pick = (mode, s, from, step) => { let l = from; for (let i = 0; i < 12 && !ok(hsl(hue, s, l), mode); i++) l += step; return hsl(hue, s, l); };
  return { day: [pick('day', 0.42, 0.46, 0.03), pick('day', 0.5, 0.8, 0.02)], night: [pick('night', 0.4, 0.72, -0.03), pick('night', 0.3, 0.36, -0.02)] };
}

// ---- parts for the scenes (event-art.js draws them inside a 320 x 116 picture) ----
/** A six-armed snowflake. */
export const flake = (x, y, r, col) => `<path d="M${x} ${y - r} V${y + r} M${x - r * 0.87} ${y - r / 2} L${x + r * 0.87} ${y + r / 2} M${x + r * 0.87} ${y - r / 2} L${x - r * 0.87} ${y + r / 2}" stroke="${col}" stroke-width="1.6" fill="none"/>`;
/** A solid little star. */
export const star = (x, y, r, col) => `<path d="${S(x, y, r)}" fill="${col}" stroke="none"/>`;
/** A rolling hill from the left edge to the right: [ys] are its heights at 0, a third, two thirds and the end. */
export const hill = ([a, b, c, d], fill, extra = '') => `<path d="M-2 ${a} C50 ${a - 14} 80 ${b - 6} 108 ${b} S190 ${c + 8} 214 ${c} S290 ${d - 8} 322 ${d} V120 H-2 Z" fill="${fill}" ${extra}/>`;
/** A puffy cloud about [w] wide. */
export const cloud = (x, y, w, fill) => { const u = w / 10; return `<path d="M${x} ${y} q${-u * 1.6} ${-u * 0.2} ${-u} ${-u * 1.8} q${u * 0.6} ${-u * 2.2} ${u * 2.8} ${-u * 1.2} q${u * 1.2} ${-u * 2.6} ${u * 3.6} ${-u * 0.6} q${u * 2.6} ${-u * 0.8} ${u * 2.6} ${u * 1.6} q${u * 1.8} ${u * 0.4} ${u * 0.8} ${u * 2} Z" fill="${fill}"/>`; };
/** A sun or moon with short rays ([rays] 0 for none). */
export const sun = (x, y, r, fill, rays = 8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>` + (rays ? `<path d="${Array.from({ length: rays }, (_, i) => { const a = i * 2 * Math.PI / rays, c = Math.cos(a), s = Math.sin(a); return `M${+(x + c * r * 1.3).toFixed(1)} ${+(y + s * r * 1.3).toFixed(1)} L${+(x + c * r * 1.75).toFixed(1)} ${+(y + s * r * 1.75).toFixed(1)}`; }).join(' ')}" fill="none"/>` : '');
/** Bunting: a sagging string from (x0, y0) to (x1, y1) with [n] flags, their fills taken in turn from [fills]. */
export function bunting(x0, y0, x1, y1, n, fills, sag = 22) {
  const at = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 4 * sag * t * (1 - t)];
  let out = `<path d="M${x0} ${y0} Q${(x0 + x1) / 2} ${(y0 + y1) / 2 + 2 * sag} ${x1} ${y1}" fill="none" stroke-width="1.8"/>`;
  for (let i = 0; i < n; i++) { const [x, y] = at((i + 0.8) / (n + 0.6)); out += `<path d="M${(x - 7).toFixed(1)} ${(y - 0.5).toFixed(1)} L${(x + 7).toFixed(1)} ${(y + 0.5).toFixed(1)} L${x.toFixed(1)} ${(y + 15).toFixed(1)} Z" fill="${fills[i % fills.length]}"/>`; }
  return out;
}
