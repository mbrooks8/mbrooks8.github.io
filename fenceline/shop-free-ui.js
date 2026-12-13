// The Shop's free points as drawn (the rules: shop-free.js): the 7 day track at the top of the Shop, and the number bubble.
import { el, sk } from './ui.js';
import { icon } from './icons.js';
import { coinPile } from './buy-page.js';
import { pop } from './goals-ui.js';
import { TRACK, freeTrack, takeFree } from './shop-free.js';

/** The usual number bubble (as on Goals), for [n] things waiting. */
export const bubble = n => el('span', { class: 'mecount', 'aria-hidden': 'true', text: n > 9 ? '9+' : String(n) });

/** A little pencil gift box, for the seventh square. */
function gift(size) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 11.2 h15 v8.6 h-15 z"/><path d="M3.4 7.6 h17.2 v3.6 h-17.2 z"/><path d="M12 7.6 v12.2"/><path d="M12 7.4 c-2.6-4.6-6.6-2.4-4.4 0 M12 7.4 c2.6-4.6 6.6-2.4 4.4 0"/></g>';
  return s;
}

/**
 * The 7 day track, or null where there is none: seven squares, the stamped ones shaded with a tick, today's ringed with
 * the coin (the gift on the seventh) and what it pays, the ones to come faint with their number. A tap on today's
 * collects it: the coin and "+5" rise from it (goals-ui.js pop) and the square is stamped. [onTaken] runs after.
 */
export function freeTrackRow(onTaken) {
  const row = el('div', { class: 'freetrack', role: 'group' });
  const draw = () => {
    const t = freeTrack();
    if (!t) { row.replaceChildren(); row.hidden = true; return; }
    row.setAttribute('aria-label', `Free points, day ${Math.min(TRACK, t.done + (t.waits ? 1 : 0))} of ${TRACK}`);
    row.replaceChildren(...t.pays.map((n, i) => {
      const last = i === TRACK - 1, pic = size => (last ? gift(size) : coinPile([1]));
      if (i < t.done) return sk(el('span', { class: 'freeday done', 'aria-label': 'Collected' }, icon('check', 18, 'currentColor', 2.6)), { kind: 'shaded', fill: 'accent', stroke: 'accent', seed: 640 + i * 31 });
      const num = el('span', { class: 'freenum', text: `+${n}` });
      if (i > t.done || !t.waits) return sk(el('span', { class: 'freeday todo', 'aria-label': `${n} points` }, el('span', { class: 'freepic' }, pic(15)), num), { stroke: 'inkSoft', width: 1.2, seed: 690 + i * 13 });
      const b = el('button', { type: 'button', class: 'freeday now', 'aria-label': `${n} free points` }, el('span', { class: 'freepic' }, pic(20)), num);
      b.addEventListener('click', () => {
        const got = takeFree();
        if (!got) return;
        pop(b, got); // it plays the sound
        draw();
        if (onTaken) onTaken();
      });
      return sk(b, { kind: 'ring', stroke: 'accent', width: 2, seed: 677 });
    }));
  };
  draw();
  row.redraw = draw; // the kept Shop opening again (shop-keep.js): the day may have moved on
  return row;
}
