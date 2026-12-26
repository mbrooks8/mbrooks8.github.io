// The big show for a big moment on a finished board (Michael, 2026-12-05: "a bigger animation" that shows you really
// did it): a taped scrap pops up over the board, a stamp slams down on its corner like the Clean stamp, pencil rays
// and stars fly out, and after about three seconds the scrap drops back into the card. One show for every such
// moment, so they feel like one family: an achievement finished (win-ach.js) is the first; anything else pushes its
// own scrap the same way. Several that land on the same win share one scrap, side by side under one stamp (Michael,
// 2026-12-06: an achievement, a star and a pass level were twelve seconds of shows): pushes within a short moment of
// each other are gathered. A tap anywhere skips the show (the tap still does what it was for, so no button ever
// waits for it). Nothing to tap, no words of its own: the caller's [body] is the scrap.
// Sounds are ones the game already has (sound.js LOUD keeps their levels). Reduce motion: the scrap just appears.
import { el } from './ui.js';
import { icon } from './icons.js';
import { play } from './sound.js';
import { pause, signal } from './testing.js';
import { fxMs } from './fx-pace.js';

/** From a scrap's start, in ms: the stamp begins, it lands (the cleanslam keyframes' 76% of .68 s). When the scrap
 * leaves and how long it takes to drop into the card are fx-pace.js's showStay and showLeave. */
const STAMP_AT = 380, IMPACT = STAMP_AT + 517;
const LEAVE_AT = () => fxMs('showStay'), LEAVE_MS = () => fxMs('showLeave');
/** Scraps pushed within this long of the first share one show; a shared show stays up this much longer. */
const GATHER_MS = 350, MANY_MORE_MS = 600;
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const queue = [];
let now = null; // the one playing: { items, layer, timers, slammed }
let gather = 0; // the timer that waits for more scraps before the show starts
let where = null;

/**
 * Where the scrap goes: [fn] returns the part of the screen it may use ({ left, top, right, bottom }), asked again for
 * each scrap. It is centred across that part; down it sits low (Michael, 2026-12-08 and again 2026-12-09: the scrap sat
 * too high, over the card's title). With [clear] (the bottom of the card's title line) it sits on the card, never
 * above that line: in the middle between [clear] and [keep] (the card's first progress row, the one it drops back
 * into) when it fits there, else just under the title. Without [clear], its middle is at [at] and its bottom above
 * [keep]. Always all of it on screen. Without [at] it is the middle of the part; without one at all, the upper half of
 * the screen.
 */
export function over(fn) { where = fn; }

/**
 * The usual part for over() when the scrap goes on a card: the card's width, under its title ([title]: a selector in
 * [card], or a function that returns the title's element), and its first progress row as [keep]. The finish cards
 * give their points line as the title (audit 5 w11), so the scrap lies over the rows and never on the points.
 */
export function showSpot(card, title) {
  const c = card.getBoundingClientRect();
  const t = typeof title === 'function' ? title() : card.querySelector(title);
  const row = [...card.querySelectorAll('.winmark, .winrow')].find(r => r.getClientRects().length); // (never a row folded away)
  return { left: c.left, right: c.right, top: c.top, bottom: c.bottom, clear: t ? t.getBoundingClientRect().bottom : c.top + 60, keep: row ? row.getBoundingClientRect().top : c.bottom - 60 };
}

/**
 * Queues one scrap. [body]: the scrap's own content (a node). [stamp]: the word that slams onto its corner ('Done'),
 * or null for none. [onSlam] runs at the slam (flip your own star there, play your own sound: then pass sound null).
 * [into]: an element on the card the scrap drops back into as it leaves. [onEnd] runs when it is gone. [buzz](ms):
 * the phone's buzz at the slam. Skipped ones still get onSlam and onEnd, in order. Resolves when its show has ended.
 */
export function push({ body, stamp = 'Done', onSlam = null, onEnd = null, into = null, sound = 'stamp', buzz = null }) {
  return new Promise(resolve => {
    queue.push({ body, stamp, onSlam, onEnd, into, sound, buzz, resolve });
    if (!now && !gather) gather = setTimeout(next, pause(GATHER_MS));
  });
}

/** Is a show up, or waiting? */
export const busy = () => !!now || queue.length > 0;

