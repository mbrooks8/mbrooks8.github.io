// A piece of a picture on the game screen (docs/pictures.md): which piece is on the board, alone or in a co-op room,
// and its part of the end cards. The page the pieces are picked on is picture-page.js; what a win pays is finish.js.
import { el, button, text } from './ui.js';
import { store } from './store.js';
import { openGame } from './app.js';
import * as ads from './ads.js';
import { report } from './crash.js';
import { loadList, loadPicture, pieceAt, pieceIn, pieceKey, readKey, nextPiece, readRoomPic, roomPic, isPiece } from './pictures.js';
import { pictures } from './picture-book.js';
import { photoDialog, pieceDialog, pieceDrop, returnTo } from './picture-page.js';
import { pictureFinale } from './picture-finale.js';
import { comeOut, landHere, onBoard } from './picture-fly.js';

/** One per game screen. [board](): its board view. now: { id, piece, pic } while the board is a piece, else null. */
export function createPicture({ board = () => null, buzz = null } = {}) {
  let now = null, ask = 0, end = null;
  let shown = null; // the win card's picture
  const level = () => store.lastDifficulty;
  const me = {
    get now() { return now; },
    get key() { return now ? pieceKey(now.id, now.piece) : ''; },
    /** The board on screen is no piece (any more). */
    leave() { ask++; now = null; returnTo(''); },
    /** Loads piece "fox/12" and makes it the one on the board. Rejects when the picture won't load. */
    async take(key) {
      const k = readKey(key), mine = ++ask;
      if (!k) throw new Error('no such piece');
      const pic = await loadPicture(k.id);
      if (!pic.pieces[k.piece]) throw new Error('no such piece');
      if (mine === ask) now = { ...k, pic };
      return pic;
    },
    /** A room's START brought board [p] with [text] (or none): the piece it is, and the host's pieces are mine too. Then [done](). */
    fromRoom(text, p, done) {
      const k = readRoomPic(text), mine = ++ask;
      if (!k) { now = null; returnTo(''); return; }
      if (now && (now.id !== k.id || now.piece !== k.piece)) now = null; // (the last board's piece, until this one is checked)
      loadPicture(k.id).then(pic => {
        if (mine !== ask || !isPiece(pic, k.piece, p)) { if (mine === ask) now = null; return; } // a picture this phone doesn't have like this: a plain board
        pictures.join(k.id, k.hex, pic.pieces.length);
        now = { id: k.id, piece: k.piece, pic, room: k.hex }; // room: the pieces its host has
        done();
      }, e => { if (mine === ask) now = null; report('pictures.room', e); }); // an older app without this picture: a plain board
    },
    /** What the room is told with this piece's board. */
    roomText: () => (now ? roomPic(now.id, now.piece, pictures.bits(now.id)) : ''),
    /** The piece after this one, or [want] = { id, piece, pic } (Change piece): moves on to it and returns its puzzle, or null when the picture is finished. */
    next(want = null) {
      if (want && !pictures.has(want.id, want.piece)) { now = { ...want }; me.mark(); return pieceAt(now.pic, now.piece, level()); }
      const i = now ? nextPiece(now.pic, j => pictures.has(now.id, j), now.piece) : -1;
      if (i < 0) return null;
      now = { id: now.id, pic: now.pic, piece: i };
      me.mark();
      return pieceAt(now.pic, i, level());
    },
    /** Is every piece of it solved here? */
    get finished() { return !!now && pictures.count(now.id) >= now.pic.pieces.length; },
    /** Is it finished for the whole room? A guest may have pieces the host hasn't: then the room still goes on. */
    get roomDone() { return me.finished && (!now.room || nextPiece(now.pic, j => pieceIn(now.room, j), now.piece) < 0); },
    /** Home shows this picture when the board is left. */
    mark() { returnTo(now ? now.id : '', now ? now.piece : -1); },
    /** The picture for an end card, the piece flying into its place from the board ([still]: solved before, or it flew already). */
    drop: (w, still = false) => (shown = now ? pieceDrop(now.pic, now.id, now.piece, w, { board: board(), still, buzz }) : null),
    /** A piece's board just opened: the piece on its way from the picture lands on it. */
    opened() { const at = now; if (at) landHere(() => (now === at ? onBoard(board(), at.pic.pieces[at.piece]) : null)); },
    /** The big end of a picture, over everything; [done]() once it was put away. The last piece was just solved here. */
    finale(done) { me.endFinale(); end = pictureFinale(now.id, now.pic, { piece: now.piece, board: board(), buzz, done: () => { end = null; done(); } }); return end; },
    endFinale() { if (end) { const e = end; end = null; e.close(); } },
    /** The host picks which piece the room draws next (returns that card); [go]({ id, piece, pic }) starts it. */
    choose({ go, other, must, leave }) { return pieceDialog(now, { go: (id, piece, pic) => go({ id, piece, pic }), other, must, leave }); },
    /** The finished picture, over the card. */
    show() { if (now) photoDialog(now.id); },
    /** The solo win card's button and links. [close] closes the card, [leave]() leaves the game, [gone](): the screen is closed. */
    foot({ close, leave, gone }) {
      const at = now, big = (label, run) => button(label, run, { size: 21, kind: 'primary' });
      const go = i => openGame({ mode: 'picture', pic: at.id, piece: i, d: level() });
      /** The next piece comes out of the card's picture; returns which. */
      const lift = () => {
        const next = nextPiece(at.pic, j => pictures.has(at.id, j), at.piece);
        if (shown) comeOut(shown.querySelector('canvas'), at.pic, next);
        return next;
      };
      const main = me.finished ? big('Next picture', async () => {
        const list = await loadList().catch(() => []), i = list.findIndex(p => p.id === at.id);
        const more = [...list.slice(i + 1), ...list.slice(0, Math.max(0, i))].find(p => pictures.count(p.id) < p.n);
        if (gone()) return;
        if (more) returnTo(more.id); // home opens on it
        close(); leave();
      }) : big('Next piece', async () => {
        const next = lift();
        close();
        await ads.betweenPuzzles();
        if (!gone()) go(next);
      });
      return { main, links: [button('Home', () => { close(); leave(); }, { size: 17, kind: 'link' })] }; // home has the picture on it
    },
    /** "The picture is finished! +100", on the card of the win that finished it. */
    doneLine: n => el('div', { class: 'picdone' }, text(`The picture is finished!${n ? ` +${n}` : ''}`, { size: 17, bold: true, color: 'accent', cls: 'center' })),
  };
  return me;
}
