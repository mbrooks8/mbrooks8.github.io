// Achievements on a finished board (Michael, 2026-12-05: finishing one "should feel bigger"). The win card has one
// row for the achievement the win moved closest to its end: its badge, a bar (darker: where it was; lighter end: this
// win's gain), its points. winRow is that row's shape, for anything else that moves on a win.
// When the win finishes one, it is paid at once (nothing left to collect on Goals) and the big show plays over the
// board (win-show.js): its badge on a taped scrap, "Done" slams down, stars fly, then it drops back into the row,
// which gets a tick. Several finished at once share one scrap (win-show.js). Daily and weekly tasks keep
// their small Collect row (win-collect.js), so the show stays special.
import { el } from './ui.js';
import { icon } from './icons.js';
import * as goals from './goals.js';
import { badgeIcon } from './badges.js';
import * as winShow from './win-show.js';
import { fx } from './fx-pace.js';

const num = n => n.toLocaleString('en-US');

/**
 * Pays every achievement in [moved].done (goals.achMoved), as Collect on Goals would (points, and its gift). Returns
 * the ones paid, smallest first, each with its points.
 */
export function payDone(moved) {
  const out = [];
  for (const r of (moved && moved.done) || []) if (goals.collect('ach', r.a.id)) out.push(r);
  return out.sort((a, b) => a.reward - b.reward);
}

/**
 * The scrap for one finished achievement: its badge, what the player did ("Solved 100 Medium puzzles", the big line:
 * most players don't know the names, Michael 2026-12-08), its name under it, small, and its points.
 */
export function achScrap(r) {
  const did = goals.didWords(r.a);
  return el('div', { class: 'winachscrap', role: 'img', 'aria-label': `${did}. ${r.a.name}, done: +${num(r.reward)} points` },
    el('span', { class: 'winachpic' }, badgeIcon(r.a.id, 64)), el('b', { class: 'winachdid', text: did }), el('span', { class: 'winachname', text: r.a.name }),
    el('span', { class: 'winachpts', text: `+${num(r.reward)}` }));
}

/** Plays the show for [paid] (payDone), all on one scrap. [into]: where the scrap drops back to. */
export function showDone(paid, { into = null, buzz = null, onEnd = null } = {}) {
  paid.forEach((r, i) => winShow.push({ body: achScrap(r), stamp: 'Done', into, buzz, onEnd: i === paid.length - 1 ? onEnd : null }));
}

/**
 * A win card bar with its words on top (Michael, 2026-12-06: a symbol and a bar alone did not say what was moving):
 * [word] names what the bar counts ("Pass level 9", "7×7 Easy", "Solve 10 puzzles") and [nums] is how far it is
 * ("62 / 115"). Returns { box, set(word, nums) }; set() changes the words when the bar starts again.
 */
export function winBar(bar, word = '', nums = '') {
  const w = el('span', { class: 'winbarname' }), n = el('span', { class: 'winbarnums' });
  const set = (word, nums) => { w.replaceChildren(...[].concat(word)); n.textContent = nums; };
  set(word, nums);
  return { box: el('div', { class: 'winbar' }, el('div', { class: 'winbarword', 'aria-hidden': 'true' }, w, n), bar), set };
}

/**
 * One "this moved" row of the win card (Michael's pick, 2026-12-05: a row per thing that moved): [pic] (a small
 * drawing that says what it is), a bar whose darker part is where you were ([was], 0-1) and whose lighter end is
 * this win's gain (up to [now]), then [end] (a node: points, stars...). [label] is the row's words for screen
 * readers. Returns { node, fill() }: fill() grows the lighter end, once the card is on screen.
 */
export function winRow({ pic, was, now, end, label, cls = '', word = '', nums = '' }) {
  const pct = n => Math.round(100 * Math.max(0, Math.min(1, n))) + '%';
  const gain = el('i', { class: 'gain', style: { width: pct(was) } });
  const node = el('div', { class: ('winrow ' + cls).trim(), role: 'img', 'aria-label': label },
    el('span', { class: 'winrowpic', 'aria-hidden': 'true' }, pic), winBar(el('div', { class: 'goalbar' }, gain, el('i', { style: { width: pct(was) } })), word, nums).box, end);
  return { node, fill: () => requestAnimationFrame(() => { gain.style.width = pct(now); }) };
}

/**
 * The win card's achievement row: the last of [paid] (the biggest finished), or else [near] (the closest one the
 * win moved): its badge, its bar, its points. Returns { node, start() }, or null when the win moved no achievement.
 * start() (once the card is on screen) fills the bar and then plays the show for everything in [paid].
 */
export function winAch(paid, near, { buzz = null } = {}) {
  const r = paid.length ? paid[paid.length - 1] : near;
  if (!r) return null;
  const done = paid.length > 0;
  const pts = el('span', { class: 'goalpts', text: `+${num(r.reward)}` });
  const row = winRow({ pic: badgeIcon(r.a.id, 22), was: r.was / r.target, now: r.n / r.target, end: pts, cls: 'winach',
    word: r.a.goal, nums: r.target > 1 ? `${num(Math.min(r.n, r.target))} / ${num(r.target)}` : '',
    label: `${r.a.name}: ${done ? 'done' : `${num(r.n)} of ${num(r.target)}`}, +${num(r.reward)} points` });
  const { node } = row;
  const start = () => {
    row.fill();
    if (!done) return;
    setTimeout(() => {
      if (!node.isConnected) return;
      showDone(paid, { into: pts, buzz, onEnd: () => {
        const sum = paid.reduce((n, x) => n + x.reward, 0);
        pts.replaceChildren(icon('check', 18, 'var(--done)', 2.2), ' ' + num(sum));
        pts.classList.add('got');
        node.setAttribute('aria-label', `${r.a.name}: done, collected ${num(sum)}`);
      } });
    }, fx('barWait')); // the bar fills first (fx-pace.js barFill), then the show
  };
  return { node, start };
}