/** Ends every scrap at once (a tap, a new board, leaving the screen): each one's onSlam and onEnd still run. */
export function clear() {
  clearTimeout(gather); gather = 0;
  const waiting = queue.splice(0);
  if (now) finish(now);
  for (const item of waiting) { safe(item.onSlam); safe(item.onEnd); item.resolve(); }
}

const safe = f => { try { if (f) f(); } catch (e) { /* a caller's hook never stops the show */ } };
const onTap = () => clear();

function next() {
  clearTimeout(gather); gather = 0;
  const items = queue.splice(0);
  if (!items.length) return;
  const quiet = calm(), many = items.length > 1;
  // One stamp for the lot: "Done" when an achievement is among them, else the first that has one.
  const stamp = (items.find(i => i.stamp === 'Done') || items.find(i => i.stamp) || {}).stamp || null;
  const body = many ? el('div', { class: 'winshowmany' }, ...items.map(i => i.body)) : items[0].body;
  const scrap = el('div', { class: 'winshowscrap' + (many ? ' many' : '') }, el('div', { class: 'tape', 'aria-hidden': 'true' }), body);
  const rays = el('div', { class: 'winshowrays', 'aria-hidden': 'true' });
  const spot = el('div', { class: 'winshowspot' }, rays, scrap);
  const layer = el('div', { class: 'winshow' }, spot);
  const me = now = { items, layer, timers: [], slammed: false };
  const leaveAt = LEAVE_AT() + (many ? MANY_MORE_MS : 0);
  document.body.append(layer);
  place(spot, scrap);
  play('done');
  document.addEventListener('pointerdown', onTap, true);
  const at = (ms, f) => me.timers.push(setTimeout(() => { if (now === me) f(); }, pause(ms)));
  at(quiet ? 0 : STAMP_AT, () => {
    if (stamp) scrap.append(el('div', { class: 'winshowstamp', 'aria-hidden': 'true' }, el('span', { text: stamp })));
  });
  at(quiet ? 0 : IMPACT, () => slam(me, scrap, rays, quiet, leaveAt));
  at(leaveAt, () => leave(me, scrap, quiet));
  at(leaveAt + (quiet ? 0 : LEAVE_MS()), () => finish(me));
}

/** How far the stamp stands up over the scrap's top edge (its -16 px and its tilt). */
const STAMP_UP = 36;
/** The least room kept under a scrap that has to stay under a card's line (its tilt takes about 5 px of it). */
const EDGE_LOW = 10;

/** Puts the scrap where over() says, kept whole on the screen and clear of the top bar. */
function place(spot, scrap) {
  let r = null;
  try { r = where ? where() : null; } catch (e) { r = null; }
  if (!r) r = { left: 0, right: innerWidth, top: 0, bottom: innerHeight * 0.55 };
  let w = scrap.offsetWidth, h = scrap.offsetHeight;
  // (10 under the line: the scrap leans, so its corner stands about 4 above its middle.)
  // A short card low on a short screen: under its line there is less room than the scrap is tall, so the scrap is a
  // little smaller there (never under 0.75) and may go nearer the screen's edge.
  const room = r.clear != null ? innerHeight - EDGE_LOW - (r.clear + 10) : h;
  const z = Math.max(0.75, Math.min(1, room / h));
  scrap.style.zoom = z < 1 ? z.toFixed(3) : '';
  w *= z; h *= z;
  let y = r.at != null ? r.at : (r.top + r.bottom) / 2;
  if (r.clear != null) y = r.keep != null && r.keep - r.clear >= h + 88 ? (r.clear + r.keep) / 2 : r.clear + h / 2 + 44; // room for the stamp, which stands up off its corner
  if (r.clear != null) y = Math.max(Math.min(y, innerHeight - h / 2 - 12), r.clear + h / 2 + 10); // a low screen: the stamp's room goes first, the scrap stays under the line
  else {
    if (r.keep != null) y = Math.min(y, r.keep - h / 2 - 8);
    y = Math.max(y, r.top + h / 2 + 14);
  }
  const x = Math.min(Math.max((r.left + r.right) / 2, w / 2 + 12), innerWidth - w / 2 - 12);
  y = Math.min(Math.max(y, h / 2 + 30), innerHeight - h / 2 - 12);
  if (r.clear != null) y = Math.max(y, Math.min(r.clear + h / 2 + 10, innerHeight - h / 2 - EDGE_LOW));
  spot.style.left = Math.round(x) + 'px';
  spot.style.top = Math.round(y) + 'px';
  // With no room left for the stamp above the scrap (a short card low on the screen), it sits lower on the scrap's
  // corner, so it stays off the line the scrap keeps clear (the card's points).
  const lack = r.clear != null ? Math.round(r.clear + STAMP_UP - (y - h / 2)) : 0;
  scrap.style.setProperty('--stampdown', Math.max(0, Math.min(lack, STAMP_UP + 12)) + 'px');
}

