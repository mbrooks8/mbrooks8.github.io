// Draws a picture made of boards (pictures.js) on a canvas: a solved piece in its two colours, cell by cell; the rest
// as paper with its own faint cells and a pencil edge, so every shape and size can be told apart. See docs/pictures.md.
import { gridOf } from './pictures.js';
import { theme } from './ui.js';

const place = (q, k, g) => { // the board's cells fitted in the middle of its rectangle
  const [a, b, c, d] = q.r, s = Math.min((c - a) / (g.maxX - g.minX), (d - b) / (g.maxY - g.minY)) * k;
  return { s, ox: (a + c) / 2 * k - (g.minX + g.maxX) / 2 * s, oy: (b + d) / 2 * k - (g.minY + g.maxY) / 2 * s };
};
const cells = (x, g, { s, ox, oy }, want) => {
  x.beginPath();
  g.cellVertices.forEach((vs, c) => { if (want(c)) { Array.from(vs).forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](ox + g.vx[v] * s, oy + g.vy[v] * s)); x.closePath(); } });
};
const rgb = c => `rgb(${c.join(',')})`;

function solvedPiece(x, q, k) {
  const g = gridOf(q), at = place(q, k, g), [a, b, c, d] = q.r;
  x.save(); x.beginPath(); x.rect(a * k, b * k, (c - a) * k + 0.4, (d - b) * k + 0.4); x.clip();
  x.fillStyle = rgb(q.out); x.fill();
  // Wide first: cells at the board's edge reach the piece's edge, so no gap shows between two pieces.
  for (const wide of [at.s * 1.3, 0.7]) for (const on of ['0', '1']) {
    x.fillStyle = x.strokeStyle = rgb(on === '1' ? q.in : q.out); x.lineWidth = wide;
    cells(x, g, at, i => q.on[i] === on); x.fill(); x.stroke();
  }
  x.restore();
}
function paperPiece(x, q, k, faint) {
  const [a, b, c, d] = q.r;
  x.save(); x.beginPath(); x.rect(a * k, b * k, (c - a) * k, (d - b) * k);
  x.fillStyle = theme.pal.card; x.fill();
  if (faint) { x.clip(); const g = gridOf(q); x.strokeStyle = theme.pal.ink; x.globalAlpha = 0.13; x.lineWidth = 0.7; cells(x, g, place(q, k, g), () => true); x.stroke(); }
  x.restore();
}

/**
 * Paints [pic] [w] css pixels wide on canvas [c]. [solved](i): is piece i done? [small]: a tile or the win card's
 * picture, with no cells on the paper pieces. [pick]: the piece to ring, or -1. [drop]: { i, t } a piece just solved,
 * coming in at 0..1.
 */
export function paintPicture(c, pic, w, solved, { small = false, pick = -1, drop = null } = {}) {
  const k = w / pic.w, h = pic.h * k, d = Math.min(3, window.devicePixelRatio || 1);
  c.width = Math.round(w * d); c.height = Math.round(h * d);
  c.style.width = w + 'px'; c.style.height = h + 'px';
  const x = c.getContext('2d');
  x.scale(d, d); x.lineJoin = x.lineCap = 'round';
  pic.pieces.forEach((q, i) => { if (solved(i) && !(drop && drop.i === i && drop.t < 1)) solvedPiece(x, q, k); else paperPiece(x, q, k, !small); });
  x.strokeStyle = theme.pal.inkSoft; x.lineWidth = small ? 0.6 : 1;
  pic.pieces.forEach((q, i) => { if (!solved(i)) x.strokeRect(q.r[0] * k, q.r[1] * k, (q.r[2] - q.r[0]) * k, (q.r[3] - q.r[1]) * k); });
  if (drop && drop.t < 1) {
    const q = pic.pieces[drop.i], mx = (q.r[0] + q.r[2]) / 2 * k, my = (q.r[1] + q.r[3]) / 2 * k, z = 1 + 0.9 * (1 - drop.t) ** 2;
    x.save(); x.globalAlpha = Math.min(1, drop.t * 2); x.translate(mx, my); x.scale(z, z); x.translate(-mx, -my); solvedPiece(x, q, k); x.restore();
  }
  if (pick >= 0) {
    const [a, b, e, f] = pic.pieces[pick].r;
    x.strokeStyle = theme.pal.card; x.lineWidth = 6; x.strokeRect(a * k, b * k, (e - a) * k, (f - b) * k);
    x.strokeStyle = theme.accent; x.lineWidth = 3; x.strokeRect(a * k, b * k, (e - a) * k, (f - b) * k);
  }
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
