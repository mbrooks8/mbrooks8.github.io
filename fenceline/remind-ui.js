// The daily reminder's two places on screen (rules in daily-remind.js): the one-time ask on the win card after the
// first daily, and Settings' "Daily reminder" switch with its time (a small Earlier / Later stepper, 8 AM to 9 PM).
import { el, text, button } from './ui.js';
import { store } from './store.js';
import { settingsDialog } from './dialogs.js';
import { shouldAsk, answerAsk, canRemind, enableReminders, disableReminders, notificationsBlocked, askAgain,
  remindHour, hourLabel, syncReminders, EARLIEST, LATEST } from './daily-remind.js';

const note = s => text(s, { size: 15, color: 'inkSoft', cls: 'center' });
/** A note whose word "Settings" is an underlined link that opens Settings over the card. */
const settingsNote = (before, after) => {
  const n = note(before);
  n.append(button('Settings', () => settingsDialog(), { size: 15, kind: 'link', cls: 'inlinelink' }), after);
  return n;
};

/** The win card's ask (Yes / Not now), or null when it isn't the time. [grew]: the card changed size. */
export function remindAsk(grew = () => {}) {
  if (!shouldAsk()) return null;
  const box = el('div', { class: 'col remindask', style: 'gap:6px' }, note("Want a reminder for tomorrow's daily?"));
  const answer = yes => async () => {
    for (const b of box.querySelectorAll('button')) b.disabled = true;
    const on = await answerAsk(yes);
    box.replaceChildren(on ? settingsNote(`Okay! Around ${hourLabel(remindHour())}. Change it in `, '.')
      : yes ? settingsNote('Notifications are off for Fenceline. Turn it on later in ', '.')
      : settingsNote("No problem. It's in ", ' if you change your mind.'));
    grew();
  };
  box.append(el('div', { class: 'links', style: 'margin-top:2px' },
    button('Yes, remind me', answer(true), { size: 17 }),
    button('Not now', answer(false), { size: 17, kind: 'link' })));
  return box;
}

/**
 * Settings' rows (Android app only): the switch, then the time while it is on, or where to turn notifications on.
 * [toggle]: Settings' own switch maker; [rebuild]: draws Settings again.
 */
let denied = false; // the phone just said no to notifications (kept while Settings draws itself again)
export function remindRows(toggle, rebuild) {
  if (!canRemind()) return [];
  const rows = [toggle('Daily reminder', 'dailyRemind', false, () => store.dailyRemind, v => {
    denied = false;
    if (v) enableReminders().then(ok => { denied = !ok; rebuild(); }); else disableReminders();
  })];
  if (denied || (store.dailyRemind && notificationsBlocked())) {
    rows.push(el('div', { class: 'gap8 center' }, button('Notifications are off. Turn them on', askAgain, { size: 16, kind: 'link' })));
  } else if (store.dailyRemind) {
    const h = remindHour();
    const step = d => () => { store.dailyRemindHour = String(Math.min(LATEST, Math.max(EARLIEST, h + d))); syncReminders(); rebuild(); };
    const earlier = button('Earlier', step(-1), { size: 16, kind: 'link', aria: 'Earlier' });
    const later = button('Later', step(1), { size: 16, kind: 'link', aria: 'Later' });
    earlier.disabled = h <= EARLIEST; later.disabled = h >= LATEST;
    rows.push(el('div', { class: 'remindtime' }, earlier, el('span', { class: 'remindhour', text: hourLabel(h), 'aria-live': 'polite' }), later));
  } else if (store.dailyRemindQuiet) {
    rows.push(el('div', { class: 'gap8' }, note('It turned itself off after a quiet spell. Tick it to have it back.')));
  }
  return rows;
}
