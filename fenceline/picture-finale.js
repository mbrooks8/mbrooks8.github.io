// The end of a picture (docs/pictures.md "The end"; Michael, 2026-12-25: "when the image is finished we need a like
// congratulatory animation that shows the picture puzzle then it transitions to the real image"). The whole screen is
// the picture's: the last piece flies from the board into its place, the pieces cheer (two waves and paper in the
// picture's own colours), stand still for a moment as one finished puzzle, then turn over one by one into the image.
// Its name is written over it, and the slider shows once that it slides (picture-compare.js). A tap jumps
// to the image; Done (or Back) goes on to the points.
import { el, button, dialog } from './ui.js';
import { play } from './sound.js';
import { report } from './crash.js';
import { signal } from './testing.js';
import { photoUrl } from './pictures.js';
import { pictures } from './picture-book.js';
import { paintPicture, pieceSprite } from './picture-draw.js';
import { onBoard, onPicture, drawFlight, LAND_AT } from './picture-fly.js';
import { compare } from './picture-compare.js';
import { calm, clamp, easeOut, drawWave, drawTurn, throwBits, drawBits, bitColours, run, overScreen } from './picture-fx.js';

/** From the landing, in ms: the first and the second wave, when the pieces start to turn, and how long that takes. */
const WAVE_MS = 950, WAVE2 = 800, WAVE2_MS = 1000, TURN = 2300, TURN_MS = 2000;
/** From the image being whole: the slider's own turn. */
const SWEEP = 1100;

/**
 * Plays the end of [pic] ([id]). [piece]: the one solved last, on [board] now (its flight is left out when the board
 * isn't on screen). [done](): it was put away. Returns { close() }.
 */
export function pictureFinale(id, pic, { piece = -1, board = null, buzz = null, done = () => {} } = {}) {
  const w = Math.floor(Math.min(innerWidth - 36, 760, (innerHeight - 210) * pic.w / pic.h)), h = Math.round(w * pic.h / pic.w), all = () => true;
  const make = (solved) => paintPicture(document.createElement('canvas'), pic, w, solved);
  const front = make(all), before = piece >= 0 ? make(i => i !== piece) : front;
  const img = el('img', { class: 'cmpimg', src: photoUrl(id), alt: '', draggable: 'false' });
  const cheer = el('div', { class: 'fintitle', text: 'You finished the picture!' }), name = el('div', { class: 'fintitle finname', text: pic.name });
  const frame = el('div', { class: 'finframe', style: `width:${w}px;height:${h}px` }), foot = el('div', { class: 'finfoot' }, button('Done', () => d.close(), { size: 21, kind: 'primary' }));
  const over = overScreen('picfly stage');
  const body = el('div', { class: 'finale' }, el('div', { class: 'finhead' }, cheer, name), el('div', { class: 'finmat' }, el('div', { class: 'tape', 'aria-hidden': 'true' }), frame), foot, over.node);
  let going = null, back = null, whole = false, broken = false;
  const d = dialog(body, { place: 'finale', closeX: false, onClose: () => { if (going) going.stop(); over.remove(); pictures.see(id); done(); } });

  /** The image is whole: the slider takes the drawing's place. */
  const settle = () => {
    if (whole) return;
    whole = true;
    pictures.see(id);
    const c = compare(front, img, pic.name);
    frame.replaceChildren(broken ? front : c.node);
    body.classList.add('whole');
    play('cheer');
    signal('picture-whole');
    return c;
  };
  const ready = img.decode().then(() => {
    back = document.createElement('canvas'); back.width = front.width; back.height = front.height;
    back.getContext('2d').drawImage(img, 0, 0, back.width, back.height);
  }, e => { broken = true; report('pictures.photo', e); }); // no image (offline on the web): it stays the puzzle, with its name
  if (calm()) { frame.append(front); ready.then(() => { if (d.overlay.isConnected) settle(); }); return d; }

  const from = piece >= 0 ? onBoard(board, pic.pieces[piece]) : null, sprite = from ? pieceSprite(pic.pieces[piece], from.w * 1.05) : null;
  const land = from ? LAND_AT : 500, turn = land + TURN, end = turn + TURN_MS, colours = bitColours(pic);
  let landed = false, turning = false, held = 0, bits = [], c = null, swept = false, endAt = 0;
  going = run(raw => {
    // The clock stands at the turn until the image is there.
    if (raw - held > turn && !back && !broken) held = raw - turn;
    const ms = raw - held, x = over.x, r = frame.getBoundingClientRect();
    over.clear();
    if (!whole) {
      const inn = easeOut(clamp(ms / 420)), thump = ms > land ? Math.exp(-(ms - land) / 90) * Math.sin((ms - land) / 22) * 5 : 0;
      x.save(); x.globalAlpha = inn; x.translate(r.left, r.top + thump);
      if (ms < turn || broken) {
        const im = ms < land ? before : front;
        x.drawImage(im, 0, 0, w, h);
        drawWave(x, front, pic, w, all, piece, (ms - land) / WAVE_MS, 1.3);
        drawWave(x, front, pic, w, all, -1, (ms - land - WAVE2) / WAVE2_MS, 1.7);
      } else drawTurn(x, front, back, pic, w, piece, (ms - turn) / TURN_MS);
      x.restore();
    }
    if (ms >= land && !landed) {
      landed = true; play('place'); if (buzz) buzz(35); body.classList.add('landed');
      const at = from ? onPicture({ getBoundingClientRect: () => r }, pic, pic.pieces[piece]) : { x: r.left + w / 2, y: r.top + h / 2 };
      bits = [...throwBits(22, at.x, at.y, colours, { at: ms, speed: 300, size: 8 }),
        ...[[r.left, -1.05], [r.right, -Math.PI + 1.05]].flatMap(([bx, angle]) => throwBits(34, bx, r.bottom, colours, { at: ms + 260, angle, spread: 0.9, speed: 1050, size: 10, life: 2300, fall: 620 }))];
    }
    if (ms >= turn && !turning && !broken) { turning = true; play('turn'); }
    if (ms >= end && !whole) {
      c = settle(); endAt = ms; if (buzz) buzz(20);
      bits = [...bits, ...[0.12, 0.5, 0.88].flatMap(p => throwBits(18, r.left + w * p, r.top, colours, { at: ms, spread: 1.8, speed: 520, size: 9, life: 2100, fall: 420 }))];
    }
    const flying = drawBits(x, bits, ms);
    if (from && ms < land) drawFlight(x, sprite, from, onPicture({ getBoundingClientRect: () => r }, pic, pic.pieces[piece]), ms);
    if (whole && !swept && ms > endAt + SWEEP) { swept = true; if (c && !broken) c.sweep(); }
    if (!whole || flying || !swept) return true;
    over.clear();
    return false;
  });
  // A tap goes on to the image (the button is not there yet to be hit by it).
  d.overlay.addEventListener('pointerdown', () => { if (!whole) { if (!landed) going.to(land); else going.to(end + held); } });
  d.overlay.addEventListener('pointerdown', () => { if (whole) swept = true; }, true); // the player's own finger is on it: it needn't show
  return d;
}
