// A picture as one panel (docs/pictures.md): the picture, a tap on a piece picks it, a tap on a solved one shows it
// large with its fence; under it one row: how far, ‹ all pictures ›, invite. The panel sits right on home in
// Picture mode (app.js; Michael, 2026-12-25: "there's wasted space when selecting the picture puzzle mode that we can
// probably reduce the number of screens"), and in a room it is the card the host picks the next piece on. When the
// last piece is solved the boards fade into the real photo and its name takes the count's place.
import { el, button, dialog, iconButton, sk } from './ui.js';
import { store } from './store.js';
import { report } from './crash.js';
import { pause } from './testing.js';
import { play } from './sound.js';
import { lazyPics } from './lazy-pic.js';
import { loadList, loadPicture, photoUrl, pieceKey, nextPiece } from './pictures.js';
import { pictures, pieceStarted, pieceSaved } from './picture-book.js';
import { paintPicture, pieceUnder } from './picture-draw.js';

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FRAME = 1.5; // every picture gets a 3:2 place, so the row under it never jumps

let back = null; // the piece just left or solved: { id, piece }; home's pick starts beside it
/** The game screen has a piece of picture [id] on the board: home shows that picture from now on. '' : no piece. */
export function returnTo(id, piece = -1) {
  back = id ? { id, piece } : null;
}
/** Home opens on the picture whose piece was just left (app.js), whatever mode was picked before. */
export const pieceLeft = () => !!back;

const trouble = (box, e) => { report('pictures', e); box.replaceChildren(el('div', { class: 'picwait', text: "The pictures wouldn't open. Check your connection and try again." })); };
const photo = (id, name) => el('img', { class: 'picphoto', src: photoUrl(id), alt: name });
const finished = p => pictures.count(p.id) >= p.n;

/** Every picture: what is solved of it so far, or the photo once it is finished; the started ones first. [pick](id): a tap. */
export function picturesDialog(pick, now = '') {
  const wide = Math.min(150, Math.floor((innerWidth - 120) / 2)); // two tiles beside each other, on a small phone too
  const grid = el('div', { class: 'pictiles' }), pics = lazyPics(() => grid.closest('.card-inner'));
  const d = dialog(el('div', { class: 'picpage' }, grid), { onClose: () => pics.stop() });
  loadList().then(list => {
    const rank = p => (finished(p) ? 2 : pictures.count(p.id) ? 0 : 1);
    grid.replaceChildren(...[...list].sort((a, b) => rank(a) - rank(b)).map(p => {
      const n = pictures.count(p.id), done = finished(p) && pictures.seen(p.id), h = Math.round(wide * p.h / p.w);
      const pic = pics.pic(() => {
        if (done) { const im = photo(p.id, p.name); im.style.width = wide + 'px'; im.style.height = h + 'px'; return im; }
        const c = el('canvas', { class: 'picmini', 'aria-hidden': 'true' });
        c.style.width = wide + 'px'; c.style.height = h + 'px';
        loadPicture(p.id).then(q => paintPicture(c, q, wide, i => pictures.has(p.id, i), { small: true }), () => {});
        return c;
      }, wide, h);
      const word = el('span', { class: 'picword', 'aria-hidden': 'true', text: done ? p.name : `${n} / ${p.n}` });
      const b = el('button', { type: 'button', class: 'scrap pictile', 'data-picture': p.id, 'aria-label': done ? p.name : `Picture, ${n} of ${p.n}` },
        el('span', { class: 'tape', 'aria-hidden': 'true' }), pic, word);
      if (p.id === now) { b.setAttribute('aria-current', 'true'); sk(word, { kind: 'ring', stroke: 'accent' }); }
      b.addEventListener('click', () => { pick(p.id); d.close(); });
      return b;
    }));
  }, e => trouble(grid, e));
  return d;
}

/**
 * The panel: { node, show(id, from), redraw(), fit(height), state() }. [changed](): what is picked (or shown) is another
 * one now. [invite](): home's invite button. [busy]: { id, piece } on a room's board now, which can't be picked again.
 * state(): { id, piece, started, done } or null while it loads.
 */
