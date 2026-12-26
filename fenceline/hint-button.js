// The game bar's Hint button (Michael, 2026-12-26: Hint came out of the ⋯ menu, so it is always in view, with its word
// under it). With "No hints" on it is Check. Where hints are limited (ads on) it wears what the ⋯ menu's row used to: a
// dot for each free hint left, going out as they are used (ADS-25); the small video mark once the next one plays a
// video; and with no video to be had, a clock and the time left in place of its word, faint until it runs out (ADS-38).
import * as ads from './ads.js';
import { el, toolButton } from './ui.js';
import { icon } from './icons.js';
import { pause, signal } from './testing.js';

/** [off](): No hints is on. [left](): free hints left, or null where hints are not limited. [run](): the tap. */
export function createHintButton({ off, left, run }) {
  let shown = '', tick = 0;
  const b = toolButton('bulb', 'Hint', 'Hint', () => run(), { cls: 'hint' });
  const mark = el('span', { class: 'hintdots', 'aria-hidden': 'true' });
  b.querySelector('.ring').append(mark);
  const word = b.querySelector('.word');
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const stop = () => { if (tick) clearInterval(tick); tick = 0; };
  const draw = () => {
    const check = off(), n = check ? null : left();
    // Only a hint starts the count, so drawing it again never starts it over.
    const wait = n === 0 && ads.hintWaitShown(false) ? ads.hintWaitLeft() : 0;
    const look = [check, n, wait].join('|');
    if (look === shown) return;
    const was = shown.split('|')[2] > 0;
    shown = look;
    if (b._word !== check) { b._word = check; b._set(check ? 'check' : 'bulb', '', check ? 'Check' : 'Hint'); }
    b.disabled = wait > 0;
    b.setAttribute('aria-label', check ? 'Check' : wait ? `Hint, ready in ${wait} seconds` : 'Hint');
    if (n > 0) b.setAttribute('aria-description', `${n} free`); else if (n === 0 && !wait) b.setAttribute('aria-description', 'plays a short video'); else b.removeAttribute('aria-description');
    mark.className = 'hintdots' + (n === 0 && !wait ? ' video' : '');
    mark.hidden = n === null || wait > 0;
    if (n === 0) mark.replaceChildren(icon('ad', 17, 'var(--ink)'));
    else mark.replaceChildren(...Array.from({ length: Math.max(ads.AD_RULES.freeHints, n || 0) }, (_, i) => el('i', { class: i < n ? 'on' : '' })));
    if (wait) word.replaceChildren(el('span', { class: 'hintwait', text: clock(wait) })); else word.textContent = check ? 'Check' : 'Hint';
    if (wait && !tick) { tick = setInterval(() => (b.isConnected ? draw() : stop()), pause(250)); signal('hint-wait'); }
    if (!wait) { stop(); if (was) signal('hint-wait-done'); }
  };
  return { node: b, draw, stop };
}
