// The Pictures page and one picture's page (docs/pictures.md): Open pictures on home (the Picture mode, modes.js) shows
// a tile per picture; a tile opens it. On a picture a tap picks a piece and Draw this piece opens its board; when the last one is solved
// the boards fade into the real photo and its name is written under it. Leaving a piece comes back here (comeBack).
import { el, button, dialog, sk } from './ui.js';
import { store } from './store.js';
import * as unlocks from './unlocks.js';
import { openGame } from './app.js';
import { report } from './crash.js';
import { pause } from './testing.js';
import { play } from './sound.js';
import { lazyPics } from './lazy-pic.js';
import { loadList, loadPicture, photoUrl, pieceKey, nextPiece } from './pictures.js';
import { pictures, pieceStarted, pieceSaved } from './picture-book.js';
import { paintPicture, pieceUnder } from './picture-draw.js';

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let back = null; // the picture to show again once home is up: { id, piece } (a piece was left or solved)
/** The game screen left a piece of picture [id]: home opens that picture again. '' forgets it. */
export function returnTo(id, piece = -1) { back = id ? { id, piece } : null; }
/** Home is up (app.js showMenu): the picture whose piece was just left, over it. */
export function comeBack() { const b = back; back = null; if (b) pictureDialog(b.id, b.piece); }

const trouble = (box, e) => { report('pictures', e); box.replaceChildren(el('div', { class: 'picwait', text: "The pictures wouldn't open. Check your connection and try again." })); };
const photo = (id, name) => el('img', { class: 'picphoto', src: photoUrl(id), alt: name });

/** Every picture: what is solved of it so far, or the photo once it is finished. */
export function picturesDialog() {
  const wide = Math.min(150, Math.floor((innerWidth - 120) / 2)); // two tiles beside each other, on a small phone too
  const grid = el('div', { class: 'pictiles' }), pics = lazyPics(() => grid.closest('.card-inner'));
  const d = dialog(el('div', { class: 'picpage' }, grid), { onClose: () => pics.stop() });
  loadList().then(list => {
    grid.replaceChildren(...list.map(p => {
      const n = pictures.count(p.id), done = n >= p.n && pictures.seen(p.id), h = Math.round(wide * p.h / p.w);
      const pic = pics.pic(() => {
        if (done) { const im = photo(p.id, p.name); im.style.width = wide + 'px'; im.style.height = h + 'px'; return im; }
        const c = el('canvas', { class: 'picmini', 'aria-hidden': 'true' });
        c.style.width = wide + 'px'; c.style.height = h + 'px';
        loadPicture(p.id).then(q => paintPicture(c, q, wide, i => pictures.has(p.id, i), { small: true }), () => {});
        return c;
      }, wide, h);
      const b = el('button', { type: 'button', class: 'scrap pictile', 'data-picture': p.id, 'aria-label': done ? p.name : `Picture, ${n} of ${p.n}` },
        el('span', { class: 'tape', 'aria-hidden': 'true' }), pic, el('span', { class: 'picword', 'aria-hidden': 'true', text: done ? p.name : `${n} / ${p.n}` }));
      b.addEventListener('click', () => pictureDialog(p.id, -1, () => d.close()));
      return b;
    }));
  }, e => trouble(grid, e));
  return d;
}

