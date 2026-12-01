// The win card's Collect rows (audit 2026-11-30, screen 5): one row per daily or weekly task the win just finished,
// its words, "+N" and a shaded Collect. Collect pays exactly as on Me (goals.collect), so the Me bubble goes down,
// and the row then shows a tick. Collecting the third task of the day adds the "Good job today!" bonus row (and all three
// weekly ones "Good week!"). Solo and daily wins only: co-op and versus results are play.js's own card.
import { el, button } from './ui.js';
import { icon } from './icons.js';
import * as goals from './goals.js';
import { pop, DAY_BONUS, WEEK_BONUS } from './goals-ui.js';

const num = n => n.toLocaleString('en-US');

/** Rows for [done] (goals.newlyDone); [grew] runs when the card changes height (the board makes room again). */
export function winCollect(done, grew = () => {}) {
  const box = el('div', { class: 'wincollect' });
  const bonuses = new Set();
  const row = (words, reward, pay) => {
    const tick = () => el('span', { class: 'goalpts wcgot', 'aria-label': `Collected ${num(reward)}` }, icon('check', 20, 'var(--done)', 2.2), ' ' + num(reward));
    const b = button(`Collect +${num(reward)}`, () => {
      const p = pay();
      if (!p) return;
      pop(b, p);
      b.replaceWith(tick());
      addBonus();
    }, { size: 16, kind: 'primary', cls: 'collect' });
    return el('div', { class: 'goalrow' }, el('div', { class: 'goalwords' }, el('span', { text: words })), b);
  };
  const addBonus = () => {
    const t = goals.today4(), w = goals.week3();
    for (const [kind, words, x] of [['dayBonus', DAY_BONUS, t], ['weekBonus', WEEK_BONUS, w]]) {
      if (!x.bonusReady || bonuses.has(kind)) continue;
      bonuses.add(kind);
      box.append(row(words, x.bonus, () => goals.collect(kind)));
      grew();
    }
  };
  for (const d of done) box.append(row(d.words, d.reward, () => goals.collect(d.kind, d.id)));
  return box;
}
