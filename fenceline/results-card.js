// Play together's results card, the frame (audit 5 w3, w5, w9, w12; what it says is play.js fillResults, race-ui.js
// and coop-score.js). It ends like the solo win card: the time, your points as one big line with the event points
// beside them, the rows, then a foot that never leaves the screen (card-foot.js): the shaded button, with Change board
// and Leave as quiet links under it. Its heading keeps to one line, with the timelapse's two icons on that line.
// On a phone the card sits over the board, and a tap beside it hides it for a look at the finished board (the big
// show's scrap hides with it). On a tablet it sits low like the solo win card, and the board moves up above it, so
// the loop stays in view.
import { el, text, button, dialog } from './ui.js';
import { footCard, footed, fitLine } from './card-foot.js';
import { roomAbove, roomBack } from './board-setup.js';
import { pointsLine } from './win-fx.js';
import { timelapseRow } from './timelapse-row.js';
import { signal } from './testing.js';

/** A screen this big on its short side has room for the card under (or beside) the board. */
const ROOMY = 700;
const pts = n => `+${n.toLocaleString('en-US')} point${n === 1 ? '' : 's'}`;

/** One per game screen. root: the game screen; solved(): this phone's loop is closed (only then can the card be hidden for a look, or sit low). */
export function createResults({ root, solved }) {
  let d = null, fc = null, card = null, low = false, stopFit = null;
  let head = null, headKey = '', line = null, lineKey = '';
  const bar = () => root.querySelector('.bottombar');
  const makeRoom = () => requestAnimationFrame(() => { if (d && low && bar()) roomAbove(root, bar(), { side: true }); });
  const unpeek = () => document.body.classList.remove('peeking');
  /**
   * A tap on the board round the card hides the card to see the finished board; the next tap anywhere brings it back
   * (Michael, 2026-12-09). Only once our loop is closed: racing on, the card has Keep drawing.
   */
  const peekBoard = overlay => {
    const back = e => {
      document.removeEventListener('pointerdown', back, true);
      unpeek();
      if (!overlay.isConnected) return;
      e.stopPropagation(); e.preventDefault(); // the tap is the card's alone
      overlay.classList.remove('peeking');
      signal('results-back');
    };
    overlay.addEventListener('click', e => {
      if (e.target !== overlay || !solved() || overlay.classList.contains('peeking')) return;
      overlay.classList.add('peeking');
      document.body.classList.add('peeking'); // a reward's scrap hides with the card (style.css, w11)
      signal('results-peek');
      document.addEventListener('pointerdown', back, true);
    });
  };
  const r = {
    get open() { return !!d; },
    /** The card's element (for the stamps and the big show), or null. */
    get card() { return d ? card : null; },
    /** Sits low, the board above it (a tablet)? */
    get low() { return !!d && low; },
    /** Opens the card (a new one when one is open). */
    show() {
      r.close();
      fc = footCard('results');
      low = solved() && Math.min(innerWidth, innerHeight) >= ROOMY;
      const mine = d = dialog(fc.node, { cancelable: false, place: low ? 'bottom' : 'center', closeX: false, onClose: () => { root.classList.remove('lowresults'); if (low) roomBack(root); } });
      card = footed(fc.node);
      root.classList.toggle('lowresults', low); // (the tools wait under the card: style.css hides them)
      if (low) { makeRoom(); window.addEventListener('resize', makeRoom); } else peekBoard(fc.node.closest('.overlay'));
      const was = mine.close;
      mine.close = () => { window.removeEventListener('resize', makeRoom); unpeek(); was(); };
    },
    close() {
      if (stopFit) stopFit();
      stopFit = null; head = null; headKey = ''; line = null; lineKey = '';
      if (d) d.close();
      d = null; fc = null; card = null;
    },
    /** The rows that scroll, and the foot: [main] the shaded button (null: none), [links] the quiet links, [above] lines over the button. */
    fill(rows, main, links, above = []) {
      if (!fc) return;
      fc.setRows(...rows); fc.setFoot(main, links, ...above);
      if (low) makeRoom();
    },
    /** The heading ("Solved together!", "You came 2nd!") in [color], on one line with the timelapse's icons ([tl]: its history entry, or null). */
    title(words, color, tl = null) {
      const key = `${words}|${color}|${tl ? tl.tl : ''}`;
      if (head && key === headKey) return head;
      if (stopFit) stopFit();
      const h = el('span', { class: 'restitle', text: words });
      h.style.color = color;
      const icons = timelapseRow(tl);
      head = el('div', { class: 'reshead' }, h, ...(icons ? [icons] : []));
      headKey = key;
      stopFit = fitLine(h, head, 20);
      return head;
    },
    /**
     * Your points, as on the solo win card: "+5 points · clean +1" counting up, with the event points ([events], a
     * node or null) beside them. Made once for the same words, so a card drawn again doesn't count again.
     */
    points(total, parts = [], events = null) {
      const words = parts.filter(Boolean), key = `${total}|${words.join('|')}`;
      if (!line || key !== lineKey) { line = pointsLine(total, pts, words); lineKey = key; }
      return el('div', { class: 'ptsline respts' }, line, ...(events ? [events] : []));
    },
  };
  return r;
}

/** A quiet line on the card. */
export const quiet = words => text(words, { size: 15, color: 'inkSoft', cls: 'center' });
/** A quiet link in the card's foot. */
export const quietLink = (label, run) => button(label, run, { size: 17, kind: 'link' });
