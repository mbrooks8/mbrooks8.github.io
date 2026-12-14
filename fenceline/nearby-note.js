// The note before Android asks for Location for same-room play (SAFE-08; Google Play's prominent disclosure rule, from
// the Play Academy summary, 2026-12-14). Only phones on Android 12 and older that have not allowed Location yet see it
// (Nearby.kt asksLocation): Nearby can't find phones there without it. From Android 13 nothing is asked about Location.
import { el, text, button, dialog } from './ui.js';
import * as stats from './stats.js';

/** Shows the note; resolves true on Continue (Android's own question comes next), false on Not now, × or Back. */
export function locationNote() {
  return new Promise(resolve => {
    let d, yes = false;
    const box = el('div', { class: 'col hello' },
      text('To find phones in the same room, Android needs you to allow Location.', { size: 18 }),
      text('Fenceline only uses it to find nearby phones, and never saves or sends where you are.', { size: 16, color: 'inkSoft' }),
      el('div', { class: 'gap14' }, button('Continue', () => { yes = true; d.close(); }, { size: 18, kind: 'primary' })),
      el('div', { class: 'gap8' }, button('Not now', () => d.close(), { size: 16, kind: 'link' })),
    );
    d = dialog(box, { onClose: () => { stats.track('location_note', { answer: yes ? 'yes' : 'no' }); resolve(yes); } });
  });
}
