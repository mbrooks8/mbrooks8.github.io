// Small moving bits of the win card (Michael, 2026-12-06, animation audit): the points count up, a new best time's
// stars land, and on today's daily the streak visibly grows (the flame flares and yesterday's number rolls to
// today's; a rain day's drops fall past the flame, which stays lit). Nothing here makes the card wait, and every
// node holds its final words from the start: only what is painted moves. Reduce motion: nothing moves.
import { el } from './ui.js';
import { icon } from './icons.js';
import { play } from './sound.js';
import { daysWords } from './streak.js';
import { pause, signal } from './testing.js';

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The points count up for this long; each extra ("clean +4") pops in after it, this far apart. */
const COUNT_MS = 600, PART_AT = 750, PART_GAP = 400;

/**
 * The win card's points line, "+19 points · clean +4 · streak +1" (PTS-14): [fmt](n) words the total ("+19 points"),
 * [parts] are the extras. The total counts up from 0 once the card is on screen, then the extras pop in one by one.
 * Its textContent is the whole line from the start (the counting number is painted over it: style.css .ptsnum).
 */
export function pointsLine(earned, fmt, parts = []) {
  const num = el('span', { class: 'ptsnum', text: fmt(earned) });
  const node = el('div', { class: 'txt center ptscount' }, num,
    ...parts.map((p, i) => el('span', { class: 'ptspart', text: ' · ' + p, style: `animation-delay:${PART_AT + i * PART_GAP}ms` })));
  if (calm() || earned < 2 || typeof requestAnimationFrame !== 'function') { node.classList.add('still'); return node; }
  num.classList.add('counting');
  num.dataset.show = fmt(0);
  let t0 = 0, tries = 0;
  const end = () => { num.classList.remove('counting'); delete num.dataset.show; signal('points-counted'); };
  const step = now => {
    if (!num.isConnected) { if (!t0 && ++tries < 600) requestAnimationFrame(step); return; } // not on the card yet, or replaced (a 2x video)
    if (!t0) t0 = now;
    const t = Math.min(1, (now - t0) / pause(COUNT_MS));
    if (t >= 1) { end(); return; }
    num.dataset.show = fmt(Math.round(earned * (1 - Math.pow(1 - t, 3))));
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return node;
}

/** "★ New best! ★": the two stars land like a mark's star, one after the other, with the pop. */
export function newBest() {
  const star = cls => el('span', { class: 'nbstar ' + cls, text: '★', 'aria-hidden': 'true' });
  const node = el('div', { class: 'txt center bold newbest', 'aria-label': 'New best!' }, star('a'), el('span', { text: ' New best! ' }), star('b'));
  if (!calm()) setTimeout(() => { if (node.isConnected) play('done'); }, pause(350));
  return node;
}

/**
 * The streak on today's daily's win card: the flame and its days ("5 days"). [grew]: this win grew it, so the flame
 * flares and yesterday's number rolls to today's. [rained]: a rain day kept it, so drops fall past the flame first.
 * [spare]: a rain day was just saved up, so a small umbrella lands beside the days. Returns the nodes for the line.
 */
export function streakBits(days, { grew = false, rained = false, spare = false } = {}) {
  const still = calm() || !grew;
  const fl = el('span', { class: 'streakflame' + (still ? '' : rained ? ' rainy' : ' flare') }, icon('flame', 16, 'var(--hint)'));
  const words = el('span', { class: 'streakdays', text: daysWords(days) });
  if (!still && rained) for (let i = 0; i < 7; i++) fl.append(el('i', { class: 'raindrop', 'aria-hidden': 'true', style: `left:${-16 + i * 7}px;animation-delay:${i * 110}ms` }));
  if (!still && days > 1) {
    words.classList.add('was');
    words.dataset.show = daysWords(days - 1);
    setTimeout(() => { words.classList.remove('was'); delete words.dataset.show; words.classList.add('rolled'); signal('streak-rolled'); }, pause(rained ? 1300 : 700));
  }
  const out = [fl, words];
  if (spare) out.push(el('span', { class: 'streakspare' + (calm() ? '' : ' lands'), 'aria-hidden': 'true' }, icon('umbrella', 16, 'var(--hint)')));
  return out;
}

const CHEERS = ['Lovely loop!', 'Neatly fenced!', 'All closed up!', 'Beautifully done!', "That's the one!"];
/** The win card's cheer, picked by the puzzle's [seed] (the same board, the same cheer), with [save] (the timelapse's icon, or null) on its line. */
export function cheerLine(seed, save = null) {
  const n = seed == null ? 0n : BigInt(seed);
  return el('div', { class: 'cheer' }, icon('sprig', 28, 'var(--done)', 1.5), el('span', { text: CHEERS[Number(((n % 5n) + 5n) % 5n)] }), ...(save ? [save] : []));
}

/**
 * The streak's small print on today's daily (sd: store.lastDaily): rain days that kept it, one saved up, what the
 * flame is on a first ever daily, or a kind word after it ended. Full sentences, [] when there is nothing to say.
 */
export function streakNotes({ rained, sd, streak, best }) {
  const out = [];
  if (rained) out.push(sd.rainDays > 1 ? 'You used two rain days, and your streak kept going.' : 'Yesterday was a rain day, so your streak kept going.');
  if (sd.spareEarned) out.push('A full week! You saved a rain day for later.');
  if (streak && streak.days === 1 && best === 1 && !sd.restartedFrom) out.push('That is day 1 of your streak. It grows each day you do the daily.');
  if (sd.restartedFrom) out.push(`It is day 1 again, and your best is ${best} days.`);
  return out;
}
