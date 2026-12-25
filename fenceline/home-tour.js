// Home's walkthrough (Michael, 2026-12-14, HOM-41..43): the first time a new player reaches home (after the lessons, or
// after Skip Tutorial), three short steps show home (audit 7 f8, Michael's pick 2026-12-21, HOM-56): the picks as one
// ("The lessons were on squares. Pick a shape, a size and a level here."), Start drawing, and the Daily when it is on
// home. Learn's "Show me around" plays the long one, part by part: the board shapes, the outlines, the sizes, the
// levels ("the harder it is, the fewer numbers you get"), Start drawing, the Daily, Play together and the bar. Each step rings its part of home in pencil
// (the ring draws itself in, with a pencil sound) and says one short line on a yellow taped note, with Next and Skip.
// It shows once: due from a first launch with nothing solved (app.js boot), never for players who had the game before
// or whose progress came back from Play Games. Learn's "Show me around" plays it again. While it is up it is the card
// on top, so the other things that wait for a quiet home (the news pages, the reminder and rating asks) wait too.
import { store } from './store.js';
import { el, text, button, dialog, popNote, topDialog, theme } from './ui.js';
import { rng } from './sketch.js';
import { play as playSound } from './sound.js';
import * as stats from './stats.js';
import { signal, TESTING } from './testing.js';

const T = (typeof window !== 'undefined' && window.FENCELINE_TEST) || null;
/** The walkthrough may show by itself: always for players, in tests only when asked for (`tour: true`). */
export const HOME_TOUR = !T || !!T.tour;

let current = null;
/** The walkthrough is on show. */
export const tourOn = () => !!current;

/** A first launch (app.js boot): a new player with nothing solved gets the walkthrough on their first look at home. */
export function tourDueIfNew(solved) {
  if (HOME_TOUR && !store.seenIntro && !store.tourDone && solved === 0) store.tourDue = true;
}

/** Progress came back from Play Games: no walkthrough, the player knows the game. */
export function tourNotNeeded() { store.tourDue = false; }

/**
 * Home's parts the walkthrough can point at, in order, with what each step says. [root]: home's page.
 * A new player's first look is three notes at most (audit 7 f8: six were too many to read before the first tap): the
 * four rows of picks lit together, Start drawing, and the Daily when it is there. [long] (Learn's Show me around):
 * a note for each row of picks, then Play together and the bar's pages too.
 */
export function tourSteps(root, { long = false } = {}) {
  const cap = t => t[0].toUpperCase() + t.slice(1);
  const q = s => [...root.querySelectorAll(`[data-tour="${s}"]`)].filter(n => n.offsetParent !== null || n.getClientRects().length);
  const steps = [];
  // Each step finds its part again when it shows (home may have been drawn again in between).
  const add = (key, words, keys = [key]) => { if (keys.some(k => q(k).length)) steps.push({ key, words, nodes: () => keys.flatMap(q) }); };
  const lessons = store.lessonDone(0) || store.lessonDone(1) || store.lessonDone(2);
  if (!long) {
    add('picks', (lessons ? 'The lessons were on squares. ' : '') + 'Pick a shape, a size and a level here.', ['shapes', 'outlines', 'sizes', 'levels']);
    add('start', 'Start drawing opens a new puzzle with your picks.');
    add('daily', 'There is a new daily puzzle every day.');
    return steps;
  }
  const shapes = q('shapes')[0];
  const many = shapes ? shapes.querySelectorAll('.shapechip').length > 1 : false;
  if (many) add('shapes', lessons ? 'The lessons were on squares. These are all the board shapes you can play.'
    : 'These are the board shapes you can play. Squares are a good place to start.');
  add('picture', 'Every piece of the picture is a puzzle. Tap one to pick it.');
  add('outlines', 'You can give the board an outline too, like a heart or a star.');
  add('sizes', 'This is the board size. Bigger boards take longer to solve.');
  const levels = q('levels')[0];
  const n = levels ? levels.querySelectorAll('.pick').length : 0;
  add('levels', (n >= 3 ? 'Easy, Medium or Hard.' : 'Easy or Medium.') + ' The harder it is, the fewer numbers you get.');
  add('start', q('picture').length ? 'This button opens the piece you picked.' : 'Start drawing opens a new puzzle with the picks above.');
  add('daily', 'There is a new daily puzzle every day.');
  add('together', 'Play together with friends, as a team or in a race.');
  const bar = q('bar')[0];
  if (bar) {
    const has = w => !!bar.querySelector(`[aria-label^="${w}"]`);
    // The bar's pages (Michael, 2026-12-19); Together has a step of its own above. A bar with no page but Play is not
    // on show (app.js), and has no step.
    const parts = [['Shop', 'the Shop has pencils and paper'], ['Events', 'Events has the month\'s things'], ['Me', 'Me has your numbers and goals']]
      .filter(([w]) => has(w)).map(p => p[1]);
    if (parts.length) add('bar', 'Play is this page. ' + cap(parts.length > 1 ? parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1] : parts[0]) + '.');
  }
  return steps;
}

