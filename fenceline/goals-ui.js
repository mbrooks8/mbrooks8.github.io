// Goals, one of Me's words (W1, Michael 2026-12-19; its own icon on home from 2026-12-01, before that on the Me tab; sketch picked
// 2026-11-30; every group on its own taped scrap, like the scraps on Me, Michael 2026-12-05;
// docs/goals.md): Ready to collect (only while something is), Today (four tasks, new at midnight), This week (three, new on Monday; neither header says when, Michael 2026-11-30), then a short shelf of achievements with "see all". Each row is the
// task's words, a thin pencil bar and, on the right, its points, a shaded Collect button, or a tick once collected.
// Collect counts the points into your total with the points' coin rising and the stamp's thunk. No pop-ups, no reminders.
import { barFill } from './bar-grow.js';
import { el, text, button, dialog } from './ui.js';
import { icon } from './icons.js';
import { play } from './sound.js';
import * as goals from './goals.js';
import { badgeIcon } from './badges.js';
import { coinPile } from './buy-page.js';

const num = n => n.toLocaleString('en-US');
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The points' coin and "+N" pop up from [from] and fade (the collect celebration; Michael, 2026-12-12: "when collecting the points we should use the point symbol instead of the star"). */
export function pop(from, pts) {
  play('collect');
  if (calm() || !from || !from.isConnected) return;
  const r = from.getBoundingClientRect();
  const s = el('div', { class: 'goalpop', 'aria-hidden': 'true' }, el('span', { class: 'ptscoin' }, coinPile([2])), el('span', { text: pts > 1 ? `+${num(pts)}` : '' }));
  s.style.left = Math.round(r.left + r.width / 2) + 'px';
  s.style.top = Math.round(r.top) + 'px';
  document.body.append(s);
  s.addEventListener('animationend', () => s.remove());
}

/** The darker red every Collect button wears (audit 3, a1: light words on it read at about 5.7:1, day and night). */
export const COLLECT_FILL = '#A4452F';
/** A shaded Collect button ([label], [onClick]); [cls] adds classes. */
export const collectButton = (label, onClick, size = 16, cls = '') =>
  button(label, onClick, { size, kind: 'primary', cls: ('collect ' + cls).trim(), fill: COLLECT_FILL });

/**
 * One task row: words + bar, then points / Collect / tick. A finished one keeps its place with a full bar and its
 * points; its Collect button sits in Ready to collect at the top ([collect] true).
 */
function taskRow(r, kind, redraw, swapBtn = null, collect = false) {
  const bar = el('div', { class: 'goalbar' }, barFill(`task:${kind}:${r.task.id}`, r.n / r.target)); // grows from where it was last seen
  const words = r.target > 1 && !r.got && !r.done ? `${r.task.words} · ${num(r.n)}/${num(r.target)}` : r.task.words;
  const left = el('div', { class: 'goalwords' + (r.got ? ' got' : '') }, el('span', { text: words }), swapBtn, bar);
  let right;
  if (r.got) right = el('span', { class: 'goalpts', 'aria-label': 'Collected' }, icon('check', 18, 'var(--done)', 2.2), ' ' + num(r.reward));
  else if (r.done && collect) {
    right = collectButton(`Collect +${num(r.reward)}`, () => { const p = goals.collect(kind, r.task.id); if (p) { pop(right, p); redraw(); } });
  } else right = el('span', { class: 'goalpts', text: `+${num(r.reward)}` });
  return el('div', { class: 'goalrow' }, left, right);
}

/** An achievement ready to collect, as a row in Ready to collect: its badge, name and goal, Collect. */
function achRow(r, redraw) {
  const b = collectButton(`Collect +${num(r.reward)}`, () => { const p = goals.collect('ach', r.a.id); if (p) { pop(b, p); redraw(); } });
  return el('div', { class: 'goalrow' }, badge(r, null, 's'),
    el('div', { class: 'goalwords' }, el('span', { class: 'goalname', text: r.a.name }), el('div', { class: 'goalgoal', text: r.a.goal })), b);
}

/** The day's bonus (any 3 of 4) is "Good job today!", the week's (all three) "Good week!" (Michael, 2026-11-30). */
export const DAY_BONUS = 'Good job today!', WEEK_BONUS = 'Good week!';

/** The bonus row ([collect] false: ready, but its button is in Ready to collect). */
function bonusRow(words, t, kind, redraw, collect = false) {
  if (!t.bonusReady && !t.bonusGot) return el('div', { class: 'goalbonus', text: `${words} +${num(t.bonus)}` });
  if (t.bonusGot) return el('div', { class: 'goalbonus got' }, icon('check', 16, 'var(--done)', 2.2), ` ${words} +${num(t.bonus)}`);
  if (!collect) return el('div', { class: 'goalbonus', text: `${words} +${num(t.bonus)}` });
  const b = collectButton(`Collect +${num(t.bonus)}`, () => { const p = goals.collect(kind); if (p) { pop(b, p); redraw(); } });
  return el('div', { class: 'goalrow goalbonusrow' }, el('div', { class: 'goalwords' }, el('span', { text: words })), b);
}