/** The slam: the sound, the buzz, the caller's hook; the scrap jolts, rays spread and stars fly out. */
function slam(me, scrap, rays, quiet, leaveAt = LEAVE_AT()) {
  if (me.slammed) return;
  me.slammed = true;
  const { items } = me, sound = (items.find(i => i.sound) || {}).sound, buzz = (items.find(i => i.buzz) || {}).buzz;
  if (sound) play(sound);
  if (buzz) safe(() => buzz(35));
  for (const item of items) safe(item.onSlam);
  signal('winshow-slam');
  if (quiet || typeof scrap.animate !== 'function') return;
  scrap.animate([{ transform: 'rotate(-2deg)' }, { transform: 'rotate(-2deg) translate(-3px,5px)' }, { transform: 'rotate(-2deg) translate(3px,-3px)' }, { transform: 'rotate(-2deg)' }], { duration: pause(220), easing: 'ease-out' });
  const R = Math.max(scrap.offsetWidth, scrap.offsetHeight) * 0.62;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 360 + 8;
    const ray = el('i');
    rays.append(ray);
    ray.animate([
      { opacity: 0, transform: `rotate(${a}deg) translateY(${-R * 0.7}px) scaleY(.2)` },
      { opacity: 0.55, transform: `rotate(${a}deg) translateY(${-R}px) scaleY(1)`, offset: 0.18 },
      { opacity: 0.45, transform: `rotate(${a + 5}deg) translateY(${-R * 1.06}px) scaleY(1)`, offset: 0.8 },
      { opacity: 0, transform: `rotate(${a + 6}deg) translateY(${-R * 1.1}px) scaleY(.8)` },
    ], { duration: pause(leaveAt - IMPACT), easing: 'ease-out', fill: 'forwards' });
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.random() * 0.5, d = R * (1.15 + Math.random() * 0.5), s = 16 + Math.round(Math.random() * 12);
    const star = el('span', { class: 'winshowstar' }, icon('star', s, 'var(--hint)', 2));
    rays.append(star);
    star.animate([
      { opacity: 1, transform: 'translate(-50%,-50%) scale(.3)' },
      { opacity: 1, transform: `translate(calc(-50% + ${Math.cos(a) * d * 0.8}px), calc(-50% + ${Math.sin(a) * d * 0.8}px)) scale(1.1) rotate(${Math.round(Math.random() * 80 - 40)}deg)`, offset: 0.45 },
      { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + 14}px)) scale(.9) rotate(${Math.round(Math.random() * 120 - 60)}deg)` },
    ], { duration: pause(900 + Math.random() * 300), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  }
}

/** The scrap shrinks back into the card (towards [into] when there is one). */
function leave(me, scrap, quiet) {
  if (quiet || typeof scrap.animate !== 'function') return;
  let dx = 0, dy = 60;
  let to = (me.items.find(i => i.into && i.into.isConnected) || {}).into;
  while (to && to.isConnected && !to.getClientRects().length) to = to.parentElement; // its row is folded away (win-card-short.js): the line that stands for it
  if (to && to.isConnected) {
    const a = scrap.getBoundingClientRect(), b = to.getBoundingClientRect();
    dx = b.left + b.width / 2 - (a.left + a.width / 2); dy = b.top + b.height / 2 - (a.top + a.height / 2);
  }
  scrap.animate([{ opacity: 1, transform: 'rotate(-2deg)' }, { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(.25)` }], { duration: pause(LEAVE_MS()), easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' });
}

function finish(me) {
  if (now !== me) return;
  now = null;
  for (const t of me.timers) clearTimeout(t);
  document.removeEventListener('pointerdown', onTap, true);
  me.layer.remove();
  if (!me.slammed) { me.slammed = true; for (const item of me.items) safe(item.onSlam); signal('winshow-slam'); }
  for (const item of me.items) safe(item.onEnd);
  signal('winshow-end');
  for (const item of me.items) item.resolve();
  if (queue.length) next();
}
