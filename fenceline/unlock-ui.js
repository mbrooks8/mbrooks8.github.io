// The card for Michael's unlock code (unlock.js; docs/unlock-code.md): a field and one button. It opens from a long
// press on Privacy in Settings, in the Android app only, and nothing on any screen points at it.
import { store, today } from './store.js';
import { el, dialog, text, button, sk, applyTheme, onThemeChange } from './ui.js';
import { readCode } from './unlock.js';

export function unlockDialog() {
  let d;
  const redraw = () => { applyTheme(); onThemeChange.forEach(f => f()); };
  if (store.unlockAll) {
    d = dialog(el('div', { class: 'col gap12' }, button('Lock again', () => { store.lockAgain(); redraw(); d.close(); }, { size: 20 })));
    return d;
  }
  const input = el('input', { class: 'codein', type: 'text', placeholder: 'Code', 'aria-label': 'Code', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false' });
  input.style.textAlign = 'center'; input.style.fontSize = '18px';
  const error = text('', { size: 15, color: 'error', cls: 'center' });
  let busy = false;
  const go = async () => {
    if (busy) return;
    busy = true;
    const r = await readCode(input.value, { day: today(), used: store.unlockUsed });
    busy = false;
    if (r.ok && store.unlockWith(r.id)) { redraw(); d.close(); return; }
    error.textContent = 'That code didn’t work.';
  };
  input.addEventListener('input', () => { error.textContent = ''; });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  d = dialog(el('div', { class: 'col gap12' }, sk(el('div', { class: 'field' }, input), { kind: 'under', stroke: 'ink' }), error, button('Unlock', go, { size: 20, kind: 'primary' })));
  return d;
}
