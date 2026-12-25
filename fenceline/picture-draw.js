// Draws a picture made of boards (pictures.js) on a canvas: a solved piece in its two colours, cell by cell, with the
// fence that was drawn round them (Michael, 2026-12-25: "you can't even see what the fence was"); the rest
// as paper with its own faint cells and a pencil edge, so every shape and size can be told apart. See docs/pictures.md.
import { gridOf, loopOf } from './pictures.js';
import { theme } from './ui.js';

/** Where piece [q]'s board lies on a picture drawn [k] times its own measure: { s (its scale), ox, oy }. */
export const place = (q, k, g) => { // the board's cells fitted in the middle of its rectangle
  const [a, b, c, d] = q.r, s = Math.min((c - a) / (g.maxX - g.minX), (d - b) / (g.maxY - g.minY)) * k;
  return { s, ox: (a + c) / 2 * k - (g.minX + g.maxX) / 2 * s, oy: (b + d) / 2 * k - (g.minY + g.maxY) / 2 * s };
};
const cells = (x, g, { s, ox, oy }, want) => {
  x.beginPath();
  g.cellVertices.forEach((vs, c) => { if (want(c)) { Array.from(vs).forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](ox + g.vx[v] * s, oy + g.vy[v] * s)); x.closePath(); } });
};
const rgb = c => `rgb(${c.join(',')})`;

const light = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const apart = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const PENCILS = [[48, 36, 30], [255, 248, 232]];
/** The fence's pencil: the dark or the light one, whichever shows better on both of the piece's colours. */
const fence = q => rgb(PENCILS.map(p => [Math.min(apart(light(p), light(q.in)), apart(light(p), light(q.out))), p]).sort((a, b) => b[0] - a[0])[0][1]);

/** [line]: how the fence is drawn: true, or false where the cells are too small for one (a tile's tiny pieces would be scribble). */
function solvedPiece(x, q, k, line = true) {
  const g = gridOf(q), at = place(q, k, g), [a, b, c, d] = q.r;
  x.save(); x.beginPath(); x.rect(a * k, b * k, (c - a) * k + 0.4, (d - b) * k + 0.4); x.clip();
  x.fillStyle = rgb(q.out); x.fill();
  // Wide first: cells at the board's edge reach the piece's edge, so no gap shows between two pieces.
  for (const wide of [at.s * 1.3, 0.7]) for (const on of ['0', '1']) {
    x.fillStyle = x.strokeStyle = rgb(on === '1' ? q.in : q.out); x.lineWidth = wide;
    cells(x, g, at, i => q.on[i] === on); x.fill(); x.stroke();
  }
  if (!line) { x.restore(); return; }
  x.strokeStyle = fence(q); x.lineWidth = Math.max(0.8, Math.min(3, at.s * 0.16));
  x.beginPath();
  loopOf(q, g).forEach((on, e) => {
    if (!on) return;
    const v = g.edgeVertices[2 * e], w = g.edgeVertices[2 * e + 1];
    x.moveTo(at.ox + g.vx[v] * at.s, at.oy + g.vy[v] * at.s); x.lineTo(at.ox + g.vx[w] * at.s, at.oy + g.vy[w] * at.s);
  });
  x.stroke();
  x.restore();
}
const fits = (q, k) => place(q, k, gridOf(q)).s >= 3;
function paperPiece(x, q, k, faint) {
  const [a, b, c, d] = q.r;
  x.save(); x.beginPath(); x.rect(a * k, b * k, (c - a) * k, (d - b) * k);
  x.fillStyle = theme.pal.card; x.fill();
  if (faint) { x.clip(); const g = gridOf(q); x.strokeStyle = theme.pal.ink; x.globalAlpha = 0.13; x.lineWidth = 0.7; cells(x, g, place(q, k, g), () => true); x.stroke(); }
  x.restore();
}

