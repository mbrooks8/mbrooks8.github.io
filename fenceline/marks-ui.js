// Mastery marks on screen (rules: marks.js; docs/marks.md). No sentences anywhere (Michael, 2026-12-05: "the design
// itself should show the user what we want them to do"): stars, bars and numbers only.
// - marksScrap(): the Marks scrap on the Me tab: your stars out of 144 and the boards closest to their next star.
//   A tap opens the card.
// - marksDialog(): the card with all of them: the three gifts with a bar each, the shape picks, then that shape's
//   sizes down the side with easy, medium and hard across, three stars and a bar in every square.
// - winMark(): the win card's small row for the board just played: its bar moves up, and when the win earned a star
//   the big show plays over the board (win-show.js) and the star slams in.
import { Shape } from './core.js';
import { store } from './store.js';
import { el, dialog } from './ui.js';
import { shapeChip } from './shapes.js';
import { pencilCanvas } from './pencil-canvas.js';
import { winSample } from './shop-win.js';
import { BACKGROUNDS, PENCIL_GOODS, goodById } from './cosmetics.js';
import { paperSample } from './shop.js';
import * as goals from './goals.js';
import * as winShow from './win-show.js';
import { winBar } from './win-ach.js';
import { fx } from './fx-pace.js';
import { STARS, DIFFS, kinds, sizesOf, markOf, barOf, summary, nearest } from './marks.js';

const num = n => n.toLocaleString('en-US');
const STAR = 'M12 2.6 L14.8 8.7 L21.4 9.4 L16.5 13.9 L17.9 20.4 L12 17.1 L6.1 20.4 L7.5 13.9 L2.6 9.4 L9.2 8.7 Z';
const NS = 'http://www.w3.org/2000/svg';
/** One star: shaded gold when [on], an empty outline when not (told apart without colour). */
export function star(on, size = 18) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('class', 'mstar' + (on ? ' on' : ''));
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', STAR); p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-width', on ? '1.6' : '1.8');
  s.append(p);
  return s;
}
/** Three stars in a row, the first [n] shaded. */
export const stars = (n, size = 18, of = STARS) => el('span', { class: 'mstars', 'aria-hidden': 'true' }, ...Array.from({ length: of }, (_, i) => star(i < n, size)));
const bar = frac => el('span', { class: 'shapebar markbar', 'aria-hidden': 'true' }, el('span', { style: `width:${Math.round(100 * frac)}%` }));
const diffWord = d => d[0] + d.slice(1).toLowerCase();
const sizeWord = k => `${k.w}×${k.h}`;
/** A kind's name for the page ("7×7 Medium"; its shape is the doodle beside it) and for a screen reader. */
export const kindWords = k => `${sizeWord(k)} ${diffWord(k.difficulty)}`;
const spoken = (k, m) => `${k.shape.label} ${kindWords(k)}: ${m.stars} of ${STARS} stars, ${num(m.n)}${m.to ? ' of ' + num(m.to) : ''} solved`;
const still = (shape) => { const c = shapeChip(shape, false, () => {}); c.tabIndex = -1; c.setAttribute('aria-hidden', 'true'); return c; };

/** Your stars out of all of them: one star (an outline until the first is earned) and "7 / 144" (audit 4 s10:
 *  three gold stars beside "0 of 144" read as three earned). */
const total = (sum, size) => [el('span', { class: 'mstars', 'aria-hidden': 'true' }, star(sum.stars > 0, size)), el('span', { class: 'n', text: `${num(sum.stars)} / ${num(sum.of)}` })];

/** The Marks scrap for the Me tab (a button: a tap opens the card). */
export function marksScrap(st = goals.state()) {
  const sum = summary(st);
  const rows = nearest(st).map(r => el('div', { class: 'markrow', 'aria-label': spoken(r, r.mark) }, still(r.shape),
    el('div', { class: 'markmid' }, el('span', { class: 'markname', text: kindWords(r) }), bar(barOf(r.mark))),
    el('div', { class: 'markend' }, stars(r.mark.stars, 16), el('span', { class: 'marknum', text: `${num(r.mark.n)} / ${num(r.mark.to)} solved` }))));
  const b = el('button', { type: 'button', class: 'scrap wide marksscrap', 'aria-label': `Marks: ${sum.stars} of ${sum.of} stars` },
    el('div', { class: 'tape', 'aria-hidden': 'true' }), el('div', { class: 'scrapword', text: 'Marks' }),
    el('div', { class: 'marktotal' }, total(sum, 20)), ...rows);
  b.addEventListener('click', () => marksDialog());
  return b;
}

/** A gift's picture as on its Shop shelf. */
function giftPicture(good) {
  const g = goodById(good);
  if (g.kind === 'background') return paperSample(BACKGROUNDS.find(b => 'bg-' + b.id === good));
  if (g.kind === 'pencil') return pencilCanvas(PENCIL_GOODS.find(p => p.id === good).pencil, 56, 30, [[10, 15], [46, 15]], { dots: [[6, 15], [50, 15]], w: 4 });
  return winSample(g.kind, good.slice(g.kind.length + 1));
}

