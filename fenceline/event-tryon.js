// The try-on at the top of an event's page (event-ui.js): what the thing picked on the shelf really looks like, in the
// place of the scene (Michael, 2026-12-07: "players don't know what they are about to buy"). It is made of the Shop's
// own try-ons: a pencil draws the little fence, a win animation plays on the little solved loop, a sticker sits on the
// corner of a small win card, a ping set shows its feelings, and a paper is a patch of the page with its creatures
// moving at full strength (the page behind wears it too). Under it the thing's name and what it is, so two things with
// one name (Leaf pile the paper, Leaf pile the pencil) can be told apart. Only a look: nothing here is saved or worn.
import { el, theme, myLook } from './ui.js';
import { PING_PACKS, backgroundById } from './cosmetics.js';
import { WIN_SLOTS } from './wins.js';
import { stickerNode } from './stickers.js';
import { pingMark } from './ping-art.js';
import { fenceStage } from './shop.js';
import { winStage } from './shop-win.js';
import { fxScene, drawFx } from './paperfx.js';
import { pencilOf } from './event-pics.js';

const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
/** What a thing is, in one word. */
const KIND = { pencil: 'Pencil', background: 'Paper', sticker: 'Sticker', pings: 'Pings', trace: 'Trace', fill: 'Fill', show: 'Show' };
export const kindWord = good => KIND[good.kind] || '';

/** A patch of paper [bg] (the page wears it while it is tried on, so the page's own colours and doodles are its): a
 *  living paper's creatures move on it, as bright as they are on the page. `stop()` ends the moving. */
function paperStage(bg) {
  const box = el('div', { class: 'stage paperstage', 'aria-hidden': 'true' });
  let raf = 0, off = false;
  box.stop = () => { off = true; cancelAnimationFrame(raf); };
  const c = el('canvas', {});
  box.append(c);
  let scene = null, seen = false, tries = 0;
  const paint = now => {
    raf = 0;
    if (off) return;
    if (!box.isConnected) { if (!seen && tries++ < 600) raf = requestAnimationFrame(paint); return; }
    if (!seen) {
      seen = true;
      const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      scene = fxScene(bg.motif, w, h);
      if (!scene) { c.remove(); return; }
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c._k = dpr;
      box.classList.add('alive');
    }
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
    drawFx(x, scene, calm() ? 8 : now / 1000, { night: theme.night, k: c._k });
    box.dataset.paints = String((+box.dataset.paints || 0) + 1);
    if (!calm()) raf = requestAnimationFrame(paint);
  };
  raf = requestAnimationFrame(paint);
  return box;
}

/**
 * The try-on for [good] (an entry of cosmetics.js GOODS): { node, stop }. [node] goes where the scene was; `stop()`
 * ends whatever moves in it.
 */
export function tryOn(good) {
  const id = good.id, k = good.kind;
  let stage, stop = () => {};
  if (k === 'pencil') { stage = fenceStage(pencilOf(id)).live(true); stop = () => stage.live(false); }
  else if (k === 'background') { stage = paperStage(backgroundById(id.slice(3))); stop = stage.stop; }
  else if (k === 'sticker') stage = el('div', { class: 'stage stickerstage', 'aria-hidden': 'true' }, el('span', { text: 'Lovely loop!' }), ...[stickerNode(id.slice(8), theme.accent, 46, theme.night)].filter(Boolean));
  else if (k === 'pings') {
    const pack = PING_PACKS.find(p => p.id === id.slice(6)) || PING_PACKS[0];
    stage = el('div', { class: 'stage pingstage live', 'aria-hidden': 'true' }, ...pack.kinds.map((x, n) => el('span', { style: { animationDelay: n * 0.35 + 's' } }, pingMark(x.key, myLook(), 40, pack.id))));
  } else {
    // A win animation plays alone: the other two parts are the plain ones everybody has, so what moves is what is for sale.
    const look = Object.fromEntries(WIN_SLOTS.map(([slot, , list]) => [slot, slot === k ? id.slice(k.length + 1) : list[0].id]));
    stage = winStage(look).live(true); stop = () => stage.live(false);
  }
  const node = el('div', { class: 'evtry', role: 'img', 'aria-label': `${good.name}, ${kindWord(good).toLowerCase()}` },
    el('div', { class: 'evtrystage' }, stage),
    el('div', { class: 'evtryname', 'aria-hidden': 'true' }, el('span', { text: good.name }), el('i', { text: kindWord(good) })));
  node.dataset.kind = k; node.dataset.good = id;
  return { node, stop };
}