export function picturePanel({ changed, invite = null, busy = null }) {
  const box = el('div', { class: 'picbox' }), count = el('div', { class: 'piccount' });
  let pic = null, pick = -1, look = -1, c = null, ask = 0, tall = Infinity;
  const solved = i => pictures.has(pic.id, i), taken = i => !!busy && busy.id === pic.id && busy.piece === i;
  const step = async by => { let list; try { list = await loadList(); } catch (e) { fail(e); return; } const at = list.findIndex(p => p.id === (pic ? pic.id : store.pictureNow)); play('flick'); show(list[(at + by + list.length) % list.length].id); };
  /** Nothing to show: no piece is picked, and the start button tries again. */
  const fail = e => { pic = c = null; pick = look = -1; count.replaceChildren(); trouble(box, e); changed(); };
  const inviteB = invite ? iconButton('invite', '', () => invite(), { aria: 'Invite friends', size: 24, cls: 'picbtn' }) : null;
  // The arrows sit round All pictures, not round the count: "< 14 / 40 >" read as going from piece to piece.
  let tiles = null;
  const row = el('div', { class: 'picrow' }, count, el('div', { class: 'picturn' },
    iconButton('back', '', () => step(-1), { aria: 'Picture before', size: 24, cls: 'picbtn' }),
    iconButton('tiles', '', () => { tiles = picturesDialog(id => show(id), pic ? pic.id : ''); }, { aria: 'All pictures', size: 24, cls: 'picbtn' }),
    iconButton('next', '', () => step(1), { aria: 'Picture after', size: 24, cls: 'picbtn' })), el('div', { class: 'picside' }, ...(inviteB ? [inviteB] : [])));
  const node = el('div', { class: 'picpanel', 'data-tour': 'picture' }, box, row);

  /** As wide as its place, but never so tall that it pushes what is under it off the screen. */
  const width = () => { const w = box.clientWidth, h = Math.min(w / FRAME, Math.max(110, tall)); return Math.floor(Math.min(w, h * pic.w / pic.h)); };
  const draw = () => {
    box.style.height = Math.round(Math.min(box.clientWidth / FRAME, Math.max(110, tall))) + 'px';
    if (!c || !box.clientWidth) return;
    paintPicture(c, pic, width(), solved, { pick, look });
    c.setAttribute('aria-label', `The picture so far, ${pictures.count(pic.id)} of ${pic.pieces.length} pieces`);
  };
  new ResizeObserver(draw).observe(box);

  /** The boards fade into the photo (once it has loaded), then its name; a tap shows the boards again. */
  const fade = (frame, mine) => {
    const id = pic.id, img = photo(id, pic.name), first = !pictures.seen(id), name = el('div', { class: 'picname', text: pic.name });
    frame.append(img); count.replaceChildren(name);
    img.classList.toggle('slow', first && !calm()); name.classList.toggle('slow', first);
    const end = () => {
      if (mine !== ask) return;
      img.classList.add('in'); name.classList.add('in'); pictures.see(id);
      frame.addEventListener('click', () => img.classList.toggle('in'));
    };
    img.decode().then(() => setTimeout(() => { if (first && mine === ask && node.isConnected) play('done'); end(); }, first ? pause(900) : 0), () => name.classList.add('in'));
  };

  /** Shows picture [id] with a piece picked: the half drawn one, else the one nearest to [from]. */
  async function show(id, from = -1) {
    const mine = ++ask;
    let q;
    try { q = await loadPicture(id); } catch (e) { if (mine === ask) fail(e); return; }
    if (mine !== ask) return;
    pic = q; look = -1;
    if (!busy) store.pictureNow = id;
    c = el('canvas', { class: 'piccanvas', role: 'img' });
    const left = pic.pieces.length - pictures.count(id);
    pick = -1;
    if (left) {
      if (!busy) pick = pic.pieces.findIndex((_, i) => !solved(i) && pieceSaved() === pieceKey(id, i));
      if (pick < 0) pick = nextPiece(pic, i => solved(i) || taken(i), from);
      if (pick < 0) pick = pic.pieces.findIndex((_, i) => !solved(i) && !taken(i));
    }
    const frame = el('div', { class: 'picframe' }, c);
    box.replaceChildren(frame);
    draw();
    row.classList.toggle('done', !left);
    if (!left) fade(frame, mine);
    else {
      count.replaceChildren(`${pictures.count(id)} / ${pic.pieces.length}`);
      c.addEventListener('click', ev => {
        const r = c.getBoundingClientRect(), k = pic.w / r.width, x = (ev.clientX - r.left) * k, y = (ev.clientY - r.top) * k;
        if (look >= 0) { look = -1; draw(); return; } // the large piece goes back to its place
        // A finger well inside a solved piece looks at it; anywhere else the nearest unsolved piece is picked.
        const on = pic.pieces.findIndex((p, i) => solved(i) && x >= p.r[0] && x <= p.r[2] && y >= p.r[1] && y <= p.r[3]);
        const i = pieceUnder(pic, x, y, solved, (on >= 0 ? 7 : 22) * k);
        if (i < 0) { if (on >= 0) { look = on; play('flick'); draw(); } return; }
        if (i === pick || taken(i)) return;
        pick = i; play('flick'); draw(); changed();
      });
    }
    changed();
  }

  return {
    node, show, redraw: draw,
    /** Closes All pictures when the panel's own card goes. */
    closeTiles() { if (tiles) tiles.close(); },
    /** Home says how tall the picture may be. */
    fit(h) { if (h !== tall) { tall = h; draw(); } },
    /** The picture to start with: the one played or looked at last, else the first with pieces left. */
    start() {
      const b = back; back = null;
      const known = b ? b.id : store.pictureNow || pieceSaved().split('/')[0];
      if (known) return show(known, b ? b.piece : -1);
      return loadList().then(l => show((l.find(p => !finished(p)) || l[0]).id), fail);
    },
    /** On to a picture with pieces left, after this one. False when there is none. */
    async onward() {
      const l = await loadList(), at = pic ? l.findIndex(p => p.id === pic.id) : -1;
      const p = [...l.slice(at + 1), ...l.slice(0, Math.max(0, at))].find(q => !finished(q));
      if (p) await show(p.id);
      return !!p;
    },
    state: () => (pic ? { id: pic.id, pic, piece: pick, started: pick >= 0 && !busy && pieceStarted(pieceKey(pic.id, pick)), done: pictures.count(pic.id) >= pic.pieces.length } : null),
  };
}

