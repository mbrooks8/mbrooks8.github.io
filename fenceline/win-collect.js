// The win card's Collect row (audit 3, 2026-12-02; before that one row per task): "2 tasks done" (one task: its own
// words, "Finish clean", Michael 2026-12-02) and one outlined
// Collect +N (outlined since 2026-12-26: Next puzzle is the card's one shaded button) for every daily or weekly task the win just finished, plus the "Good job today!" / "Good week!" bonus they
// make ready, all in the one total. Collect pays exactly as on Goals (goals.collect), so the Goals bubble goes down,
// and the row then shows a tick. Every win has it: the solo win card and Play together's results card both get it from win-progress.js.
import { el, button } from './ui.js';
import { icon } from './icons.js';
import * as goals from './goals.js';
import { pop } from './goals-ui.js';

const num = n => n.toLocaleString('en-US');

/** The day and week bonuses that collecting [done] makes ready (or that are ready already): ['dayBonus', ...] and their points. */
export function bonusesWith(done) {
  const t = goals.today4(), w = goals.week3(), out = [];
  const after = (list, kind) => list.filter(r => r.got || done.some(d => d.kind === kind && d.id === r.task.id)).length;
  if (!t.bonusGot && (t.bonusReady || after(t.list, 'day') >= goals.DAY_NEEDS)) out.push(['dayBonus', t.bonus]);
  if (!w.bonusGot && (w.bonusReady || after(w.list, 'week') === w.list.length)) out.push(['weekBonus', w.bonus]);
  return out;
}

/** One row for [done] (goals.newlyDone): the task's words, or how many when there are several, and one Collect for them all. */
export function winCollect(done) {
  const bonuses = bonusesWith(done);
  const total = done.reduce((n, d) => n + d.reward, 0) + bonuses.reduce((n, [, p]) => n + p, 0);
  const words = done.length === 1 ? done[0].words : `${done.length} tasks done`;
  const b = button(`Collect +${num(total)}`, () => {
    let p = 0;
    for (const d of done) p += goals.collect(d.kind, d.id);
    for (const [kind] of bonusesWith([])) p += goals.collect(kind); // the ones the tasks just made ready
    if (!p) return;
    pop(b, p);
    b.replaceWith(el('span', { class: 'goalpts wcgot', 'aria-label': `Collected ${num(p)}` }, icon('check', 20, 'var(--done)', 2.2), ' ' + num(p)));
  }, { size: 17, kind: 'outline', cls: 'collect' });
  return el('div', { class: 'wincollect' }, el('div', { class: 'goalrow' }, el('div', { class: 'goalwords' }, el('span', { text: words })), b));
}
