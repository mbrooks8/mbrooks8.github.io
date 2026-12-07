// The Shop's row of shade dots under the try-on fence (Michael, 2026-12-05: pencils come in shades). One dot per colour
// of the pencil on show: a pattern's own colour and its shades, or the plain pencils' colours for the Plain tile. A ring
// marks the one in use and a tick the ones that are yours, so it reads without colour; under the dots is only the name.
// (A dot's label starts with "Shade:", so it is never mistaken for its tile, which starts with the name.)
// A long press on one of yours hearts it for the Any pencil die (a small heart then sits on the dot).
// A month's pencil or paper and its pass colours ("Library in green") use the same row: a dot for each colour that is yours (Michael, 2026-12-07).
import { el, theme, sk } from './ui.js';
import { icon } from './icons.js';
import { pencilColor } from './sketch.js';
import { shadeName as pencilName } from './pencils.js';
import { ownedPencils, pencilGood } from './cosmetics.js';

const HOLD_MS = 450;
/**
 * The row for the pencils in [members]. [state]: { inUse, trying: pencil numbers or null, favs: can hearts show }.
 * [on]: { pick(n), heart(n), isFav(n) }. Returns the node (empty for a pencil alone on its tile).
 */
export function shadeRow(members, owned, state, on, as = null) {
  if (members.length < 2) return el('div', { class: 'shaderow', hidden: true });
  const mine = as ? members : ownedPencils(owned);
  // [as]: { colour(m), name(m) } for dots that are not pencils (a paper's colours, all of them the player's own).
  const shadeName = as ? as.name : pencilName, colour = as ? as.colour : n => pencilColor(n, theme.night);
  const shown = state.trying != null ? state.trying : state.inUse;
  const dots = members.map((n, k) => {
    const have = mine.includes(n), use = n === state.inUse, trying = n === state.trying, g = as ? null : pencilGood(n);
    const fav = have && state.favs && on.isFav(n);
    const b = el('button', { type: 'button', class: 'shadedot' + (use ? ' on' : '') + (trying ? ' trying' : '') + (fav ? ' fav' : ''), 'aria-pressed': use || trying ? 'true' : 'false',
      'aria-label': `Shade: ${shadeName(n)}, ${have ? (use ? 'in use' : 'yours') : g.price + ' points'}${trying ? ', trying on' : ''}${fav ? ', favorite' : ''}` },
    el('span', { class: 'dot', style: { background: colour(n) } }, ...(have ? [icon('check', 14)] : [])), ...(fav ? [el('span', { class: 'dotfav', 'aria-hidden': 'true' }, icon('heart', 11))] : []));
    if (use) sk(b, { kind: 'ring', stroke: 'inkSoft', seed: 40 + k });
    // A long press (or a right click) on one of yours hearts it; the tap that ends a long press does nothing more.
    let timer = 0, held = false;
    const heart = () => { if (have && state.favs) { held = true; on.heart(n); } };
    b.addEventListener('pointerdown', () => { held = false; clearTimeout(timer); timer = setTimeout(heart, HOLD_MS); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearTimeout(timer));
    b.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(timer); if (!held) heart(); });
    b.addEventListener('click', () => { if (held) { held = false; return; } on.pick(n); });
    return b;
  });
  return el('div', { class: 'shaderow' }, el('div', { class: 'shadedots' }, ...dots), el('div', { class: 'shadename', text: shown == null ? '' : shadeName(shown) }));
}
