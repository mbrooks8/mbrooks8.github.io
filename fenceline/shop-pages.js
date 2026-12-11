// The Shop's shelves as kept pages (Michael, 2026-12-11: "do we need to pre load the tabs so it works smoothly?").
// A shelf used to be built again each time its word was opened: all its tiles, and its first pictures drawn. Now each
// shelf is built once while the Shop card is open and kept, with the pictures it has drawn, so going back to it only
// puts it on the page again. shop.js builds the shelves not opened yet in quiet moments, so the first look is quick too.
// A kept page is built again when what stands on its shelf may have changed: something new is yours (a die or a heart
// can appear, a tile's dots change), on Pencils another pencil is worn (a tile shows the shade last worn),
// or the day's coin was taken from it (its tile goes, shop-free.js).
// Everything goes when the card closes.
import { store } from './store.js';
import { freeWaits } from './shop-free.js';

/** What decides which tiles the shelf [key] holds and what they show, beyond what the Shop's own update() puts right. */
const stamp = key => [store.owned.length, key === 'pencils' ? store.pencil : '', freeWaits(key.split(':')[0])].join('|');

/**
 * The kept pages of one Shop card. A page is whatever [build]() returns, with at least { pics } (its lazy pictures).
 * Returns { get(key, build, show), has(key), leave(more), stop() }:
 * - get: the page for [key], built now if it is not kept or is out of date; with [show] it becomes the page on show.
 * - has: true when [key] is kept and still right.
 * - leave: the page on show is going off the page; [more] is copied onto it (what it was last drawn as).
 * - stop: the card is closed.
 */
export function shelfPages() {
  const kept = new Map(); // key -> { page, stamp }
  let on = null; // the page on show
  const drop = key => { const k = kept.get(key); if (k) { k.page.pics.stop(); kept.delete(key); } };
  const fresh = key => { const k = kept.get(key); return !!k && k.stamp === stamp(key); };
  return {
    get(key, build, show = true) {
      if (!fresh(key)) { drop(key); kept.set(key, { page: build(), stamp: stamp(key) }); }
      const page = kept.get(key).page;
      if (show) on = page;
      return page;
    },
    has: fresh,
    leave(more) { if (on) Object.assign(on, more); on = null; },
    stop() { for (const key of [...kept.keys()]) drop(key); on = null; },
  };
}