/** The finished picture over a room's card. */
export function photoDialog(id) {
  const p = picturePanel({ changed() {}, busy: { id: '', piece: -1 } });
  p.node.classList.add('only');
  const d = dialog(el('div', { class: 'picpage one' }, p.node));
  p.show(id);
  return d;
}

/**
 * The host picks the room's next piece (Change piece): of the picture the room is on, or of another one. [now]: { id,
 * piece } on the board. [go](id, piece, pic) starts it, [other]() goes to the ordinary boards, [must]: a team voted, so
 * there is no × and [leave]() leaves the room.
 */
export function pieceDialog(now, { go, other, must = false, leave }) {
  const foot = el('div', { class: 'picfoot' });
  let d;
  const p = picturePanel({ busy: now, changed() {
    const s = p.state() || { piece: -1 };
    foot.replaceChildren(
      ...(s.piece >= 0 ? [button('Draw piece', () => { d.close(); go(s.id, s.piece, s.pic); }, { size: 21, kind: 'primary' })] : []),
      el('div', { class: 'links' }, button('Ordinary board', () => { d.close(); other(); }, { size: 17, kind: 'link' }),
        ...(must ? [button('Leave', () => leave(), { size: 17, kind: 'link' })] : [])));
  } });
  d = dialog(el('div', { class: 'picpage one' }, p.node, foot), { cancelable: !must, onClose: () => p.closeTiles() });
  p.fit(Math.max(130, innerHeight - 300));
  if (pictures.count(now.id) >= now.pic.pieces.length) loadList().then(async () => { await p.show(now.id); await p.onward(); }, () => {});
  else p.show(now.id, now.piece);
  return d;
}

/** The win card's little picture: what is solved, and piece [i] dropping into its place, ringed once it is there. */
export function pieceDrop(pic, id, i, w = 168) {
  const c = el('canvas', { class: 'picmini', role: 'img', 'aria-label': `${pictures.count(id)} of ${pic.pieces.length} pieces` }), has = j => pictures.has(id, j);
  const wait = calm() ? 0 : pause(350), t0 = performance.now(), len = pause(450);
  let large = false; // a tap shows the new piece large with its fence, as on the picture itself
  const paint = t => paintPicture(c, pic, w, has, { small: true, drop: { i, t }, pick: t < 1 ? -1 : i, look: large ? i : -1 });
  c.addEventListener('click', () => { large = !large; play('flick'); paint(1); });
  const step = now => {
    const t = calm() ? 1 : Math.max(0, Math.min(1, (now - t0 - wait) / len));
    paint(t);
    if (t < 1 && (c.isConnected || now - t0 < 2000)) requestAnimationFrame(step);
  };
  step(t0);
  return el('div', { class: 'picdrop' }, c, sk(el('span', { class: 'picword', text: `${pictures.count(id)} / ${pic.pieces.length}` }), { kind: 'wash', fill: 'accentTint', stroke: 'accentTint' }));
}
