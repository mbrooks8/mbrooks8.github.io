// ⋯ Pass host in a room (Michael, 2026-12-16: "while in game I need a way to pass being the host to someone else"):
// an untitled card with each friend in the game on a row, with their pencil's line as on the names row, and Make host beside them. A tap
// hands hosting to that friend at once (host-handoff.js passHost); the host plays on as a guest, and everyone's
// note says who hosts now (play.js onHostMoving). Only the host of a started online game, with a friend here, sees it.
import { el, chip, dialog } from './ui.js';

/** The card for game screen [mp] (play.js). */
export function passHostCard(mp) {
  const seats = mp.passTargets();
  if (!seats.length) return null;
  let d = null;
  const rows = seats.map(p => el('div', { class: 'frrow hostrow' },
    el('span', { class: 'hostwho' }, mp.seatTag(p)),
    el('div', { class: 'frbtns' }, chip('Make host', false, () => { d.close(); mp.passHost(p); }, { size: 15 }))));
  d = dialog(el('div', { class: 'col frcol' }, ...rows));
  return d;
}
