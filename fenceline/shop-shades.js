// The Shop's row of shade dots under the try-on fence (Michael, 2026-12-05: pencils come in shades). One dot per colour
// of the pencil on show: a pattern's own colour and its shades, or the plain pencils' colours for the Plain tile. A ring
// marks the one in use and a tick the ones that are yours, so it reads without colour; under the dots is only the name.
// The dots are one row that slides sideways, yours first, fading out at the right edge (audit 4 s7, Michael 2026-12-09).
// (A dot's label starts with "Shade:", so it is never mistaken for its tile, which starts with the name.)
// A long press on one of yours hearts it for the Any pencil die (a small heart then sits on the dot).
// A month's pencil or paper and its pass colours ("Library in green") use the same row: a dot for each colour that is yours (Michael, 2026-12-07).
// So does every tile that holds look-alikes (kin.js; Michael, 2026-12-10): plain papers, the glows, twin stickers. Their dots can be small pictures.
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
  if (members.length < 2 && !as) return el('div', { class: 'shaderow', hidden: true });
  const mine = as ? members.filter(as.mine) : ownedPencils(owned);
  // [as]: { colour(m), name(m), mine(m), price(m), pic(m)? } for dots that are not pencils (a paper's colours, a win's or a sticker's
  // look-alikes): [pic] gives a small picture for the dot in place of a colour.
  const shadeName = as ? as.name : pencilName, colour = as ? as.colour : n => pencilColor(n, theme.night);
  const shown = state.trying != null ? state.trying : state.inUse;
  // Yours first, then the rest, each in the pencil's own order (audit 4 s7).
  const order = [...members.filter(n => mine.includes(n)), ...members.filter(n => !mine.includes(n))];
  const dots = order.map((n, k) => {
    const have = mine.includes(n), use = n === state.inUse, trying = n === state.trying, g = as ? null : pencilGood(n);
    const fav = have && state.favs && on.isFav(n);
    const b = el('button', { type: 'button', class: 'shadedot' + (use ? ' on' : '') + (trying ? ' trying' : '') + (fav ? ' fav' : ''), 'aria-pressed': use || trying ? 'true' : 'false',
      'aria-label': `Shade: ${shadeName(n)}, ${have ? (use ? 'in use' : 'yours') : (as ? as.price(n) : g.price) + ' points'}${trying ? ', trying on' : ''}${fav ? ', favorite' : ''}` },
    as && as.pic ? el('span', { class: 'dot picdot' + (have ? '' : ' notmine') }, as.pic(n), ...(have ? [el('span', { class: 'dottick' }, icon('check', 11))] : []))
      : el('span', { class: 'dot', style: { background: colour(n) } }, ...(have ? [icon('check', 14)] : [])), ...(fav ? [el('span', { class: 'dotfav', 'aria-hidden': 'true' }, icon('heart', 11))] : []));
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
  const row = el('div', { class: 'shadedots' }, ...dots);
  // Centred when every dot fits; faded at the right edge while more are off to that side.
  const edge = () => {
    const over = row.scrollWidth - row.clientWidth;
    row.classList.toggle('fits', over <= 1);
    row.classList.toggle('more', over > 1 && row.scrollLeft < over - 1);
  };
  row.addEventListener('scroll', edge, { passive: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(edge).observe(row);
  // The dot in use (or being tried) slides into view when it is past the edge.
  requestAnimationFrame(() => {
    const on = row.querySelector('.shadedot.trying') || row.querySelector('.shadedot.on');
    if (on && on.offsetLeft + on.offsetWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
    edge();
  });
  return el('div', { class: 'shaderow' }, row, el('div', { class: 'shadename', text: shown == null ? '' : shadeName(shown) }));
}
