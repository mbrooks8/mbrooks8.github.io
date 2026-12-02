// The daily reminder's two places on screen (rules in daily-remind.js): the one-time ask, a small card on home once the
// player is back from their first daily (audit 3: no longer on the crowded win card), and Settings' "Daily reminder"
// switch with its time (a small Earlier / Later stepper, 8 AM to 9 PM).
import { el, text, button, dialog, topDialog } from './ui.js';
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

/**
 * Home, once today's daily is done: the one-time ask on a small card (Yes, remind me / Not now; the × is Not now).
 * Nothing when it isn't the time or another card is open. Returns the card, or null.
 */
export function remindOnHome() {
  if (!shouldAsk() || !store.dailyDoneToday || topDialog()) return null;
  let answered = false;
  const box = el('div', { class: 'col remindask', style: 'gap:10px' }, text("Want a reminder for tomorrow's daily?", { size: 19 }));
  const answer = yes => async () => {
    if (answered) return;
    answered = true;
    for (const b of box.querySelectorAll('button')) b.disabled = true;
    const on = await answerAsk(yes);
    box.replaceChildren(on ? settingsNote(`Okay! Around ${hourLabel(remindHour())}. Change it in `, '.')
      : yes ? settingsNote('Notifications are off for Fenceline. Turn it on later in ', '.')
      : settingsNote("No problem. It's in ", ' if you change your mind.'));
  };
  box.append(el('div', { class: 'gap8' }, button('Yes, remind me', answer(true), { size: 18, kind: 'primary' })),
    button('Not now', answer(false), { size: 16, kind: 'link' }));
  return dialog(box, { onClose: () => { if (!answered) answer(false)(); } });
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
