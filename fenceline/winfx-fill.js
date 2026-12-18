// The win's Fill (wins.js WIN_FILLS): how the inside of the solved loop is filled in. It stays on the finished board,
// so every fill is light enough to read the numbers through. Drawn cell by cell (the caller clips to the cell), a
// pure function of the cell, so it can be kept in the board's saved picture (board-layers.js).
import { rng, blend, pencilHatch } from './sketch.js';
import { EV_WINFX } from './event-packs.js';
import { eventFill } from './winfx-events.js';
import { FILL_MOTIONS } from './event-fill-map.js';
import { SHOP_FILL_MOTIONS, drawShopFillMotion, liveShown, fishDrop } from './winfx-shop-fill.js';

const BLOOMS = ['#F08FB0', '#6E94D6', '#F2B134'];
/** A spot in the cell that keeps clear of its middle (where the number is): [x, y]. */
const offMiddle = (rnd, l, t, w, h) => {
  const a = rnd() * 6.2832, d = 0.3 + rnd() * 0.14;
  return [l + w * (0.5 + Math.cos(a) * d), t + h * (0.5 + Math.sin(a) * d * 0.95)];
};

/** How long a Fill takes (ms): board-draw.js shades the loop in over this long. */
export const FILL_MS = 2000;
/**
 * True for a Fill that moves while it fills (an event's, event-fill-map.js, and since 2026-12-18 every Shop Fill,
 * winfx-shop-fill.js): every cell is drawn from the start, by its time.
 */
export const fillHasMotion = id => !!((FILL_MOTIONS[id] && EV_WINFX.fill[id]) || SHOP_FILL_MOTIONS[id]);

/**
 * Where a moving Fill is, [ms] after it began, for each cell of the loop: [g] the board, [inside] its cells inside the
 * loop, [cx] / [cy] a cell's middle on screen, [inr] a cell's inner radius on screen, [from] the player's last piece on
 * screen ([x, y]; null: the loop's top-left corner). Returns c => at, what fillCell hands the motion: k (0..1 of
 * FILL_MS), ms, the cell's u, v (0..1 across and down the loop), d (0..1, how far from [from]), ring (0..1, how far in
 * from the fence), and the loop's box (L, T, R, B) and the start (ox, oy) on screen. A pure function of its arguments.
 */
export function fillFrame(g, inside, ms, cx, cy, inr, from) {
  const cells = [];
  for (let c = 0; c < g.cellCount; c++) if (inside[c]) cells.push(c);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const X = new Float64Array(g.cellCount), Y = new Float64Array(g.cellCount);
  for (const c of cells) { X[c] = cx(c); Y[c] = cy(c); x0 = Math.min(x0, X[c]); x1 = Math.max(x1, X[c]); y0 = Math.min(y0, Y[c]); y1 = Math.max(y1, Y[c]); }
  const [ox, oy] = from || [x0 - inr, y0 - inr];
  // How far in from the fence: 0 for a cell beside it, then one more each cell further in.
  const ring = new Int32Array(g.cellCount).fill(-1), queue = [];
  for (const c of cells) {
    if (g.cellEdges[c].some(e => g.edgeCells[e].length < 2 || g.edgeCells[e].some(n => !inside[n]))) { ring[c] = 0; queue.push(c); }
  }
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    for (const e of g.cellEdges[c]) for (const n of g.edgeCells[e]) if (inside[n] && ring[n] < 0) { ring[n] = ring[c] + 1; queue.push(n); }
  }
  let far = 0, deep = 0;
  for (const c of cells) { far = Math.max(far, Math.hypot(X[c] - ox, Y[c] - oy)); deep = Math.max(deep, ring[c]); }
  const pad = inr * 2.1, k = ms / FILL_MS, L = x0 - pad, T = y0 - pad, R = x1 + pad, B = y1 + pad;
  return c => ({
    k, ms, L, T, R, B, ox, oy,
    u: x1 > x0 ? (X[c] - x0) / (x1 - x0) : 0.5, v: y1 > y0 ? (Y[c] - y0) / (y1 - y0) : 0.5,
    d: far ? Math.hypot(X[c] - ox, Y[c] - oy) / far : 0, ring: deep ? Math.max(0, ring[c]) / deep : 0,
  });
}