/**
 * A badge: the achievement's picture in a round frame, its name underneath. Collected: drawn in full, the rim by
 * how big a goal it was (one ring, two rings, gold). Ready: green, "Collect +N" underneath. Not yet: faint, the rim
 * filling in pencil as you get closer.
 */
export function badge(r, onTap, size = 'm') {
  const cls = r.got ? `got t${r.a.tier}` : r.done ? 'ready' : 'off';
  const pct = r.got || r.done ? 100 : Math.round(100 * Math.min(1, r.n / r.target));
  const ring = el('span', { class: 'goalring' }, el('span', {}, badgeIcon(r.a.id, size === 'l' ? 40 : 26)));
  ring.style.setProperty('--p', pct + '%');
  const under = r.done && !r.got ? `Collect +${num(r.reward)}` : r.a.name;
  const b = el(onTap ? 'button' : 'div', { type: onTap ? 'button' : null, class: `goalbadge ${size} ${cls}`, 'aria-label': `${r.a.name}: ${r.a.goal}${r.got ? ', collected' : r.done ? ', ready to collect' : `, ${num(r.n)} of ${num(r.target)}`}` },
    ring, size === 'm' ? el('span', { class: 'goalbname', text: under }) : null);
  if (onTap) b.addEventListener('click', () => onTap(r, b));
  return b;
}

/**
 * The shelf: the badges you picked to show (or your latest), then the nearest still to do (fewest steps left).
 * Ones ready to collect are in Ready to collect at the top instead.
 */
function shelfRows(all) {
  const by = Object.fromEntries(all.map(r => [r.a.id, r]));
  const picked = goals.shelfIds().map(id => by[id]).filter(Boolean);
  const shown = picked.length ? picked : goals.state().got.slice().reverse().map(id => by[id]).filter(Boolean);
  const near = all.filter(r => !r.done).sort(goals.nearest);
  return [...shown, ...near].filter((r, i, l) => l.indexOf(r) === i).slice(0, goals.SHELF);
}

/**
 * One group of goals on its own scrap of paper taped to the card (Michael's pick, 2026-12-05: the groups were hard to
 * tell apart): a piece of tape, the group's [word] with [side] at the right of it (a count, a link), then its [rows].
 * A new group (an event's tasks, say) is one more call.
 */
export function group(word, rows, { cls = '', side = null } = {}) {
  return el('div', { class: ('scrap goalgroup ' + cls).trim() }, el('div', { class: 'tape', 'aria-hidden': 'true' }),
    el('div', { class: 'goalhead' }, el('span', { text: word }), side), ...rows);
}

/**
 * The Goals card: Ready to collect, Today, This week and the achievements shelf, each on its own taped scrap. [onChange] runs after anything is collected
 * (the points number above goes up).
 */
export function goalsSection(onChange = () => {}) {
  const box = el('div', { class: 'goals' });
  const redraw = () => { fill(); onChange(); };
  const fill = () => {
    const t = goals.today4(), w = goals.week3();
    const all = goals.achievements();
    const kids = [];
    const ready = goals.readyCount();
    // Ready to collect: everything the Me bubble counts, first, each with its Collect (only while something is ready).
    // With two or more, the big shaded Collect all comes first, with what it pays (audit 3, finding 5).
    if (ready) {
      const rows = [];
      if (ready > 1) {
        const all2 = collectButton(`Collect all +${num(goals.readyPoints())}`, () => { const p = goals.collectAll(); if (p) { pop(all2, p); redraw(); } }, 19, 'collectall');
        rows.push(el('div', { class: 'gap8 goalallrow' }, all2));
      }
      for (const r of t.list) if (r.done && !r.got) rows.push(taskRow(r, 'day', redraw, null, true));
      if (t.bonusReady) rows.push(bonusRow(DAY_BONUS, t, 'dayBonus', redraw, true));
      for (const r of w.list) if (r.done && !r.got) rows.push(taskRow(r, 'week', redraw, null, true));
      if (w.bonusReady) rows.push(bonusRow(WEEK_BONUS, w, 'weekBonus', redraw, true));
      for (const r of all) if (r.done && !r.got) rows.push(achRow(r, redraw));
      kids.push(group('Ready to collect', rows, { cls: 'goalready' }));
    }
    // A finished task waiting to be collected leaves Today and This week: its Collect is in Ready to collect.
    const waiting = r => r.done && !r.got;
    const day = [];
    t.list.forEach((r, i) => {
      if (waiting(r)) return;
      const canSwap = i > 0 && !t.swapUsed && !r.done && !r.got;
      const sw = canSwap ? el('button', { type: 'button', class: 'goalswap', 'aria-label': 'Swap this task (once a day)' }, icon('restart', 15)) : null;
      if (sw) sw.addEventListener('click', () => { if (goals.swap(i)) fill(); });
      day.push(taskRow(r, 'day', redraw, sw));
    });
    kids.push(group('Today', [...day, bonusRow(DAY_BONUS, t, 'dayBonus', redraw)]));
    kids.push(group('This week', [...w.list.filter(r => !waiting(r)).map(r => taskRow(r, 'week', redraw)), bonusRow(WEEK_BONUS, w, 'weekBonus', redraw)]));
    // Event tasks are not here: they are collected on the event's own page (Michael, 2026-12-09).
    // Achievements: your shelf, then the nearest ones still to do.
    const got = all.filter(r => r.got && !r.a.hidden).length, toCollect = all.filter(waiting).length;
    const seeAll = el('button', { type: 'button', class: 'goalall', text: `${got} of ${goals.allCount()}${toCollect ? ` · ${num(toCollect)} to collect` : ''} · see all` });
    seeAll.addEventListener('click', () => allDialog(redraw));
    kids.push(group('Achievements', [el('div', { class: 'goalshelf' }, ...shelfRows(all).map(r => badge(r, (x, b) => tapBadge(x, b, redraw))))], { side: seeAll }));
    box.replaceChildren(...kids);
  };
  fill();
  return box;
}

