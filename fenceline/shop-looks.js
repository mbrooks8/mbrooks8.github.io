// Saved looks at the top of the Shop's shelves (Michael, 2026-12-08: the Wardrobe went, saved looks stay in the Shop).
// A row of small pictures, a look's paper with its pencil across it (looks.js). Tap one to wear all of it; tap + to
// keep what you are wearing; hold a look (or tap the one you are wearing) for Rename, Save over it and Remove. With two
// or more looks, "Any look" is a die for looks: another saved look on each new board, and it takes over from the
// single dice while it is on (a single die, or a thing picked by hand, turns it off: store.setAnyLook).
// No sentences: the rings and pictures say it.
import { el, text, button, sk, dialog } from './ui.js';
import { icon } from './icons.js';
import { store } from './store.js';
import * as stats from './stats.js';
import { BACKGROUNDS } from './cosmetics.js';
import { LOOK_KINDS } from './any-look.js';
import { LOOKS_MAX, LOOK_NAME_MAX } from './looks.js';
import { pause } from './testing.js';
import { rude } from './words.js';

/**
 * The looks row. [kit]: { pencilSample, paperSample } (the Shop's own shelf pictures), [onWear]() after a look is put
 * on (the Shop puts its colours and marks right), [onChange]() after the dice changed. Returns { el, update }:
 * update() draws the row again (it is small), ringing the look that matches what is worn.
 */
export function looksRow(kit, { onWear, onChange }) {
  const row = el('div', { class: 'looksrow shoplooks' });

  /** A look's picture: its paper with its pencil across it. */
  const lookPicture = l => { const p = kit.paperSample(BACKGROUNDS.find(b => b.id === l.paper) || BACKGROUNDS[0]); p.classList.add('lookpaper'); p.append(kit.pencilSample(l.pencil)); return p; };

  /** The card for keeping a look ([at] < 0) or renaming one: a name and one button. */
  const nameCard = (at) => {
    const looks = store.looks;
    const input = el('input', { class: 'codein namein', type: 'text', 'aria-label': 'Name', maxlength: String(LOOK_NAME_MAX), autocomplete: 'off', spellcheck: 'false', placeholder: at < 0 ? store.lookName('') : '' });
    if (at >= 0) input.value = looks[at].n;
    const note = text('', { size: 14, color: 'error', cls: 'center namenote' });
    let d = null;
    const go = () => {
      if (rude(input.value.trim())) { note.textContent = 'Try another name.'; return; }
      if (at < 0 ? store.saveLook(input.value) : store.renameLook(at, input.value)) { if (at < 0) stats.track('setting_changed', { setting: 'look_saved', on: true }); d.close(); update(); }
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    d = dialog(el('div', { class: 'col lookcard' }, sk(el('div', { class: 'field' }, input), { kind: 'under', stroke: 'inkSoft' }), note,
      button(at < 0 ? 'Save look' : 'Rename', go, { size: 19, kind: 'primary' })), { place: 'bottom' });
    input.focus();
  };

  /** Hold a look: Rename, Save over it, Remove. */
  const lookCard = (at) => {
    const l = store.looks[at];
    if (!l) return;
    let d = null;
    const then = f => () => { d.close(); f(); update(); };
    d = dialog(el('div', { class: 'col lookcard' },
      el('div', { class: 'lookhead' }, lookPicture(l), el('span', { class: 'gname', text: l.n })),
      button('Rename', then(() => nameCard(at)), { size: 18 }),
      button('Save over it', then(() => store.saveLook('', at)), { size: 18 }),
      button('Remove', then(() => { store.removeLook(at); onChange(); }), { size: 17, kind: 'link' })), { place: 'bottom' });
  };

  const lookTile = (l, at, worn) => {
    const b = sk(el('button', { type: 'button', class: 'good looktile', 'aria-label': `${l.n}${worn ? ', in use' : ''}`, 'aria-pressed': worn ? 'true' : 'false' }, lookPicture(l), el('span', { class: 'gname', text: l.n })),
      { kind: worn ? 'ring' : 'none', stroke: worn ? 'accent' : null, seed: 1200 + at });
    b.classList.toggle('sel', worn);
    // A hold opens the look's card; so does the phone's own long-press, and a tap on the look you are wearing.
    let timer = 0, held = false;
    const open = () => { held = true; clearTimeout(timer); lookCard(at); };
    b.addEventListener('pointerdown', () => { held = false; clearTimeout(timer); timer = setTimeout(open, pause(500)); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearTimeout(timer));
    b.addEventListener('contextmenu', e => { e.preventDefault(); if (!held) open(); });
    b.addEventListener('click', () => {
      if (held) { held = false; return; }
      if (worn) { lookCard(at); return; }
      // The whole look, picked by hand: every die goes off.
      for (const k of LOOK_KINDS) store.setAnyLook(k, false);
      store.wearLook(at);
      stats.track('setting_changed', { setting: 'look_worn', on: true });
      onWear();
    });
    return b;
  };

  const update = () => {
    const looks = store.looks, on = store.anyLooks && looks.length > 1, wornAt = on ? -1 : store.lookWorn;
    const kids = [];
    if (looks.length > 1) {
      const die = sk(el('button', { type: 'button', class: 'good anygood looktile', 'aria-label': `Any look${on ? ', in use' : ''}`, 'aria-pressed': on ? 'true' : 'false' },
        el('span', { class: 'anydie', 'aria-hidden': 'true' }, icon('dice', 26)), el('span', { class: 'gname', text: 'Any look' })), { kind: on ? 'ring' : 'none', stroke: on ? 'accent' : null, seed: 1190 });
      die.classList.toggle('sel', on);
      die.addEventListener('click', () => { if (!on) for (const k of LOOK_KINDS) store.setAnyLook(k, false); store.anyLooks = !on; stats.track('setting_changed', { setting: 'any_look', on: !on }); onChange(); });
      kids.push(die);
    }
    kids.push(...looks.map((l, at) => lookTile(l, at, at === wornAt)));
    if (looks.length < LOOKS_MAX) {
      const plus = el('button', { type: 'button', class: 'good lookplus', 'aria-label': 'Save look' }, el('span', { class: 'plusmark', 'aria-hidden': 'true', text: '+' }));
      plus.addEventListener('click', () => nameCard(-1));
      kids.push(plus);
    }
    row.replaceChildren(...kids);
  };
  update();
  return { el: row, update };
}
