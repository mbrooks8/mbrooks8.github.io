// The card for Michael's codes (unlock.js; docs/unlock-code.md): a field and Unlock, and Lock again while his own
// unlock is on. It opens from a long press on Privacy in Settings, in the Android app only, and nothing on any screen
// points at it. A gift code made for a number of people asks the code worker first (push/worker.js /redeem), and so
// does a short name (WINTER2026), which the worker turns into the signed code behind it.
import { store, today } from './store.js';
import { el, dialog, text, button, sk, applyTheme, onThemeChange } from './ui.js';
import { readCode, redeem, shortName } from './unlock.js';

const SAY = {
  gone: 'Every use of that code is taken.', off: 'That code needs the internet. Please try again.', bad: 'That code didn’t work.',
  unknown: 'That code didn’t work.', late: 'That code has run out.', used: 'You have used that code already.',
};

export function unlockDialog() {
  let d;
  const redraw = () => { applyTheme(); onThemeChange.forEach(f => f()); };
  const input = el('input', { class: 'codein', type: 'text', placeholder: 'Code', 'aria-label': 'Code', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false' });
  input.style.textAlign = 'center'; input.style.fontSize = '18px';
  const error = text('', { size: 15, color: 'error', cls: 'center' });
  let busy = false;
  const go = async () => {
    if (busy) return;
    busy = true;
    try {
      let code = input.value;
      const name = shortName(code);
      if (name) { // a short name: the worker hands back the code behind it (and counts a use), checked here like any code
        const got = await redeem({ name }, store.installId);
        if (got.got !== 'ok') { error.textContent = SAY[got.got]; return; }
        code = got.code;
      }
      const r = await readCode(code, { day: today(), used: store.unlockUsed });
      if (!r.ok) { error.textContent = SAY[r.why === 'used' || r.why === 'late' ? r.why : 'bad']; return; }
      if (!name && r.kind === 'gift' && r.uses) {
        const got = await redeem({ code }, store.installId);
        if (got.got !== 'ok') { error.textContent = SAY[got.got]; return; }
      }
      const done = r.kind === 'gift' ? store.giftWith(r.id, r.gift) : store.unlockWith(r.id);
      if (!done) { error.textContent = SAY.used; return; }
      redraw(); d.close();
    } finally { busy = false; }
  };
  input.addEventListener('input', () => { error.textContent = ''; });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  const kids = [sk(el('div', { class: 'field' }, input), { kind: 'under', stroke: 'ink' }), error, button('Unlock', go, { size: 20, kind: 'primary' })];
  if (store.unlockAll) kids.push(button('Lock again', () => { store.lockAgain(); redraw(); d.close(); }, { size: 18, kind: 'link' }));
  d = dialog(el('div', { class: 'col gap12' }, ...kids));
  return d;
}