/** One picture. [from]: the piece just solved or left, so the pick starts beside it. [above]: closes the page it was opened from. [inRoom]: a look at the finished one over a room's card. */
export function pictureDialog(id, from = -1, above = null, inRoom = false) {
  const box = el('div', { class: 'picbox' }), foot = el('div', { class: 'picfoot' }), count = el('div', { class: 'piccount' });
  let gone = false, off = () => {};
  const d = dialog(el('div', { class: 'picpage one' }, box, count, foot), { onClose: () => { gone = true; off(); } });
  loadPicture(id).then(pic => {
    if (gone) return;
    const solved = i => pictures.has(id, i), c = el('canvas', { class: 'piccanvas', role: 'img' });
    const left = pic.pieces.length - pictures.count(id);
    let pick = left ? pic.pieces.findIndex((_, i) => !solved(i) && pieceSaved() === pieceKey(id, i)) : -1;
    if (left && pick < 0) pick = nextPiece(pic, solved, from);
    if (pick < 0 && left) pick = pic.pieces.findIndex((_, i) => !solved(i));
    /** As wide as the card, but never so tall that the button leaves a low screen. */
    const width = () => Math.floor(Math.min(box.clientWidth, Math.max(160, innerHeight - 260) * pic.w / pic.h));
    const draw = () => { paintPicture(c, pic, width(), solved, { pick }); c.setAttribute('aria-label', `The picture so far, ${pictures.count(id)} of ${pic.pieces.length} pieces`); };
    const frame = el('div', { class: 'picframe' }, c);
    box.replaceChildren(frame);
    draw();
    const size = new ResizeObserver(() => draw()); size.observe(box);
    off = () => size.disconnect();
    count.textContent = left ? `${pictures.count(id)} / ${pic.pieces.length}` : '';
    const go = (invite = false) => { const i = pick; if (above) above(); d.close(); openGame({ mode: 'picture', pic: id, piece: i, d: store.lastDifficulty, withFriends: invite }); };
    const buttons = () => {
      foot.replaceChildren(
        button(pieceStarted(pieceKey(id, pick)) ? 'Continue this piece' : 'Draw this piece', () => go(), { size: 21, kind: 'primary' }),
        ...(unlocks.isOpen('together') ? [button('Invite friends', () => go(true), { size: 17, kind: 'link' })] : []));
    };
    if (left) {
      c.addEventListener('click', ev => {
        const r = c.getBoundingClientRect(), k = pic.w / r.width, i = pieceUnder(pic, (ev.clientX - r.left) * k, (ev.clientY - r.top) * k, solved, 22 * k);
        if (i < 0 || i === pick) return;
        pick = i; play('flick'); draw(); buttons();
      });
      buttons();
      return;
    }
    // Finished: the boards fade into the photo (once it has loaded), then its name; a tap shows the boards again.
    const img = photo(id, pic.name), first = !pictures.seen(id), name = el('div', { class: 'picname', text: pic.name });
    frame.append(img);
    count.replaceChildren(name);
    const end = () => {
      if (gone) return;
      img.classList.add('in'); name.classList.add('in'); pictures.see(id);
      frame.addEventListener('click', () => img.classList.toggle('in'));
      if (!inRoom) foot.replaceChildren(button('More pictures', () => { d.close(); if (!above) picturesDialog(); }, { size: 19, kind: 'primary' }));
    };
    img.classList.toggle('slow', first && !calm());
    img.decode().then(() => setTimeout(() => { if (first && !gone) play('done'); end(); }, first ? pause(900) : 0), () => { count.replaceChildren(name); name.classList.add('in'); });
  }, e => { if (!gone) trouble(box, e); });
  return d;
}

/** The win card's little picture: what is solved, and piece [i] dropping into its place. */
export function pieceDrop(pic, id, i, w = 168) {
  const c = el('canvas', { class: 'picmini', role: 'img', 'aria-label': `${pictures.count(id)} of ${pic.pieces.length} pieces` }), has = j => pictures.has(id, j);
  const wait = calm() ? 0 : pause(350), t0 = performance.now(), len = pause(450);
  const step = now => {
    const t = calm() ? 1 : Math.max(0, Math.min(1, (now - t0 - wait) / len));
    paintPicture(c, pic, w, has, { small: true, drop: { i, t } });
    if (t < 1 && (c.isConnected || now - t0 < 2000)) requestAnimationFrame(step);
  };
  step(t0);
  return el('div', { class: 'picdrop' }, c, sk(el('span', { class: 'picword', text: `${pictures.count(id)} / ${pic.pieces.length}` }), { kind: 'wash', fill: 'accentTint', stroke: 'accentTint' }));
}