/** The card with every mark. Returns the dialog. */
export function marksDialog(shape = store.lastShape && !store.lastShape.outline ? store.lastShape : Shape.SQUARE) {
  const st = goals.state(), sum = summary(st);
  if (!Shape.entries.includes(shape)) shape = shape.tiling || Shape.SQUARE;
  const gifts = sum.gifts.map(g => {
    const good = goodById(g.good), got = store.owned.includes(g.good);
    return el('div', { class: 'markgift' + (got ? ' got' : ''), 'aria-label': `${good.name}: ${g.n} of ${g.of} puzzles with ${g.star} star${g.star === 1 ? '' : 's'}${got ? ', yours' : ''}` },
      el('span', { class: 'giftbox', 'aria-hidden': 'true' }, giftPicture(g.good)), stars(g.star, 13),
      el('div', { class: 'goalbar', 'aria-hidden': 'true' }, el('i', { style: `width:${Math.round(100 * g.n / g.of)}%` })),
      el('span', { class: 'marknum', 'aria-hidden': 'true', text: `${g.n} / ${g.of} puzzles` }));
  });
  const top = el('div', { class: 'scrap wide marktop' }, el('div', { class: 'tape', 'aria-hidden': 'true' }),
    el('div', { class: 'marktotal', 'aria-label': `${sum.stars} of ${sum.of} stars` }, total(sum, 22)),
    el('div', { class: 'markgifts' }, ...gifts));
  const picks = el('div', { class: 'row markshapes' }), grid = el('div', { class: 'markgrid' });
  const fill = () => {
    picks.replaceChildren(...Shape.entries.map(s => shapeChip(s, s === shape, () => { shape = s; fill(); })));
    const all = kinds().filter(k => k.shape === shape);
    grid.replaceChildren(el('span'), ...DIFFS.map(d => el('span', { class: 'markhead', text: d.toLowerCase() })),
      ...sizesOf(shape).flatMap(size => {
        const row = all.filter(k => k.size === size);
        return [el('span', { class: 'marksize', text: sizeWord(row[0]) }), ...row.map(k => {
          const m = markOf(st, k.key);
          return el('div', { class: 'markcell', role: 'img', 'aria-label': spoken(k, m), 'data-mark': k.key, 'data-stars': String(m.stars) }, stars(m.stars, 19), bar(barOf(m)));
        })];
      }));
  };
  fill();
  return dialog(el('div', { class: 'col markscard' }, top, picks, grid));
}

/**
 * The win card's row for the board just played ([m] from marks.landed): its shape, a bar whose darker part is where
 * it was and whose lighter end is what this win added, and its stars. When the win earned a star the bar fills and the
 * big show plays over the board (win-show.js, shared with achievements): a scrap with the board's name, its three
 * stars and what the star pays; the new star slams in with the burst, then the scrap drops back into the row and the
 * row's own star lands. [buzz](ms): the phone's buzz at the slam.
 */
export function winMark(m, { buzz = null } = {}) {
  const k = kinds().find(x => x.key === m.key);
  // The darker part of the bar is where you were, the lighter end is this win's gain (Michael's pick, 2026-12-05).
  const pct = x => Math.round(100 * x) + '%', was = barOf(m.was);
  const dark = el('i', { style: `width:${pct(was)}` }), inner = el('i', { class: 'gain', style: 'width:0%' });
  const starBox = el('span', { class: 'winstars' }, stars(m.was.stars, 15));
  // The bar's words: the board's name and how many solves toward its next star ("7×7 Easy", "9 / 10").
  const numsOf = x => (x.to ? `${num(x.n)} / ${num(x.to)}` : num(x.n));
  const words = winBar(el('div', { class: 'goalbar' }, dark, inner), kindWords(k), numsOf(m.star ? { n: m.was.to, to: m.was.to } : m.now));
  const row = el('div', { class: 'winmark', role: 'img', 'aria-label': spoken(k, m.now), 'data-mark': m.key }, still(k.shape), words.box, starBox);
  const flip = () => {
    words.set(kindWords(k), numsOf(m.now));
    starBox.replaceChildren(stars(m.now.stars, 15));
    if (starBox.firstChild.children[m.now.stars - 1]) starBox.firstChild.children[m.now.stars - 1].classList.add('landed');
    inner.style.transition = 'none'; // the bar starts again for the next star
    inner.style.width = '0%'; dark.style.width = pct(barOf(m.now));
    row.dataset.stars = String(m.now.stars);
  };
  row.dataset.stars = String(m.was.stars);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!m.star) { inner.style.width = pct(barOf(m.now) - was); return; }
    inner.style.width = pct(1 - was);
    let done = false;
    const go = () => {
      if (done || !row.isConnected) return;
      done = true;
      const big = stars(m.was.stars, 34);
      const body = el('div', { class: 'markshow', role: 'img', 'aria-label': spoken(k, m.now) },
        el('div', { class: 'markshowname' }, still(k.shape), el('span', { text: kindWords(k) })), big,
        ...(m.pts ? [el('div', { class: 'markshowpts', text: '+' + num(m.pts) })] : []));
      winShow.push({ body, stamp: null, into: starBox, buzz, onEnd: flip, onSlam: () => {
        for (let i = m.was.stars; i < m.now.stars; i++) { const s = star(true, 34); s.classList.add('landed'); big.children[i].replaceWith(s); }
      } });
    };
    inner.addEventListener('transitionend', go, { once: true });
    setTimeout(go, fx('barWait')); // no transition (reduced motion, a hidden page): the star still lands
  }));
  return row;
}