/**
 * Paints [pic] [w] css pixels wide on canvas [c]. [solved](i): is piece i done? [small]: a tile or the win card's
 * picture, with no cells on the paper pieces. [pick]: the piece to ring, or -1. [drop]: a piece just solved that is still on its way (picture-fly.js),
 * so its place is paper. [look]: a solved piece shown large over the rest, with its fence.
 */
export function paintPicture(c, pic, w, solved, { small = false, pick = -1, drop = -1, look = -1 } = {}) {
  const k = w / pic.w, h = pic.h * k, d = Math.min(3, window.devicePixelRatio || 1);
  c.width = Math.round(w * d); c.height = Math.round(h * d);
  c.style.width = w + 'px'; c.style.height = h + 'px';
  const x = c.getContext('2d');
  x.scale(d, d); x.lineJoin = x.lineCap = 'round';
  pic.pieces.forEach((q, i) => { if (solved(i) && i !== drop) solvedPiece(x, q, k, !small || i === pick || fits(q, k)); else paperPiece(x, q, k, !small); });
  x.strokeStyle = theme.pal.inkSoft; x.lineWidth = small ? 0.6 : 1;
  pic.pieces.forEach((q, i) => { if (!solved(i) || i === drop) x.strokeRect(q.r[0] * k, q.r[1] * k, (q.r[2] - q.r[0]) * k, (q.r[3] - q.r[1]) * k); });
  if (pick >= 0) {
    const [a, b, e, f] = pic.pieces[pick].r;
    x.strokeStyle = theme.pal.card; x.lineWidth = small ? 4 : 6; x.strokeRect(a * k, b * k, (e - a) * k, (f - b) * k);
    x.strokeStyle = theme.accent; x.lineWidth = small ? 2 : 3; x.strokeRect(a * k, b * k, (e - a) * k, (f - b) * k);
  }
  if (look >= 0) {
    const q = pic.pieces[look], pw = q.r[2] - q.r[0], ph = q.r[3] - q.r[1], z = Math.min(w * 0.8 / pw, h * 0.86 / ph);
    x.fillStyle = theme.pal.paper; x.globalAlpha = 0.72; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
    x.translate((w - pw * z) / 2 - q.r[0] * z, (h - ph * z) / 2 - q.r[1] * z);
    solvedPiece(x, q, z);
    x.strokeStyle = theme.pal.ink; x.lineWidth = 1.5; x.strokeRect(q.r[0] * z, q.r[1] * z, pw * z, ph * z);
  }
  return c;
}

/** Piece [q] alone on a canvas, [w] css pixels wide: in its colours with its fence, or ([done] false) as paper with its cells. */
export function pieceSprite(q, w, done = true) {
  const c = document.createElement('canvas'), z = w * Math.min(2, window.devicePixelRatio || 1) / (q.r[2] - q.r[0]), x = c.getContext('2d');
  c.width = Math.round((q.r[2] - q.r[0]) * z); c.height = Math.round((q.r[3] - q.r[1]) * z);
  x.lineJoin = x.lineCap = 'round'; x.translate(-q.r[0] * z, -q.r[1] * z);
  if (done) solvedPiece(x, q, z); else paperPiece(x, q, z, true);
  x.strokeStyle = theme.pal.ink; x.globalAlpha = 0.5; x.lineWidth = Math.max(1, c.width / 160); x.strokeRect(q.r[0] * z, q.r[1] * z, c.width, c.height);
  return c;
}

/** The piece under (x, y), in the picture's own measure; an unsolved one just beside the finger wins over nothing. */
export function pieceUnder(pic, x, y, solved, reach = 0) {
  let best = -1, least = reach + 0.001;
  pic.pieces.forEach((q, i) => {
    if (solved(i)) return;
    const dx = Math.max(q.r[0] - x, 0, x - q.r[2]), dy = Math.max(q.r[1] - y, 0, y - q.r[3]), d = Math.hypot(dx, dy);
    if (d < least) { least = d; best = i; }
  });
  return best;
}
