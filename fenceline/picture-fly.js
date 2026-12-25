// A piece on its way between the board and its picture (docs/pictures.md "What moves"). Solved: the board fills with
// the piece's colours, lifts off and flies into its place on the win card's picture, lands with a thump and a few bits
// of paper, and a wave rolls from it through every piece solved so far. Picked: the piece comes out of the picture and
// grows into the board. Nothing waits for either: they take no taps, and a tap anywhere ends them at once.
import { play } from './sound.js';
import { signal } from './testing.js';
import { gridOf } from './pictures.js';
import { place, pieceSprite } from './picture-draw.js';
import { calm, clamp, easeOut, easeBoth, throwBits, drawBits, bitColours, run, overScreen } from './picture-fx.js';

/** Where the board of piece [q] is on the screen, as the piece would lie on it: { x, y (its middle), w }, or null. */
export function onBoard(board, q) {
  const g = board && board.game && board.game.grid;
  if (!g || !board.w || !board.canvas.isConnected || g.cellCount !== q.on.length) return null;
  const r = board.canvas.getBoundingClientRect(), s = board.scale;
  return { x: r.left + board.offX + (g.minX + g.maxX) / 2 * s, y: r.top + board.offY + (g.minY + g.maxY) / 2 * s, w: (q.r[2] - q.r[0]) * s / place(q, 1, gridOf(q)).s };
}
/** Where piece [q] is on the canvas [c] that shows its picture [pic]. */
export function onPicture(c, pic, q) {
  const r = c.getBoundingClientRect(), k = r.width / pic.w;
  return { x: r.left + (q.r[0] + q.r[2]) / 2 * k, y: r.top + (q.r[1] + q.r[3]) / 2 * k, w: (q.r[2] - q.r[0]) * k };
}

/** From the board to the picture: the colours spread over the board, then it flies. In ms. */
export const FILL_MS = 420, FLY_MS = 620, LAND_AT = FILL_MS + FLY_MS;

/**
 * Paints piece [q] ([im]: its sprite) at [ms] of its way from [a] to [b] (each { x, y, w }).
 */
export function drawFlight(x, im, a, b, ms) {
  const hw = im.height / im.width;
  if (ms < FILL_MS) { // the colours spread from the middle of the board
    const t = easeOut(clamp(ms / FILL_MS)), h = a.w * hw, up = 1 + 0.05 * clamp((ms - FILL_MS * 0.7) / (FILL_MS * 0.3));
    x.save(); x.beginPath(); x.arc(a.x, a.y, Math.hypot(a.w, h) / 2 * 1.05 * t * up, 0, 7); x.clip();
    x.drawImage(im, a.x - a.w * up / 2, a.y - h * up / 2, a.w * up, h * up); x.restore();
    return;
  }
  const t = clamp((ms - FILL_MS) / FLY_MS), e = easeBoth(t), high = Math.sin(Math.PI * Math.min(1, t * 1.05)), w = a.w * 1.05 * (b.w / (a.w * 1.05)) ** (e ** 1.5), // it stays big at first, so the eye can follow it
     h = w * hw;
  x.save(); x.translate(a.x + (b.x - a.x) * e + high * 26, a.y + (b.y - a.y) * e - high * 34); x.rotate(-0.16 * high);
  x.shadowColor = 'rgba(40,28,16,.4)'; x.shadowBlur = 8 + 26 * high; x.shadowOffsetY = 4 + 18 * high;
  x.drawImage(im, -w / 2, -h / 2, w, h); x.restore();
}

/**
 * The solved piece [i] of [pic] flies from [from]() to [to]() (both { x, y, w }, asked again as the card opens and the
 * board makes room). [land]() runs once, as it lands. Returns { stop() } (its card is gone).
 */
export function flyIn(pic, i, { from, to, land, buzz = null }) {
  const q = pic.pieces[i], over = overScreen();
  let landed = false, a = from(), bits = null, im = null;
  const down = () => { if (landed) return; landed = true; play('place'); if (buzz) buzz(25); signal('piece-landed'); land(); };
  if (!a || calm()) { over.remove(); down(); return { stop() {} }; }
  im = pieceSprite(q, a.w * 1.05);
  document.body.append(over.node);
  const end = () => { document.removeEventListener('pointerdown', skip, true); over.remove(); };
  const going = run(ms => {
    over.clear();
    if (ms < LAND_AT) {
      if (ms < FILL_MS) a = from() || a;
      drawFlight(over.x, im, a, to(), ms);
      return true;
    }
    if (!landed) { const b = to(); bits = throwBits(16, b.x, b.y, bitColours(pic, i), { speed: 190, size: 6, life: 700, at: ms }); down(); }
    if (drawBits(over.x, bits, ms)) return true;
    end();
    return false;
  });
  const skip = () => going.to(LAND_AT);
  document.addEventListener('pointerdown', skip, true);
  return { stop() { going.stop(); end(); } };
}

// ---- a picked piece grows into its board ----

let out = null; // the piece on its way: { to (asks where the board is, or null while it opens), end }
const OUT_MS = 430, WAIT_MS = 900;
/** Piece [i] of the picture on canvas [c] was picked and its board is opening: it comes out of the picture (landHere says where to). */
export function comeOut(c, pic, i) {
  if (out) out.end();
  if (calm() || !c || !c.isConnected || i < 0) return;
  const q = pic.pieces[i], a = onPicture(c, pic, q), over = overScreen(), im = pieceSprite(q, Math.min(innerWidth, 480), false);
  document.body.append(over.node);
  const me = out = { to: null, end() { going.stop(); document.removeEventListener('pointerdown', me.end, true); over.remove(); if (out === me) out = null; } };
  let since = -1, b = null;
  const going = run(ms => {
    over.clear();
    const now = me.to && me.to();
    if (now) { if (since < 0) since = ms; b = now; }
    if (since < 0 && ms > WAIT_MS) { me.end(); return false; } // a slow board: it is there when it is there
    const t = since < 0 ? 0 : clamp((ms - since) / OUT_MS), e = easeBoth(t), up = 1 + 0.12 * easeOut(clamp(ms / 160)), hw = im.height / im.width;
    const w = b ? a.w * up * (b.w / (a.w * up)) ** e : a.w * up, high = Math.sin(Math.PI * t);
    const px = b ? a.x + (b.x - a.x) * e : a.x, py = (b ? a.y + (b.y - a.y) * e : a.y) - high * 20;
    over.x.save(); over.x.globalAlpha = 1 - clamp((t - 0.72) / 0.28); over.x.translate(px, py); over.x.rotate(0.05 * high);
    over.x.shadowColor = `rgba(40,28,16,${0.35 * (1 - clamp((t - 0.6) / 0.12))})`; over.x.shadowBlur = 8 + 18 * high; over.x.shadowOffsetY = 4 + 10 * high;
    over.x.drawImage(im, -w / 2, -w * hw / 2, w, w * hw); over.x.restore();
    if (t >= 1) { me.end(); return false; }
    return true;
  });
  document.addEventListener('pointerdown', me.end, true);
}
/** The board of the piece on its way is on screen: [where]() says where, null until it is laid out. */
export function landHere(where) { if (out) out.to = where; }