/**
 * Fills one cell. [box] = { l, t, r, b } of the cell on screen, [color] the player's pencil, [gap] the space between
 * shading lines (about a sixth of a side), [seed] the cell's own, [night] the dark theme, [at] where a moving Fill is
 * (fillFrame; none: finished).
 */
const BLOCKED = new Set(['cross', 'dots', 'gingham', 'bloom', 'mosaic', 'yarn', 'meadow', 'pond', 'pine', 'nightsky', 'goldfish', 'sunbeam']);
export function fillCell(ctx, id, box, color, gap, seed, night = false, at = null, pic = null) {
  // A Shop Fill coming in: its finished cell, shown as far as its motion has come (winfx-shop-fill.js). [pic]: the
  // finished Fill as a picture of the screen ({ c, d }, board-win.js finishedFill), copied from instead of drawn again.
  if (at && SHOP_FILL_MOTIONS[id]) {
    const finished = pic ? () => {
      const { l, t, r, b } = box, d = pic.d;
      ctx.drawImage(pic.c, (l - 1) * d, (t - 1) * d, (r - l + 2) * d, (b - t + 2) * d, l - 1, t - 1, r - l + 2, b - t + 2);
    } : () => fillCell(ctx, id, box, color, gap, seed, night, null);
    if (drawShopFillMotion(ctx, id, box, color, seed, night, at, rng(seed), finished)) return;
    at = null;
  }
  // on small cells the pattern is drawn for a block of cells about 26 px across, so it keeps its size.
  const cw = box.r - box.l;
  if (cw < 20 && !at && (BLOCKED.has(id) || EV_WINFX.fill[id]) && !box.block) {
    // Blocks sit on a fixed screen grid, so neighbouring cells continue one pattern; the cell's clip keeps it inside.
    const k = Math.ceil(26 / cw), S = cw * k;
    for (let bx = Math.floor(box.l / S); bx * S < box.r; bx++) for (let by = Math.floor(box.t / S); by * S < box.b; by++)
      fillCell(ctx, id, { l: bx * S, t: by * S, r: (bx + 1) * S, b: (by + 1) * S, block: true, small: true }, color, gap * k, (bx * 7919 + by * 104729) >>> 0, night, at);
    return;
  }
  const { l, t, r, b } = box;
  if (EV_WINFX.fill[id]) return eventFill(ctx, id, box, color, gap, seed, night, at); // an event's own (winfx-events.js)
  if (id === 'cross') { // shading one way, then the other, a little lighter each
    ctx.save(); ctx.globalAlpha = 0.6;
    pencilHatch(ctx, l, t, r, b, color, gap * 1.6, seed);
    ctx.translate(l + r, 0); ctx.scale(-1, 1); // the same lines leaning the other way
    pencilHatch(ctx, l, t, r, b, color, gap * 1.6, seed + 7);
    ctx.restore();
  } else if (id === 'dots') {
    // Pencil dots scattered over the cell: placed by the cell's own seed and size, so they stay put when the board moves.
    const step = gap * 0.95, rad = Math.max(0.7, gap * 0.17), rnd = rng(seed);
    const count = Math.max(4, Math.round((r - l) * (b - t) / (step * step)));
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = 0.42;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const x = l + rnd() * (r - l), y = t + rnd() * (b - t), k = rad * (0.8 + rnd() * 0.5);
      ctx.moveTo(x + k, y); ctx.arc(x, y, k, 0, 6.2832);
    }
    ctx.fill();
    ctx.restore();
  } else if (id === 'wash') {
    // A wet brush: one even wash, and a few broad strokes over it that are a touch darker.
    const rnd = rng(seed), h = b - t;
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = 0.2;
    ctx.fillRect(l, t, r - l, h);
    ctx.globalAlpha = 0.09; ctx.strokeStyle = color; ctx.lineWidth = h / 3.2; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const y = t + h * (0.2 + rnd() * 0.6);
      ctx.beginPath(); ctx.moveTo(l - 2, y); ctx.quadraticCurveTo((l + r) / 2, y + (rnd() - 0.5) * h * 0.3, r + 2, y + (rnd() - 0.5) * h * 0.2); ctx.stroke();
    }
    ctx.restore();
  } else if (id === 'gingham') {
    // Picnic cloth: two bands down and two across each cell, darker where they cross.
    const w = r - l, h = b - t;
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = 0.2;
    for (let i = 0; i < 2; i++) { ctx.fillRect(l + i * w / 2, t, w / 4, h); ctx.fillRect(l, t + i * h / 2, w, h / 4); }
    ctx.restore();
  } else if (id === 'bloom') {
    // A drop of paint in every cell, soft in the middle with the darker rim wet paint dries to.
    const rnd = rng(seed), w = r - l, h = b - t, m = Math.min(w, h);
    const [cx, cy] = offMiddle(rnd, l, t, w, h), col = blend(color, BLOOMS[seed % BLOOMS.length], 0.25 + rnd() * 0.3); // off the number
    // (At night the drop is fainter, or the pale numbers would be lost in it.)
    ctx.save(); ctx.fillStyle = col;
    for (let i = 0; i < 3; i++) { ctx.globalAlpha = night ? 0.05 : 0.08; ctx.beginPath(); ctx.arc(cx, cy, m * (0.1 + i * 0.07), 0, 6.2832); ctx.fill(); }
    ctx.globalAlpha = night ? 0.25 : 0.18; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, m * 0.04);
    ctx.beginPath(); ctx.arc(cx, cy, m * 0.27, 0, 6.2832); ctx.stroke();
    ctx.restore();
  } else if (id === 'mosaic') {
    // Four little tiles a cell, each its own shade, with paper showing between them.
    const rnd = rng(seed), w = r - l, h = b - t, g = Math.max(1, Math.min(w, h) * 0.07);
    // By day the shades run from a little darker to much lighter; at night they stay deep, so pale numbers still show.
    ctx.save(); ctx.globalAlpha = night ? 0.34 : 0.42;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const k = rnd() * 0.75 - 0.2;
      ctx.fillStyle = night ? blend(color, '#000000', 0.25 + Math.abs(k) * 0.6) : k >= 0 ? blend(color, '#FFFFFF', k) : blend(color, '#000000', -k);
      ctx.fillRect(l + i * w / 2 + g / 2, t + j * h / 2 + g / 2, w / 2 - g, h / 2 - g);
    }
    ctx.restore();
  } else if (id === 'yarn') {
    // Knitted: rows of little V stitches.
    const w = r - l, h = b - t, cw = w / 4, rh = h / 4;
    ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = 0.5; ctx.lineWidth = Math.max(1, gap * 0.3); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const xc = l + (i + 0.5) * cw, y0 = t + j * rh;
      ctx.moveTo(xc - cw * 0.34, y0 + rh * 0.12); ctx.lineTo(xc, y0 + rh * 0.86); ctx.lineTo(xc + cw * 0.34, y0 + rh * 0.12);
    }
    ctx.stroke();
    ctx.restore();
  } else if (id === 'meadow') {
    // Grass with a few tufts and a tiny flower or two, kept off the middle where the number sits.
    const rnd = rng(seed), w = r - l, h = b - t, m = Math.min(w, h);
    ctx.save(); ctx.fillStyle = '#8DBF6A'; ctx.globalAlpha = 0.24; ctx.fillRect(l, t, w, h);
    ctx.globalAlpha = 0.75; ctx.strokeStyle = '#4F8A4B'; ctx.lineWidth = Math.max(0.8, m * 0.035); ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const [x, y] = offMiddle(rnd, l, t, w, h);
      if (i < 3) { ctx.beginPath(); for (const d of [-0.5, 0, 0.5]) { ctx.moveTo(x, y); ctx.lineTo(x + d * m * 0.12, y - m * (0.13 - Math.abs(d) * 0.06)); } ctx.stroke(); }
      else { ctx.fillStyle = i === 3 ? '#FFFFFF' : '#F08FB0'; ctx.beginPath(); for (let q = 0; q < 4; q++) { ctx.moveTo(x, y); ctx.arc(x + Math.cos(q * 1.57) * m * 0.035, y + Math.sin(q * 1.57) * m * 0.035, m * 0.032, 0, 6.2832); } ctx.fill(); ctx.fillStyle = '#F2B134'; ctx.beginPath(); ctx.arc(x, y, m * 0.022, 0, 6.2832); ctx.fill(); }
    }
    ctx.restore();
  } else if (id === 'pond') {
    // Water with ripples, and a lily pad on one cell in three.
    const rnd = rng(seed), w = r - l, h = b - t, m = Math.min(w, h);
    ctx.save(); ctx.fillStyle = '#7FB6E0'; ctx.globalAlpha = 0.27; ctx.fillRect(l, t, w, h);
    ctx.strokeStyle = '#FFFFFF'; ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(0.8, m * 0.035); ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) { const [x, y] = offMiddle(rnd, l, t, w, h); ctx.beginPath(); ctx.ellipse(x, y, m * 0.16, m * 0.06, 0, 3.4, 6); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, y + m * 0.07, m * 0.09, m * 0.035, 0, 3.4, 6); ctx.stroke(); }
    if (seed % 3 === 0) {
      const [x, y] = offMiddle(rnd, l, t, w, h), a = rnd() * 6.28;
      ctx.globalAlpha = 0.8; ctx.fillStyle = '#6FA36A'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, m * 0.13, a, a + 5.6); ctx.closePath(); ctx.fill();
      if (seed % 2 === 0) { ctx.fillStyle = '#F6B7CB'; ctx.beginPath(); ctx.arc(x, y, m * 0.045, 0, 6.2832); ctx.fill(); }
    }
    ctx.restore();
  } else if (id === 'pine') {
    // A wood seen from the path: a pine or two in the corners of each cell.
    const rnd = rng(seed), w = r - l, h = b - t, m = Math.min(w, h);
    ctx.save(); ctx.fillStyle = '#A9C98A'; ctx.globalAlpha = 0.2; ctx.fillRect(l, t, w, h);
    ctx.globalAlpha = 0.78;
    for (let i = 0; i < 1 + (seed % 2); i++) {
      const [x, y0] = offMiddle(rnd, l, t, w, h), s = m * (0.13 + rnd() * 0.05), y = y0 + s;
      ctx.fillStyle = '#8A6A4B'; ctx.fillRect(x - s * 0.14, y - s * 0.2, s * 0.28, s * 0.5);
      ctx.fillStyle = i ? '#5E9A66' : '#4F8A5B';
      ctx.beginPath();
      for (let q = 0; q < 3; q++) { const top = y - s * (1.9 - q * 0.5), wd = s * (0.5 + q * 0.2); ctx.moveTo(x, top); ctx.lineTo(x + wd, top + s * 0.75); ctx.lineTo(x - wd, top + s * 0.75); ctx.closePath(); }
      ctx.fill();
    }
    ctx.restore();
  } else if (id === 'nightsky') {
    // Deep blue with a few far stars; the near ones twinkle (fillLive). By day it is a dusk blue, light enough for dark numbers.
    const rnd = rng(seed), w = r - l, h = b - t, m = Math.min(w, h);
    ctx.save(); ctx.fillStyle = night ? '#5568B8' : '#5E78C6'; ctx.globalAlpha = night ? 0.4 : 0.3; ctx.fillRect(l, t, w, h);
    ctx.fillStyle = '#FFFFFF'; ctx.globalAlpha = night ? 0.75 : 0.95;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) { const x = l + rnd() * w, y = t + rnd() * h; ctx.moveTo(x, y); ctx.arc(x, y, Math.max(0.6, m * 0.022), 0, 6.2832); }
    ctx.fill();
    ctx.restore();
  } else if (id === 'goldfish') {
    // Clear water; the goldfish swim over it (fillLive).
    const rnd = rng(seed), w = r - l, h = b - t, m = Math.min(w, h);
    ctx.save(); ctx.fillStyle = '#8CC4E4'; ctx.globalAlpha = 0.28; ctx.fillRect(l, t, w, h);
    ctx.strokeStyle = '#FFFFFF'; ctx.globalAlpha = 0.55; ctx.lineWidth = Math.max(0.8, m * 0.03); ctx.lineCap = 'round';
    const [x, y] = offMiddle(rnd, l, t, w, h); ctx.beginPath(); ctx.ellipse(x, y, m * 0.14, m * 0.05, 0, 3.4, 6); ctx.stroke();
    ctx.restore();
  } else if (id === 'sunbeam') {
    // Warm light; it shimmers across the loop and dust floats up in it (fillLive).
    // (Yellow over dark paper turns olive, so the night light is a warmer amber.)
    ctx.save(); ctx.fillStyle = night ? '#F29A3D' : '#F5CF55'; ctx.globalAlpha = night ? 0.17 : 0.22; ctx.fillRect(l, t, r - l, b - t); ctx.restore();
  } else pencilHatch(ctx, l, t, r, b, color, gap, seed);
}

