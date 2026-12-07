// Draws an event's small drawings (event-glyph.js) on a canvas, for the looks that move: its pencil's line, its win
// animations and its living paper. Each drawing's paths are made once, the first time it is drawn.
import { EV_GLYPHS } from './event-packs.js';
import { CRITTER_GLYPHS } from './event-critters.js';

const made = new Map();
function partsOf(key) {
  if (made.has(key)) return made.get(key);
  const src = EV_GLYPHS[key] || CRITTER_GLYPHS[key]; // (and the board creatures' own few)
  const list = src && typeof Path2D === 'function' ? src.map(p => ({ k: p[0], path: new Path2D(p.slice(1)) })) : null;
  made.set(key, list);
  return list;
}

/**
 * Glyph [key] centred on 0, 0 and [size] px across: its outline filled with [fill] (null: not filled), its lines in
 * [stroke] (null: none), [lw] wide in the glyph's own 24-unit box. The caller sets where, how turned and how see-through.
 */
export function drawGlyph(ctx, key, size, fill, stroke, lw = 1.3) {
  const list = partsOf(key);
  if (!list) return;
  const k = size / 24;
  ctx.save();
  ctx.scale(k, k); ctx.translate(-12, -12);
  ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = 'round';
  for (const p of list) {
    if (p.k === 'D') { if (stroke) { ctx.fillStyle = stroke; ctx.fill(p.path); } continue; }
    if (p.k === 'F' && fill) { ctx.fillStyle = fill; ctx.fill(p.path); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(p.path); }
  }
  ctx.restore();
}