/** A loose pencil ring round a w x h box, as an SVG path: a rounded box shape that goes round a little more than once. */
function ringPath(w, h, seed) {
  const rnd = rng(seed);
  const cx = w / 2, cy = h / 2, rx = w / 2, ry = h / 2;
  const start = 3.6 + rnd() * 0.8, steps = 48, turns = 1.08;
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const a = start + (i / steps) * 6.283 * turns;
    const c = Math.cos(a), s = Math.sin(a);
    // A squarish ring (|cos|^0.5), so a wide row is inside it to its corners, wobbling a little like a hand.
    const k = 1 + (rnd() - 0.5) * 0.03 + (i / steps) * 0.04;
    const x = cx + Math.sign(c) * Math.pow(Math.abs(c), 0.55) * rx * k, y = cy + Math.sign(s) * Math.pow(Math.abs(s), 0.55) * ry * k;
    d += (i ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return d;
}

/** The box round [nodes] on the screen: round what a row holds (a row of picks is as wide as the page, its picks are not). */
function boxOf(nodes) {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  const take = x => { if (!x.width && !x.height) return; l = Math.min(l, x.left); t = Math.min(t, x.top); r = Math.max(r, x.right); b = Math.max(b, x.bottom); };
  for (const n of nodes) {
    const kids = [...n.children].filter(k => !k.classList.contains('sk-bg'));
    if (n.matches('.row, .picks, .homefoot') && kids.length) kids.forEach(k => take(k.getBoundingClientRect())); else take(n.getBoundingClientRect());
  }
  return { l, t, r, b };
}

/**
 * Shows the walkthrough over home ([root]: home's page). [replay]: from Learn (shown again, whatever was saved).
 * Returns false when there is nothing to show.
 */
export function homeTour(root, { replay = false } = {}) {
  if (current || topDialog() || !root || !root.isConnected) return false;
  const steps = tourSteps(root, { long: replay });
  if (!steps.length) return false;
  store.tourDue = false; store.tourDone = true; // shown once, however it ends
  stats.track('home_tour', { replay: replay ? 1 : 0, steps: steps.length });
  let i = 0, seen = 0;
  const hole = el('div', { class: 'tourhole', 'aria-hidden': 'true' });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'tourring'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('pathLength', '100');
  svg.append(path);
  const words = text('', { size: 18, cls: 'tourwords' });
  const nextB = button('Next', () => go(1), { size: 17, kind: 'primary', cls: 'tournext' });
  const skipB = button('Skip', () => end(), { size: 15, kind: 'link', cls: 'tourskip' });
  const dots = el('div', { class: 'tourdots', 'aria-hidden': 'true' });
  const note = popNote(el('div', { class: 'tournote', role: 'group', 'aria-live': 'polite' }, words, dots,
    el('div', { class: 'tourbtns' }, skipB, nextB)));
  const box = el('div', { class: 'tour' }, hole, svg, note);
  const d = dialog(box, { cancelable: false, place: 'tour', closeX: false, onClose: () => {
    current = null;
    window.removeEventListener('resize', place);
    stats.track('home_tour_end', { at: i + 1, of: steps.length, seen });
    signal('home-tour-done');
  } });
  current = d;
  const scroller = root.closest('.scroll');
  function place() {
    const s = steps[i];
    if (!s) return;
    const W = innerWidth, H = innerHeight;
    const b = boxOf(s.nodes());
    const pad = 8, ex = 8, ey = 8; // the light is a little bigger than the part, and the ring sits just outside it
    const l = Math.max(ex + 3, b.l - pad), t = Math.max(ey + 3, b.t - pad), r = Math.min(W - ex - 3, b.r + pad), bt = Math.min(H - ey - 3, b.b + pad);
    Object.assign(hole.style, { left: l + 'px', top: t + 'px', width: (r - l) + 'px', height: (bt - t) + 'px' });
    svg.setAttribute('width', String(r - l + 2 * ex)); svg.setAttribute('height', String(bt - t + 2 * ey));
    Object.assign(svg.style, { left: (l - ex) + 'px', top: (t - ey) + 'px' });
    // The note goes under the ring when it fits there, else over it; kept on the screen.
    const nw = Math.min(320, W - 24);
    note.style.width = nw + 'px';
    const nh = note.offsetHeight || 120;
    const below = bt + ey + 14, above = t - ey - 14 - nh;
    const top = below + nh <= H - 8 ? below : above >= 8 ? above : Math.max(8, H - nh - 8);
    const mid = (l + r) / 2;
    Object.assign(note.style, { left: Math.round(Math.min(W - nw - 12, Math.max(12, mid - nw / 2))) + 'px', top: Math.round(top) + 'px' });
  }
  function show() {
    const s = steps[i];
    seen = Math.max(seen, i + 1);
    box.dataset.step = s.key;
    words.textContent = s.words;
    nextB.querySelector('.lbltext').textContent = i === steps.length - 1 ? 'Got it' : 'Next';
    dots.replaceChildren(...steps.map((x, k) => el('span', { class: 'tourdot' + (k === i ? ' on' : '') })));
    // The part being shown is scrolled into view first (home scrolls on a short screen).
    if (scroller && s.key !== 'bar') {
      const b = boxOf(s.nodes()), sb = scroller.getBoundingClientRect();
      if (b.t < sb.top + 8 || b.b > sb.bottom - 150) scroller.scrollTop += b.t - sb.top - Math.max(16, (sb.height - (b.b - b.t)) / 3);
    }
    place();
    // The ring draws itself in, with a pencil stroke's sound.
    path.setAttribute('d', ringPath(parseFloat(svg.getAttribute('width')), parseFloat(svg.getAttribute('height')), 31 + i * 7));
    path.style.stroke = theme.accent;
    svg.classList.remove('draw'); void svg.getBoundingClientRect(); svg.classList.add('draw');
    note.classList.remove('dropin'); void note.offsetWidth; note.classList.add('dropin');
    if (!TESTING) playSound('fence');
    signal('home-tour-step');
  }
  function go(by) { i += by; if (i >= steps.length) end(true); else show(); }
  function end() { d.close(); }
  window.addEventListener('resize', place);
  show();
  return true;
}

/** On home, after it is drawn: the walkthrough when it is due and nothing else is on show. */
export function tourOnHome(root, onHome = () => true) {
  if (!store.tourDue || !store.seenIntro || !onHome()) return false;
  return homeTour(root);
}
