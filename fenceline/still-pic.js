// Still pictures shown as plain pictures (Michael, 2026-12-14: "the game is pretty laggy running on a samsung a19").
// A browser gives every canvas its own layer on the graphics chip, and every word or button drawn over one a layer too:
// the Shop had 160 of them (about 150 MB), and scrolling it kept a slowed phone's processor 97% busy handing the
// canvases over again on every frame. A box or a shelf picture that is drawn once and then stays still doesn't need to
// be a canvas: still() copies it into a picture behind the same element (its background) and lets go of the canvas's
// own pixels, so it looks exactly the same and is no layer of its own. The element stays where it is, with its class,
// so styles and code that hold it go on working.
// - Setting its width or height (every redraw here does) makes it a canvas again first, so a redraw just works.
// - Code that keeps a canvas's context and draws again without resizing calls unstill() first (pencil-canvas.js).
// - Reading width or height gives the canvas's own size while it is a picture, and toDataURL() its picture.
// - A canvas whose size comes from its pixels (no CSS size) keeps its size: it is written on it while it is a picture.
// Nothing that moves is ever made still, and a canvas that is drawn into another (drawImage) must never be.

const CP = typeof HTMLCanvasElement !== 'undefined' ? HTMLCanvasElement.prototype : null;
const W = CP && Object.getOwnPropertyDescriptor(CP, 'width');
const H = CP && Object.getOwnPropertyDescriptor(CP, 'height');
const can = !!(W && H && W.set && CP.toBlob && typeof URL !== 'undefined' && URL.createObjectURL);

/** Gives [c] its own width/height: a redraw that sizes it makes it a canvas again before it is sized. */
function watch(c) {
  if (c._still) return;
  c._still = { gen: 0, on: false, w: 0, h: 0, url: '', img: null, froze: false };
  Object.defineProperty(c, 'width', { configurable: true, get() { return c._still.on ? c._still.w : W.get.call(c); }, set(v) { unstill(c, false); W.set.call(c, v); } });
  Object.defineProperty(c, 'height', { configurable: true, get() { return c._still.on ? c._still.h : H.get.call(c); }, set(v) { unstill(c, false); H.set.call(c, v); } });
  // Its picture, as the canvas would give it (a test or a share card may ask).
  c.toDataURL = function (...a) {
    const s = c._still;
    if (!s.on) return CP.toDataURL.apply(c, a);
    const t = document.createElement('canvas'); t.width = s.w; t.height = s.h;
    t.getContext('2d').drawImage(s.img, 0, 0);
    return t.toDataURL(...a);
  };
}

/** Turns [c], drawn and not going to change, into a picture behind the same element (a moment later: the copy is made
 *  off the main thread). Drawing it again before then keeps it a canvas. */
export function still(c) {
  if (!can || !c || !W.get.call(c) || !H.get.call(c)) return;
  watch(c);
  const s = c._still, gen = ++s.gen;
  c.toBlob((blob) => {
    if (!blob || s.gen !== gen || s.on) return;
    const url = URL.createObjectURL(blob), img = new Image();
    img.src = url;
    const done = () => {
      if (s.gen !== gen || s.on || !img.naturalWidth) { URL.revokeObjectURL(url); return; }
      // Off the page, only a canvas with its own CSS size can be sure to keep it.
      if (!c.isConnected && !(c.style.width && c.style.height)) { URL.revokeObjectURL(url); return; }
      const w = W.get.call(c), h = H.get.call(c);
      const cs = c.isConnected ? getComputedStyle(c) : null;
      const bw = cs && cs.width, bh = cs && cs.height;
      if (cs && (bw === 'auto' || bh === 'auto')) { URL.revokeObjectURL(url); return; } // not laid out (hidden)
      c.style.backgroundImage = `url("${url}")`; c.style.backgroundSize = '100% 100%'; c.style.backgroundRepeat = 'no-repeat';
      s.url = url; s.img = img; s.w = w; s.h = h; s.on = true;
      W.set.call(c, 0); H.set.call(c, 0);
      // Sized by its pixels: it keeps the size it had.
      if (cs && (cs.width !== bw || cs.height !== bh)) { c.style.width = bw; c.style.height = bh; s.froze = true; }
    };
    img.decode().then(done, done);
  });
}

/** Makes [c] a canvas again, with its picture drawn back in (a resize clears it, as it does any canvas). */
export function unstill(c, paint = true) {
  const s = c && c._still;
  if (!s) return;
  s.gen++;
  if (!s.on) return;
  s.on = false;
  c.style.backgroundImage = ''; c.style.backgroundSize = ''; c.style.backgroundRepeat = '';
  if (s.froze) { c.style.width = ''; c.style.height = ''; s.froze = false; }
  W.set.call(c, s.w); H.set.call(c, s.h);
  const x = paint && c.getContext('2d');
  if (paint && x && s.img) { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(s.img, 0, 0); x.restore(); }
  URL.revokeObjectURL(s.url); s.url = ''; s.img = null;
}

/** Whether [c] is a picture now. */
export const isStill = (c) => !!(c && c._still && c._still.on);
