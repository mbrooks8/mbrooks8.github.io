// The Shop card kept between openings (Michael, 2026-12-13: "I want everything to feel instant"). Closing the Shop
// keeps its card, shelves and pictures; opening it again only puts it back on the page on the tab asked for, as long as
// nothing it shows has changed since (what you own and wear, your points, day or night, the day). On home, in a quiet
// moment, the Shop is built ahead the same way, so even its first opening is quick. Anything changed: it is built anew.
import { store, today, shopOn } from './store.js';
import { theme, topDialog } from './ui.js';
import { buyOn } from './purchases.js';
import { PENCIL_GOODS, BACKGROUNDS } from './cosmetics.js';
import { motifPreview, MOTIFS } from './stationery.js';
import { isPlain, colourRoot } from './pencils.js';
import { pencilSample } from './shop-samples.js';
import { warmPic, idle } from './warm.js';
import { meDialog, FIRST } from './shop.js';

/** Everything the Shop shows that its own update() does not put right when it opens again. */
export const shopStamp = () => JSON.stringify([store.owned.length, store.owned[store.owned.length - 1] || '', store.pencil, store.background, store.win, store.sticker,
  store.pingPack, store.anyLook, store.balance, theme.night, theme.accent, theme.pal.paper, today(), shopOn(), buyOn()]);

let kept = null; // { at: its stamp, show(onDone, tab, sub), drop() }

/** Keeps a closed (or built ahead) Shop card. */
export function keepShop(card) {
  if (kept && kept !== card) kept.drop();
  kept = card;
}

/** The kept Shop card, if it still shows the right things (taken: it is on the page now), else null. */
export function takeShop() {
  const k = kept;
  kept = null;
  if (!k) return null;
  if (k.at === shopStamp()) return k;
  k.drop();
  return null;
}

/** True while a kept Shop card is ready to open as it is. */
export const shopKept = () => !!kept && kept.at === shopStamp();

/**
 * Draws the Pencils shelf's first pictures ahead of time, in quiet moments on home, so the Shop opens at once: the plain
 * pencil, yours, then the cheapest (about the shelf's own order, shop.js arrange).
 */
export function warmShop() {
  if (!shopOn()) return;
  const roots = PENCIL_GOODS.filter(p => !isPlain(p.pencil) && colourRoot(p.pencil) === p.pencil);
  const mine = roots.filter(p => store.owned.includes(p.id)), rest = roots.filter(p => !store.owned.includes(p.id)).sort((a, b) => a.price - b.price);
  const night = theme.night ? 'n' : 'd';
  for (const n of [store.plainPencil, ...[...mine, ...rest].slice(0, FIRST + 4).map(p => store.shadeOn(p.pencil))]) warmPic(`pencil|${n}|${night}`, () => pencilSample(n));
  idle(() => { if (!shopKept() && !topDialog()) meDialog(null, 'pencils', { early: true }); }); // then the card itself, kept for its first opening
  idle(warmPapers);
}

/**
 * The Paper shelf's doodles are drawings the browser reads the first time it shows them, about one a tile, which made the
 * first look at Paper slow. A hidden strip keeps one of each on the page (a pixel each), so they are read ahead, in a
 * quiet moment, and the shelf shows them at once.
 */
let strip = null, stripFor = '';
function warmPapers() {
  const night = theme.night ? 'n' : 'd';
  if (stripFor === night && strip && strip.isConnected) return;
  const urls = [...new Set(BACKGROUNDS.filter(b => b.motif && MOTIFS[b.motif]).map(b => motifPreview(b.motif, theme.night)))];
  if (!strip) { strip = document.createElement('div'); strip.className = 'warmstrip'; strip.setAttribute('aria-hidden', 'true'); }
  strip.replaceChildren(...urls.map(u => { const s = document.createElement('span'); s.style.backgroundImage = u; return s; }));
  if (!strip.isConnected) document.body.append(strip);
  stripFor = night;
}
