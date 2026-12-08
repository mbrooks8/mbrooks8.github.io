// The paper under a replay and in its video, drawn on a canvas: the colour, the grain, the doodle tile and corner
// doodle of a themed paper, and the ruled lines, the same as the page behind a game. Moving papers move here too,
// at the same speeds as style.css (.fx-fall and friends), from a clock you pass in, so a video can draw any moment;
// legendary papers bring their fireflies, koi, petals, snow or lanterns (paperfx.js) the same way.
import { paperTexture } from './sketch.js';
import { MOTIFS, motifTile, motifMotion, motifCorner, tileSize } from './stationery.js';
import { FX, fxScene, drawFx } from './paperfx.js';

/** How each moving paper moves: [dx, dy] over [ms] (style.css keyframes), and glow's pulsing second layer. */
export const MOTION = { fall: [0, 240, 30000], swim: [-240, 0, 45000], drift: [240, 240, 36000], glow: [0, -240, 60000], rise: [0, -240, 60000] };
const PULSE_MS = 3400;

const dataOf = css => { const m = /^url\("(.*)"\)$/.exec(css || ''); return m ? m[1] : null; };
async function image(src) {
  if (!src) return null;
  const img = new Image();
  img.src = src;
  try { await img.decode(); } catch (e) { return null; }
  return img.naturalWidth ? img : null;
}

/**
 * Gets a paper ready to draw ([motif] from cosmetics.js, or '' for plain): its pictures loaded.
 * Returns {tile, corner, grain, size, anim, fx}; any picture that won't load is just left out. [anim] is set for every
 * paper that moves (a legendary paper's is 'fx').
 */
export async function loadPaper(motif, night) {
  const m = MOTIFS[motif];
  const moving = m && m.anim ? motifMotion(motif, night) : null;
  const [tile, corner, grain] = await Promise.all([
    image(dataOf(moving ? moving.image : motifTile(motif, night))),
    image(dataOf(motifCorner(motif, night))),
    image(paperTexture()),
  ]);
  const fx = FX[motif] ? motif : '';
  return { tile, corner, grain, size: tileSize(motif), anim: (m && m.anim) || (fx ? 'fx' : ''), fx, night: !!night };
}

function scaledOf(img, s) {
  if (!Number.isInteger(s) || typeof document === 'undefined') return null;
  const m = img._scaled || (img._scaled = new Map());
  if (!m.has(s)) { const c = document.createElement('canvas'); c.width = c.height = s; c.getContext('2d').drawImage(img, 0, 0, s, s); m.set(s, c); }
  return m.get(s);
}
/** A picture repeated over [w] x [h], [k] times its size, shifted by (ox, oy). */
function tiled(ctx, img, size, k, w, h, ox = 0, oy = 0, alpha = 1) {
  if (!img) return;
  const s = size * k;
  const x0 = ((ox % s) + s) % s - s, y0 = ((oy % s) + s) % s - s;
  const one = scaledOf(img, s);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let y = y0; y < h; y += s) for (let x = x0; x < w; x += s) { if (one) ctx.drawImage(one, x, y); else ctx.drawImage(img, x, y, s, s); }
  ctx.restore();
}

/**
 * [paper]'s colour and grain over [w] x [h] at [k], kept on the paper for the next picture (one per size: the replay
 * card and its video share a paper). Null where no canvas can be made.
 */
function baseOf(paper, w, h, k, colour) {
  const key = `${w}x${h}@${k} ${colour}`;
  const bases = paper.bases || (paper.bases = new Map());
  if (bases.has(key)) return bases.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (!x) return null;
  x.fillStyle = colour; x.fillRect(0, 0, w, h);
  if (paper.grain) tiled(x, paper.grain, paper.grain.naturalWidth, k, w, h);
  if (bases.size >= 3) bases.delete(bases.keys().next().value); // (a turned phone: the oldest size goes)
  bases.set(key, c);
  return c;
}

/**
 * Draws the paper over the whole [w] x [h] canvas. [pal] is the palette (sketch.js DAY / NIGHT), [k] how big one
 * CSS pixel is here, [t] the clock in ms for a moving paper (null keeps it still), [rect] where the board is (CSS px,
 * so a legendary paper's creatures keep quiet there).
 */
export function paintPaper(ctx, w, h, paper, pal, { k = 1, t = null, rect = null } = {}) {
  if (!paper) { ctx.fillStyle = pal.paper; ctx.fillRect(0, 0, w, h); return; }
  // The colour and the grain never move: put together once, then copied in one go (a moving paper is painted
  // many times a second, and a video picture by picture).
  const base = baseOf(paper, w, h, k, pal.paper);
  if (base) { ctx.drawImage(base, 0, 0); }
  else {
    ctx.fillStyle = pal.paper; ctx.fillRect(0, 0, w, h);
    if (paper.grain) tiled(ctx, paper.grain, paper.grain.naturalWidth, k, w, h);
  }
  const mv = paper.anim && MOTION[paper.anim];
  const f = mv && t != null ? (t % mv[2]) / mv[2] : 0;
  tiled(ctx, paper.tile, paper.size, k, w, h, mv ? mv[0] * f * k : 0, mv ? mv[1] * f * k : 0);
  if (paper.anim === 'glow') {
    // The second layer of fireflies, half a tile over, softly glowing in and out.
    const p = t != null ? 0.5 - 0.5 * Math.cos(Math.PI * ((t / PULSE_MS) % 2)) : 1;
    tiled(ctx, paper.tile, paper.size, k, w, h, (mv[0] * f + 120) * k, (mv[1] * f + 90) * k, 0.35 + 0.65 * p);
  }
  if (paper.corner) ctx.drawImage(paper.corner, w - (132 + 4) * k, h - (88 + 4) * k, 132 * k, 88 * k);
  if (paper.fx) {
    const cw = Math.round(w / k), ch = Math.round(h / k);
    if (!paper.scene || paper.scene.w !== cw || paper.scene.h !== ch) paper.scene = fxScene(paper.fx, cw, ch);
    drawFx(ctx, paper.scene, (t == null ? 8000 : t) / 1000, { night: paper.night, k, rect });
  }
  // Ruled lines every 32 px and the red margin line, as on the page.
  ctx.fillStyle = pal.ruling;
  for (let y = 31 * k; y < h; y += 32 * k) ctx.fillRect(0, y, w, k);
  ctx.fillStyle = 'rgba(192,80,77,.19)';
  ctx.fillRect(27 * k, 0, 1.2 * k, h);
}
