// A piece of a picture on the game screen (docs/pictures.md): which piece is on the board, alone or in a co-op room,
// and its part of the end cards. The page the pieces are picked on is picture-page.js; what a win pays is finish.js.
import { el, button, text } from './ui.js';
import { store } from './store.js';
import { openGame } from './app.js';
import * as ads from './ads.js';
import { report } from './crash.js';
import { loadPicture, pieceAt, pieceKey, readKey, nextPiece, readRoomPic, roomPic, isPiece } from './pictures.js';
import { pictures } from './picture-book.js';
import { pictureDialog, pieceDrop, returnTo } from './picture-page.js';

/** One per game screen. now: { id, piece, pic } while the board is a piece, else null. */
export function createPicture() {
  let now = null, ask = 0;
  const level = () => store.lastDifficulty;
  const me = {
    get now() { return now; },
    get key() { return now ? pieceKey(now.id, now.piece) : ''; },
    /** The board on screen is no piece (any more). */
    leave() { ask++; now = null; },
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
      if (!k) { now = null; return; }
      if (now && now.id === k.id && now.piece !== k.piece) now = null; // (the last board's piece, until this one is checked)
      loadPicture(k.id).then(pic => {
        if (mine !== ask || !isPiece(pic, k.piece, p)) { if (mine === ask) now = null; return; } // a picture this phone doesn't have like this: a plain board
        pictures.join(k.id, k.hex, pic.pieces.length);
        now = { id: k.id, piece: k.piece, pic };
        done();
      }, e => { if (mine === ask) now = null; report('pictures.room', e); }); // an older app without this picture: a plain board
    },
    /** What the room is told with this piece's board. */
    roomText: () => (now ? roomPic(now.id, now.piece, pictures.bits(now.id)) : ''),
    /** The piece after this one: moves on to it and returns its puzzle, or null when the picture is finished. */
    next() {
      const i = now ? nextPiece(now.pic, j => pictures.has(now.id, j), now.piece) : -1;
      if (i < 0) return null;
      now = { ...now, piece: i };
      return pieceAt(now.pic, i, level());
    },
    /** Is every piece of it solved here? */
    get finished() { return !!now && pictures.count(now.id) >= now.pic.pieces.length; },
    /** Home shows this picture when the board is left. */
    mark() { returnTo(now ? now.id : '', now ? now.piece : -1); },
    /** The little picture for an end card, the piece dropping into its place. */
    drop: w => (now ? pieceDrop(now.pic, now.id, now.piece, w) : null),
    /** The finished picture, over the card. */
    show() { if (now) pictureDialog(now.id, -1, null, true); },
    /** The solo win card's button and links. [close] closes the card, [leave](home) leaves the game, [gone](): the screen is closed. */
    foot({ close, leave, gone }) {
      const at = now, big = (label, run) => button(label, run, { size: 21, kind: 'primary' });
      const go = i => openGame({ mode: 'picture', pic: at.id, piece: i, d: level() });
      const main = me.finished ? big('See the picture', () => { close(); leave(false); }) : big('Next piece', async () => {
        close();
        await ads.betweenPuzzles();
        if (!gone()) go(nextPiece(at.pic, j => pictures.has(at.id, j), at.piece));
      });
      return { main, links: [
        ...(me.finished ? [] : [button('Picture', () => { close(); leave(false); }, { size: 17, kind: 'link' })]),
        button('Home', () => { close(); returnTo(''); leave(true); }, { size: 17, kind: 'link' })] };
    },
    /** "The picture is finished! +100", on the card of the win that finished it. */
    doneLine: n => el('div', { class: 'picdone' }, text(`The picture is finished!${n ? ` +${n}` : ''}`, { size: 17, bold: true, color: 'accent', cls: 'center' })),
  };
  return me;
}
