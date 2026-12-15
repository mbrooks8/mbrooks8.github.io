// Puts new markup on the page by changing only what differs (Michael, 2026-12-15: "it shouldn't redraw the whole screen
// selecting a new puzzle option"). Home and the Next board card build all their rows again on a tap; this keeps every
// box, ring and doodle already on the page whose markup is the same, so only the pick that changed and what depends on
// it is drawn again: the other boxes keep their pencil wobble and nothing else flickers.
// A kept node keeps its own click handlers, so what is kept must read what it acts on when tapped (the store, or the
// card's board object), not from the build that made it.
import { dropBoxes } from './ui.js';

/** A one-time mark of something showing for the first time (a ticket sliding in, the daily's tick drawing itself):
 *  not part of what a node shows, so a node that has it or not is still the same. */
const ONCE = / (arrive|unlocknew|draws|flick)(?=[ "])/g;

/** What [n] shows, as markup: canvases count only as canvases (their drawn size is the page's business). */
export const lookOf = n => n.nodeType === 1 ? n.outerHTML.replace(/<canvas[^>]*>/g, '<canvas>').replace(ONCE, '') : n.nodeType + ':' + n.textContent;

/** [n] itself without what is inside it: its tag and attributes. */
const shell = n => {
  if (n.nodeType !== 1) return n.nodeType + ':' + n.textContent;
  if (n.tagName === 'CANVAS') return 'canvas';
  const c = n.cloneNode(false);
  return c.outerHTML.replace(ONCE, '');
};

/**
 * Makes [parent]'s children show [kids]: a child that already shows the same stays; one whose own tag and attributes
 * are the same, with as many children, stays and the same is done inside it; anything else is swapped for the new one.
 * Returns how many nodes were put in new (0: the page was left as it was).
 */
export function keepSame(parent, kids) {
  const old = [...parent.childNodes];
  if (old.length !== kids.length || !old.length) { parent.replaceChildren(...kids); return kids.length; }
  let swapped = 0;
  kids.forEach((k, i) => { swapped += keepOne(old[i], k); });
  return swapped;
}

function keepOne(o, k) {
  if (o === k) return 0;
  if (lookOf(o) === lookOf(k)) { drop(k); return 0; }
  if (o.nodeType === 1 && o.tagName !== 'CANVAS' && shell(o) === shell(k) && o.childNodes.length === k.childNodes.length) {
    const ok = [...o.childNodes], kk = [...k.childNodes];
    let n = 0;
    kk.forEach((c, i) => { n += keepOne(ok[i], c); });
    drop(k);
    return n;
  }
  o.replaceWith(k);
  return 1;
}

/** A new node left out: its boxes are no longer watched for their size (ui.js). */
const drop = k => { if (k.nodeType === 1) dropBoxes([k]); };
