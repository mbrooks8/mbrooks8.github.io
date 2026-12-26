// ⋯ Room settings in a room (Michael, 2026-12-26: one row for what only the host changes): Open or Private (room-open.js),
// and under it each friend in the game on a row, with their pencil's line as on the names row, and Make host beside
// them (Michael, 2026-12-16: "while in game I need a way to pass being the host to someone else"). A tap hands hosting
// to that friend at once (host-handoff.js passHost); the host plays on as a guest, and everyone's note says who hosts
// now (play.js onHostMoving). Only the host of a started online game sees it; Make host needs a friend here.
import { el, chip, dialog, text } from './ui.js';

/** The card for game screen [mp] (play.js). */
export function roomSettingsCard(mp) {
  let d = null;
  const col = el('div', { class: 'col frcol roomsettings' });
  const fill = () => {
    const seats = mp.passTargets();
    col.replaceChildren(...mp.openRow(fill),
      ...(seats.length ? [text('You can let someone else host the game.', { size: 17, color: 'inkSoft', cls: 'center hostline' })] : []),
      ...seats.map(p => el('div', { class: 'frrow hostrow' },
        el('span', { class: 'hostwho' }, mp.seatTag(p)),
        el('div', { class: 'frbtns' }, chip('Make host', false, () => { d.close(); mp.passHost(p); }, { size: 17 })))));
  };
  fill();
  d = dialog(col);
  return d;
}