/** The Goals card: the goals part alone, on a card as tall as the Me and Shop cards. [onDone] runs when it closes. */
export function goalsDialog(onDone) {
  const col = el('div', { class: 'col shopcol goalscard' }, el('div', { class: 'shelfbox' }, el('div', { class: 'col metab' }, goalsSection())));
  const d = dialog(col, { onClose: () => { if (onDone) onDone(); } });
  const card = col.closest('.card');
  if (card) card.classList.add('shopcard');
  return d;
}

/** Tapping a badge: ready ones collect; others open their card. */
function tapBadge(r, b, redraw) {
  if (r.done && !r.got) { const p = goals.collect('ach', r.a.id); if (p) { pop(b, p); redraw(); } return; }
  achCard(r, redraw);
}

/** One achievement's card: its badge, what it asks for, how far along; collected ones can go on your shelf. */
function achCard(r, redraw, after = () => {}) {
  const kids = [badge(r, null, 'l'), text(r.a.name, { size: 24, bold: true }), text(r.a.goal, { size: 17 }),
    text(r.got ? 'Collected' : `${num(r.n)} of ${num(r.target)}`, { size: 15, color: 'inkSoft' }),
    text(`+${num(r.reward)} points${r.a.gift ? ' and a gift' : ''}`, { size: 15, color: 'inkSoft' })];
  let d = null;
  if (r.got) {
    const on = goals.shelfIds().includes(r.a.id);
    kids.push(button(on ? 'Take off my shelf' : 'Show on my shelf', () => { goals.pin(r.a.id); d?.close(); redraw(); after(); },
      { size: 16, kind: on ? 'link' : 'primary', cls: 'goalpin' }));
  }
  d = dialog(el('div', { class: 'col center gap8' }, ...kids), { closeX: true });
  return d;
}

/** Every achievement: ready to collect, then still to do (closest first), then collected. Hidden ones only once earned. */
function allDialog(redraw) {
  const col = el('div', { class: 'col goallist' });
  const fill = () => {
    const all = goals.achievements();
    const order = r => (r.done && !r.got ? 0 : !r.got ? 1 : 2);
    const rows = all.slice().sort((a, b) => order(a) - order(b) || (order(a) === 1 ? goals.nearest(a, b) : 0));
    col.replaceChildren(...rows.map(r => {
      const right = r.got ? el('span', { class: 'goalpts' }, icon('check', 18, 'var(--done)', 2.2))
        : r.done ? collectButton(`Collect +${num(r.reward)}`, () => { const p = goals.collect('ach', r.a.id); if (p) { pop(right, p); fill(); redraw(); } }, 15)
          : el('span', { class: 'goalpts', text: `+${num(r.reward)}` });
      const bar = el('div', { class: 'goalbar' }, barFill(`ach:${r.a.id}`, r.n / r.target));
      return el('div', { class: 'goalrow' },
        badge(r, () => achCard(r, redraw, fill), 's'),
        el('div', { class: 'goalwords' },
          el('span', { class: 'goalname', text: r.a.name }),
          el('div', { class: 'goalgoal', text: r.a.target > 1 && !r.got ? `${r.a.goal} · ${num(r.n)}/${num(r.target)}` : r.a.goal }),
          r.got ? null : bar),
        right);
    }));
  };
  fill();
  return dialog(el('div', { class: 'col' }, el('div', { class: 'goalscroll' }, col)), { closeX: true });
}
