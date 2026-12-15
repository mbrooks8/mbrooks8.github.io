// The Shop's free points as drawn (the rules: shop-free.js): one spot at the top of the Shop, and home's number bubble.
import { el, sk } from './ui.js';
import { icon } from './icons.js';
import { coinPile } from './buy-page.js';
import { pop } from './goals-ui.js';
import { freeSpot, takeFree, videoOffer, takeVideo } from './shop-free.js';

/** The usual number bubble (as on Goals), for [n] things waiting. */
export const bubble = n => el('span', { class: 'mecount', 'aria-hidden': 'true', text: n > 9 ? '9+' : String(n) });

/**
 * The free points spot, centred above the Shop's words, or hidden where there is nothing to show:
 * - today's free points: ringed, the points' coin and "+5"; a tap collects them (the coin and "+5" rise, goals-ui.js pop);
 * - then, once a video is ready: ringed, the video mark, the coin and "+5"; a tap plays the video, and the points come
 *   when it was watched to the end (after Remove ads: no mark, and a tap pays at once);
 * - while the wait after a video runs: the same, faint, with a little clock and no number (nothing counts down);
 *   it comes back by itself when the wait is over. No video to be had: nothing.
 * [onTaken] runs after points were given.
 */
export function freeRow(onTaken) {
  const row = el('div', { class: 'freerow', role: 'group', 'aria-label': 'Free points' });
  let timer = 0, asking = 0, busy = false;
  const num = n => el('span', { class: 'freenum', text: `+${n}` });
  const coin = () => el('span', { class: 'freepic' }, coinPile([1]));
  const show = node => { row.replaceChildren(node); row.hidden = false; };
  const hide = () => { row.replaceChildren(); row.hidden = true; };
  const ringed = (b, seed) => sk(b, { kind: 'ring', stroke: 'accent', width: 2, seed });
  const draw = () => {
    clearTimeout(timer);
    const t = freeSpot();
    if (!t) return hide();
    if (t.kind === 'day') {
      const b = el('button', { type: 'button', class: 'freespot now', 'aria-label': `${t.points} free points` }, coin(), num(t.points));
      b.addEventListener('click', () => {
        const got = takeFree();
        if (!got) return;
        pop(b, got); // it plays the sound
        draw();
        if (onTaken) onTaken();
      });
      return show(ringed(b, 677));
    }
    if (t.kind === 'wait') {
      // Faint, a clock in place of the play mark; back by itself when the wait is over (only while the Shop is open).
      show(sk(el('span', { class: 'freespot later', 'aria-label': 'Another video soon' }, icon('clock', 20, 'currentColor', 2), coin(), num(t.points)), { stroke: 'inkSoft', width: 1.2, seed: 690 }));
      timer = setTimeout(() => { if (row.isConnected) draw(); }, Math.min(t.left + 250, 2 ** 31 - 1));
      return;
    }
    // A video: shown only once one is ready (the offer), so a phone with none never sees it.
    if (busy) return;
    const mine = ++asking;
    if (!row.querySelector('.freespot.video')) hide();
    videoOffer().then(offer => {
      if (mine !== asking) return; // drawn again since
      if (!offer) return hide();
      // Remove ads (offer.free): the same spot, paid at once with no video, so no video mark (ADS-34).
      const b = offer.free
        ? el('button', { type: 'button', class: 'freespot now video', 'aria-label': `${t.points} more free points` }, coin(), num(t.points))
        : el('button', { type: 'button', class: 'freespot now video', 'aria-label': `Watch a video for ${t.points} free points` }, el('span', { class: 'freead' }, icon('ad', 24, 'currentColor', 2)), coin(), num(t.points));
      b.addEventListener('click', async () => {
        if (busy) return;
        busy = true; b.disabled = true;
        const got = await takeVideo(offer);
        busy = false;
        if (got) { pop(b, got); if (onTaken) onTaken(); }
        draw();
      });
      show(ringed(b, 683));
    });
  };
  draw();
  row.redraw = draw; // the kept Shop opening again (shop-keep.js): the day may have moved on, or the wait be over
  return row;
}
