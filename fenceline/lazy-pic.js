// Shelf pictures that are only drawn near the screen (Michael, 2026-12-07: with every cosmetic owned the Shop
// holds over a thousand small pictures, and drawing them all made opening and picking slow). A picture far from
// view is an empty box of its own size, so nothing on the page moves when it is drawn; it is drawn a good way before it
// scrolls into view, and once drawn it stays. Where the browser can't tell what is near, every picture is drawn at once.
import { el } from './ui.js';

/** How far outside the scrolling box a picture is drawn already (about two screens of a phone). */
const NEAR = '1200px 0px';
/** How much is drawn in one frame once pictures come near (a weight of 1 is one small picture): the rest waits for the
 *  next frames, so a page that has just opened or scrolled never stops for all of them at once (speed, 2026-12-08). */
const PER_FRAME = 8;

/**
 * Pictures for one scrolling box. [root]: () => the box that scrolls (asked when the first picture is watched, so it can
 * be made later than this), or nothing for the screen.
 * Returns { pic(make, w, h, now), redraw(), stop() }:
 * - pic: the node to put on the tile. [make]: () => the picture, [w] x [h] its size on the page in px; [now]: draw it
 *   at once (the first rows of a shelf, so an opening page never shows an empty box). Options: [holder]: () => what
 *   stands in for it instead of an empty box (for a picture whose size the page works out); [weight]: how much drawing
 *   it is (a ping set's seven drawings are 7).
 * - redraw: the pictures wear a new colour: the ones near the screen are drawn again at once, the others when they come near.
 * - stop: the page is gone.
 */
export function lazyPics(root = null) {
  const recs = new Map(); // the node on the page -> { make, w, h, shown, near, weight, holder }
  let io = null;
  let queue = [], flushing = false; // [node, rec] near the screen, waiting for their turn to be drawn
  const can = typeof IntersectionObserver === 'function';
  const box = (w, h) => el('span', { class: 'lazypic', 'aria-hidden': 'true', style: `display:block;width:${w}px;height:${h}px;flex:none` });
  /** Puts [node] where [old] was, and watches it instead. */
  const swap = (old, node, rec) => {
    recs.delete(old); recs.set(node, rec);
    if (io) { io.unobserve(old); io.observe(node); }
    old.replaceWith(node);
  };
  const seen = (entries) => {
    for (const e of entries) {
      const rec = recs.get(e.target);
      if (!rec) continue;
      rec.near = e.isIntersecting;
      if (rec.near && !rec.shown) { rec.shown = true; queue.push([e.target, rec]); }
    }
    if (!flushing) flush();
  };
  /** Draws the waiting pictures, about PER_FRAME's worth now and the rest over the next frames, nearest the top first. */
  const flush = () => {
    flushing = false;
    let done = 0;
    while (queue.length && done < PER_FRAME) {
      const [node, rec] = queue.shift();
      if (recs.get(node) !== rec || !rec.shown) continue; // gone, or drawn again some other way
      swap(node, rec.make(), rec);
      done += rec.weight;
    }
    if (queue.length) { flushing = true; requestAnimationFrame(flush); }
  };
  const watch = (node) => {
    if (!io) io = new IntersectionObserver(seen, { root: root ? root() : null, rootMargin: NEAR });
    io.observe(node);
  };
  return {
    pic(make, w, h, now = false, { holder = null, weight = 1 } = {}) {
      if (!can) return make();
      const empty = () => (holder ? holder() : box(w, h));
      const rec = { make, w, h, shown: now, near: now, weight, empty }, node = now ? make() : empty();
      recs.set(node, rec);
      // (Watched from the next turn, when the tile is on the page and its scrolling box is known.)
      queueMicrotask(() => { if (recs.get(node) === rec) watch(node); });
      return node;
    },
    redraw() {
      for (const [node, rec] of [...recs]) {
        if (!rec.shown) continue;
        if (rec.near) swap(node, rec.make(), rec);
        else { rec.shown = false; swap(node, rec.empty(), rec); }
      }
    },
    stop() { if (io) io.disconnect(); io = null; recs.clear(); queue = []; },
  };
}
