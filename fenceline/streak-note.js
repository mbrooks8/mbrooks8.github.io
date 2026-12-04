// The streak note (Michael, 2026-12-04: "some people didn't understand what the symbols mean"): a small taped card that
// says what the flame and its days are, what the next daily and the next gift day give, and how the rain days stand.
// It opens from a tap on the streak: home's Daily row once today's daily is done, and the Me tab's name tag.
// Only on a tap: it never opens by itself. The sentences are streak.js streakLines.
import { store } from './store.js';
import { el, dialog } from './ui.js';
import { icon } from './icons.js';
import { daysWords, streakLines } from './streak.js';

export function streakNote() {
  const streak = store.dailyStreak, covers = !store.dailyDoneToday && streak > 0 && store.rainCovers;
  const lines = streakLines({ streak, done: store.dailyDoneToday, covers, held: covers ? 0 : store.rainHeld });
  return dialog(el('div', { class: 'streaknote' },
    el('div', { class: 'streakhead' }, icon('flame', 34, 'var(--hint)'), el('span', { text: streak > 0 ? `${daysWords(streak)} in a row` : 'No streak yet' })),
    ...lines.map(t => el('p', { text: t }))));
}