const LIVE = new Set(['nightsky', 'goldfish', 'sunbeam']);
/** True for a fill with a part that keeps moving on the finished board (drawn by fillLive, never kept in a picture). */
export const fillMoves = id => LIVE.has(id);

/**
 * The moving part of one cell of fill [id], at [clock] ms: it stays inside the circle of radius [inr] round the
 * cell's middle (cx, cy), so nothing has to be cut to the cell's shape. With reduced motion the caller hands over a
 * clock of 0 and draws it once. [since] is how long ago the Fill began coming in (Infinity: it is in), so a cell's
 * part waits for its cell (winfx-shop-fill.js liveShown).
 */
export function fillLive(ctx, id, cx, cy, inr, clock, seed, night = false, since = Infinity) {
  const shown = liveShown(id, seed, since, FILL_MS);
  if (shown <= 0) return;
  const rnd = rng(seed + 17);
  ctx.save();
  if (id === 'nightsky') {
    ctx.lineCap = 'round'; ctx.strokeStyle = night ? '#FFF3C4' : '#FFFFFF'; ctx.lineWidth = Math.max(0.8, inr * (night ? 0.07 : 0.09));
    for (let i = 0; i < 2; i++) {
      const a = rnd() * 6.2832, d = inr * (0.55 + rnd() * 0.3), tw = 0.5 + 0.5 * Math.sin(clock / (500 + rnd() * 500) + rnd() * 6.28), q = inr * (0.08 + 0.15 * tw);
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      ctx.globalAlpha = (0.35 + 0.65 * tw) * shown;
      ctx.beginPath(); ctx.moveTo(x - q, y); ctx.lineTo(x + q, y); ctx.moveTo(x, y - q); ctx.lineTo(x, y + q); ctx.stroke();
    }
  } else if (id === 'goldfish') {
    if (rnd() < 0.42) { // a fish in about two cells of five, each circling its number
      const dir = rnd() < 0.5 ? 1 : -1, a = dir * clock / (900 + rnd() * 500) + rnd() * 6.28, R = inr * 0.66, s = inr * 0.2, white = rnd() < 0.4;
      ctx.translate(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.85 - fishDrop(shown) * inr); ctx.rotate(a + dir * 1.5708 + (1 - shown) * dir * 0.8); // plops in from above (winfx-shop-fill.js)
      const wag = Math.sin(clock / 130 + seed) * 0.4;
      ctx.globalAlpha = 0.95; ctx.fillStyle = '#F08A2E';
      ctx.beginPath(); ctx.ellipse(0, 0, s * 1.4, s * 0.75, 0, 0, 6.2832);
      ctx.moveTo(-s * 1.1, 0); ctx.lineTo(-s * 2.5, -s * (0.9 + wag)); ctx.lineTo(-s * 2.1, 0); ctx.lineTo(-s * 2.5, s * (0.9 - wag)); ctx.closePath(); ctx.fill();
      if (white) { ctx.fillStyle = '#FFF6E5'; ctx.beginPath(); ctx.ellipse(-s * 0.2, 0, s * 0.55, s * 0.6, 0, 0, 6.2832); ctx.fill(); }
      ctx.fillStyle = '#2B2B2B'; ctx.beginPath(); ctx.arc(s * 0.8, -s * 0.2, s * 0.16, 0, 6.2832); ctx.fill();
    }
  } else if (id === 'sunbeam') {
    // A slow wave of light from the top left, and two specks of dust floating up.
    const glow = Math.pow(Math.max(0, Math.sin((cx * 0.9 + cy * 0.5) / (inr * 7) - clock / 900)), 2);
    ctx.fillStyle = night ? '#FFC98A' : '#FFC83D';
    for (let i = 0; i < 3 && glow > 0.02; i++) { ctx.globalAlpha = (night ? 0.06 : 0.11) * glow * shown; ctx.beginPath(); ctx.arc(cx, cy, inr * (0.95 - i * 0.25), 0, 6.2832); ctx.fill(); }
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 2; i++) {
      const life = (clock / (3600 + rnd() * 2400) + rnd()) % 1, off = (rnd() - 0.5) * 1.3;
      const x = cx + inr * off + Math.sin(clock / 700 + i * 2 + seed) * inr * 0.08, y = cy + inr * (0.75 - life * 1.5);
      ctx.globalAlpha = 0.85 * Math.sin(life * Math.PI) * shown;
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.8, inr * 0.055), 0, 6.2832); ctx.fill();
    }
  }
  ctx.restore();
}
